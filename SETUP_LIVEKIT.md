# LiveKit Setup & Verification Guide — GroupConnect

This guide explains how to configure LiveKit Cloud for real-time video and voice calling in GroupConnect, along with the full manual verification checklist.

---

## 1. Create a Free LiveKit Cloud Account

1. Go to **[https://livekit.io](https://livekit.io)** and click **Sign Up** (or log in).
2. LiveKit Cloud offers a free **Build** plan:
   - **No credit card required**.
   - **5,000 participant-minutes per month**.
   - **50 GB bandwidth**.
   - **100 concurrent connections**.
   *(Note: A 10-minute call between 2 people uses 20 participant-minutes).*
3. Create a new project (e.g., `groupconnect`).

---

## 2. Obtain Your Credentials

1. In your LiveKit project dashboard, navigate to **Settings** → **Keys**.
2. Generate an API Key and copy:
   - **WebSocket URL**: Starts with `wss://` (e.g., `wss://groupconnect-xxxx.livekit.cloud`)
   - **API Key**: Public identifier
   - **API Secret**: Server-only secret key (keep strictly on server, never expose to client)

---

## 3. Configure the Server Environment

Open `server/.env` and paste your credentials:

```bash
# LiveKit Cloud Configuration
LIVEKIT_URL=wss://your-project.livekit.cloud
LIVEKIT_API_KEY=your_api_key
LIVEKIT_API_SECRET=your_api_secret

# Concurrent participant protection cap (default: 40)
MAX_VIDEO_PARTICIPANTS=40
```

> **Note on Fallback:** If these environment variables are left blank, GroupConnect gracefully falls back to `"Video is not configured"` mode. Proximity text chat, multiplayer movement, Supabase authentication, and all game features continue to operate normally without crashing.

---

## 4. Browser Security & Permissions Notice

> **Important:** Modern web browsers only grant microphone and camera access on **`http://localhost`** or on **`https://`**. If testing across a local network IP (e.g. `http://192.168.x.x`), the browser will automatically block media devices.
>
> For local testing:
> - Use two browser profiles (e.g. Chrome Profile 1 and Chrome Incognito, or Firefox) connecting to `http://localhost:5173`.

---

## 5. Manual Testing Checklist

Follow this end-to-end verification checklist using two browser windows:

### Phase 1: Proximity Text Chat & Session Mute
- [ ] **Proximity Detection:** Open two browser windows with separate accounts. When far apart (> 2 tiles), the chat panel displays `No one nearby` and sending is disabled.
- [ ] **Walk Together:** Walk Player A and Player B within 2 tiles of each other. The chat panel unlocks and displays `To: All nearby (1)`.
- [ ] **Send Chat Message:** Player A types a message and presses **Enter** (or clicks Send).
- [ ] **Toast Popup & In-World Speech Bubble:** Player B immediately sees:
  1. A toast popup at the bottom-left with Player A's name, message text, auto-dismissing after ~6 seconds, and a **Reply** button.
  2. A crisp white floating **speech bubble** directly above Player A's head in the game world lasting ~4 seconds.
- [ ] **Chat History Drawer:** Click **💬 History** in the chat panel. Verify that sent and received messages are logged in memory with timestamps and unread counters.
- [ ] **Session Mute:** Click **🔇 Mute player** on a message from Player A. Send another message from Player A; verify that Player B does not receive it. Unmute and verify messages resume.
- [ ] **Keyboard Lock:** Click into the chat text input and press W/A/S/D or Arrow keys. Verify that the character does **not** move while typing. Press **Esc** to leave the input.

---

### Phase 2: Private 1-to-1 Video Calls
- [ ] **Start Call:** In the nearby list or chat panel, click **📹 Call** on Player B.
- [ ] **Incoming Call Modal:** Player B receives an incoming call modal with Player A's nickname, an animated 30-second countdown bar, and **Accept** / **Decline** buttons.
- [ ] **Decline Check:** If declined or timed out (30s), Player A is notified that the call was declined.
- [ ] **Accept Call & Pre-Join Preview:** Clicking Accept opens the pre-join dialog showing microphone and camera toggles with a self-preview. Click **Join Call**.
- [ ] **In-Call Video Tiles:** Both players connect to room `call-<officeId>-<callId>`. Video tiles appear in the top-right panel with name labels, mute indicators, and speaking green halos.
- [ ] **Walk Apart:** Walk 10 tiles apart; verify the call stays active.
- [ ] **Leave Call:** Click **Leave**; verify camera and microphone tracks are completely released.

---

### Phase 3: Group Calls in Call Zones
- [ ] **Zone Detection:** Walk Player A into the **Conference Room** (top center). The top room indicator updates to `Conference Room (0/10)` and a **📹 Join Call (0/10)** button appears.
- [ ] **Minimap Count:** The top-right minimap displays `CONFERENCE 0/10`.
- [ ] **Join Zone Call:** Click **Join Call** and confirm pre-join settings. The player connects to `zone-<officeId>-conference` and the count becomes `1/10`.
- [ ] **Peer Join:** Walk Player B into the Conference Room and click **Join Call**. Both players see each other in the top-right video panel (`2/10`).
- [ ] **Zone Exit Boundary Ejection:** Walk Player A out of the Conference Room doorway into the hallway. The client immediately leaves the call, the server removes the LiveKit participant, and the zone count decrements to `1/10`.

---

### Phase 4: F2 Diagnostics Panel
- [ ] Press **F2** on the keyboard.
- [ ] The diagnostics modal opens at the top-left showing:
  - **Socket Connected:** `YES (connected)`
  - **My Socket ID:** Socket identifier
  - **My User ID:** Supabase authenticated user ID
  - **Nearby Player IDs:** Chebyshev $\le 2$ tiles player IDs
  - **Last Chat Error:** None (or rate-limit error if triggered)
  - **LiveKit State:** `connected` / `disconnected`
  - **Active Call / Zone:** Current room name
  - **Mic / Camera Permission:** `granted` / `prompt` / `denied`
- [ ] Press **F2** again to toggle the modal off.
