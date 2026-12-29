-- Run once in the Supabase SQL editor AFTER the app with /api/notify and /api/shop-prices is live.
-- The secret is copied from the existing weekly-digest job, so it never has to be typed here.

do $do$
declare
  secret text := (select substring(command from 'Bearer ([^'']+)') from cron.job where jobname = 'weekly-digest');
  shop text;
  n int := 0;
begin
  if secret is null then raise exception 'weekly-digest job not found, cannot copy the secret'; end if;

  -- Every 5 minutes, but only calls the site when someone is waiting and a listing just changed.
  -- Once an hour it runs regardless, to retry failures.
  perform cron.schedule('notify-me', '*/5 * * * *', format($$
    select net.http_post(
      url := 'https://www.cloudperfumebd.com/api/notify',
      headers := jsonb_build_object('Authorization', 'Bearer %s', 'Content-Type', 'application/json'),
      body := '{}'::jsonb, timeout_milliseconds := 60000)
    where (exists (select 1 from public.demand_requests where (user_id is not null or email is not null) and notified_at is null and attempts < 5)
        or exists (select 1 from public.perfume_alerts where notified_at is null and attempts < 5))
      and (extract(minute from now()) < 5
        or exists (select 1 from public.listings where greatest(created_at, updated_at) > now() - interval '11 minutes'));
  $$, secret));

  -- One shop at a time, 7 minutes apart from 20:00 UTC (02:00 Dhaka), every night.
  foreach shop in array array['decantworldbd.com','perfumiabd.com','scentzonebd.com','buyperfumeinbangladesh.com',
    'budgetperfumes.com.bd','fragwavebd.com','fragranticabangladesh.com','zynbd.com','authenticperfumebd.com',
    'whifftray.com','aromahousebd.com']
  loop
    perform cron.schedule('shop-prices-' || shop, format('%s %s * * *', (n * 7) % 60, 20 + (n * 7) / 60), format($$
      select net.http_post(
        url := 'https://www.cloudperfumebd.com/api/shop-prices?shop=%s',
        headers := jsonb_build_object('Authorization', 'Bearer %s', 'Content-Type', 'application/json'),
        body := '{}'::jsonb, timeout_milliseconds := 300000);
    $$, shop, secret));
    n := n + 1;
  end loop;

  -- Sundora is read page by page, in batches: every 10 minutes from 21:00 to 23:50 UTC.
  perform cron.schedule('shop-prices-sundora.com.bd', '*/10 21-23 * * *', format($$
    select net.http_post(
      url := 'https://www.cloudperfumebd.com/api/shop-prices?shop=sundora.com.bd',
      headers := jsonb_build_object('Authorization', 'Bearer %s', 'Content-Type', 'application/json'),
      body := '{}'::jsonb, timeout_milliseconds := 300000);
  $$, secret));
end $do$;

-- Requests now go through /api/demand (rate limited), so nobody writes to this table directly.
drop policy if exists demand_requests_public_insert on public.demand_requests;

-- To stop:  select cron.unschedule(jobname) from cron.job where jobname = 'notify-me' or jobname like 'shop-prices-%';
