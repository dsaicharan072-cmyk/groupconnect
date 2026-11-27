# GroupConnect — Authentication Troubleshooting Guide

This guide details the 8 primary causes of authentication issues in GroupConnect and how to diagnose and resolve each one.

You can also run our automated diagnostic suite at any time:
\`\`\`bash
npm run check:env
\`\`\`

---

## 1. Missing, Swapped, or Incorrect Environment Keys

### Symptoms
- Sign-in or sign-up fails immediately with:
  \`Supabase is not configured yet. Please add VITE_SUPABASE_ANON_KEY to client/.env\`
- Or server crashes with \`[Auth] Missing SUPABASE_SERVICE_ROLE_KEY\`.

### Cause
- `VITE_SUPABASE_URL` or `VITE_SUPABASE_ANON_KEY` is missing in `client/.env` or `client/.env.local`.
- Variables in the client must be prefixed with `VITE_` for Vite to bundle them.
- Keys swapped: The public `anon` key belongs in the client; the secret `service_role` key must ONLY exist on the server.

### Fix
1. Open your Supabase Dashboard $\rightarrow$ **Project Settings $\rightarrow$ API**.
2. Copy the **Project URL** and the **anon (public)** key into `client/.env`:
   \`\`\`env
   VITE_SUPABASE_URL=https://<your-project-ref>.supabase.co
   VITE_SUPABASE_ANON_KEY=<your-anon-jwt-token>
   \`\`\`
3. Copy the secret **service_role** key into `server/.env`:
   \`\`\`env
   SUPABASE_URL=https://<your-project-ref>.supabase.co
   SUPABASE_SERVICE_ROLE_KEY=<your-service-role-jwt-token>
   \`\`\`
4. Restart both development servers.

---

## 2. "Confirm Email" is Enabled in Supabase

### Symptoms
- Sign-up succeeds without an error, but the user is not signed in immediately.
- Attempting to sign in immediately produces:
  \`Email not confirmed. Check your email inbox to confirm, or turn off "Confirm email" in Supabase Auth settings for instant development.\`

### Cause
- Supabase enables email verification by default. Without clicking the email confirmation link, GoTrue will reject password sign-ins with error code `email_not_confirmed`.

### Fix
1. In Supabase Dashboard, navigate to **Authentication $\rightarrow$ Providers $\rightarrow$ Email**.
2. Toggle **Confirm email** to **OFF** (Disabled).
3. Save changes. Users will now sign up and sign in instantaneously without needing to check an email inbox.

---

## 3. Database Schema Has Not Been Executed (`schema.sql`)

### Symptoms
- Error details show:
  \`[PGRST205] Could not find the table 'public.profiles' in the schema cache\`
  \`[PGRST205] Could not find the table 'public.offices' in the schema cache\`
  \`[PGRST202] Could not find the function public.create_office in the schema cache\`
- Avatars, wardrobe customizations, or room memberships cannot be saved.

### Cause
- The initial schema migration in `supabase/schema.sql` was not run on the Postgres database.

### Fix
1. In Supabase Dashboard, click on **SQL Editor** in the left sidebar.
2. Click **New query**.
3. Copy the entire contents of [`supabase/schema.sql`](file:///Users/draksharapusaicharan/Desktop/projects/groupconnect/supabase/schema.sql).
4. Paste into the SQL Editor and click **Run**.
5. Run `npm run check:env` to verify all tables and RPC functions are active.

---

## 4. Row Level Security (RLS) Policy Violations

### Symptoms
- Supabase returns:
  \`new row violates row-level security policy for table "profiles"\` (error code `42501`).

### Cause
- The client attempts to insert or update a profile for a `user_id` that does not match `auth.uid()`, or the user session has not yet been established when the insert is attempted.

### Fix
- Ensure `profiles` table has policies allowing users to insert and select rows where `auth.uid() = id`:
  \`\`\`sql
  create policy "profiles_insert_own" on public.profiles
    for insert with check (auth.uid() = id);
  create policy "profiles_update_own" on public.profiles
    for update using (auth.uid() = id) with check (auth.uid() = id);
  \`\`\`
- This is already pre-configured in `supabase/schema.sql`.

---

## 5. Built-in Email Sender Rate Limit Exceeded

### Symptoms
- Sign-up fails with HTTP 429:
  \`[over_email_send_rate_limit] email rate limit exceeded\`

### Cause
- Supabase Cloud's free tier imposes a strict rate limit of approximately 3-4 emails per hour when using their built-in email service with "Confirm email" turned on.

### Fix
- Turn off **Confirm email** in **Authentication $\rightarrow$ Providers $\rightarrow$ Email**, OR configure custom SMTP under **Project Settings $\rightarrow$ Authentication $\rightarrow$ SMTP Settings** (e.g. Resend, Sendgrid, Postmark).

---

## 6. Site URL and Redirect URLs Misconfigured

### Symptoms
- Password reset emails or magic links redirect to `localhost:3000` or a broken 404 page.

### Cause
- Supabase defaults the Site URL to `http://localhost:3000`. GroupConnect runs Vite on `http://localhost:5173`.

### Fix
1. Go to **Authentication $\rightarrow$ URL Configuration**.
2. Set **Site URL** to `http://localhost:5173`.
3. Add `http://localhost:5173/**` to **Redirect URLs**.

---

## 7. Game Server Rejects Authenticated Session

### Symptoms
- Sign-in in the browser succeeds, but the multiplayer socket is rejected with:
  \`Signed in, but the game server rejected your session\`

### Cause
- The game server's `SUPABASE_SERVICE_ROLE_KEY` in `server/.env` is incorrect or pointing to a different project ref than the client.

### Fix
- Verify that `SUPABASE_URL` in `server/.env` matches `VITE_SUPABASE_URL` in `client/.env`.
- Ensure `SUPABASE_SERVICE_ROLE_KEY` has `role: "service_role"` (verified by `npm run check:env`).

---

## 8. Session Persistence & Token Refresh

### Symptoms
- Refreshing the page logs the user out, or session expires after 1 hour.

### Cause
- Supabase client initialized without `persistSession: true` or `autoRefreshToken: true`.

### Fix
- Verified in `client/src/services/supabase.ts`:
  \`\`\`typescript
  createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
    },
  });
  \`\`\`
