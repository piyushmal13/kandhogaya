import React, { useCallback, useEffect, useMemo, useState } from "react";
import { getAdminAuthHeaders } from "../../lib/adminAuth";
import { resolveApiUrl } from "../../lib/installApiBase";
import {
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  ExternalLink,
  ImagePlus,
  Loader2,
  Mail,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Send,
  Tag,
  Trash2,
  Upload,
  Users,
  Video,
  X,
} from "lucide-react";

type WebinarCadence = "weekend" | "one_off" | "recurring";
type WebinarStatus = "upcoming" | "live" | "past";
type MediaTargetField = "speaker_profile_url" | "webinar_image_url" | "sponsor_banner_url";

interface SponsorEntry {
  name: string;
  logoUrl: string;
  ctaUrl: string;
}

interface CoHostEntry {
  name: string;
  role: string;
}

interface QaItemEntry {
  question: string;
  answer: string;
}

interface WebinarRecord {
  id: string;
  title: string;
  slug: string;
  summary: string;
  about_markdown: string;
  cadence: WebinarCadence;
  scheduled_at: string;
  duration_mins: number;
  status: WebinarStatus;
  max_attendees: number;
  registration_count: number;
  streaming_url: string;
  recording_url: string;
  is_published: boolean;
  speaker_name: string;
  speaker_role: string;
  speaker_profile_url: string;
  webinar_image_url: string;
  sponsor_banner_url: string;
  sponsor_brand_name: string;
  sponsors: SponsorEntry[];
  co_hosts: CoHostEntry[];
  cta_label: string;
  cta_url: string;
  q_and_a: QaItemEntry[];
  featured_on_home: boolean;
  show_countdown: boolean;
}

interface WebinarFormState {
  title: string;
  slug: string;
  summary: string;
  about_markdown: string;
  cadence: WebinarCadence;
  scheduled_at: string;
  duration_mins: number;
  status: WebinarStatus;
  max_attendees: number;
  streaming_url: string;
  recording_url: string;
  is_published: boolean;
  speaker_name: string;
  speaker_role: string;
  speaker_profile_url: string;
  webinar_image_url: string;
  sponsor_banner_url: string;
  sponsor_brand_name: string;
  sponsors: SponsorEntry[];
  co_hosts: CoHostEntry[];
  cta_label: string;
  cta_url: string;
  q_and_a: QaItemEntry[];
  featured_on_home: boolean;
  show_countdown: boolean;
}

interface WebinarRegistrant {
  id: string;
  email: string;
  name: string;
  segment: string;
  joined_at: string;
}

interface NotifyResult {
  sentCount: number;
  totalRegistrants: number;
  provider: string;
  previewMode: boolean;
  bccList: string;
  message: string;
}

interface UnsplashPhotoItem {
  id: string;
  url: string;
  thumbUrl: string;
  alt: string;
  photographer: string;
  photographerUrl: string;
}

const adminHeaders = (): Record<string, string> => getAdminAuthHeaders();

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readString(obj: Record<string, unknown>, ...keys: string[]): string {
  for (const key of keys) {
    const val = obj[key];
    if (typeof val === "string") return val;
  }
  return "";
}

function readNumber(obj: Record<string, unknown>, fallback: number, ...keys: string[]): number {
  for (const key of keys) {
    const val = obj[key];
    if (typeof val === "number" && Number.isFinite(val)) return val;
    if (typeof val === "string" && val.trim() !== "") {
      const parsed = Number(val);
      if (Number.isFinite(parsed)) return parsed;
    }
  }
  return fallback;
}

function readBoolean(obj: Record<string, unknown>, fallback: boolean, ...keys: string[]): boolean {
  for (const key of keys) {
    const val = obj[key];
    if (typeof val === "boolean") return val;
    if (typeof val === "number") return val !== 0;
    if (typeof val === "string") {
      if (val.toLowerCase() === "true") return true;
      if (val.toLowerCase() === "false") return false;
    }
  }
  return fallback;
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function toDatetimeLocalValue(isoOrDate: string): string {
  if (!isoOrDate) return "";
  const parsed = new Date(isoOrDate);
  if (Number.isNaN(parsed.getTime())) {
    return isoOrDate.slice(0, 16);
  }
  const offset = parsed.getTimezoneOffset() * 60_000;
  return new Date(parsed.getTime() - offset).toISOString().slice(0, 16);
}

function normalizeCadence(raw: string): WebinarCadence {
  const lower = raw.toLowerCase();
  if (lower === "one_off" || lower === "recurring" || lower === "weekend") return lower;
  return "weekend";
}

function normalizeStatus(raw: string): WebinarStatus {
  const lower = raw.toLowerCase();
  if (lower === "upcoming" || lower === "live" || lower === "past") return lower;
  return "upcoming";
}

function parseSponsorsList(raw: unknown): SponsorEntry[] {
  let source: unknown = raw;
  if (typeof source === "string" && source.trim().startsWith("[")) {
    try {
      source = JSON.parse(source);
    } catch {
      source = [];
    }
  }
  if (!Array.isArray(source)) return [];

  const entries: SponsorEntry[] = [];
  for (const item of source) {
    if (typeof item === "string" && item.trim()) {
      entries.push({ name: item.trim(), logoUrl: "", ctaUrl: "/brokers" });
    } else if (isRecord(item)) {
      const name = readString(item, "name", "brand_name", "brandName");
      const logoUrl = readString(item, "logoUrl", "logo_url");
      const ctaUrl = readString(item, "ctaUrl", "cta_url", "website_url") || "/brokers";
      if (name || logoUrl) {
        entries.push({ name: name || "Session Sponsor", logoUrl, ctaUrl });
      }
    }
  }
  return entries;
}

function normalizeWebinar(raw: unknown): WebinarRecord | null {
  if (!isRecord(raw)) return null;
  const id = readString(raw, "id");
  const title = readString(raw, "title");
  if (!id && !title) return null;

  const meta = isRecord(raw.metadata) ? raw.metadata : {};
  const sponsorsFromField = parseSponsorsList(raw.sponsors);
  const sponsorsFromMeta = parseSponsorsList(meta.sponsors);
  const sponsors = sponsorsFromField.length > 0 ? sponsorsFromField : sponsorsFromMeta;
  const coHostsRaw = Array.isArray(raw.co_hosts) ? raw.co_hosts : Array.isArray(meta.co_hosts) ? meta.co_hosts : [];
  const co_hosts: CoHostEntry[] = coHostsRaw
    .filter(isRecord)
    .map((h) => ({ name: readString(h, "name", "full_name"), role: readString(h, "role", "title") }))
    .filter((h) => Boolean(h.name));
  const qaRaw = Array.isArray(raw.q_and_a) ? raw.q_and_a : Array.isArray(meta.q_and_a) ? meta.q_and_a : [];
  const q_and_a: QaItemEntry[] = qaRaw
    .filter(isRecord)
    .map((q) => ({ question: readString(q, "question", "q"), answer: readString(q, "answer", "a") }))
    .filter((q) => Boolean(q.question && q.answer));
  const cta_label = readString(raw, "cta_label", "ctaLabel") || readString(meta, "cta_label", "ctaLabel");
  const cta_url = readString(raw, "cta_url", "ctaUrl") || readString(meta, "cta_url", "ctaUrl");

  return {
    id: id || `webinar_${slugify(title)}`,
    title: title || "Institutional Macro Briefing",
    slug: readString(raw, "slug") || slugify(title || id),
    summary: readString(raw, "summary", "description"),
    about_markdown: readString(raw, "about_markdown", "about_content", "syllabus_markdown"),
    cadence: normalizeCadence(readString(raw, "cadence", "type")),
    scheduled_at: toDatetimeLocalValue(readString(raw, "scheduled_at", "date_time")),
    duration_mins: Math.max(15, readNumber(raw, 60, "duration_mins", "durationMins")),
    status: normalizeStatus(readString(raw, "status")),
    max_attendees: Math.max(10, readNumber(raw, 500, "max_attendees", "maxAttendees")),
    registration_count: Math.max(0, readNumber(raw, 0, "registration_count", "registrationCount")),
    streaming_url: readString(raw, "streaming_url", "join_url", "stream_url"),
    recording_url: readString(raw, "recording_url", "recordingUrl"),
    is_published: readBoolean(raw, true, "is_published", "published"),
    speaker_name: readString(raw, "speaker_name", "speakerName") || "IFXTrades Macro Desk",
    speaker_role: readString(raw, "speaker_role", "speakerRole") || "Senior Quantitative Strategist",
    speaker_profile_url: readString(raw, "speaker_profile_url", "speakerPhotoUrl"),
    webinar_image_url: readString(raw, "webinar_image_url", "cover_url", "cover_image_url"),
    sponsor_banner_url: readString(raw, "sponsor_banner_url", "brand_logo_url", "banner_url"),
    sponsor_brand_name:
      readString(raw, "sponsor_brand_name", "sponsorBrandName") ||
      readString(meta, "co_brand_name", "partner_name") ||
      (sponsors[0]?.name ?? ""),
    sponsors,
    co_hosts,
    cta_label,
    cta_url,
    q_and_a,
    featured_on_home: readBoolean(raw, false, "featured_on_home", "featuredOnHome") || Boolean(meta.featured_on_home),
    show_countdown: raw.show_countdown === undefined && meta.show_countdown === undefined
      ? true
      : Boolean(raw.show_countdown ?? meta.show_countdown),
  };
}

function parseWebinarsPayload(json: unknown): WebinarRecord[] {
  if (!isRecord(json)) return [];
  const data = json.data;
  let items: unknown[] = [];
  if (Array.isArray(data)) items = data;
  else if (isRecord(data)) {
    if (Array.isArray(data.webinars)) items = data.webinars;
    else if (Array.isArray(data.items)) items = data.items;
    else if (Array.isArray(data.rows)) items = data.rows;
  }
  return items.map(normalizeWebinar).filter((w): w is WebinarRecord => w !== null);
}

function parseRegistrationsPayload(json: unknown): WebinarRegistrant[] {
  if (!isRecord(json)) return [];
  const data = json.data;
  let rows: unknown[] = [];
  if (Array.isArray(data)) rows = data;
  else if (isRecord(data)) {
    if (Array.isArray(data.registrations)) rows = data.registrations;
    else if (Array.isArray(data.attendees)) rows = data.attendees;
    else if (Array.isArray(data.items)) rows = data.items;
  }
  const results: WebinarRegistrant[] = [];
  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    if (!isRecord(row)) continue;
    const email = readString(row, "email", "user_email");
    if (!email) continue;
    results.push({
      id: readString(row, "id") || `reg_${i}_${email}`,
      email,
      name: readString(row, "name", "full_name", "fullName") || "Desk Participant",
      segment: readString(row, "segment", "trader_segment", "role") || "trader",
      joined_at: readString(row, "joined_at", "created_at", "registered_at"),
    });
  }
  return results;
}

function parseUnsplashPayload(json: unknown): UnsplashPhotoItem[] {
  if (!isRecord(json)) return [];
  const data = json.data;
  let list: unknown[] = [];
  if (Array.isArray(data)) list = data;
  else if (isRecord(data)) {
    if (Array.isArray(data.photos)) list = data.photos;
    else if (Array.isArray(data.results)) list = data.results;
  }
  const photos: UnsplashPhotoItem[] = [];
  for (const item of list) {
    if (!isRecord(item)) continue;
    const urlsObj = isRecord(item.urls) ? item.urls : {};
    const url = readString(item, "url") || readString(urlsObj, "regular", "full");
    const thumbUrl = readString(item, "thumbUrl", "thumb_url") || readString(urlsObj, "small", "thumb") || url;
    if (!url) continue;
    photos.push({
      id: readString(item, "id") || url,
      url,
      thumbUrl,
      alt: readString(item, "alt", "alt_description", "description") || "Editorial photo",
      photographer: readString(item, "photographer") || "Unsplash Contributor",
      photographerUrl: readString(item, "photographerUrl", "photographer_url") || "https://unsplash.com",
    });
  }
  return photos;
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") resolve(reader.result);
      else reject(new Error("Failed encoding image."));
    };
    reader.onerror = () => reject(new Error("Unable to read image file."));
    reader.readAsDataURL(file);
  });
}

async function compressImageForUpload(file: File): Promise<string> {
  const rawDataUrl = await readFileAsDataUrl(file);
  if (
    file.type === "image/svg+xml" ||
    file.type === "image/gif" ||
    rawDataUrl.length <= 750_000
  ) {
    return rawDataUrl;
  }

  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const maxWidth = 1600;
        const scale = img.naturalWidth > maxWidth ? maxWidth / img.naturalWidth : 1;
        const width = Math.max(1, Math.round(img.naturalWidth * scale));
        const height = Math.max(1, Math.round(img.naturalHeight * scale));
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(rawDataUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const compressed = canvas.toDataURL("image/webp", 0.86);
        resolve(compressed && compressed.length < rawDataUrl.length ? compressed : rawDataUrl);
      } catch {
        resolve(rawDataUrl);
      }
    };
    img.onerror = () => resolve(rawDataUrl);
    img.src = rawDataUrl;
  });
}

function createEmptyWebinarForm(): WebinarFormState {
  const nextSunday = new Date(Date.now() + 3 * 86_400_000);
  nextSunday.setHours(18, 0, 0, 0);
  return {
    title: "",
    slug: "",
    summary: "",
    about_markdown: "## Session Agenda\n- Central Bank Rate Differential Positioning\n- XAUUSD & G10 Liquidity Zones\n- Systematic Risk & Prop Drawdown Guardrails",
    cadence: "weekend",
    scheduled_at: toDatetimeLocalValue(nextSunday.toISOString()),
    duration_mins: 60,
    status: "upcoming",
    max_attendees: 500,
    streaming_url: "",
    recording_url: "",
    is_published: true,
    speaker_name: "IFXTrades Quantitative Research Desk",
    speaker_role: "Institutional Macro & Risk Desk",
    speaker_profile_url: "",
    webinar_image_url: "",
    sponsor_banner_url: "",
    sponsor_brand_name: "",
    sponsors: [],
    co_hosts: [],
    cta_label: "",
    cta_url: "",
    q_and_a: [],
    featured_on_home: true,
    show_countdown: true,
  };
}

function webinarToForm(w: WebinarRecord): WebinarFormState {
  return {
    title: w.title,
    slug: w.slug,
    summary: w.summary,
    about_markdown: w.about_markdown,
    cadence: w.cadence,
    scheduled_at: w.scheduled_at,
    duration_mins: w.duration_mins,
    status: w.status,
    max_attendees: w.max_attendees,
    streaming_url: w.streaming_url,
    recording_url: w.recording_url,
    is_published: w.is_published,
    speaker_name: w.speaker_name,
    speaker_role: w.speaker_role,
    speaker_profile_url: w.speaker_profile_url,
    webinar_image_url: w.webinar_image_url,
    sponsor_banner_url: w.sponsor_banner_url,
    sponsor_brand_name: w.sponsor_brand_name,
    sponsors: w.sponsors.map((s) => ({ ...s })),
    co_hosts: w.co_hosts.map((h) => ({ ...h })),
    cta_label: w.cta_label,
    cta_url: w.cta_url,
    q_and_a: w.q_and_a.map((q) => ({ ...q })),
    featured_on_home: w.featured_on_home,
    show_countdown: w.show_countdown,
  };
}

export const WebinarCrmManager: React.FC = () => {
  const [webinars, setWebinars] = useState<WebinarRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<{ kind: "success" | "error"; message: string } | null>(null);
  const [statusFilter, setStatusFilter] = useState<"all" | WebinarStatus>("all");

  // Editor Modal State
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [slugTouched, setSlugTouched] = useState(false);
  const [form, setForm] = useState<WebinarFormState>(createEmptyWebinarForm);
  const [saving, setSaving] = useState(false);
  const [uploadingKey, setUploadingKey] = useState<string | null>(null);
  const [sponsorTagsInput, setSponsorTagsInput] = useState("");

  // Unsplash Quick Drawer inside Editor
  const [unsplashTarget, setUnsplashTarget] = useState<MediaTargetField | null>(null);
  const [unsplashQuery, setUnsplashQuery] = useState("financial markets trading desk");
  const [unsplashPhotos, setUnsplashPhotos] = useState<UnsplashPhotoItem[]>([]);
  const [unsplashLoading, setUnsplashLoading] = useState(false);

  // Delete state
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Registrants & Bulk Emailer Modal
  const [registrantWebinar, setRegistrantWebinar] = useState<WebinarRecord | null>(null);
  const [registrants, setRegistrants] = useState<WebinarRegistrant[]>([]);
  const [registrantsLoading, setRegistrantsLoading] = useState(false);
  const [registrantSearch, setRegistrantSearch] = useState("");
  const [emailSubject, setEmailSubject] = useState("");
  const [emailHeadline, setEmailHeadline] = useState("");
  const [emailMessage, setEmailMessage] = useState("");
  const [emailCtaLink, setEmailCtaLink] = useState("");
  const [sendingEmail, setSendingEmail] = useState(false);
  const [notifyResult, setNotifyResult] = useState<NotifyResult | null>(null);
  const [copiedBcc, setCopiedBcc] = useState(false);

  const loadWebinars = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/ops/webinars", { headers: adminHeaders() });
      const json: unknown = await res.json().catch(() => ({}));
      if (res.ok) {
        setWebinars(parseWebinarsPayload(json));
      } else if (isRecord(json)) {
        setFeedback({
          kind: "error",
          message: readString(json, "error", "message") || "Failed loading webinars.",
        });
      }
    } catch (err: unknown) {
      setFeedback({
        kind: "error",
        message: err instanceof Error ? err.message : "Network error loading webinars.",
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadWebinars();
  }, [loadWebinars]);

  const filteredWebinars = useMemo(() => {
    return webinars.filter((w) => (statusFilter === "all" ? true : w.status === statusFilter));
  }, [webinars, statusFilter]);

  const openCreateModal = () => {
    setEditingId(null);
    setSlugTouched(false);
    setSponsorTagsInput("");
    setUnsplashTarget(null);
    setForm(createEmptyWebinarForm());
    setEditorOpen(true);
  };

  const openEditModal = (webinar: WebinarRecord) => {
    setEditingId(webinar.id);
    setSlugTouched(true);
    setSponsorTagsInput("");
    setUnsplashTarget(null);
    setForm(webinarToForm(webinar));
    setEditorOpen(true);
  };

  const uploadToCloudinary = async (
    file: File,
    folder: string,
    keyTag: string,
    onUrl: (url: string) => void
  ) => {
    if (!file.type.startsWith("image/")) {
      setFeedback({ kind: "error", message: "Select a valid image file (PNG, JPG, WebP, SVG)." });
      return;
    }
    setUploadingKey(keyTag);
    setFeedback(null);
    try {
      const dataUrl = await compressImageForUpload(file);
      const res = await fetch("/api/admin/media", {
        method: "POST",
        headers: adminHeaders(),
        body: JSON.stringify({ dataUrl, label: file.name, folder }),
      });
      const json: unknown = await res.json().catch(() => ({}));
      if (!res.ok || !isRecord(json) || json.success === false) {
        const errMsg = isRecord(json) ? readString(json, "error", "message") : "";
        throw new Error(errMsg || "Media upload failed.");
      }
      const dataObj = isRecord(json.data) ? json.data : json;
      const uploadedUrl = readString(dataObj, "url", "secure_url", "publicUrl");
      if (!uploadedUrl) throw new Error("Upload succeeded without a returned URL.");
      onUrl(uploadedUrl);
      setFeedback({ kind: "success", message: "Media uploaded and saved to CRM Media Vault." });
    } catch (err: unknown) {
      setFeedback({
        kind: "error",
        message: err instanceof Error ? err.message : "Failed uploading image.",
      });
    } finally {
      setUploadingKey(null);
    }
  };

  const searchUnsplash = async (target: MediaTargetField, queryOverride?: string) => {
    const query = (queryOverride ?? unsplashQuery).trim() || "financial markets trading";
    setUnsplashTarget(target);
    setUnsplashQuery(query);
    setUnsplashLoading(true);
    try {
      const res = await fetch(
        `/api/admin/ops/media/unsplash?q=${encodeURIComponent(query)}`,
        { headers: adminHeaders() }
      );
      const json: unknown = await res.json().catch(() => ({}));
      if (!res.ok || (isRecord(json) && json.success === false)) {
        const errMsg = isRecord(json) ? readString(json, "error", "message") : "";
        throw new Error(errMsg || "Unsplash lookup failed.");
      }
      setUnsplashPhotos(parseUnsplashPayload(json));
    } catch (err: unknown) {
      setFeedback({
        kind: "error",
        message: err instanceof Error ? err.message : "Failed querying Unsplash.",
      });
    } finally {
      setUnsplashLoading(false);
    }
  };

  const addSponsorTagsFromComma = () => {
    const names = sponsorTagsInput
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    if (names.length === 0) return;

    setForm((prev) => {
      const existingLower = new Set(prev.sponsors.map((s) => s.name.trim().toLowerCase()));
      const additions: SponsorEntry[] = names
        .filter((name) => !existingLower.has(name.toLowerCase()))
        .map((name) => ({ name, logoUrl: "", ctaUrl: "/brokers" }));
      const nextSponsors = [...prev.sponsors, ...additions];
      return {
        ...prev,
        sponsor_brand_name: prev.sponsor_brand_name || nextSponsors.map((s) => s.name).join(", "),
        sponsors: nextSponsors,
      };
    });
    setSponsorTagsInput("");
  };

  const addEmptySponsorRow = () => {
    setForm((prev) => ({
      ...prev,
      sponsors: [...prev.sponsors, { name: "", logoUrl: "", ctaUrl: "/brokers" }],
    }));
  };

  const updateSponsorRow = (idx: number, patch: Partial<SponsorEntry>) => {
    setForm((prev) => ({
      ...prev,
      sponsors: prev.sponsors.map((item, i) => (i === idx ? { ...item, ...patch } : item)),
    }));
  };

  const removeSponsorRow = (idx: number) => {
    setForm((prev) => ({
      ...prev,
      sponsors: prev.sponsors.filter((_, i) => i !== idx),
    }));
  };

  const handleSaveWebinar = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);

    const cleanedSponsors = form.sponsors.filter((s) => s.name.trim() || s.logoUrl.trim());
    const scheduledIso = form.scheduled_at ? new Date(form.scheduled_at).toISOString() : new Date().toISOString();

    const payload = {
      title: form.title.trim(),
      slug: form.slug.trim() || slugify(form.title),
      summary: form.summary.trim(),
      description: form.summary.trim(),
      about_markdown: form.about_markdown,
      about_content: form.about_markdown,
      cadence: form.cadence,
      type: form.cadence,
      scheduled_at: scheduledIso,
      date_time: scheduledIso,
      duration_mins: Math.max(15, Number(form.duration_mins) || 60),
      status: form.status,
      max_attendees: Math.max(10, Number(form.max_attendees) || 500),
      streaming_url: form.streaming_url.trim(),
      recording_url: form.recording_url.trim(),
      is_published: form.is_published,
      published: form.is_published,
      speaker_name: form.speaker_name.trim(),
      speaker_role: form.speaker_role.trim(),
      speaker_profile_url: form.speaker_profile_url.trim(),
      webinar_image_url: form.webinar_image_url.trim(),
      cover_image_url: form.webinar_image_url.trim(),
      sponsor_banner_url: form.sponsor_banner_url.trim(),
      brand_logo_url: form.sponsor_banner_url.trim(),
      sponsor_brand_name:
        form.sponsor_brand_name.trim() || cleanedSponsors.map((s) => s.name).join(", "),
      sponsors: cleanedSponsors,
      co_hosts: form.co_hosts
        .map((h) => ({ name: h.name.trim(), role: h.role.trim() }))
        .filter((h) => h.name),
      cta_label: form.cta_label.trim(),
      cta_url: form.cta_url.trim(),
      q_and_a: form.q_and_a
        .map((q) => ({ question: q.question.trim(), answer: q.answer.trim() }))
        .filter((q) => q.question && q.answer),
      featured_on_home: form.featured_on_home,
      show_countdown: form.show_countdown,
    };

    try {
      const endpoint = editingId
        ? `/api/admin/ops/webinars/${encodeURIComponent(editingId)}`
        : "/api/admin/ops/webinars";
      const method = editingId ? "PATCH" : "POST";

      const res = await fetch(endpoint, {
        method,
        headers: adminHeaders(),
        body: JSON.stringify(payload),
      });
      const json: unknown = await res.json().catch(() => ({}));
      if (!res.ok || (isRecord(json) && json.success === false)) {
        const errMsg = isRecord(json) ? readString(json, "error", "message") : "";
        throw new Error(errMsg || "Failed saving webinar.");
      }

      setEditorOpen(false);
      setEditingId(null);
      setFeedback({
        kind: "success",
        message: editingId ? `Updated webinar "${payload.title}".` : `Published webinar "${payload.title}".`,
      });
      await loadWebinars();
    } catch (err: unknown) {
      setFeedback({
        kind: "error",
        message: err instanceof Error ? err.message : "Network error saving webinar.",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteWebinar = async (id: string) => {
    setDeletingId(id);
    setFeedback(null);
    try {
      const res = await fetch(`/api/admin/ops/webinars/${encodeURIComponent(id)}`, {
        method: "DELETE",
        headers: adminHeaders(),
      });
      const json: unknown = await res.json().catch(() => ({}));
      if (!res.ok || (isRecord(json) && json.success === false)) {
        const errMsg = isRecord(json) ? readString(json, "error", "message") : "";
        throw new Error(errMsg || "Failed deleting webinar.");
      }
      setConfirmDeleteId(null);
      setWebinars((prev) => prev.filter((w) => w.id !== id));
      setFeedback({ kind: "success", message: "Webinar deleted." });
    } catch (err: unknown) {
      setFeedback({
        kind: "error",
        message: err instanceof Error ? err.message : "Failed deleting webinar.",
      });
    } finally {
      setDeletingId(null);
    }
  };

  const openRegistrantsModal = async (webinar: WebinarRecord) => {
    setRegistrantWebinar(webinar);
    setRegistrants([]);
    setRegistrantSearch("");
    setNotifyResult(null);
    setCopiedBcc(false);
    setEmailSubject(`Access Link & Macro Prep: ${webinar.title}`);
    setEmailHeadline(webinar.title);
    setEmailMessage(
      `Your seat is confirmed for "${webinar.title}". Please join 10 minutes prior to the session open for live chart levels and quantitative risk prep.`
    );
    setEmailCtaLink(webinar.streaming_url || "https://www.ifxtrades.com/academy");
    setRegistrantsLoading(true);

    try {
      const res = await fetch(
        `/api/admin/ops/webinars/${encodeURIComponent(webinar.id)}/registrations`,
        { headers: adminHeaders() }
      );
      const json: unknown = await res.json().catch(() => ({}));
      if (res.ok) {
        setRegistrants(parseRegistrationsPayload(json));
      } else if (isRecord(json)) {
        setFeedback({
          kind: "error",
          message: readString(json, "error", "message") || "Failed loading webinar registrations.",
        });
      }
    } catch (err: unknown) {
      setFeedback({
        kind: "error",
        message: err instanceof Error ? err.message : "Failed loading attendees.",
      });
    } finally {
      setRegistrantsLoading(false);
    }
  };

  const filteredRegistrants = useMemo(() => {
    const q = registrantSearch.trim().toLowerCase();
    if (!q) return registrants;
    return registrants.filter(
      (r) =>
        r.email.toLowerCase().includes(q) ||
        r.name.toLowerCase().includes(q) ||
        r.segment.toLowerCase().includes(q)
    );
  }, [registrants, registrantSearch]);

  const bccString = useMemo(
    () => registrants.map((r) => r.email).filter(Boolean).join(", "),
    [registrants]
  );

  const handleSendBulkNotification = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!registrantWebinar) return;
    setSendingEmail(true);
    setNotifyResult(null);

    try {
      const res = await fetch(
        `/api/admin/ops/webinars/${encodeURIComponent(registrantWebinar.id)}/notify`,
        {
          method: "POST",
          headers: adminHeaders(),
          body: JSON.stringify({
            subject: emailSubject,
            headline: emailHeadline,
            message: emailMessage,
            ctaUrl: emailCtaLink,
            cta_url: emailCtaLink,
            joinUrl: emailCtaLink,
          }),
        }
      );
      const json: unknown = await res.json().catch(() => ({}));
      if (!res.ok || (isRecord(json) && json.success === false)) {
        const errMsg = isRecord(json) ? readString(json, "error", "message") : "";
        throw new Error(errMsg || "Failed dispatching webinar reminder.");
      }

      const data = isRecord(json) && isRecord(json.data) ? json.data : isRecord(json) ? json : {};
      const sentCount = readNumber(data, 0, "sentCount", "sent_count", "delivered", "sent");
      const totalRegistrants = readNumber(
        data,
        registrants.length,
        "totalRegistrants",
        "total_registrants",
        "recipientCount"
      );
      const provider = readString(data, "provider", "transport") || "Resend/SMTP";
      const previewMode =
        readBoolean(data, false, "previewMode", "preview_mode", "preview") ||
        readString(data, "mode").toLowerCase() === "preview" ||
        sentCount === 0;
      const bccFromApi = Array.isArray(data.bcc)
        ? data.bcc.filter((item): item is string => typeof item === "string").join(", ")
        : readString(data, "bccList", "bcc_list", "bcc");

      setNotifyResult({
        sentCount,
        totalRegistrants,
        provider,
        previewMode,
        bccList: bccFromApi || bccString,
        message:
          readString(data, "message", "note") ||
          (previewMode
            ? "SMTP/Resend preview mode active - use the ready BCC list below."
            : `Dispatched to ${sentCount} registrants via ${provider}.`),
      });
    } catch (err: unknown) {
      setFeedback({
        kind: "error",
        message: err instanceof Error ? err.message : "Failed sending webinar reminder.",
      });
    } finally {
      setSendingEmail(false);
    }
  };

  const handleCopyBcc = async (text: string) => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedBcc(true);
      setTimeout(() => setCopiedBcc(false), 2500);
    } catch {
      setFeedback({ kind: "error", message: "Clipboard permission denied. Select and copy manually." });
    }
  };

  const handleExportRegistrantsCsv = () => {
    if (!registrantWebinar || registrants.length === 0) return;
    const header = "Name,Email,Segment,JoinedAt";
    const lines = registrants.map((r) =>
      [r.name, r.email, r.segment, r.joined_at]
        .map((cell) => `"${cell.replace(/"/g, '""')}"`)
        .join(",")
    );
    const blob = new Blob([[header, ...lines].join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${registrantWebinar.slug || "webinar"}-registrants.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6 text-[#F8FAFC]">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#D4AF37]/25 bg-[#0D121D] p-5 shadow-[0_0_24px_rgba(212,175,55,0.06)]">
        <div className="space-y-1">
          <div className="flex items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-widest text-[#D4AF37]">
            <Video className="h-3.5 w-3.5" />
            Unified Webinar CMS &amp; Registrant Dispatcher
          </div>
          <h2 className="text-lg font-black tracking-tight text-[#F8FAFC]">
            Sponsored Sunday Webinars &amp; Macro Sessions
          </h2>
          <p className="text-xs text-[#CBD5E1]">
            Schedule briefings, assign multi-broker sponsors with Cloudinary logos, inspect attendees, and trigger 1-click reminders.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => void loadWebinars()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-[#06080D] px-3.5 py-2 font-mono text-xs font-semibold text-[#CBD5E1] hover:border-[#D4AF37]/50 hover:text-white disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#D4AF37] px-4 py-2 font-mono text-xs font-black uppercase tracking-wider text-[#06080D] hover:bg-[#E5C665]"
          >
            <Plus className="h-4 w-4" />
            Create Webinar
          </button>
        </div>
      </div>

      {feedback && (
        <div
          className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 font-mono text-xs ${
            feedback.kind === "success"
              ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-200"
              : "border-rose-500/35 bg-rose-500/10 text-rose-200"
          }`}
        >
          <span>{feedback.message}</span>
          <button type="button" onClick={() => setFeedback(null)} aria-label="Dismiss notification">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {(["all", "upcoming", "live", "past"] as const).map((status) => (
            <button
              key={status}
              type="button"
              onClick={() => setStatusFilter(status)}
              className={`rounded-lg px-3 py-1.5 font-mono text-[11px] font-bold uppercase transition-colors ${
                statusFilter === status
                  ? "bg-[#D4AF37] text-[#06080D]"
                  : "border border-white/10 bg-[#0D121D] text-[#CBD5E1] hover:border-[#D4AF37]/40"
              }`}
            >
              {status}
            </button>
          ))}
        </div>
        <div className="font-mono text-xs text-[#CBD5E1]">
          Showing {filteredWebinars.length} of {webinars.length} sessions
        </div>
      </div>

      {/* Webinars Grid */}
      {loading && webinars.length === 0 ? (
        <div className="rounded-2xl border border-white/10 bg-[#0D121D] py-16 text-center font-mono text-xs text-[#CBD5E1]">
          <Loader2 className="mx-auto mb-2 h-5 w-5 animate-spin text-[#D4AF37]" />
          Loading webinar sessions...
        </div>
      ) : filteredWebinars.length === 0 ? (
        <div className="rounded-2xl border border-white/10 bg-[#0D121D] py-16 text-center font-mono text-xs text-[#CBD5E1]">
          No webinars found for this filter. Click &ldquo;Create Webinar&rdquo; to schedule a session.
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filteredWebinars.map((webinar) => {
            const isDeleting = confirmDeleteId === webinar.id;
            return (
              <article
                key={webinar.id}
                className="flex flex-col justify-between overflow-hidden rounded-2xl border border-[#D4AF37]/25 bg-[#0D121D] transition-colors hover:border-[#D4AF37]/45"
              >
                <div>
                  <div className="relative aspect-[16/8] w-full overflow-hidden border-b border-white/10 bg-[#06080D]">
                    {webinar.webinar_image_url ? (
                      <img
                        src={webinar.webinar_image_url}
                        alt={webinar.title}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center font-mono text-[11px] text-[#CBD5E1]/40">
                        NO COVER IMAGE ASSIGNED
                      </div>
                    )}
                    <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
                      <span
                        className={`rounded-full px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase ${
                          webinar.status === "live"
                            ? "bg-emerald-500 text-[#06080D]"
                            : webinar.status === "upcoming"
                              ? "bg-[#D4AF37] text-[#06080D]"
                              : "bg-white/15 text-[#F8FAFC]"
                        }`}
                      >
                        {webinar.status}
                      </span>
                      <span className="rounded-full bg-[#06080D]/85 px-2.5 py-0.5 font-mono text-[10px] uppercase text-[#38BDF8] border border-[#38BDF8]/30">
                        {webinar.cadence}
                      </span>
                    </div>
                    <div className="absolute right-3 top-3">
                      <span
                        className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-bold ${
                          webinar.is_published
                            ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
                            : "bg-amber-500/20 text-amber-300 border border-amber-500/40"
                        }`}
                      >
                        {webinar.is_published ? "PUBLISHED" : "DRAFT"}
                      </span>
                    </div>
                  </div>

                  <div className="space-y-3 p-5">
                    <div>
                      <h3 className="line-clamp-2 text-base font-black text-[#F8FAFC]">
                        {webinar.title}
                      </h3>
                      <div className="mt-1 font-mono text-[10px] text-[#CBD5E1]/70">
                        /{webinar.slug}
                      </div>
                    </div>

                    {webinar.summary && (
                      <p className="line-clamp-2 text-xs text-[#CBD5E1]">{webinar.summary}</p>
                    )}

                    <div className="grid grid-cols-2 gap-2 rounded-xl border border-white/10 bg-[#06080D] p-3 font-mono text-[11px]">
                      <div className="flex items-center gap-1.5 text-[#CBD5E1]">
                        <Calendar className="h-3.5 w-3.5 text-[#D4AF37]" />
                        <span className="truncate">
                          {webinar.scheduled_at ? webinar.scheduled_at.replace("T", " ") : "TBD"}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 text-[#CBD5E1]">
                        <Clock className="h-3.5 w-3.5 text-[#38BDF8]" />
                        <span>{webinar.duration_mins} mins</span>
                      </div>
                      <div className="flex items-center gap-1.5 text-[#CBD5E1]">
                        <Users className="h-3.5 w-3.5 text-emerald-400" />
                        <span>
                          {webinar.registration_count} / {webinar.max_attendees}
                        </span>
                      </div>
                      <div className="truncate text-[#CBD5E1]/80">{webinar.speaker_name}</div>
                    </div>

                    {(webinar.sponsor_brand_name || webinar.sponsors.length > 0) && (
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Tag className="h-3 w-3 text-[#D4AF37]" />
                        {webinar.sponsors.length > 0 ? (
                          webinar.sponsors.map((sp, i) => (
                            <span
                              key={`${sp.name}-${i}`}
                              className="inline-flex items-center gap-1 rounded border border-[#D4AF37]/30 bg-[#D4AF37]/10 px-2 py-0.5 font-mono text-[10px] text-[#D4AF37]"
                            >
                              {sp.name || "Sponsor"}
                            </span>
                          ))
                        ) : (
                          <span className="rounded border border-[#D4AF37]/30 bg-[#D4AF37]/10 px-2 py-0.5 font-mono text-[10px] text-[#D4AF37]">
                            {webinar.sponsor_brand_name}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 bg-[#06080D]/60 px-5 py-3">
                  <button
                    type="button"
                    onClick={() => void openRegistrantsModal(webinar)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#38BDF8]/40 bg-[#38BDF8]/10 px-3 py-1.5 font-mono text-[11px] font-bold text-[#38BDF8] hover:bg-[#38BDF8]/20"
                  >
                    <Mail className="h-3.5 w-3.5" />
                    Registrants &amp; Notify
                  </button>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => openEditModal(webinar)}
                      className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-[#0D121D] px-2.5 py-1.5 font-mono text-[11px] font-semibold text-[#F8FAFC] hover:border-[#D4AF37]"
                    >
                      <Pencil className="h-3 w-3 text-[#D4AF37]" />
                      Edit
                    </button>
                    {isDeleting ? (
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          disabled={deletingId === webinar.id}
                          onClick={() => void handleDeleteWebinar(webinar.id)}
                          className="rounded-lg bg-rose-500 px-2 py-1.5 font-mono text-[10px] font-bold text-white"
                        >
                          {deletingId === webinar.id ? "..." : "Confirm"}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="rounded-lg border border-white/15 px-2 py-1.5 font-mono text-[10px] text-[#CBD5E1]"
                        >
                          No
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(webinar.id)}
                        className="rounded-lg border border-rose-500/25 bg-rose-500/10 p-1.5 text-rose-300 hover:bg-rose-500/20"
                        aria-label={`Delete ${webinar.title}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Full Webinar Editor Modal */}
      {editorOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-end bg-black/75 backdrop-blur-sm">
          <div className="flex h-full w-full max-w-4xl flex-col border-l border-[#D4AF37]/30 bg-[#06080D] shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/10 bg-[#0D121D] px-6 py-4">
              <div>
                <div className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#D4AF37]">
                  {editingId ? "Edit Webinar Session" : "Schedule Sponsored Webinar"}
                </div>
                <h3 className="text-base font-black text-[#F8FAFC]">
                  {form.title || "New Institutional Webinar Briefing"}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setEditorOpen(false)}
                className="rounded-lg border border-white/10 p-2 text-[#CBD5E1] hover:border-[#D4AF37]"
                aria-label="Close webinar editor"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveWebinar} className="flex-1 space-y-6 overflow-y-auto p-6">
              {/* Session Metadata */}
              <section className="space-y-4 rounded-xl border border-white/10 bg-[#0D121D] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#D4AF37]">
                    1. Session Schedule &amp; Syllabus
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[#D4AF37]/40 bg-[#D4AF37]/10 px-3 py-1 font-mono text-xs text-[#D4AF37]">
                      <input
                        type="checkbox"
                        checked={form.featured_on_home}
                        onChange={(e) => setForm((prev) => ({ ...prev, featured_on_home: e.target.checked }))}
                        className="accent-[#D4AF37]"
                      />
                      Feature on Homepage
                    </label>
                    <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[#38BDF8]/40 bg-[#38BDF8]/10 px-3 py-1 font-mono text-xs text-[#38BDF8]">
                      <input
                        type="checkbox"
                        checked={form.show_countdown}
                        onChange={(e) => setForm((prev) => ({ ...prev, show_countdown: e.target.checked }))}
                        className="accent-[#38BDF8]"
                      />
                      Live Countdown Timer
                    </label>
                    <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 font-mono text-xs text-emerald-300">
                      <input
                        type="checkbox"
                        checked={form.is_published}
                        onChange={(e) => setForm((prev) => ({ ...prev, is_published: e.target.checked }))}
                        className="accent-emerald-400"
                      />
                      Published Live
                    </label>
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <label className="mb-1 block font-mono text-[10px] uppercase text-[#CBD5E1]">
                      Title *
                    </label>
                    <input
                      required
                      type="text"
                      value={form.title}
                      onChange={(e) => {
                        const nextTitle = e.target.value;
                        setForm((prev) => ({
                          ...prev,
                          title: nextTitle,
                          slug: slugTouched ? prev.slug : slugify(nextTitle),
                        }));
                      }}
                      placeholder="Sunday Macro Desk: Fed Liquidity, XAUUSD & G10 Carry Flows"
                      className="w-full rounded-lg border border-white/10 bg-[#06080D] px-3 py-2 text-xs text-[#F8FAFC] focus:border-[#D4AF37] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-mono text-[10px] uppercase text-[#CBD5E1]">
                      URL Slug
                    </label>
                    <input
                      type="text"
                      value={form.slug}
                      onChange={(e) => {
                        setSlugTouched(true);
                        setForm((prev) => ({ ...prev, slug: slugify(e.target.value) }));
                      }}
                      className="w-full rounded-lg border border-white/10 bg-[#06080D] px-3 py-2 font-mono text-xs text-[#F8FAFC] focus:border-[#D4AF37] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-mono text-[10px] uppercase text-[#CBD5E1]">
                      Cadence
                    </label>
                    <select
                      value={form.cadence}
                      onChange={(e) =>
                        setForm((prev) => ({ ...prev, cadence: normalizeCadence(e.target.value) }))
                      }
                      className="w-full rounded-lg border border-white/10 bg-[#06080D] px-3 py-2 font-mono text-xs text-[#F8FAFC] focus:border-[#D4AF37] focus:outline-none"
                    >
                      <option value="weekend">weekend</option>
                      <option value="one_off">one_off</option>
                      <option value="recurring">recurring</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block font-mono text-[10px] uppercase text-[#CBD5E1]">
                      Scheduled Date / Time
                    </label>
                    <input
                      type="datetime-local"
                      value={form.scheduled_at}
                      onChange={(e) => setForm((prev) => ({ ...prev, scheduled_at: e.target.value }))}
                      className="w-full rounded-lg border border-white/10 bg-[#06080D] px-3 py-2 font-mono text-xs text-[#F8FAFC] focus:border-[#D4AF37] focus:outline-none"
                    />
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="mb-1 block font-mono text-[10px] uppercase text-[#CBD5E1]">
                        Duration (m)
                      </label>
                      <input
                        type="number"
                        min={15}
                        max={480}
                        value={form.duration_mins}
                        onChange={(e) =>
                          setForm((prev) => ({
                            ...prev,
                            duration_mins: Math.max(15, Number(e.target.value) || 60),
                          }))
                        }
                        className="w-full rounded-lg border border-white/10 bg-[#06080D] px-2.5 py-2 font-mono text-xs text-[#F8FAFC]"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block font-mono text-[10px] uppercase text-[#CBD5E1]">
                        Status
                      </label>
                      <select
                        value={form.status}
                        onChange={(e) =>
                          setForm((prev) => ({ ...prev, status: normalizeStatus(e.target.value) }))
                        }
                        className="w-full rounded-lg border border-white/10 bg-[#06080D] px-2 py-2 font-mono text-xs text-[#F8FAFC]"
                      >
                        <option value="upcoming">upcoming</option>
                        <option value="live">live</option>
                        <option value="past">past</option>
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block font-mono text-[10px] uppercase text-[#CBD5E1]">
                        Max Seats
                      </label>
                      <input
                        type="number"
                        min={10}
                        value={form.max_attendees}
                        onChange={(e) =>
                          setForm((prev) => ({
                            ...prev,
                            max_attendees: Math.max(10, Number(e.target.value) || 500),
                          }))
                        }
                        className="w-full rounded-lg border border-white/10 bg-[#06080D] px-2.5 py-2 font-mono text-xs text-[#F8FAFC]"
                      />
                    </div>
                  </div>
                  <div className="sm:col-span-2">
                    <label className="mb-1 block font-mono text-[10px] uppercase text-[#CBD5E1]">
                      Summary
                    </label>
                    <textarea
                      rows={2}
                      value={form.summary}
                      onChange={(e) => setForm((prev) => ({ ...prev, summary: e.target.value }))}
                      placeholder="Concise institutional session overview for Academy cards..."
                      className="w-full rounded-lg border border-white/10 bg-[#06080D] p-3 text-xs text-[#F8FAFC] focus:border-[#D4AF37] focus:outline-none"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="mb-1 block font-mono text-[10px] uppercase text-[#CBD5E1]">
                      Detailed Syllabus / About (Markdown)
                    </label>
                    <textarea
                      rows={5}
                      value={form.about_markdown}
                      onChange={(e) =>
                        setForm((prev) => ({ ...prev, about_markdown: e.target.value }))
                      }
                      className="w-full rounded-lg border border-white/10 bg-[#06080D] p-3 font-mono text-xs text-[#F8FAFC] focus:border-[#D4AF37] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-mono text-[10px] uppercase text-[#CBD5E1]">
                      Join Stream URL
                    </label>
                    <input
                      type="url"
                      value={form.streaming_url}
                      onChange={(e) =>
                        setForm((prev) => ({ ...prev, streaming_url: e.target.value }))
                      }
                      placeholder="https://zoom.us/j/... or https://youtube.com/live/..."
                      className="w-full rounded-lg border border-white/10 bg-[#06080D] px-3 py-2 font-mono text-xs text-[#F8FAFC]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-mono text-[10px] uppercase text-[#CBD5E1]">
                      Recording URL (Post-Session)
                    </label>
                    <input
                      type="url"
                      value={form.recording_url}
                      onChange={(e) =>
                        setForm((prev) => ({ ...prev, recording_url: e.target.value }))
                      }
                      placeholder="https://youtu.be/..."
                      className="w-full rounded-lg border border-white/10 bg-[#06080D] px-3 py-2 font-mono text-xs text-[#F8FAFC]"
                    />
                  </div>
                </div>
              </section>

              {/* Speaker Details + Media */}
              <section className="space-y-4 rounded-xl border border-white/10 bg-[#0D121D] p-4">
                <div className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#D4AF37]">
                  2. Speaker / Desk Host &amp; Media Vault
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block font-mono text-[10px] uppercase text-[#CBD5E1]">
                      Speaker / Desk Name
                    </label>
                    <input
                      type="text"
                      value={form.speaker_name}
                      onChange={(e) => setForm((prev) => ({ ...prev, speaker_name: e.target.value }))}
                      placeholder="IFXTrades Quantitative Research Desk"
                      className="w-full rounded-lg border border-white/10 bg-[#06080D] px-3 py-2 text-xs text-[#F8FAFC]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-mono text-[10px] uppercase text-[#CBD5E1]">
                      Speaker Role
                    </label>
                    <input
                      type="text"
                      value={form.speaker_role}
                      onChange={(e) => setForm((prev) => ({ ...prev, speaker_role: e.target.value }))}
                      placeholder="Institutional Macro & Execution Desk"
                      className="w-full rounded-lg border border-white/10 bg-[#06080D] px-3 py-2 text-xs text-[#F8FAFC]"
                    />
                  </div>
                </div>

                {/* Speaker Photo, Cover Image, Sponsor Banner */}
                <div className="grid gap-4 md:grid-cols-3">
                  {(
                    [
                      {
                        field: "speaker_profile_url" as const,
                        label: "Speaker Photo URL",
                        folder: "ifxtrades/webinars/speakers",
                        defaultQuery: "institutional trading desk conference",
                      },
                      {
                        field: "webinar_image_url" as const,
                        label: "Webinar Cover Image URL",
                        folder: "ifxtrades/webinars/covers",
                        defaultQuery: "financial markets trading terminal dark",
                      },
                      {
                        field: "sponsor_banner_url" as const,
                        label: "Sponsor Banner URL",
                        folder: "ifxtrades/webinars/banners",
                        defaultQuery: "global finance architecture dark",
                      },
                    ] as const
                  ).map((media) => (
                    <div
                      key={media.field}
                      className="space-y-2 rounded-lg border border-white/10 bg-[#06080D] p-3"
                    >
                      <label className="block font-mono text-[10px] uppercase text-[#CBD5E1]">
                        {media.label}
                      </label>
                      <input
                        type="text"
                        value={form[media.field]}
                        onChange={(e) =>
                          setForm((prev) => ({ ...prev, [media.field]: e.target.value }))
                        }
                        placeholder="https://... or /api/media/..."
                        className="w-full rounded-lg border border-white/10 bg-[#0D121D] px-2.5 py-1.5 font-mono text-[11px] text-[#F8FAFC]"
                      />
                      <div className="flex flex-wrap gap-1.5">
                        <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[#D4AF37]/40 bg-[#D4AF37]/10 px-2.5 py-1 font-mono text-[10px] font-bold text-[#D4AF37] hover:bg-[#D4AF37]/20">
                          {uploadingKey === media.field ? (
                            <Loader2 className="h-3 w-3 animate-spin" />
                          ) : (
                            <Upload className="h-3 w-3" />
                          )}
                          Upload Image
                          <input
                            type="file"
                            accept="image/*"
                            disabled={uploadingKey !== null}
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              e.target.value = "";
                              if (file) {
                                void uploadToCloudinary(file, media.folder, media.field, (url) =>
                                  setForm((prev) => ({ ...prev, [media.field]: url }))
                                );
                              }
                            }}
                            className="sr-only"
                          />
                        </label>
                        <button
                          type="button"
                          onClick={() => void searchUnsplash(media.field, media.defaultQuery)}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#38BDF8]/40 bg-[#38BDF8]/10 px-2.5 py-1 font-mono text-[10px] font-bold text-[#38BDF8] hover:bg-[#38BDF8]/20"
                        >
                          <Search className="h-3 w-3" />
                          Unsplash
                        </button>
                      </div>
                      {form[media.field] && (
                        <img
                          src={resolveApiUrl(form[media.field])}
                          alt={`${media.label} preview`}
                          className="aspect-video w-full rounded border border-white/10 object-cover"
                        />
                      )}
                    </div>
                  ))}
                </div>

                {/* Inline Unsplash Drawer */}
                {unsplashTarget && (
                  <div className="space-y-3 rounded-xl border border-[#38BDF8]/35 bg-[#06080D] p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="font-mono text-[11px] font-bold uppercase text-[#38BDF8]">
                        Unsplash Photo Selector &rarr; {unsplashTarget}
                      </div>
                      <button
                        type="button"
                        onClick={() => setUnsplashTarget(null)}
                        className="text-[#CBD5E1] hover:text-white"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={unsplashQuery}
                        onChange={(e) => setUnsplashQuery(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            void searchUnsplash(unsplashTarget);
                          }
                        }}
                        placeholder="Search stock markets, gold bullion, macro trading..."
                        className="flex-1 rounded-lg border border-white/10 bg-[#0D121D] px-3 py-1.5 font-mono text-xs text-[#F8FAFC]"
                      />
                      <button
                        type="button"
                        onClick={() => void searchUnsplash(unsplashTarget)}
                        className="inline-flex items-center gap-1 rounded-lg bg-[#38BDF8] px-3 py-1.5 font-mono text-xs font-bold text-[#06080D]"
                      >
                        <Search className="h-3.5 w-3.5" /> Search
                      </button>
                    </div>
                    {unsplashLoading ? (
                      <div className="py-6 text-center font-mono text-xs text-[#CBD5E1]">
                        <Loader2 className="mx-auto mb-1 h-4 w-4 animate-spin text-[#38BDF8]" />
                        Querying Unsplash CDN...
                      </div>
                    ) : (
                      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                        {unsplashPhotos.map((photo) => (
                          <button
                            key={photo.id}
                            type="button"
                            onClick={() => {
                              setForm((prev) => ({ ...prev, [unsplashTarget]: photo.url }));
                              setUnsplashTarget(null);
                            }}
                            className="group overflow-hidden rounded-lg border border-white/10 bg-[#0D121D] text-left hover:border-[#D4AF37]"
                          >
                            <img
                              src={photo.thumbUrl}
                              alt={photo.alt}
                              className="aspect-video w-full object-cover transition-transform group-hover:scale-105"
                            />
                            <div className="truncate px-2 py-1 font-mono text-[9px] text-[#CBD5E1]">
                              {photo.photographer}
                            </div>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </section>

              {/* Multi-Sponsor Assignment */}
              <section className="space-y-4 rounded-xl border border-[#D4AF37]/25 bg-[#0D121D] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-wider text-[#D4AF37]">
                    <ImagePlus className="h-3.5 w-3.5" />
                    3. Multi-Sponsor Co-Hosting ({form.sponsors.length})
                  </div>
                  <button
                    type="button"
                    onClick={addEmptySponsorRow}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#D4AF37]/40 bg-[#D4AF37]/10 px-2.5 py-1 font-mono text-[10px] font-bold text-[#D4AF37] hover:bg-[#D4AF37]/20"
                  >
                    <Plus className="h-3 w-3" /> Add Sponsor Slot
                  </button>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block font-mono text-[10px] uppercase text-[#CBD5E1]">
                      Primary Sponsor Brand Name
                    </label>
                    <input
                      type="text"
                      value={form.sponsor_brand_name}
                      onChange={(e) =>
                        setForm((prev) => ({ ...prev, sponsor_brand_name: e.target.value }))
                      }
                      placeholder="e.g. Vantage Markets"
                      className="w-full rounded-lg border border-white/10 bg-[#06080D] px-3 py-2 text-xs text-[#F8FAFC]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-mono text-[10px] uppercase text-[#CBD5E1]">
                      Quick Comma Tag Builder
                    </label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={sponsorTagsInput}
                        onChange={(e) => setSponsorTagsInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            addSponsorTagsFromComma();
                          }
                        }}
                        placeholder="Vantage, Pepperstone, IC Markets"
                        className="flex-1 rounded-lg border border-white/10 bg-[#06080D] px-3 py-2 font-mono text-xs text-[#F8FAFC]"
                      />
                      <button
                        type="button"
                        onClick={addSponsorTagsFromComma}
                        className="rounded-lg bg-[#D4AF37] px-3 py-2 font-mono text-xs font-bold text-[#06080D]"
                      >
                        Add Tags
                      </button>
                    </div>
                  </div>
                </div>

                <div className="space-y-2.5">
                  {form.sponsors.map((sp, index) => (
                    <div
                      key={index}
                      className="grid items-center gap-2 rounded-lg border border-white/10 bg-[#06080D] p-3 sm:grid-cols-12"
                    >
                      <input
                        type="text"
                        value={sp.name}
                        onChange={(e) => updateSponsorRow(index, { name: e.target.value })}
                        placeholder="Broker Brand Name"
                        className="sm:col-span-3 rounded border border-white/10 bg-[#0D121D] px-2.5 py-1.5 text-xs text-[#F8FAFC]"
                      />
                      <input
                        type="text"
                        value={sp.ctaUrl}
                        onChange={(e) => updateSponsorRow(index, { ctaUrl: e.target.value })}
                        placeholder="CTA URL (/go/partner)"
                        className="sm:col-span-3 rounded border border-white/10 bg-[#0D121D] px-2.5 py-1.5 font-mono text-xs text-[#F8FAFC]"
                      />
                      <div className="sm:col-span-5 flex items-center gap-2">
                        <input
                          type="text"
                          value={sp.logoUrl}
                          onChange={(e) => updateSponsorRow(index, { logoUrl: e.target.value })}
                          placeholder="Logo URL (or click Upload)"
                          className="flex-1 rounded border border-white/10 bg-[#0D121D] px-2.5 py-1.5 font-mono text-xs text-[#F8FAFC]"
                        />
                        <label className="inline-flex cursor-pointer items-center gap-1 rounded border border-[#D4AF37]/40 bg-[#D4AF37]/10 px-2 py-1.5 font-mono text-[10px] font-bold text-[#D4AF37]">
                          {uploadingKey === `sponsor_${index}` ? (
                            <Loader2 className="h-3 w-3 animate-spin" />
                          ) : (
                            <Upload className="h-3 w-3" />
                          )}
                          Upload
                          <input
                            type="file"
                            accept="image/*"
                            disabled={uploadingKey !== null}
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              e.target.value = "";
                              if (file) {
                                void uploadToCloudinary(
                                  file,
                                  "ifxtrades/webinars/sponsors",
                                  `sponsor_${index}`,
                                  (url) => updateSponsorRow(index, { logoUrl: url })
                                );
                              }
                            }}
                            className="sr-only"
                          />
                        </label>
                      </div>
                      <div className="sm:col-span-1 flex justify-end">
                        <button
                          type="button"
                          onClick={() => removeSponsorRow(index)}
                          className="rounded border border-rose-500/25 p-1.5 text-rose-300 hover:bg-rose-500/15"
                          aria-label="Remove sponsor"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              {/* 4. Co-Hosts, Custom CTA & Q&A Controls */}
              <section className="space-y-4 rounded-xl border border-white/10 bg-[#0D121D] p-4">
                <div className="font-mono text-xs font-bold uppercase tracking-wider text-[#38BDF8]">
                  4. Co-Hosts, Custom CTA &amp; Session Q&amp;A
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block font-mono text-[11px] uppercase text-[#CBD5E1]">
                      Custom Sidebar CTA Label
                    </label>
                    <input
                      type="text"
                      value={form.cta_label}
                      onChange={(e) => setForm((p) => ({ ...p, cta_label: e.target.value }))}
                      placeholder="Open ECN Account / Download Brief"
                      className="w-full rounded-lg border border-white/15 bg-[#06080D] px-3 py-2 text-xs text-[#F8FAFC] outline-none focus:border-[#D4AF37]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-mono text-[11px] uppercase text-[#CBD5E1]">
                      Custom Sidebar CTA URL
                    </label>
                    <input
                      type="text"
                      value={form.cta_url}
                      onChange={(e) => setForm((p) => ({ ...p, cta_url: e.target.value }))}
                      placeholder="https://... or /partners"
                      className="w-full rounded-lg border border-white/15 bg-[#06080D] px-3 py-2 font-mono text-xs text-[#F8FAFC] outline-none focus:border-[#D4AF37]"
                    />
                  </div>
                </div>

                <div className="space-y-2 border-t border-white/10 pt-3">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[11px] uppercase text-[#CBD5E1]">
                      Session Co-Hosts ({form.co_hosts.length})
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setForm((p) => ({ ...p, co_hosts: [...p.co_hosts, { name: "", role: "" }] }))
                      }
                      className="inline-flex items-center gap-1 rounded border border-[#D4AF37]/40 bg-[#D4AF37]/10 px-2.5 py-1 font-mono text-[10px] font-semibold text-[#D4AF37] hover:bg-[#D4AF37]/20"
                    >
                      <Plus className="h-3 w-3" /> Add Co-Host
                    </button>
                  </div>
                  {form.co_hosts.map((host, idx) => (
                    <div key={idx} className="grid items-center gap-2 sm:grid-cols-12">
                      <input
                        type="text"
                        value={host.name}
                        onChange={(e) =>
                          setForm((p) => ({
                            ...p,
                            co_hosts: p.co_hosts.map((row, i) =>
                              i === idx ? { ...row, name: e.target.value } : row
                            ),
                          }))
                        }
                        placeholder="Co-Host Name / Desk"
                        className="sm:col-span-5 rounded border border-white/15 bg-[#06080D] px-2.5 py-1.5 text-xs text-[#F8FAFC]"
                      />
                      <input
                        type="text"
                        value={host.role}
                        onChange={(e) =>
                          setForm((p) => ({
                            ...p,
                            co_hosts: p.co_hosts.map((row, i) =>
                              i === idx ? { ...row, role: e.target.value } : row
                            ),
                          }))
                        }
                        placeholder="Role (e.g. Execution Risk Lead)"
                        className="sm:col-span-6 rounded border border-white/15 bg-[#06080D] px-2.5 py-1.5 text-xs text-[#F8FAFC]"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setForm((p) => ({
                            ...p,
                            co_hosts: p.co_hosts.filter((_, i) => i !== idx),
                          }))
                        }
                        className="sm:col-span-1 flex justify-center rounded border border-rose-500/25 p-1.5 text-rose-300 hover:bg-rose-500/15"
                        aria-label="Remove co-host"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>

                <div className="space-y-2 border-t border-white/10 pt-3">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[11px] uppercase text-[#CBD5E1]">
                      Pre-Published Q&amp;A Items ({form.q_and_a.length})
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setForm((p) => ({ ...p, q_and_a: [...p.q_and_a, { question: "", answer: "" }] }))
                      }
                      className="inline-flex items-center gap-1 rounded border border-[#D4AF37]/40 bg-[#D4AF37]/10 px-2.5 py-1 font-mono text-[10px] font-semibold text-[#D4AF37] hover:bg-[#D4AF37]/20"
                    >
                      <Plus className="h-3 w-3" /> Add Q&amp;A
                    </button>
                  </div>
                  {form.q_and_a.map((qa, idx) => (
                    <div key={idx} className="space-y-2 rounded-lg border border-white/10 bg-[#06080D] p-3">
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={qa.question}
                          onChange={(e) =>
                            setForm((p) => ({
                              ...p,
                              q_and_a: p.q_and_a.map((row, i) =>
                                i === idx ? { ...row, question: e.target.value } : row
                              ),
                            }))
                          }
                          placeholder="Participant question..."
                          className="flex-1 rounded border border-white/15 bg-[#0D121D] px-2.5 py-1.5 text-xs text-[#F8FAFC]"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setForm((p) => ({
                              ...p,
                              q_and_a: p.q_and_a.filter((_, i) => i !== idx),
                            }))
                          }
                          className="rounded border border-rose-500/25 p-1.5 text-rose-300 hover:bg-rose-500/15"
                          aria-label="Remove Q&A item"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <textarea
                        rows={2}
                        value={qa.answer}
                        onChange={(e) =>
                          setForm((p) => ({
                            ...p,
                            q_and_a: p.q_and_a.map((row, i) =>
                              i === idx ? { ...row, answer: e.target.value } : row
                            ),
                          }))
                        }
                        placeholder="Desk answer..."
                        className="w-full rounded border border-white/15 bg-[#0D121D] px-2.5 py-1.5 text-xs text-[#CBD5E1]"
                      />
                    </div>
                  ))}
                </div>
              </section>

              <div className="sticky bottom-0 flex items-center justify-end gap-3 border-t border-white/10 bg-[#06080D]/95 pt-4">
                <button
                  type="button"
                  onClick={() => setEditorOpen(false)}
                  className="rounded-xl border border-white/15 px-4 py-2.5 font-mono text-xs font-semibold text-[#CBD5E1]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#D4AF37] px-5 py-2.5 font-mono text-xs font-black uppercase tracking-wider text-[#06080D] hover:bg-[#E5C665] disabled:opacity-50"
                >
                  {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
                  {editingId ? "Save Webinar Changes" : "Publish Webinar"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Registrants & 1-Click Bulk Emailer Modal */}
      {registrantWebinar && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
          <div className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-[#D4AF37]/30 bg-[#06080D] shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/10 bg-[#0D121D] px-6 py-4">
              <div>
                <div className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#38BDF8]">
                  Attendee Roster &amp; 1-Click Reminder Dispatcher
                </div>
                <h3 className="text-base font-black text-[#F8FAFC]">{registrantWebinar.title}</h3>
              </div>
              <button
                type="button"
                onClick={() => setRegistrantWebinar(null)}
                className="rounded-lg border border-white/10 p-2 text-[#CBD5E1] hover:border-[#D4AF37]"
                aria-label="Close registrants modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid flex-1 gap-6 overflow-y-auto p-6 lg:grid-cols-12">
              {/* Left: Registrants Table */}
              <div className="space-y-3 lg:col-span-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="font-mono text-xs font-bold text-[#F8FAFC]">
                    Registered Attendees ({registrants.length} / {registrantWebinar.max_attendees})
                  </div>
                  <button
                    type="button"
                    disabled={registrants.length === 0}
                    onClick={handleExportRegistrantsCsv}
                    className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-[#0D121D] px-2.5 py-1 font-mono text-[10px] text-[#CBD5E1] hover:border-[#D4AF37] disabled:opacity-40"
                  >
                    <Download className="h-3 w-3" /> Export CSV
                  </button>
                </div>

                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#CBD5E1]/50" />
                  <input
                    type="text"
                    value={registrantSearch}
                    onChange={(e) => setRegistrantSearch(e.target.value)}
                    placeholder="Filter registrants by email, name, or segment..."
                    className="w-full rounded-lg border border-white/10 bg-[#0D121D] py-2 pl-9 pr-3 font-mono text-xs text-[#F8FAFC]"
                  />
                </div>

                <div className="max-h-[380px] overflow-auto rounded-xl border border-white/10 bg-[#0D121D]">
                  {registrantsLoading ? (
                    <div className="py-12 text-center font-mono text-xs text-[#CBD5E1]">
                      <Loader2 className="mx-auto mb-2 h-4 w-4 animate-spin text-[#38BDF8]" />
                      Loading attendees...
                    </div>
                  ) : filteredRegistrants.length === 0 ? (
                    <div className="py-12 text-center font-mono text-xs text-[#CBD5E1]/70">
                      No registrants recorded yet for this webinar.
                    </div>
                  ) : (
                    <table className="w-full text-left font-mono text-[11px]">
                      <thead>
                        <tr className="border-b border-white/10 bg-[#06080D] text-[10px] uppercase text-[#CBD5E1]/70">
                          <th className="px-3 py-2.5">Attendee</th>
                          <th className="px-3 py-2.5">Segment</th>
                          <th className="px-3 py-2.5">Joined</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/[0.06]">
                        {filteredRegistrants.map((reg) => (
                          <tr key={reg.id}>
                            <td className="px-3 py-2.5">
                              <div className="font-sans text-xs font-semibold text-[#F8FAFC]">
                                {reg.name}
                              </div>
                              <div className="text-[10px] text-[#38BDF8]">{reg.email}</div>
                            </td>
                            <td className="px-3 py-2.5">
                              <span className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] uppercase text-[#CBD5E1]">
                                {reg.segment}
                              </span>
                            </td>
                            <td className="px-3 py-2.5 text-[10px] text-[#CBD5E1]/70">
                              {reg.joined_at ? reg.joined_at.slice(0, 10) : " - "}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              </div>

              {/* Right: Send Update / Reminder Form */}
              <div className="space-y-4 rounded-xl border border-[#D4AF37]/25 bg-[#0D121D] p-5 lg:col-span-6">
                <div className="flex items-center gap-2 font-mono text-xs font-bold uppercase tracking-wider text-[#D4AF37]">
                  <Send className="h-3.5 w-3.5" />
                  Send Update / Reminder to All Registrants
                </div>

                <form onSubmit={handleSendBulkNotification} className="space-y-3">
                  <div>
                    <label className="mb-1 block font-mono text-[10px] uppercase text-[#CBD5E1]">
                      Email Subject *
                    </label>
                    <input
                      required
                      type="text"
                      value={emailSubject}
                      onChange={(e) => setEmailSubject(e.target.value)}
                      className="w-full rounded-lg border border-white/10 bg-[#06080D] px-3 py-2 text-xs text-[#F8FAFC]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-mono text-[10px] uppercase text-[#CBD5E1]">
                      Headline *
                    </label>
                    <input
                      required
                      type="text"
                      value={emailHeadline}
                      onChange={(e) => setEmailHeadline(e.target.value)}
                      className="w-full rounded-lg border border-white/10 bg-[#06080D] px-3 py-2 text-xs text-[#F8FAFC]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-mono text-[10px] uppercase text-[#CBD5E1]">
                      Message Body *
                    </label>
                    <textarea
                      required
                      rows={4}
                      value={emailMessage}
                      onChange={(e) => setEmailMessage(e.target.value)}
                      className="w-full rounded-lg border border-white/10 bg-[#06080D] p-3 text-xs text-[#F8FAFC]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-mono text-[10px] uppercase text-[#CBD5E1]">
                      Join / CTA Link
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        type="url"
                        value={emailCtaLink}
                        onChange={(e) => setEmailCtaLink(e.target.value)}
                        className="flex-1 rounded-lg border border-white/10 bg-[#06080D] px-3 py-2 font-mono text-xs text-[#F8FAFC]"
                      />
                      {emailCtaLink && (
                        <a
                          href={emailCtaLink}
                          target="_blank"
                          rel="noreferrer"
                          className="rounded-lg border border-white/10 bg-[#06080D] p-2 text-[#CBD5E1] hover:text-[#D4AF37]"
                          title="Verify CTA Link"
                        >
                          <ExternalLink className="h-4 w-4" />
                        </a>
                      )}
                    </div>
                  </div>
                  <button
                    type="submit"
                    disabled={sendingEmail}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#D4AF37] px-4 py-2.5 font-mono text-xs font-black uppercase tracking-wider text-[#06080D] hover:bg-[#E5C665] disabled:opacity-50"
                  >
                    {sendingEmail ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Send className="h-4 w-4" />
                    )}
                    {sendingEmail
                      ? "Dispatching Reminder..."
                      : `Notify ${registrants.length} Registrants`}
                  </button>
                </form>

                {notifyResult && (
                  <div className="space-y-3 rounded-xl border border-emerald-500/30 bg-[#06080D] p-4 font-mono text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-bold text-emerald-400">
                        {notifyResult.previewMode
                          ? "Preview Mode (Ready for Manual BCC)"
                          : `Delivered: ${notifyResult.sentCount} / ${notifyResult.totalRegistrants}`}
                      </span>
                      <span className="rounded bg-white/10 px-2 py-0.5 text-[10px] text-[#38BDF8]">
                        {notifyResult.provider}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#CBD5E1]">{notifyResult.message}</p>
                    {notifyResult.bccList && (
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-[10px] uppercase text-[#D4AF37]">
                          <span>Copy-Paste BCC List</span>
                          <button
                            type="button"
                            onClick={() => void handleCopyBcc(notifyResult.bccList)}
                            className="inline-flex items-center gap-1 rounded border border-[#D4AF37]/40 px-2 py-0.5 text-[10px] text-[#D4AF37]"
                          >
                            {copiedBcc ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                            {copiedBcc ? "Copied" : "Copy BCC"}
                          </button>
                        </div>
                        <textarea
                          readOnly
                          rows={3}
                          value={notifyResult.bccList}
                          className="w-full rounded-lg border border-white/10 bg-[#0D121D] p-2 font-mono text-[11px] text-[#CBD5E1] select-all"
                        />
                      </div>
                    )}
                  </div>
                )}

                {!notifyResult && bccString && (
                  <div className="flex items-center justify-between rounded-lg border border-white/10 bg-[#06080D] px-3 py-2 font-mono text-[10px] text-[#CBD5E1]">
                    <span>Need manual email fallback? Copy all {registrants.length} BCC addresses.</span>
                    <button
                      type="button"
                      onClick={() => void handleCopyBcc(bccString)}
                      className="inline-flex items-center gap-1 text-[#D4AF37] hover:underline"
                    >
                      {copiedBcc ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                      {copiedBcc ? "Copied" : "Copy BCC"}
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
