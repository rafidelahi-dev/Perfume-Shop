// app/api/account/delete/route.ts
import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { createServerSupabase } from "@/lib/supabaseServer";
import { revalidatePath } from "next/cache";

export async function POST() {
  try {
    // 1) Get the currently logged-in user from Supabase cookies
    const supabase = await createServerSupabase();
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser();

    if (error || !user) {
      return new NextResponse("Not authenticated", { status: 401 });
    }

    // 2) Use the service role to delete that user
    const admin = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!,
      {
        auth: {
          autoRefreshToken: false,
          persistSession: false,
        },
      }
    );

    // Read before deleting: the cached public pages must go too.
    const { data: profile } = await admin.from("profiles").select("username, listings(id)").eq("id", user.id).maybeSingle();

    const { error: delErr } = await admin.auth.admin.deleteUser(user.id);
    if (delErr) {
      return new NextResponse(delErr.message, { status: 400 });
    }

    revalidatePath("/perfumes");
    revalidatePath("/partials");
    if (profile?.username) {
      revalidatePath(`/perfumes/${profile.username}`);
      for (const l of profile.listings ?? []) revalidatePath(`/perfumes/${profile.username}/${l.id}`);
    }
    return NextResponse.json({ ok: true });
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : "Server error";
    return new NextResponse(msg, { status: 500 });
  }
}
