# Online login setup

GitHub Pages is static hosting, so the login endpoint must be deployed separately. This project uses a Supabase Edge Function; no password or service-role key belongs in frontend files.

1. In the Supabase SQL Editor for project `gbmvgggyvcwlglugczft`, run both migrations in order:
   - `migrations/20261213000000_create_cleaning_sessions.sql`
   - `migrations/20261213010000_change_cleaning_sessions_to_username.sql`
2. In **Project Settings → Edge Functions → Secrets**, set `LOGIN_USERNAME` to `ppsdm`, `LOGIN_PASSWORD` to the account password, and `APP_ORIGIN` to `https://erilia3712-tech.github.io`. Do not send passwords in chat or commit them.
3. Install and authenticate the Supabase CLI, then run from the repository root:

   ```text
   supabase link --project-ref gbmvgggyvcwlglugczft
   supabase functions deploy cleaning-auth --no-verify-jwt
   ```

4. Publish the updated GitHub Pages files. Users sign in with the shared account, then continue to the existing PJ/OB choices and room guidance.

The function uses Supabase's `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` runtime secrets to access the session table. The service-role key must never be added to client-side code.
