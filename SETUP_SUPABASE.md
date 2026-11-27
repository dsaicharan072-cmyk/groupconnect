# GroupConnect — Supabase Setup & Testing Guide

This guide covers setting up your Supabase project for **GroupConnect Prompt 2B** and executing the full end-to-end multi-account verification flow.

---

## 1. Supabase Project Configuration

### Step 1: Copy API Keys
In your [Supabase Dashboard](https://supabase.com/dashboard) under **Project Settings → API**:
1. Copy **Project URL**
2. Copy **anon (public)** key
3. Copy **service_role (secret)** key

### Step 2: Environment Variables
Create or verify your environment files:

#### Client (`client/.env.local`)
```bash
VITE_SERVER_URL=http://localhost:3001
VITE_SUPABASE_URL=https://<your-project-id>.supabase.co
VITE_SUPABASE_ANON_KEY=<your-anon-public-key>
```

#### Server (`server/.env`)
```bash
PORT=3001
CLIENT_ORIGIN=http://localhost:5173
SUPABASE_URL=https://<your-project-id>.supabase.co
SUPABASE_SERVICE_ROLE_KEY=<your-service-role-secret-key>
```
> [!WARNING]
> Keep the `SUPABASE_SERVICE_ROLE_KEY` strictly on the server. Never expose it in client code or `.env.local`.

### Step 3: Disable Email Confirmation (for Instant Dev Sign-Up)
1. Go to **Authentication → Providers → Email** in your Supabase Dashboard.
2. Toggle **Confirm email** to **OFF**.
3. Save changes. Users can now sign up and immediately log in without waiting for an email verification link.

### Step 4: Apply Database Schema
1. Open the [SQL Editor](https://supabase.com/dashboard/project/_/sql) in your Supabase Dashboard.
2. Open `supabase/schema.sql` from this repository.
3. Paste the entire SQL script and click **Run**.
4. Verify the three tables are created:
   - `public.profiles`
   - `public.offices`
   - `public.memberships`
   and the three security-definer RPC functions:
   - `create_office(p_name text)`
   - `join_office(p_code text)`
   - `remove_office(p_office_id uuid)`

---

## 2. End-to-End Manual Testing Checklist

Follow this checklist to verify real multi-user multiplayer, lobby doors, and dressing room synchronization:

### Phase A: Account Creation & Onboarding
- [ ] **User A Sign-Up**: Open `http://localhost:5173` in Browser Window 1 (or Chrome). Click "Sign Up", enter `alice@example.com` and password `password123`.
- [ ] **First-Time Customizer**: User A is presented with the Onboarding modal. Enter nickname "Alice", choose avatar `char_0` (Alex/Blue Shirt), and click "Save & Continue".
- [ ] **Lobby Arrival**: User A arrives in their private Lobby. Verify the lobby shows the "Changing Room" door, "Create Office" door, "Join with Link" door, and the "My Offices" notice board.
- [ ] **User B Sign-Up**: Open an Incognito/Private window (or Firefox/Safari) to `http://localhost:5173`. Sign up as `bob@example.com`.
- [ ] **User B Onboarding**: Enter nickname "Bob", choose avatar `char_3` (Taylor/Purple Blazer), and click "Save & Continue". User B arrives in their private lobby.

### Phase B: Office Creation & Lobby Door Generation
- [ ] **Create Office**: In User A's lobby, walk up to the "Create Office" door (or click it). Enter name `Engineering Pod` and click "Create".
- [ ] **Door Spawn**: A new door labeled "Engineering Pod" appears with a nameplate in User A's lobby door slots.
- [ ] **Enter Office**: Walk up to the "Engineering Pod" door and press `E` (or click it). User A enters the multiplayer office space.

### Phase C: Invite Link & Shared Presence
- [ ] **Copy Invite Link**: Inside the office or from the Lobby notice board, copy the invite link (e.g. `http://localhost:5173/join/<invite_code>`).
- [ ] **User B Joins via Link**: Paste the invite link into User B's browser window.
- [ ] **Automatic Membership & Entry**: User B's account joins the office, and the game loads the office space.
- [ ] **Realtime Proximity**: Walk Alice and Bob toward each other (within 2 tiles). Green proximity circles light up under their feet, and each player sees the other in the "Nearby People" HUD list.

### Phase D: Changing Room & Realtime Appearance Sync
- [ ] **Leave Office**: In User A's window, click "Leave Office" in the HUD (or walk through the exit door). User A returns to their private lobby.
- [ ] **Enter Changing Room**: Walk User A to the Changing Room door and press `E`.
- [ ] **Update Style**: In the Customizer, change avatar to `char_5` (Sam/Dark Suit) and click "Save".
- [ ] **Profile Persistence**: User A's sprite immediately updates in the lobby.
- [ ] **Sync to Office**: User A walks back through the "Engineering Pod" door into the office. User B sees User A's new appearance rendered live.

### Phase E: Notice Board & Office Deletion
- [ ] **Notice Board Listing**: In User B's lobby, inspect the "My Offices" notice board. "Engineering Pod" is listed.
- [ ] **Non-Owner Remove**: User B can click "Remove from my list" to unjoin the office without affecting User A.
- [ ] **Owner Delete**: User A opens the notice board and clicks "Delete office for everyone". Confirm the deletion dialog.
- [ ] **Cascade**: The office is permanently deleted. If User B was inside, they are returned to the lobby with an explanatory notification banner. The door disappears from all lobbies.
