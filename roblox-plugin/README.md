# AARK AI — Roblox Studio Bridge Plugin

This plugin connects Roblox Studio to your running AARK AI backend using explicit bearer-token authentication and manual per-action approval.

## Installation
1. Open **Roblox Studio** and open your experience place.
2. In **Game Settings > Security**, enable **Allow HTTP Requests**.
3. Create a local Plugin folder or insert a **Script** named `AARKStudioBridge` inside `ServerStorage`.
4. Copy the contents of `roblox-plugin/AARKStudioBridge.server.lua` into that Script.
5. Right-click the Script in Explorer and select **Save as Local Plugin...**
6. Click the **AARK Bridge** button in the Plugins toolbar inside Roblox Studio.
7. Paste your server URL (for example `http://localhost:3000` or your hosted HTTPS URL) and your `ROBLOX_BRIDGE_TOKEN` environment secret, then click **Start Polling Approved Queue**.

## Safety Rules
- AARK AI never asks for your Roblox password, `.ROBLOSECURITY` cookie, or account login.
- Queued scripts are placed **disabled** inside `ServerScriptService/AARK_Drafts` so you can inspect them before running.
- Every import wraps changes in a `ChangeHistoryService` waypoint so a single `Ctrl+Z` / Undo reverts the entire draft.
- Roblox Studio must be open and HTTP Requests enabled for live polling to succeed.
