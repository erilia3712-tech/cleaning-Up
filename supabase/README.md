# Online login setup

GitHub Pages is static hosting, so the login endpoint must be deployed separately. This project uses a Supabase Edge Function; no password or service-role key belongs in frontend files.

1. In the Supabase SQL Editor for project `gbmvgggyvcwlglugczft`, run `migrations/20261213000000_create_cleaning_sessions.sql`.
2. In **Project Settings → Edge Functions → Secrets**, set `PJ_PASSWORD` and `OB_PASSWORD` to the existing account passwords, and set `APP_ORIGIN` to `https://erilia3712-tech.github.io`. Do not send these secrets in chat or commit them.
3. Install and authenticate the Supabase CLI, then run from the repository root:

   ```text
   supabase link --project-ref gbmvgggyvcwlglugczft
   supabase functions deploy cleaning-auth --no-verify-jwt
   ```

4. Publish the updated GitHub Pages files. The login form will then use the deployed Supabase function from both phones and computers.

The function uses Supabase's `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` runtime secrets to access the session table. The service-role key must never be added to client-side code.
