import React, { useCallback, useEffect, useMemo, useState } from "react";
import { getAdminAuthHeaders } from "../../lib/adminAuth";
import {
  BarChart3,
  Check,
  CheckCircle2,
  DollarSign,
  Eye,
  ImagePlus,
  Layers,
  Loader2,
  MousePointerClick,
  Pause,
  Pencil,
  Play,
  Plus,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Trash2,
  TrendingUp,
  Upload,
  X,
} from "lucide-react";

type DealPackage = | "Headline Sponsor" | "Category Exclusive" | "Native In-Feed" | "Sidebar Rail" | "Webinar Co-Host" | "Sticky Ticker Bar";

type DealStatus = "active" | "paused" | "ended";

type PlacementKey = | "top_liquidity_bar" | "news_feed_inline" | "news_sidebar_rail" | "news_article_inline" | "blog_inline_sponsor" | "blog_sidebar_sponsor" | "webinar_sponsor_banner" | "journal_sidebar_card" | "calendar_banner" | "verified_brokers_directory";

type AssetCategoryKey = | "all" | "gold" | "forex" | "crypto" | "commodities" | "central_banks" | "algo";

interface SponsorAdDeal {
  id: string;
  brand_name: string;
  sponsor_slug: string;
  deal_package: DealPackage;
  status: DealStatus;
  priority_weight: number;
  monthly_value_usd: number;
  starts_at: string;
  ends_at: string;
  placements: PlacementKey[];
  target_categories: AssetCategoryKey[];
  badge_text: string;
  headline: string;
  offer_copy: string;
  cta_label: string;
  cta_url: string;
  utm_campaign: string;
  regulator_tag: string;
  spread_benchmark: string;
  logo_url: string;
  banner_desktop_url: string;
  banner_mobile_url: string;
  impressions?: number;
  clicks?: number;
  conversions?: number;
  updated_at?: string;
}

interface TelemetryCampaignRow {
  sponsor_slug: string;
  placement: string;
  impressions: number;
  clicks: number;
  conversions: number;
  ctr_pct: number;
}

interface TelemetrySummaryData {
  totals: {
    impressions: number;
    clicks: number;
    conversions: number;
    ctr_pct: number;
  };
  campaigns: TelemetryCampaignRow[];
  offload_active: boolean;
}

interface DealFormState {
  brand_name: string;
  sponsor_slug: string;
  deal_package: DealPackage;
  status: DealStatus;
  priority_weight: number;
  monthly_value_usd: number;
  starts_at: string;
  ends_at: string;
  placements: PlacementKey[];
  target_categories: AssetCategoryKey[];
  badge_text: string;
  headline: string;
  offer_copy: string;
  cta_label: string;
  cta_url: string;
  utm_campaign: string;
  regulator_tag: string;
  spread_benchmark: string;
  logo_url: string;
  banner_desktop_url: string;
  banner_mobile_url: string;
}

const DEAL_PACKAGES: readonly DealPackage[] = [
  "Headline Sponsor",
  "Category Exclusive",
  "Native In-Feed",
  "Sidebar Rail",
  "Webinar Co-Host",
  "Sticky Ticker Bar",
];

const PLACEMENT_OPTIONS: ReadonlyArray<{ key: PlacementKey; label: string; zone: string; spec: string }> = [
  { key: "top_liquidity_bar", label: "Top Liquidity Bar", zone: "Global Header", spec: "36px full-width slim strip" },
  { key: "news_feed_inline", label: "News Feed Inline", zone: "Market Intelligence", spec: "16:4 leaderboard" },
  { key: "news_sidebar_rail", label: "News Sidebar Rail", zone: "Market Intelligence", spec: "300×250 right rail" },
  { key: "news_article_inline", label: "News Article Inline", zone: "Article Detail", spec: "Inline briefing card" },
  { key: "blog_inline_sponsor", label: "Blog Inline Sponsor", zone: "Research & Community", spec: "16:4 horizontal strip" },
  { key: "blog_sidebar_sponsor", label: "Blog Sidebar Sponsor", zone: "Research", spec: "300×250 card" },
  { key: "webinar_sponsor_banner", label: "Webinar Sponsor Banner", zone: "Webinars", spec: "Full-width banner" },
  { key: "journal_sidebar_card", label: "Journal Sidebar Card", zone: "Tradebook", spec: "Compact desk card" },
  { key: "calendar_banner", label: "Calendar Banner", zone: "Macro Calendar", spec: "Header/footer strip" },
  { key: "verified_brokers_directory", label: "Verified Brokers Directory", zone: "Partners", spec: "Directory feature" },
];

const ASSET_CATEGORY_OPTIONS: ReadonlyArray<{ key: AssetCategoryKey; label: string }> = [
  { key: "all", label: "All Markets" },
  { key: "gold", label: "Gold (XAU)" },
  { key: "forex", label: "FX Majors" },
  { key: "crypto", label: "Digital Assets" },
  { key: "commodities", label: "Commodities" },
  { key: "central_banks", label: "Central Banks" },
  { key: "algo", label: "Algo & API" },
];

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

function readStringArray(obj: Record<string, unknown>, ...keys: string[]): string[] {
  for (const key of keys) {
    const val = obj[key];
    if (Array.isArray(val)) {
      return val.filter((item): item is string => typeof item === "string" && item.trim().length > 0);
    }
    if (typeof val === "string" && val.trim().startsWith("[")) {
      try {
        const parsed: unknown = JSON.parse(val);
        if (Array.isArray(parsed)) {
          return parsed.filter((item): item is string => typeof item === "string" && item.trim().length > 0);
        }
      } catch {
        // Ignore malformed JSON
      }
    } else if (typeof val === "string" && val.trim().length > 0) {
      return val
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
    }
  }
  return [];
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function normalizeDateInput(value: string): string {
  if (!value) return "";
  return value.slice(0, 10);
}

function isDealPackage(value: string): value is DealPackage {
  return (DEAL_PACKAGES as readonly string[]).includes(value);
}

function isDealStatus(value: string): value is DealStatus {
  return value === "active" || value === "paused" || value === "ended";
}

function isPlacementKey(value: string): value is PlacementKey {
  return PLACEMENT_OPTIONS.some((p) => p.key === value);
}

function isAssetCategoryKey(value: string): value is AssetCategoryKey {
  return ASSET_CATEGORY_OPTIONS.some((c) => c.key === value);
}

function normalizeDeal(raw: unknown): SponsorAdDeal | null {
  if (!isRecord(raw)) return null;
  const id = readString(raw, "id");
  const brandName = readString(raw, "brand_name", "brandName", "company_name", "companyName");
  if (!id && !brandName) return null;

  const pkgRaw = readString(raw, "deal_package", "dealPackage");
  const statusRaw = readString(raw, "status").toLowerCase();
  const placementsRaw = readStringArray(raw, "placements", "placement_scopes").filter(isPlacementKey);
  const categoriesRaw = readStringArray(raw, "target_categories", "targetCategories").filter(isAssetCategoryKey);

  return {
    id: id || `deal_${slugify(brandName)}`,
    brand_name: brandName || "Sponsor Partner",
    sponsor_slug: readString(raw, "sponsor_slug", "sponsorSlug") || slugify(brandName || id),
    deal_package: isDealPackage(pkgRaw) ? pkgRaw : "Headline Sponsor",
    status: isDealStatus(statusRaw) ? statusRaw : "paused",
    priority_weight: Math.min(100, Math.max(1, readNumber(raw, 50, "priority_weight", "priorityWeight"))),
    monthly_value_usd: Math.max(0, readNumber(raw, 0, "monthly_value_usd", "monthlyValueUsd")),
    starts_at: normalizeDateInput(readString(raw, "starts_at", "startsAt")),
    ends_at: normalizeDateInput(readString(raw, "ends_at", "endsAt")),
    placements: placementsRaw.length > 0 ? placementsRaw : ["top_liquidity_bar"],
    target_categories: categoriesRaw.length > 0 ? categoriesRaw : ["all"],
    badge_text: readString(raw, "badge_text", "badgeText") || "SPONSORED PARTNER",
    headline: readString(raw, "headline"),
    offer_copy: readString(raw, "offer_copy", "offerCopy"),
    cta_label: readString(raw, "cta_label", "ctaLabel") || "Review Partner",
    cta_url: readString(raw, "cta_url", "ctaUrl") || "/brokers",
    utm_campaign: readString(raw, "utm_campaign", "utmCampaign"),
    regulator_tag: readString(raw, "regulator_tag", "regulatorTag"),
    spread_benchmark: readString(raw, "spread_benchmark", "spreadBenchmark"),
    logo_url: readString(raw, "logo_url", "logoUrl"),
    banner_desktop_url: readString(raw, "banner_desktop_url", "bannerDesktopUrl"),
    banner_mobile_url: readString(raw, "banner_mobile_url", "bannerMobileUrl"),
    impressions: readNumber(raw, 0, "impressions"),
    clicks: readNumber(raw, 0, "clicks"),
    conversions: readNumber(raw, 0, "conversions"),
    updated_at: readString(raw, "updated_at", "updatedAt"),
  };
}

function parseDealsPayload(json: unknown): SponsorAdDeal[] {
  if (!isRecord(json)) return [];
  const data = json.data;
  let items: unknown[] = [];
  if (Array.isArray(data)) {
    items = data;
  } else if (isRecord(data)) {
    if (Array.isArray(data.deals)) items = data.deals;
    else if (Array.isArray(data.items)) items = data.items;
    else if (Array.isArray(data.rows)) items = data.rows;
  }
  return items.map(normalizeDeal).filter((item): item is SponsorAdDeal => item !== null);
}

function parseTelemetryPayload(json: unknown): TelemetrySummaryData {
  const empty: TelemetrySummaryData = {
    totals: { impressions: 0, clicks: 0, conversions: 0, ctr_pct: 0 },
    campaigns: [],
    offload_active: false,
  };
  if (!isRecord(json) || !isRecord(json.data)) return empty;
  const data = json.data;
  const totalsRaw = isRecord(data.totals) ? data.totals : {};
  const campaignsRaw = Array.isArray(data.campaigns) ? data.campaigns : [];

  const campaigns: TelemetryCampaignRow[] = [];
  for (const row of campaignsRaw) {
    if (!isRecord(row)) continue;
    campaigns.push({
      sponsor_slug: readString(row, "sponsor_slug", "sponsorSlug"),
      placement: readString(row, "placement"),
      impressions: readNumber(row, 0, "impressions"),
      clicks: readNumber(row, 0, "clicks"),
      conversions: readNumber(row, 0, "conversions"),
      ctr_pct: readNumber(row, 0, "ctr_pct", "ctrPct"),
    });
  }

  return {
    totals: {
      impressions: readNumber(totalsRaw, 0, "impressions"),
      clicks: readNumber(totalsRaw, 0, "clicks"),
      conversions: readNumber(totalsRaw, 0, "conversions"),
      ctr_pct: readNumber(totalsRaw, 0, "ctr_pct", "ctrPct"),
    },
    campaigns,
    offload_active: Boolean(data.offload_active),
  };
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        resolve(reader.result);
      } else {
        reject(new Error("Failed to encode image file."));
      }
    };
    reader.onerror = () => reject(new Error("Unable to read selected file."));
    reader.readAsDataURL(file);
  });
}

function createEmptyForm(): DealFormState {
  const today = new Date().toISOString().slice(0, 10);
  const nextMonth = new Date(Date.now() + 30 * 86_400_000).toISOString().slice(0, 10);
  return {
    brand_name: "",
    sponsor_slug: "",
    deal_package: "Headline Sponsor",
    status: "active",
    priority_weight: 80,
    monthly_value_usd: 2500,
    starts_at: today,
    ends_at: nextMonth,
    placements: ["top_liquidity_bar"],
    target_categories: ["all"],
    badge_text: "VERIFIED LIQUIDITY PARTNER",
    headline: "",
    offer_copy: "",
    cta_label: "Inspect Partner Specs",
    cta_url: "/brokers",
    utm_campaign: "",
    regulator_tag: "ASIC | FCA",
    spread_benchmark: "0.08 pip EURUSD Avg",
    logo_url: "",
    banner_desktop_url: "",
    banner_mobile_url: "",
  };
}

function dealToForm(deal: SponsorAdDeal): DealFormState {
  return {
    brand_name: deal.brand_name,
    sponsor_slug: deal.sponsor_slug,
    deal_package: deal.deal_package,
    status: deal.status,
    priority_weight: deal.priority_weight,
    monthly_value_usd: deal.monthly_value_usd,
    starts_at: deal.starts_at,
    ends_at: deal.ends_at,
    placements: [...deal.placements],
    target_categories: [...deal.target_categories],
    badge_text: deal.badge_text,
    headline: deal.headline,
    offer_copy: deal.offer_copy,
    cta_label: deal.cta_label,
    cta_url: deal.cta_url,
    utm_campaign: deal.utm_campaign,
    regulator_tag: deal.regulator_tag,
    spread_benchmark: deal.spread_benchmark,
    logo_url: deal.logo_url,
    banner_desktop_url: deal.banner_desktop_url,
    banner_mobile_url: deal.banner_mobile_url,
  };
}

export const SponsorAdDealsManager: React.FC = () => {
  const [deals, setDeals] = useState<SponsorAdDeal[]>([]);
  const [telemetry, setTelemetry] = useState<TelemetrySummaryData>({
    totals: { impressions: 0, clicks: 0, conversions: 0, ctr_pct: 0 },
    campaigns: [],
    offload_active: false,
  });
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<{ kind: "success" | "error"; message: string } | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | DealStatus>("all");

  // Modal / Drawer State
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingDealId, setEditingDealId] = useState<string | null>(null);
  const [slugTouched, setSlugTouched] = useState(false);
  const [form, setForm] = useState<DealFormState>(createEmptyForm);
  const [saving, setSaving] = useState(false);
  const [uploadingField, setUploadingField] = useState<"logo_url" | "banner_desktop_url" | "banner_mobile_url" | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [dealsRes, telRes] = await Promise.all([
        fetch("/api/admin/ops/sponsor-deals", { headers: adminHeaders() }),
        fetch("/api/ads/telemetry/summary", { headers: adminHeaders() }),
      ]);

      const dealsJson: unknown = await dealsRes.json().catch(() => ({}));
      const telJson: unknown = await telRes.json().catch(() => ({}));

      if (dealsRes.ok) {
        setDeals(parseDealsPayload(dealsJson));
      } else if (isRecord(dealsJson)) {
        setFeedback({
          kind: "error",
          message: readString(dealsJson, "error", "message") || "Failed loading sponsor deals.",
        });
      }

      if (telRes.ok) {
        setTelemetry(parseTelemetryPayload(telJson));
      }
    } catch (err: unknown) {
      setFeedback({
        kind: "error",
        message: err instanceof Error ? err.message : "Network error loading sponsor deals.",
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const dealMetricsMap = useMemo(() => {
    const map = new Map<string, { impressions: number; clicks: number; conversions: number; ctrPct: number; cplUsd: number | null }>();
    for (const deal of deals) {
      const matchKeys = new Set(
        [deal.sponsor_slug, deal.utm_campaign, deal.id, slugify(deal.brand_name)]
          .map((k) => k.trim().toLowerCase())
          .filter(Boolean)
      );

      let impressions = 0;
      let clicks = 0;
      let conversions = 0;

      for (const camp of telemetry.campaigns) {
        const slug = camp.sponsor_slug.trim().toLowerCase();
        if (matchKeys.has(slug)) {
          impressions += camp.impressions;
          clicks += camp.clicks;
          conversions += camp.conversions;
        }
      }

      const finalImpressions = Math.max(impressions, deal.impressions ?? 0);
      const finalClicks = Math.max(clicks, deal.clicks ?? 0);
      const finalConversions = Math.max(conversions, deal.conversions ?? 0);
      const ctrPct = finalImpressions > 0 ? Number(((finalClicks / finalImpressions) * 100).toFixed(2)) : 0;
      const cplUsd =
        deal.monthly_value_usd > 0 && finalConversions > 0
          ? Number((deal.monthly_value_usd / finalConversions).toFixed(2))
          : deal.monthly_value_usd > 0 && finalClicks > 0
            ? Number((deal.monthly_value_usd / finalClicks).toFixed(2))
            : null;

      map.set(deal.id, {
        impressions: finalImpressions,
        clicks: finalClicks,
        conversions: finalConversions,
        ctrPct,
        cplUsd,
      });
    }
    return map;
  }, [deals, telemetry.campaigns]);

  const kpis = useMemo(() => {
    const activeDeals = deals.filter((d) => d.status === "active");
    const activePipelineUsd = activeDeals.reduce((sum, d) => sum + d.monthly_value_usd, 0);
    const totalImpressions = telemetry.totals.impressions;
    const totalClicks = telemetry.totals.clicks;
    const totalConversions = telemetry.totals.conversions;
    const blendedCtr =
      telemetry.totals.ctr_pct > 0
        ? telemetry.totals.ctr_pct
        : totalImpressions > 0
          ? Number(((totalClicks / totalImpressions) * 100).toFixed(2))
          : 0;

    return {
      activeCount: activeDeals.length,
      totalImpressions,
      totalClicks,
      blendedCtr,
      totalConversions,
      activePipelineUsd,
    };
  }, [deals, telemetry.totals]);

  const filteredDeals = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return deals
      .filter((deal) => (statusFilter === "all" ? true : deal.status === statusFilter))
      .filter((deal) => {
        if (!q) return true;
        return (
          deal.brand_name.toLowerCase().includes(q) ||
          deal.deal_package.toLowerCase().includes(q) ||
          deal.headline.toLowerCase().includes(q) ||
          deal.placements.some((p) => p.toLowerCase().includes(q)) ||
          deal.utm_campaign.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.priority_weight - a.priority_weight);
  }, [deals, searchQuery, statusFilter]);

  const openCreateModal = () => {
    setEditingDealId(null);
    setSlugTouched(false);
    setForm(createEmptyForm());
    setEditorOpen(true);
  };

  const openCreateForPlacement = (placementKey: PlacementKey) => {
    setEditingDealId(null);
    setSlugTouched(false);
    const base = createEmptyForm();
    const meta = PLACEMENT_OPTIONS.find((p) => p.key === placementKey);
    setForm({
      ...base,
      placements: [placementKey],
      deal_package: placementKey === "top_liquidity_bar" ? "Sticky Ticker Bar" : placementKey === "webinar_sponsor_banner" ? "Webinar Co-Host" : placementKey.includes("sidebar") ? "Sidebar Rail" : "Native In-Feed",
      headline: meta ? `${meta.label} Sponsorship` : base.headline,
    });
    setEditorOpen(true);
  };

  const handleInitializeAllPlacements = async () => {
    const covered = new Set(deals.flatMap((d) => d.placements));
    const missing = PLACEMENT_OPTIONS.filter((p) => !covered.has(p.key));
    if (missing.length === 0) {
      setFeedback({ kind: "success", message: "All 10 ad placement slots are already configured in CRM." });
      return;
    }
    setSaving(true);
    setFeedback(null);
    let created = 0;
    try {
      for (const slot of missing) {
        const res = await fetch("/api/admin/ops/sponsor-deals", {
          method: "POST",
          headers: adminHeaders(),
          body: JSON.stringify({
            brand_name: `Slot · ${slot.label}`,
            sponsor_slug: `slot-${slot.key.replace(/_/g, "-")}`,
            deal_package:
              slot.key === "top_liquidity_bar"
                ? "Sticky Ticker Bar"
                : slot.key === "webinar_sponsor_banner"
                ? "Webinar Co-Host"
                : slot.key.includes("sidebar")
                ? "Sidebar Rail"
                : "Native In-Feed",
            status: "paused",
            priority_weight: 50,
            monthly_value_usd: 0,
            placements: [slot.key],
            target_categories: ["all"],
            badge_text: "SPONSORED",
            headline: `${slot.label} — Configure Partner Offer`,
            offer_copy: `${slot.zone} (${slot.spec}). Edit copy, creative, and toggle Active to publish.`,
            cta_label: "Explore Partner",
            cta_url: "/partners",
            regulator_tag: "VERIFIED",
            spread_benchmark: "Institutional Tier",
            utm_campaign: `ifx_${slot.key}`,
            logo_url: "",
            banner_desktop_url: "",
            banner_mobile_url: "",
          }),
        });
        if (res.ok) created += 1;
      }
      await loadData();
      setFeedback({
        kind: "success",
        message: `Initialized ${created} paused placement slot${created === 1 ? "" : "s"}. Edit any slot and toggle Active when ready.`,
      });
    } catch (err: unknown) {
      setFeedback({
        kind: "error",
        message: err instanceof Error ? err.message : "Failed initializing placement slots.",
      });
    } finally {
      setSaving(false);
    }
  };

  const openEditModal = (deal: SponsorAdDeal) => {
    setEditingDealId(deal.id);
    setSlugTouched(true);
    setForm(dealToForm(deal));
    setEditorOpen(true);
  };

  const togglePlacement = (key: PlacementKey) => {
    setForm((prev) => {
      const exists = prev.placements.includes(key);
      const next = exists ? prev.placements.filter((item) => item !== key) : [...prev.placements, key];
      return { ...prev, placements: next };
    });
  };

  const toggleCategory = (key: AssetCategoryKey) => {
    setForm((prev) => {
      const exists = prev.target_categories.includes(key);
      if (key === "all") {
        return { ...prev, target_categories: exists ? [] : ["all"] };
      }
      const withoutAll = prev.target_categories.filter((item) => item !== "all");
      const next = exists ? withoutAll.filter((item) => item !== key) : [...withoutAll, key];
      return { ...prev, target_categories: next.length > 0 ? next : ["all"] };
    });
  };

  const handleCloudinaryUpload = async (
    field: "logo_url" | "banner_desktop_url" | "banner_mobile_url",
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setFeedback({ kind: "error", message: "Please select a valid image file (PNG, JPG, WebP, SVG)." });
      return;
    }

    setUploadingField(field);
    setFeedback(null);
    try {
      const dataUrl = await readFileAsDataUrl(file);
      const res = await fetch("/api/admin/media", {
        method: "POST",
        headers: adminHeaders(),
        body: JSON.stringify({
          dataUrl,
          label: file.name,
          folder: "ifxtrades/sponsors",
        }),
      });
      const json: unknown = await res.json().catch(() => ({}));
      if (!res.ok || !isRecord(json) || json.success === false) {
        const errMsg = isRecord(json) ? readString(json, "error", "message") : "";
        throw new Error(errMsg || "Media upload failed.");
      }

      const dataObj = isRecord(json.data) ? json.data : json;
      const uploadedUrl = readString(dataObj, "url", "secure_url", "publicUrl");
      if (!uploadedUrl) {
        throw new Error("Upload succeeded but server returned no image URL.");
      }

      setForm((prev) => ({ ...prev, [field]: uploadedUrl }));
      setFeedback({
        kind: "success",
        message: `Uploaded ${
          field === "logo_url"
            ? "sponsor logo"
            : field === "banner_mobile_url"
            ? "mobile banner"
            : "desktop banner"
        } into CRM Media Vault.`,
      });
    } catch (err: unknown) {
      setFeedback({
        kind: "error",
        message: err instanceof Error ? err.message : "Failed uploading sponsor image.",
      });
    } finally {
      setUploadingField(null);
    }
  };

  const handleSaveDeal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (form.placements.length === 0) {
      setFeedback({ kind: "error", message: "Select at least one placement slot for this sponsor deal." });
      return;
    }
    setSaving(true);
    setFeedback(null);

    const payload = {
      ...form,
      sponsor_slug: form.sponsor_slug.trim() || slugify(form.brand_name),
      priority_weight: Math.min(100, Math.max(1, Number(form.priority_weight) || 50)),
      monthly_value_usd: Math.max(0, Number(form.monthly_value_usd) || 0),
      target_categories: form.target_categories.length > 0 ? form.target_categories : ["all"],
    };

    try {
      const endpoint = editingDealId
        ? `/api/admin/ops/sponsor-deals/${encodeURIComponent(editingDealId)}`
        : "/api/admin/ops/sponsor-deals";
      const method = editingDealId ? "PATCH" : "POST";

      const res = await fetch(endpoint, {
        method,
        headers: adminHeaders(),
        body: JSON.stringify(payload),
      });
      const json: unknown = await res.json().catch(() => ({}));

      if (!res.ok || (isRecord(json) && json.success === false)) {
        const errMsg = isRecord(json) ? readString(json, "error", "message") : "";
        throw new Error(errMsg || "Failed saving sponsor deal.");
      }

      setEditorOpen(false);
      setEditingDealId(null);
      setFeedback({
        kind: "success",
        message: editingDealId
          ? `Updated sponsor deal for ${payload.brand_name}.`
          : `Created new sponsor deal for ${payload.brand_name}.`,
      });
      await loadData();
    } catch (err: unknown) {
      setFeedback({
        kind: "error",
        message: err instanceof Error ? err.message : "Network error saving sponsor deal.",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (deal: SponsorAdDeal) => {
    setTogglingId(deal.id);
    setFeedback(null);
    try {
      const res = await fetch(`/api/admin/ops/sponsor-deals/${encodeURIComponent(deal.id)}/toggle`, {
        method: "PATCH",
        headers: adminHeaders(),
      });
      const json: unknown = await res.json().catch(() => ({}));
      if (!res.ok || (isRecord(json) && json.success === false)) {
        const errMsg = isRecord(json) ? readString(json, "error", "message") : "";
        throw new Error(errMsg || "Failed toggling sponsor status.");
      }

      const nextStatus: DealStatus = deal.status === "active" ? "paused" : "active";
      setDeals((prev) =>
        prev.map((item) => (item.id === deal.id ? { ...item, status: nextStatus } : item))
      );
      setFeedback({
        kind: "success",
        message: `${deal.brand_name} switched to ${nextStatus.toUpperCase()}.`,
      });
    } catch (err: unknown) {
      setFeedback({
        kind: "error",
        message: err instanceof Error ? err.message : "Failed toggling deal state.",
      });
    } finally {
      setTogglingId(null);
    }
  };

  const handleDeleteDeal = async (id: string) => {
    setDeletingId(id);
    setFeedback(null);
    try {
      const res = await fetch(`/api/admin/ops/sponsor-deals/${encodeURIComponent(id)}`, {
        method: "DELETE",
        headers: adminHeaders(),
      });
      const json: unknown = await res.json().catch(() => ({}));
      if (!res.ok || (isRecord(json) && json.success === false)) {
        const errMsg = isRecord(json) ? readString(json, "error", "message") : "";
        throw new Error(errMsg || "Failed deleting sponsor deal.");
      }

      setConfirmDeleteId(null);
      setDeals((prev) => prev.filter((d) => d.id !== id));
      setFeedback({ kind: "success", message: "Sponsor deal removed from placement matrix." });
    } catch (err: unknown) {
      setFeedback({
        kind: "error",
        message: err instanceof Error ? err.message : "Failed deleting sponsor deal.",
      });
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-6 text-[#F8FAFC]">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#D4AF37]/25 bg-[#0D121D] p-5 shadow-[0_0_24px_rgba(212,175,55,0.06)]">
        <div className="space-y-1">
          <div className="flex items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-widest text-[#D4AF37]">
            <BarChart3 className="h-3.5 w-3.5" />
            Performance Marketing &amp; B2B Sponsor CRM
          </div>
          <h2 className="text-lg font-black tracking-tight text-[#F8FAFC]">
            Sponsor Ad Deals &amp; Placement Matrix
          </h2>
          <p className="text-xs text-[#CBD5E1]">
            Control multi-surface broker sponsorships, priority weights, viewability telemetry, and Cloudinary creative assets.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => void handleInitializeAllPlacements()}
            disabled={loading || saving}
            className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-3.5 py-2 font-mono text-xs font-bold text-emerald-300 transition-colors hover:bg-emerald-500/20 disabled:opacity-50"
          >
            <Layers className="h-3.5 w-3.5" />
            Initialize 10 Slots
          </button>
          <button
            type="button"
            onClick={() => void loadData()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-[#06080D] px-3.5 py-2 font-mono text-xs font-semibold text-[#CBD5E1] transition-colors hover:border-[#D4AF37]/50 hover:text-white disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            Sync Telemetry
          </button>
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#D4AF37] px-4 py-2 font-mono text-xs font-black uppercase tracking-wider text-[#06080D] transition-colors hover:bg-[#E5C665]"
          >
            <Plus className="h-4 w-4" />
            New Sponsor Deal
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
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-current/70 hover:text-white"
            aria-label="Dismiss message"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Top KPI Strip */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <div className="rounded-xl border border-[#D4AF37]/25 bg-[#0D121D] p-4">
          <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-wider text-[#CBD5E1]">
            <span>Active Deals</span>
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
          </div>
          <div className="mt-2 font-mono text-2xl font-black text-[#F8FAFC]">{kpis.activeCount}</div>
          <div className="mt-1 font-mono text-[10px] text-[#CBD5E1]/70">
            of {deals.length} total contracts
          </div>
        </div>

        <div className="rounded-xl border border-white/10 bg-[#0D121D] p-4">
          <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-wider text-[#CBD5E1]">
            <span>Viewable Impr (≥45%)</span>
            <Eye className="h-3.5 w-3.5 text-[#38BDF8]" />
          </div>
          <div className="mt-2 font-mono text-2xl font-black text-[#F8FAFC]">
            {kpis.totalImpressions.toLocaleString()}
          </div>
          <div className="mt-1 font-mono text-[10px] text-[#38BDF8]">
            {telemetry.offload_active ? "Turso Live Stream" : "Telemetry Ready"}
          </div>
        </div>

        <div className="rounded-xl border border-white/10 bg-[#0D121D] p-4">
          <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-wider text-[#CBD5E1]">
            <span>Verified Clicks</span>
            <MousePointerClick className="h-3.5 w-3.5 text-[#D4AF37]" />
          </div>
          <div className="mt-2 font-mono text-2xl font-black text-[#F8FAFC]">
            {kpis.totalClicks.toLocaleString()}
          </div>
          <div className="mt-1 font-mono text-[10px] text-[#CBD5E1]/70">Tracked partner CTAs</div>
        </div>

        <div className="rounded-xl border border-white/10 bg-[#0D121D] p-4">
          <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-wider text-[#CBD5E1]">
            <span>Blended CTR</span>
            <TrendingUp className="h-3.5 w-3.5 text-emerald-400" />
          </div>
          <div className="mt-2 font-mono text-2xl font-black text-emerald-400">
            {kpis.blendedCtr.toFixed(2)}%
          </div>
          <div className="mt-1 font-mono text-[10px] text-[#CBD5E1]/70">Across active placements</div>
        </div>

        <div className="rounded-xl border border-white/10 bg-[#0D121D] p-4">
          <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-wider text-[#CBD5E1]">
            <span>Conversions</span>
            <SlidersHorizontal className="h-3.5 w-3.5 text-[#38BDF8]" />
          </div>
          <div className="mt-2 font-mono text-2xl font-black text-[#F8FAFC]">
            {kpis.totalConversions.toLocaleString()}
          </div>
          <div className="mt-1 font-mono text-[10px] text-[#CBD5E1]/70">Registered signups</div>
        </div>

        <div className="rounded-xl border border-[#D4AF37]/30 bg-[#0D121D] p-4">
          <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-wider text-[#D4AF37]">
            <span>Monthly Pipeline</span>
            <DollarSign className="h-3.5 w-3.5 text-[#D4AF37]" />
          </div>
          <div className="mt-2 font-mono text-2xl font-black text-[#D4AF37]">
            ${kpis.activePipelineUsd.toLocaleString()}
          </div>
          <div className="mt-1 font-mono text-[10px] text-[#CBD5E1]/70">Active MRR commitments</div>
        </div>
      </div>

      {/* 10-Placement Live Slot Coverage & ROI Grid */}
      <div className="rounded-2xl border border-white/10 bg-[#0D121D] p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#D4AF37]">
              10-Placement Live Control Matrix
            </div>
            <p className="text-xs text-[#CBD5E1]/80">
              Every placement on ifxtrades.com renders strictly from CRM state. Empty or paused slots remain hidden on the public site.
            </p>
          </div>
        </div>
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
          {PLACEMENT_OPTIONS.map((slot) => {
            const matchingDeals = deals.filter((d) => d.placements.includes(slot.key));
            const activeDeal = matchingDeals.find((d) => d.status === "active");
            const firstDeal = activeDeal || matchingDeals[0];
            const matchingCampaigns = telemetry.campaigns.filter((c) => c.placement === slot.key);
            const impressions = matchingCampaigns.reduce((sum, c) => sum + (c.impressions || 0), 0);
            const clicks = matchingCampaigns.reduce((sum, c) => sum + (c.clicks || 0), 0);
            const ctr = impressions > 0 ? (clicks / impressions) * 100 : 0;
            return (
              <div
                key={slot.key}
                className={`flex flex-col justify-between rounded-xl border p-3 ${
                  activeDeal
                    ? "border-emerald-500/35 bg-emerald-500/[0.06]"
                    : firstDeal
                    ? "border-amber-500/30 bg-amber-500/[0.05]"
                    : "border-white/10 bg-[#06080D]"
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="truncate font-mono text-[10px] font-bold text-[#F8FAFC]">{slot.label}</span>
                    <span
                      className={`shrink-0 rounded px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase ${
                        activeDeal
                          ? "bg-emerald-500/20 text-emerald-300"
                          : firstDeal
                          ? "bg-amber-500/20 text-amber-300"
                          : "bg-white/10 text-[#CBD5E1]/70"
                      }`}
                    >
                      {activeDeal ? "Live" : firstDeal ? "Paused" : "Empty"}
                    </span>
                  </div>
                  <div className="mt-1 truncate text-[10px] text-[#CBD5E1]/70">
                    {firstDeal ? firstDeal.brand_name : `${slot.zone} · ${slot.spec}`}
                  </div>
                </div>
                <div className="mt-2.5 flex items-center justify-between border-t border-white/10 pt-2 font-mono text-[10px]">
                  <span className="text-[#CBD5E1]/80">
                    {impressions} imp · {clicks} clk ({ctr.toFixed(1)}%)
                  </span>
                  <button
                    type="button"
                    onClick={() => (firstDeal ? openEditModal(firstDeal) : openCreateForPlacement(slot.key))}
                    className="font-bold text-[#D4AF37] hover:underline"
                  >
                    {firstDeal ? "Edit" : "+ Assign"}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#0D121D] p-3.5">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#CBD5E1]/60" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter by brand, package, placement slot, or UTM campaign..."
            className="w-full rounded-lg border border-white/10 bg-[#06080D] py-2 pl-9 pr-3 font-mono text-xs text-[#F8FAFC] placeholder:text-[#CBD5E1]/40 focus:border-[#D4AF37]/60 focus:outline-none"
          />
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {(["all", "active", "paused", "ended"] as const).map((status) => (
            <button
              key={status}
              type="button"
              onClick={() => setStatusFilter(status)}
              className={`rounded-lg px-3 py-1.5 font-mono text-[11px] font-bold uppercase transition-colors ${
                statusFilter === status
                  ? "bg-[#D4AF37] text-[#06080D]"
                  : "border border-white/10 bg-[#06080D] text-[#CBD5E1] hover:border-[#D4AF37]/40"
              }`}
            >
              {status}
            </button>
          ))}
        </div>
      </div>

      {/* Live Placement Matrix Table */}
      <div className="overflow-hidden rounded-2xl border border-[#D4AF37]/25 bg-[#0D121D]">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[980px] text-left font-mono text-xs">
            <thead>
              <tr className="border-b border-white/10 bg-[#06080D] text-[10px] uppercase tracking-wider text-[#CBD5E1]/80">
                <th className="px-4 py-3.5">Sponsor Brand &amp; Package</th>
                <th className="px-4 py-3.5">Placements &amp; Categories</th>
                <th className="px-4 py-3.5">Status</th>
                <th className="px-4 py-3.5 text-right">Impressions</th>
                <th className="px-4 py-3.5 text-right">Clicks</th>
                <th className="px-4 py-3.5 text-right">CTR%</th>
                <th className="px-4 py-3.5 text-right">Est. CPL / Value</th>
                <th className="px-4 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {loading && deals.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-[#CBD5E1]">
                    <Loader2 className="mx-auto mb-2 h-5 w-5 animate-spin text-[#D4AF37]" />
                    Loading live sponsor matrix...
                  </td>
                </tr>
              ) : filteredDeals.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-[#CBD5E1]">
                    No sponsor deals match the current filters. Click &ldquo;New Sponsor Deal&rdquo; to launch a campaign.
                  </td>
                </tr>
              ) : (
                filteredDeals.map((deal) => {
                  const metrics = dealMetricsMap.get(deal.id) ?? {
                    impressions: 0,
                    clicks: 0,
                    conversions: 0,
                    ctrPct: 0,
                    cplUsd: null,
                  };
                  const isToggling = togglingId === deal.id;
                  const isConfirmingDelete = confirmDeleteId === deal.id;

                  return (
                    <tr key={deal.id} className="transition-colors hover:bg-white/[0.02]">
                      <td className="px-4 py-4 align-top">
                        <div className="flex items-start gap-3">
                          {deal.logo_url ? (
                            <img
                              src={deal.logo_url}
                              alt={`${deal.brand_name} logo`}
                              className="h-9 w-9 shrink-0 rounded-lg border border-white/10 bg-[#06080D] object-contain p-1"
                            />
                          ) : (
                            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#D4AF37]/30 bg-[#06080D] text-xs font-black text-[#D4AF37]">
                              {deal.brand_name.slice(0, 2).toUpperCase()}
                            </div>
                          )}
                          <div className="min-w-0 space-y-1">
                            <div className="flex items-center gap-2">
                              <span className="font-sans text-sm font-bold text-[#F8FAFC]">
                                {deal.brand_name}
                              </span>
                              <span className="rounded bg-[#D4AF37]/15 px-1.5 py-0.5 text-[10px] font-bold text-[#D4AF37]">
                                W:{deal.priority_weight}
                              </span>
                            </div>
                            <div className="text-[11px] text-[#38BDF8]">{deal.deal_package}</div>
                            {deal.regulator_tag && (
                              <div className="text-[10px] text-[#CBD5E1]/70">
                                {deal.regulator_tag}
                                {deal.spread_benchmark ? ` | ${deal.spread_benchmark}` : ""}
                              </div>
                            )}
                          </div>
                        </div>
                      </td>

                      <td className="px-4 py-4 align-top">
                        <div className="flex max-w-[260px] flex-wrap gap-1">
                          {deal.placements.map((pl) => (
                            <span
                              key={pl}
                              className="rounded border border-white/10 bg-[#06080D] px-1.5 py-0.5 text-[10px] text-[#CBD5E1]"
                            >
                              {pl}
                            </span>
                          ))}
                        </div>
                        <div className="mt-1.5 flex flex-wrap gap-1">
                          {deal.target_categories.map((cat) => (
                            <span
                              key={cat}
                              className="rounded bg-[#38BDF8]/10 px-1.5 py-0.5 text-[9px] uppercase text-[#38BDF8]"
                            >
                              {cat}
                            </span>
                          ))}
                        </div>
                      </td>

                      <td className="px-4 py-4 align-top">
                        <div className="space-y-1.5">
                          <button
                            type="button"
                            disabled={isToggling}
                            onClick={() => void handleToggleStatus(deal)}
                            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-bold uppercase transition-colors disabled:opacity-50 ${
                              deal.status === "active"
                                ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25"
                                : deal.status === "paused"
                                  ? "border-amber-500/40 bg-amber-500/15 text-amber-300 hover:bg-amber-500/25"
                                  : "border-white/15 bg-white/5 text-[#CBD5E1]"
                            }`}
                            title="1-click toggle Active / Paused"
                          >
                            {isToggling ? (
                              <Loader2 className="h-3 w-3 animate-spin" />
                            ) : deal.status === "active" ? (
                              <Play className="h-3 w-3" />
                            ) : (
                              <Pause className="h-3 w-3" />
                            )}
                            {deal.status === "active" ? "Active" : deal.status === "paused" ? "Paused" : "Ended"}
                          </button>
                          {(deal.starts_at || deal.ends_at) && (
                            <div className="text-[10px] text-[#CBD5E1]/60">
                              {deal.starts_at || "Now"} &rarr; {deal.ends_at || "Open"}
                            </div>
                          )}
                        </div>
                      </td>

                      <td className="px-4 py-4 text-right align-top text-[#F8FAFC]">
                        {metrics.impressions.toLocaleString()}
                      </td>

                      <td className="px-4 py-4 text-right align-top text-[#F8FAFC]">
                        {metrics.clicks.toLocaleString()}
                      </td>

                      <td className="px-4 py-4 text-right align-top">
                        <span className={metrics.ctrPct >= 1 ? "font-bold text-emerald-400" : "text-[#CBD5E1]"}>
                          {metrics.ctrPct.toFixed(2)}%
                        </span>
                      </td>

                      <td className="px-4 py-4 text-right align-top">
                        <div className="font-bold text-[#D4AF37]">
                          {metrics.cplUsd !== null ? `$${metrics.cplUsd.toFixed(2)}` : " - "}
                        </div>
                        <div className="text-[10px] text-[#CBD5E1]/70">
                          ${deal.monthly_value_usd.toLocaleString()}/mo | {metrics.conversions} conv
                        </div>
                      </td>

                      <td className="px-4 py-4 text-right align-top">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditModal(deal)}
                            className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-[#06080D] px-2.5 py-1.5 text-[11px] font-semibold text-[#F8FAFC] transition-colors hover:border-[#D4AF37]"
                          >
                            <Pencil className="h-3 w-3 text-[#D4AF37]" />
                            Edit
                          </button>
                          {isConfirmingDelete ? (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                disabled={deletingId === deal.id}
                                onClick={() => void handleDeleteDeal(deal.id)}
                                className="rounded-lg bg-rose-500 px-2 py-1.5 text-[10px] font-bold text-white hover:bg-rose-400 disabled:opacity-50"
                              >
                                {deletingId === deal.id ? "..." : "Confirm"}
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="rounded-lg border border-white/15 px-2 py-1.5 text-[10px] text-[#CBD5E1]"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(deal.id)}
                              className="rounded-lg border border-rose-500/25 bg-rose-500/10 p-1.5 text-rose-300 transition-colors hover:bg-rose-500/20"
                              aria-label={`Delete ${deal.brand_name}`}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Deal Editor Modal / Drawer */}
      {editorOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-end bg-black/75 backdrop-blur-sm">
          <div className="flex h-full w-full max-w-3xl flex-col border-l border-[#D4AF37]/30 bg-[#06080D] shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/10 bg-[#0D121D] px-6 py-4">
              <div>
                <div className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#D4AF37]">
                  {editingDealId ? "Edit Sponsor Campaign" : "Launch New Sponsor Deal"}
                </div>
                <h3 className="text-base font-black text-[#F8FAFC]">
                  {form.brand_name || "Configure Partner Contract & Ad Creative"}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setEditorOpen(false)}
                className="rounded-lg border border-white/10 p-2 text-[#CBD5E1] hover:border-[#D4AF37] hover:text-white"
                aria-label="Close deal editor"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveDeal} className="flex-1 space-y-6 overflow-y-auto p-6">
              {/* Contract & Flighting */}
              <section className="space-y-4 rounded-xl border border-white/10 bg-[#0D121D] p-4">
                <div className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#D4AF37]">
                  1. Partner Contract &amp; Weighting
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block font-mono text-[10px] uppercase text-[#CBD5E1]">
                      Brand Name *
                    </label>
                    <input
                      required
                      type="text"
                      value={form.brand_name}
                      onChange={(e) => {
                        const nextName = e.target.value;
                        setForm((prev) => ({
                          ...prev,
                          brand_name: nextName,
                          sponsor_slug: slugTouched ? prev.sponsor_slug : slugify(nextName),
                        }));
                      }}
                      placeholder="e.g. Vantage Raw ECN"
                      className="w-full rounded-lg border border-white/10 bg-[#06080D] px-3 py-2 text-xs text-[#F8FAFC] focus:border-[#D4AF37] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-mono text-[10px] uppercase text-[#CBD5E1]">
                      Telemetry Slug
                    </label>
                    <input
                      type="text"
                      value={form.sponsor_slug}
                      onChange={(e) => {
                        setSlugTouched(true);
                        setForm((prev) => ({ ...prev, sponsor_slug: slugify(e.target.value) }));
                      }}
                      placeholder="vantage-raw-ecn"
                      className="w-full rounded-lg border border-white/10 bg-[#06080D] px-3 py-2 font-mono text-xs text-[#F8FAFC] focus:border-[#D4AF37] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-mono text-[10px] uppercase text-[#CBD5E1]">
                      Deal Package
                    </label>
                    <select
                      value={form.deal_package}
                      onChange={(e) => {
                        const val = e.target.value;
                        if (isDealPackage(val)) {
                          setForm((prev) => ({ ...prev, deal_package: val }));
                        }
                      }}
                      className="w-full rounded-lg border border-white/10 bg-[#06080D] px-3 py-2 font-mono text-xs text-[#F8FAFC] focus:border-[#D4AF37] focus:outline-none"
                    >
                      {DEAL_PACKAGES.map((pkg) => (
                        <option key={pkg} value={pkg}>
                          {pkg}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block font-mono text-[10px] uppercase text-[#CBD5E1]">
                      Status
                    </label>
                    <select
                      value={form.status}
                      onChange={(e) => {
                        const val = e.target.value;
                        if (isDealStatus(val)) {
                          setForm((prev) => ({ ...prev, status: val }));
                        }
                      }}
                      className="w-full rounded-lg border border-white/10 bg-[#06080D] px-3 py-2 font-mono text-xs text-[#F8FAFC] focus:border-[#D4AF37] focus:outline-none"
                    >
                      <option value="active">active</option>
                      <option value="paused">paused</option>
                      <option value="ended">ended</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block font-mono text-[10px] uppercase text-[#CBD5E1]">
                      Priority Weight (1-100)
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={100}
                      value={form.priority_weight}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          priority_weight: Math.min(100, Math.max(1, Number(e.target.value) || 1)),
                        }))
                      }
                      className="w-full rounded-lg border border-white/10 bg-[#06080D] px-3 py-2 font-mono text-xs text-[#F8FAFC] focus:border-[#D4AF37] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-mono text-[10px] uppercase text-[#CBD5E1]">
                      Monthly Value (USD)
                    </label>
                    <input
                      type="number"
                      min={0}
                      step={50}
                      value={form.monthly_value_usd}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          monthly_value_usd: Math.max(0, Number(e.target.value) || 0),
                        }))
                      }
                      className="w-full rounded-lg border border-white/10 bg-[#06080D] px-3 py-2 font-mono text-xs text-[#F8FAFC] focus:border-[#D4AF37] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-mono text-[10px] uppercase text-[#CBD5E1]">
                      Starts At
                    </label>
                    <input
                      type="date"
                      value={form.starts_at}
                      onChange={(e) => setForm((prev) => ({ ...prev, starts_at: e.target.value }))}
                      className="w-full rounded-lg border border-white/10 bg-[#06080D] px-3 py-2 font-mono text-xs text-[#F8FAFC] focus:border-[#D4AF37] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-mono text-[10px] uppercase text-[#CBD5E1]">
                      Ends At
                    </label>
                    <input
                      type="date"
                      value={form.ends_at}
                      onChange={(e) => setForm((prev) => ({ ...prev, ends_at: e.target.value }))}
                      className="w-full rounded-lg border border-white/10 bg-[#06080D] px-3 py-2 font-mono text-xs text-[#F8FAFC] focus:border-[#D4AF37] focus:outline-none"
                    />
                  </div>
                </div>
              </section>

              {/* Multi-Placement Checkboxes */}
              <section className="space-y-3 rounded-xl border border-white/10 bg-[#0D121D] p-4">
                <div className="flex items-center justify-between">
                  <div className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#D4AF37]">
                    2. Multi-Placement Surfaces ({form.placements.length} selected)
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setForm((prev) => ({
                        ...prev,
                        placements:
                          prev.placements.length === PLACEMENT_OPTIONS.length
                            ? ["top_liquidity_bar"]
                            : PLACEMENT_OPTIONS.map((p) => p.key),
                      }))
                    }
                    className="font-mono text-[10px] text-[#38BDF8] hover:underline"
                  >
                    {form.placements.length === PLACEMENT_OPTIONS.length ? "Reset Default" : "Select All"}
                  </button>
                </div>
                <div className="grid gap-2 sm:grid-cols-2">
                  {PLACEMENT_OPTIONS.map((opt) => {
                    const checked = form.placements.includes(opt.key);
                    return (
                      <label
                        key={opt.key}
                        className={`flex cursor-pointer items-center justify-between rounded-lg border px-3 py-2 transition-colors ${
                          checked
                            ? "border-[#D4AF37]/60 bg-[#D4AF37]/10 text-[#F8FAFC]"
                            : "border-white/10 bg-[#06080D] text-[#CBD5E1]"
                        }`}
                      >
                        <span className="flex items-center gap-2">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => togglePlacement(opt.key)}
                            className="accent-[#D4AF37]"
                          />
                          <span>
                            <span className="block font-mono text-[11px]">{opt.key}</span>
                            <span className="block font-mono text-[9px] text-slate-400">{opt.spec}</span>
                          </span>
                        </span>
                        <span className="font-mono text-[9px] uppercase text-[#CBD5E1]/60">{opt.zone}</span>
                      </label>
                    );
                  })}
                </div>
              </section>

              {/* Target Asset Categories */}
              <section className="space-y-3 rounded-xl border border-white/10 bg-[#0D121D] p-4">
                <div className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#D4AF37]">
                  3. Target Asset Categories
                </div>
                <div className="flex flex-wrap gap-2">
                  {ASSET_CATEGORY_OPTIONS.map((cat) => {
                    const checked = form.target_categories.includes(cat.key);
                    return (
                      <label
                        key={cat.key}
                        className={`inline-flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-1.5 font-mono text-xs transition-colors ${
                          checked
                            ? "border-[#38BDF8]/60 bg-[#38BDF8]/15 text-[#F8FAFC]"
                            : "border-white/10 bg-[#06080D] text-[#CBD5E1]"
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleCategory(cat.key)}
                          className="accent-[#38BDF8]"
                        />
                        <span>{cat.key}</span>
                      </label>
                    );
                  })}
                </div>
              </section>

              {/* Copy & Offer Fields */}
              <section className="space-y-4 rounded-xl border border-white/10 bg-[#0D121D] p-4">
                <div className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#D4AF37]">
                  4. Offer Copy, Benchmarks &amp; Attribution
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block font-mono text-[10px] uppercase text-[#CBD5E1]">
                      Badge Text
                    </label>
                    <input
                      type="text"
                      value={form.badge_text}
                      onChange={(e) => setForm((prev) => ({ ...prev, badge_text: e.target.value }))}
                      placeholder="VERIFIED EXECUTION PARTNER"
                      className="w-full rounded-lg border border-white/10 bg-[#06080D] px-3 py-2 font-mono text-xs text-[#F8FAFC] focus:border-[#D4AF37] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-mono text-[10px] uppercase text-[#CBD5E1]">
                      Headline *
                    </label>
                    <input
                      required
                      type="text"
                      value={form.headline}
                      onChange={(e) => setForm((prev) => ({ ...prev, headline: e.target.value }))}
                      placeholder="Raw ECN Pricing from 0.0 Pips on Major Pairs"
                      className="w-full rounded-lg border border-white/10 bg-[#06080D] px-3 py-2 text-xs text-[#F8FAFC] focus:border-[#D4AF37] focus:outline-none"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="mb-1 block font-mono text-[10px] uppercase text-[#CBD5E1]">
                      Offer Copy
                    </label>
                    <textarea
                      rows={2}
                      value={form.offer_copy}
                      onChange={(e) => setForm((prev) => ({ ...prev, offer_copy: e.target.value }))}
                      placeholder="Multi-regulated Tier-1 venue compatible with transparent MQL5 and Python execution workflows."
                      className="w-full rounded-lg border border-white/10 bg-[#06080D] p-3 text-xs text-[#F8FAFC] focus:border-[#D4AF37] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-mono text-[10px] uppercase text-[#CBD5E1]">
                      CTA Label
                    </label>
                    <input
                      type="text"
                      value={form.cta_label}
                      onChange={(e) => setForm((prev) => ({ ...prev, cta_label: e.target.value }))}
                      placeholder="Inspect Partner Specs"
                      className="w-full rounded-lg border border-white/10 bg-[#06080D] px-3 py-2 text-xs text-[#F8FAFC] focus:border-[#D4AF37] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-mono text-[10px] uppercase text-[#CBD5E1]">
                      CTA Destination URL *
                    </label>
                    <input
                      required
                      type="text"
                      value={form.cta_url}
                      onChange={(e) => setForm((prev) => ({ ...prev, cta_url: e.target.value }))}
                      placeholder="/go/vantage-raw-ecn or https://..."
                      className="w-full rounded-lg border border-white/10 bg-[#06080D] px-3 py-2 font-mono text-xs text-[#F8FAFC] focus:border-[#D4AF37] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-mono text-[10px] uppercase text-[#CBD5E1]">
                      UTM Campaign Tag
                    </label>
                    <input
                      type="text"
                      value={form.utm_campaign}
                      onChange={(e) => setForm((prev) => ({ ...prev, utm_campaign: e.target.value }))}
                      placeholder="q4_ecn_gold_corridor"
                      className="w-full rounded-lg border border-white/10 bg-[#06080D] px-3 py-2 font-mono text-xs text-[#F8FAFC] focus:border-[#D4AF37] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-mono text-[10px] uppercase text-[#CBD5E1]">
                      Regulator Tag
                    </label>
                    <input
                      type="text"
                      value={form.regulator_tag}
                      onChange={(e) => setForm((prev) => ({ ...prev, regulator_tag: e.target.value }))}
                      placeholder="ASIC | FCA | DFSA"
                      className="w-full rounded-lg border border-white/10 bg-[#06080D] px-3 py-2 font-mono text-xs text-[#F8FAFC] focus:border-[#D4AF37] focus:outline-none"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="mb-1 block font-mono text-[10px] uppercase text-[#CBD5E1]">
                      Spread Benchmark
                    </label>
                    <input
                      type="text"
                      value={form.spread_benchmark}
                      onChange={(e) => setForm((prev) => ({ ...prev, spread_benchmark: e.target.value }))}
                      placeholder="0.08 pip EURUSD Avg | 0.12 pip XAUUSD Avg"
                      className="w-full rounded-lg border border-white/10 bg-[#06080D] px-3 py-2 font-mono text-xs text-[#F8FAFC] focus:border-[#D4AF37] focus:outline-none"
                    />
                  </div>
                </div>
              </section>

              {/* Cloudinary Creative Uploaders */}
              <section className="space-y-4 rounded-xl border border-[#D4AF37]/25 bg-[#0D121D] p-4">
                <div className="flex items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-wider text-[#D4AF37]">
                  <ImagePlus className="h-3.5 w-3.5" />
                  5. Cloudinary Creative Assets
                </div>

                <div className="grid gap-4 sm:grid-cols-3">
                  {/* Logo URL + Uploader */}
                  <div className="space-y-2 rounded-lg border border-white/10 bg-[#06080D] p-3">
                    <label className="block font-mono text-[10px] uppercase text-[#CBD5E1]">
                      Sponsor Logo URL
                    </label>
                    <input
                      type="url"
                      value={form.logo_url}
                      onChange={(e) => setForm((prev) => ({ ...prev, logo_url: e.target.value }))}
                      placeholder="https://res.cloudinary.com/..."
                      className="w-full rounded-lg border border-white/10 bg-[#0D121D] px-3 py-1.5 font-mono text-xs text-[#F8FAFC] focus:border-[#D4AF37] focus:outline-none"
                    />
                    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#D4AF37]/40 bg-[#D4AF37]/10 px-3 py-1.5 font-mono text-[11px] font-bold text-[#D4AF37] hover:bg-[#D4AF37]/20">
                      {uploadingField === "logo_url" ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Upload className="h-3.5 w-3.5" />
                      )}
                      {uploadingField === "logo_url" ? "Uploading Logo..." : "Upload Logo to Cloudinary"}
                      <input
                        type="file"
                        accept="image/*"
                        disabled={uploadingField !== null}
                        onChange={(e) => void handleCloudinaryUpload("logo_url", e)}
                        className="sr-only"
                      />
                    </label>
                    {form.logo_url && (
                      <div className="mt-2 flex items-center gap-2 rounded border border-white/10 bg-[#0D121D] p-2">
                        <img
                          src={form.logo_url}
                          alt="Sponsor logo preview"
                          className="h-10 w-16 rounded object-contain"
                        />
                        <span className="truncate font-mono text-[10px] text-emerald-400">
                          <Check className="mr-1 inline h-3 w-3" />
                          CDN Asset Attached
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Desktop Banner URL + Uploader */}
                  <div className="space-y-2 rounded-lg border border-white/10 bg-[#06080D] p-3">
                    <label className="block font-mono text-[10px] uppercase text-[#CBD5E1]">
                      Desktop Banner URL
                    </label>
                    <input
                      type="url"
                      value={form.banner_desktop_url}
                      onChange={(e) =>
                        setForm((prev) => ({ ...prev, banner_desktop_url: e.target.value }))
                      }
                      placeholder="https://res.cloudinary.com/..."
                      className="w-full rounded-lg border border-white/10 bg-[#0D121D] px-3 py-1.5 font-mono text-xs text-[#F8FAFC] focus:border-[#D4AF37] focus:outline-none"
                    />
                    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#38BDF8]/40 bg-[#38BDF8]/10 px-3 py-1.5 font-mono text-[11px] font-bold text-[#38BDF8] hover:bg-[#38BDF8]/20">
                      {uploadingField === "banner_desktop_url" ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Upload className="h-3.5 w-3.5" />
                      )}
                      {uploadingField === "banner_desktop_url"
                        ? "Uploading Banner..."
                        : "Upload Banner to Cloudinary"}
                      <input
                        type="file"
                        accept="image/*"
                        disabled={uploadingField !== null}
                        onChange={(e) => void handleCloudinaryUpload("banner_desktop_url", e)}
                        className="sr-only"
                      />
                    </label>
                    {form.banner_desktop_url && (
                      <div className="mt-2 space-y-1 rounded border border-white/10 bg-[#0D121D] p-2">
                        <img
                          src={form.banner_desktop_url}
                          alt="Desktop banner preview"
                          className="max-h-32 w-full rounded object-contain bg-[#06080D]"
                        />
                        <span className="block truncate font-mono text-[10px] text-emerald-400">
                          <Check className="mr-1 inline h-3 w-3" />
                          Banner CDN Ready
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Mobile Banner URL + Uploader */}
                  <div className="space-y-2 rounded-lg border border-white/10 bg-[#06080D] p-3">
                    <label className="block font-mono text-[10px] uppercase text-[#CBD5E1]">
                      Mobile Banner URL (320×100 / 4:1)
                    </label>
                    <input
                      type="url"
                      value={form.banner_mobile_url}
                      onChange={(e) =>
                        setForm((prev) => ({ ...prev, banner_mobile_url: e.target.value }))
                      }
                      placeholder="https://res.cloudinary.com/..."
                      className="w-full rounded-lg border border-white/10 bg-[#0D121D] px-3 py-1.5 font-mono text-xs text-[#F8FAFC] focus:border-[#D4AF37] focus:outline-none"
                    />
                    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-1.5 font-mono text-[11px] font-bold text-emerald-400 hover:bg-emerald-500/20">
                      {uploadingField === "banner_mobile_url" ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Upload className="h-3.5 w-3.5" />
                      )}
                      {uploadingField === "banner_mobile_url"
                        ? "Uploading Mobile..."
                        : "Upload Mobile Banner"}
                      <input
                        type="file"
                        accept="image/*"
                        disabled={uploadingField !== null}
                        onChange={(e) => void handleCloudinaryUpload("banner_mobile_url", e)}
                        className="sr-only"
                      />
                    </label>
                    {form.banner_mobile_url && (
                      <div className="mt-2 space-y-1 rounded border border-white/10 bg-[#0D121D] p-2">
                        <img
                          src={form.banner_mobile_url}
                          alt="Mobile banner preview"
                          className="max-h-24 w-full rounded object-contain bg-[#06080D]"
                        />
                        <span className="block truncate font-mono text-[10px] text-emerald-400">
                          <Check className="mr-1 inline h-3 w-3" />
                          Mobile CDN Ready
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Live Sponsor Slot Preview */}
                <div className="mt-3 rounded-xl border border-white/10 bg-[#06080D] p-4 space-y-3">
                  <div className="font-mono text-[10px] uppercase tracking-wider text-slate-400">
                    Live Placement Preview
                  </div>
                  {form.banner_desktop_url && (
                    <img
                      src={form.banner_desktop_url}
                      alt="Sponsor banner live preview"
                      className="max-h-32 w-full rounded-lg object-contain bg-[#080B12]"
                    />
                  )}
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      {form.logo_url && (
                        <img
                          src={form.logo_url}
                          alt="Sponsor logo live preview"
                          className="h-8 w-auto max-w-[120px] object-contain"
                        />
                      )}
                      <div className="min-w-0">
                        <div className="font-mono text-[10px] text-[#D4AF37]">
                          {form.badge_text || "SPONSORED"} {form.regulator_tag ? ` | ${form.regulator_tag}` : ""}
                        </div>
                        <div className="truncate text-sm font-semibold text-white">
                          {form.headline || form.brand_name || "Sponsor Headline"}
                        </div>
                        <div className="truncate text-xs text-slate-400">
                          {form.offer_copy || "Custom partner offer details appear here."}
                        </div>
                      </div>
                    </div>
                    <span className="rounded-lg bg-[#D4AF37] px-3 py-1.5 font-mono text-[11px] font-bold text-[#06080D]">
                      {form.cta_label || "Inspect Specs"}
                    </span>
                  </div>
                </div>
              </section>

              <div className="sticky bottom-0 flex items-center justify-end gap-3 border-t border-white/10 bg-[#06080D]/95 pt-4">
                <button
                  type="button"
                  onClick={() => setEditorOpen(false)}
                  className="rounded-xl border border-white/15 px-4 py-2.5 font-mono text-xs font-semibold text-[#CBD5E1] hover:border-white/30"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#D4AF37] px-5 py-2.5 font-mono text-xs font-black uppercase tracking-wider text-[#06080D] hover:bg-[#E5C665] disabled:opacity-50"
                >
                  {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
                  {editingDealId ? "Save Sponsor Deal" : "Launch Sponsor Deal"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};


