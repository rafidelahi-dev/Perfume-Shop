# Things for me to do

## Replace the Google login secret

Why: the old one was shown in a chat log on this computer. It was never put on GitHub, but it should still be replaced.

- [ ] Google Cloud Console → APIs & Services → Credentials → open the login client for Cloud PerfumeBD → **Add secret**. Copy the new one.
- [ ] Supabase → Authentication → Sign In / Providers → Google → paste the new secret → Save.
- [ ] Log out of cloudperfumebd.com and log in with Google to check it works.
- [ ] Only then: back in Google Cloud Console, disable and delete the old secret.
- [ ] Delete the old, commented-out Google lines from `perfume-mvp/.env.local`.

Never write the secret itself in this file.
