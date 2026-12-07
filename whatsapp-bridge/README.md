---
title: IFX WhatsApp Community Bridge
emoji: ⚡
colorFrom: yellow
colorTo: gray
sdk: docker
app_port: 7860
pinned: false
---

# IFXTrades WhatsApp Community Bridge (~45 MB RAM, Zero Chromium)

Isolated pure-Node `@whiskeysockets/baileys` bridge so `ifxtrades-api` stays 100% undisturbed.
Supports 8-digit **Phone Number Pairing Code** + QR, lists your WhatsApp Community & Announcement groups inside `/admin`, and persists auth keys inside Supabase `site_settings` (`whatsapp_baileys_auth_v1`) so restarts never log out.
