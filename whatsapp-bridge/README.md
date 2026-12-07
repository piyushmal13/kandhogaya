# IFXTrades WhatsApp Community Bridge (~45 MB RAM, Zero Chromium)

Isolated pure-Node `@whiskeysockets/baileys` bridge so your live `ifxtrades-api` web service stays 100% undisturbed.
Supports 8-digit **Phone Number Pairing Code** + QR, lists your WhatsApp Community & Announcement groups inside `/admin`, and stores auth keys inside Supabase (`site_config` / `site_settings`) so restarts never log out.

## Zero-Cost Deploy Options (No Oracle Required, Independent from Render's 750h Quota)

### Option A: Hugging Face Free Docker Space ($0, 16 GB RAM, 2 vCPU)
1. Create a new **Private or Public Docker Space** on Hugging Face Spaces.
2. Upload the 3 files inside `whatsapp-bridge/` (`package.json`, `server.mjs`, `Dockerfile`).
3. Set Space Secrets:
   - `WHATSAPP_BRIDGE_SECRET` = any strong passphrase
   - `VITE_SUPABASE_URL` = your Supabase URL
   - `SUPABASE_SERVICE_ROLE_KEY` = your Supabase service role key
4. Copy the Space Direct URL (`https://<user>-<space>.hf.space`) into `/admin` -> **Automation, Telegram & WhatsApp**, generate your 8-digit pairing code, pick your WhatsApp Community Group, and click **Save & Verify**.

### Option B: Run Locally on Windows + Quick Tunnel
```powershell
cd whatsapp-bridge
npm install
$env:WHATSAPP_BRIDGE_SECRET="ifx-wa-secret"
npm start
```
Then expose port `7860` via `cloudflared tunnel --url http://localhost:7860` and paste the URL in `/admin`.
