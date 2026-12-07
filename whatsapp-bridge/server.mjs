import "node:crypto";
import fs from "node:fs";
import path from "node:path";
import express from "express";
import pino from "pino";
import QRCode from "qrcode";
import makeWASocket, {
  DisconnectReason,
  fetchLatestBaileysVersion,
  useMultiFileAuthState,
} from "@whiskeysockets/baileys";

const PORT = Number(process.env.PORT || 7860);
const BRIDGE_SECRET = (process.env.WHATSAPP_BRIDGE_SECRET || "").trim();
const DEFAULT_GROUP_JID = (
  process.env.WHATSAPP_GROUP_ID ||
  process.env.WHATSAPP_COMMUNITY_RECIPIENT ||
  ""
).trim();
const SUPABASE_URL = (process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || "").trim();
const SUPABASE_KEY = (process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim();
const SUPABASE_AUTH_KEY = "whatsapp_baileys_auth_v1";
const AUTH_DIR = path.resolve(process.cwd(), ".wa_auth");

const logger = pino({ level: process.env.LOG_LEVEL || "warn" });
const app = express();
app.use(express.json({ limit: "512kb" }));

let sock = null;
let connectionState = "disconnected";
let latestQrDataUrl = null;
let latestPairingCode = null;
let connectedPhone = null;
let lastError = null;
let reconnectTimer = null;
let syncTimer = null;

function authorize(req, res, next) {
  if (!BRIDGE_SECRET) return next();
  const got = String(req.headers["x-ifx-bridge-secret"] || "").trim();
  if (got !== BRIDGE_SECRET) {
    return res.status(401).json({ success: false, error: "Invalid bridge secret" });
  }
  return next();
}

async function restoreAuthFromSupabase() {
  if (!SUPABASE_URL || !SUPABASE_KEY) return;
  try {
    const res = await fetch(
      `${SUPABASE_URL.replace(/\/$/, "")}/rest/v1/site_settings?key=eq.${encodeURIComponent(SUPABASE_AUTH_KEY)}&select=value`,
      {
        headers: {
          apikey: SUPABASE_KEY,
          Authorization: `Bearer ${SUPABASE_KEY}`,
        },
        signal: AbortSignal.timeout(6000),
      }
    );
    if (!res.ok) return;
    const rows = await res.json();
    const files = rows?.[0]?.value?.files;
    if (files && typeof files === "object") {
      fs.mkdirSync(AUTH_DIR, { recursive: true });
      for (const [name, b64] of Object.entries(files)) {
        if (typeof name === "string" && typeof b64 === "string" && !name.includes("/") && !name.includes("..")) {
          fs.writeFileSync(path.join(AUTH_DIR, name), Buffer.from(b64, "base64"));
        }
      }
      console.log(`[wa-bridge] Restored ${Object.keys(files).length} session auth files from Supabase`);
    }
  } catch (err) {
    console.warn("[wa-bridge] Auth restore skipped:", err?.message || err);
  }
}

function scheduleAuthBackupToSupabase() {
  if (!SUPABASE_URL || !SUPABASE_KEY) return;
  if (syncTimer) clearTimeout(syncTimer);
  syncTimer = setTimeout(async () => {
    try {
      if (!fs.existsSync(AUTH_DIR)) return;
      const entries = fs.readdirSync(AUTH_DIR).filter((f) => f.endsWith(".json"));
      if (entries.length === 0) return;
      const files = {};
      for (const name of entries.slice(0, 60)) {
        const raw = fs.readFileSync(path.join(AUTH_DIR, name));
        files[name] = raw.toString("base64");
      }
      await fetch(`${SUPABASE_URL.replace(/\/$/, "")}/rest/v1/site_settings?on_conflict=key`, {
        method: "POST",
        headers: {
          apikey: SUPABASE_KEY,
          Authorization: `Bearer ${SUPABASE_KEY}`,
          "Content-Type": "application/json",
          Prefer: "resolution=merge-duplicates",
        },
        body: JSON.stringify({
          key: SUPABASE_AUTH_KEY,
          value: { files, updated_at: new Date().toISOString() },
        }),
        signal: AbortSignal.timeout(8000),
      });
    } catch (err) {
      console.warn("[wa-bridge] Auth backup skipped:", err?.message || err);
    }
  }, 2500);
}

async function startSocket() {
  fs.mkdirSync(AUTH_DIR, { recursive: true });
  const { state, saveCreds } = await useMultiFileAuthState(AUTH_DIR);
  const { version } = await fetchLatestBaileysVersion().catch(() => ({ version: [2, 3000, 1015901307] }));

  connectionState = "connecting";
  sock = makeWASocket({
    version,
    auth: state,
    logger,
    printQRInTerminal: false,
    browser: ["IFXTrades Desk", "Chrome", "124.0.0"],
    markOnlineOnConnect: false,
    syncFullHistory: false,
  });

  sock.ev.on("creds.update", async () => {
    await saveCreds();
    scheduleAuthBackupToSupabase();
  });

  sock.ev.on("connection.update", async (update) => {
    const { connection, lastDisconnect, qr } = update;
    if (qr) {
      latestQrDataUrl = await QRCode.toDataURL(qr).catch(() => null);
    }
    if (connection === "open") {
      connectionState = "open";
      latestQrDataUrl = null;
      latestPairingCode = null;
      lastError = null;
      connectedPhone = sock?.user?.id?.split(":")?.[0] || sock?.user?.id || "linked";
      console.log("[wa-bridge] WhatsApp Linked Device online:", connectedPhone);
    } else if (connection === "close") {
      connectionState = "disconnected";
      const statusCode = lastDisconnect?.error?.output?.statusCode;
      const loggedOut = statusCode === DisconnectReason.loggedOut;
      lastError = lastDisconnect?.error?.message || `Closed (${statusCode || "unknown"})`;
      if (loggedOut) {
        connectedPhone = null;
        fs.rmSync(AUTH_DIR, { recursive: true, force: true });
      }
      if (!reconnectTimer) {
        reconnectTimer = setTimeout(() => {
          reconnectTimer = null;
          void startSocket();
        }, loggedOut ? 4000 : 8000);
      }
    }
  });
}

app.get("/health", (_req, res) => {
  res.status(200).json({
    ok: true,
    connected: connectionState === "open",
    connection_state: connectionState,
    phone: connectedPhone,
  });
});

app.get("/status", authorize, (_req, res) => {
  res.status(200).json({
    success: true,
    connected: connectionState === "open",
    connection_state: connectionState,
    phone: connectedPhone,
    qr_data_url: connectionState === "open" ? null : latestQrDataUrl,
    pairing_code: connectionState === "open" ? null : latestPairingCode,
    default_group_jid: DEFAULT_GROUP_JID || null,
    last_error: lastError,
  });
});

app.post("/pair", authorize, async (req, res) => {
  try {
    if (connectionState === "open") {
      return res.status(200).json({
        success: true,
        already_connected: true,
        phone: connectedPhone,
      });
    }
    if (!sock) {
      await startSocket();
    }
    const rawPhone = String(req.body?.phoneNumber || "").replace(/[^\d]/g, "");
    if (rawPhone.length >= 8) {
      const code = await sock.requestPairingCode(rawPhone);
      latestPairingCode = code;
      return res.status(200).json({
        success: true,
        mode: "pairing_code",
        pairing_code: code,
        qr_data_url: latestQrDataUrl,
      });
    }
    return res.status(200).json({
      success: true,
      mode: "qr",
      qr_data_url: latestQrDataUrl,
      pairing_code: latestPairingCode,
    });
  } catch (err) {
    return res.status(500).json({
      success: false,
      error: err?.message || "Failed requesting pairing code",
    });
  }
});

app.get("/groups", authorize, async (_req, res) => {
  try {
    if (!sock || connectionState !== "open") {
      return res.status(409).json({
        success: false,
        error: "WhatsApp device is not connected yet. Pair first using QR or 8-digit code.",
        groups: [],
      });
    }
    const participating = await sock.groupFetchAllParticipating();
    const groups = Object.values(participating || {}).map((g) => ({
      id: g.id,
      subject: g.subject || g.id,
      announce: Boolean(g.announce),
      isCommunity: Boolean(g.isCommunity || g.isCommunityAnnounce),
      size: Array.isArray(g.participants) ? g.participants.length : 0,
    }));
    groups.sort((a, b) => Number(b.isCommunity) - Number(a.isCommunity) || b.size - a.size);
    return res.status(200).json({ success: true, groups });
  } catch (err) {
    return res.status(500).json({ success: false, error: err?.message || "Failed loading groups", groups: [] });
  }
});

app.post("/send", authorize, async (req, res) => {
  try {
    if (!sock || connectionState !== "open") {
      return res.status(503).json({
        success: false,
        error: "WhatsApp bridge is waiting for device pairing.",
      });
    }
    const groupId = String(req.body?.group_id || req.body?.chatId || DEFAULT_GROUP_JID || "").trim();
    const text = String(req.body?.text || "").trim();
    if (!groupId || !text) {
      return res.status(400).json({
        success: false,
        error: "Missing group_id or text payload.",
      });
    }
    const sent = await sock.sendMessage(groupId, { text: text.slice(0, 4000) });
    return res.status(200).json({
      success: true,
      message_id: sent?.key?.id || null,
      group_id: groupId,
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err?.message || "Send failed" });
  }
});

restoreAuthFromSupabase()
  .then(() => startSocket())
  .finally(() => {
    app.listen(PORT, "0.0.0.0", () => {
      console.log(`[wa-bridge] Listening on 0.0.0.0:${PORT}`);
    });
  });
