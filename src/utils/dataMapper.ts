import { Intelligence as Signal, Webinar, Review } from '../types';

/**
 * Institutional Data Mapping Layer
 * 
 * Maps raw Supabase / Postgres responses into standardized platform types.
 * Ensures consistent UI rendering regardless of backend schema changes.
 */

export const mapSignal = (raw: any): Signal => ({
  id: raw.id,
  type: raw.type || 'TRADE',
  symbol: raw.symbol?.toUpperCase() || raw.asset?.toUpperCase() || 'UNKNOWN',
  asset: raw.asset || '',
  direction: raw.direction || 'BUY',
  entry: Number(raw.entry || raw.entry_price) || 0,
  stop_loss: Number(raw.stop_loss) || 0,
  take_profit: Number(raw.take_profit) || 0,
  status: raw.status || 'pending',
  created_at: raw.created_at,
  metadata: typeof raw.metadata === 'string' ? JSON.parse(raw.metadata) : (raw.metadata || {}),
  result: raw.result || null,
  pips: Number(raw.pips) || 0,
});

export const mapWebinar = (raw: any): Webinar => {
  const now = new Date();
  const eventDate = raw.date_time || raw.scheduled_at;
  const sessionDate = eventDate ? new Date(eventDate) : null;
  const rawStatus = String(raw.event_status || raw.status || "upcoming");
  let status: "upcoming" | "live" | "past" = rawStatus === "live" || rawStatus === "past" ? rawStatus : "upcoming";

  if (status === "upcoming" && sessionDate && Number.isFinite(sessionDate.getTime()) && sessionDate < now) {
    const twoHoursAgo = new Date(now.getTime() - 2 * 60 * 60 * 1000);
    status = sessionDate < twoHoursAgo ? "past" : "live";
  }

  const advancedFeatures = raw.advanced_features && typeof raw.advanced_features === "object"
    ? raw.advanced_features
    : {};

  return {
    id: raw.id,
    title: raw.title || "Untitled session",
    description: raw.description || raw.summary || "",
    speaker_name: raw.speaker_name || undefined,
    speaker_role: raw.speaker_role || undefined,
    date_time: raw.date_time || raw.scheduled_at || "",
    speaker_profile_url: raw.speaker_profile_url || raw.speaker_image_url || undefined,
    brand_logo_url: raw.brand_logo_url || raw.co_brand_logo_url || undefined,
    webinar_image_url: raw.webinar_image_url || raw.cover_image_url || undefined,
    about_content: raw.about_content || raw.description || undefined,
    is_paid: raw.is_paid === true,
    price: Number.isFinite(Number(raw.price_amount ?? raw.price)) ? Number(raw.price_amount ?? raw.price) : 0,
    currency: typeof raw.currency === "string" ? raw.currency : "USD",
    duration_minutes: Number.isFinite(Number(raw.duration_minutes)) ? Number(raw.duration_minutes) : undefined,
    registration_open: raw.registration_open !== false,
    status,
    max_attendees: Number.isFinite(Number(raw.capacity ?? raw.max_attendees)) ? Number(raw.capacity ?? raw.max_attendees) : 0,
    registration_count: Number.isFinite(Number(raw.registration_count)) ? Number(raw.registration_count) : 0,
    sponsor_logos: Array.isArray(raw.sponsor_logos) ? raw.sponsor_logos : [],
    speaker_images: Array.isArray(raw.speaker_images) ? raw.speaker_images : [],
    q_and_a: Array.isArray(raw.q_and_a) ? raw.q_and_a : [],
    advanced_features: advancedFeatures,
    created_at: raw.created_at || raw.date_time || "",
    type: raw.type || (raw.is_paid === true ? "premium" : "free"),
    recording_url: raw.recording_url || undefined,
    streaming_url: raw.streaming_url || raw.stream_or_join_url || undefined,
    sponsors: Array.isArray(raw.sponsors) ? raw.sponsors.map((s: any) => ({
      id: s.id,
      name: s.name,
      tier: s.tier,
      logo_url: s.logo_url,
      website_url: s.website_url
    })) : [],
    metadata: {
      ...(raw.metadata && typeof raw.metadata === "object" ? raw.metadata : {}),
      ...(raw.sponsor_broker_name || raw.co_brand_name ? { partner_name: raw.sponsor_broker_name || raw.co_brand_name } : {}),
      ...(raw.co_brand_name ? { co_brand_name: raw.co_brand_name } : {}),
      ...(raw.co_brand_banner_url ? { co_brand_banner_url: raw.co_brand_banner_url } : {}),
      agenda: Array.isArray(raw.agenda) ? raw.agenda.filter((item: unknown) => typeof item === "string") : [],
      learning_points: Array.isArray(raw.learning_points) ? raw.learning_points.filter((item: unknown) => typeof item === "string") : Array.isArray(advancedFeatures.learning_points)
        ? advancedFeatures.learning_points.filter((item: unknown) => typeof item === "string")
        : [],
      author_bio: typeof advancedFeatures.author_bio === "string"
        ? advancedFeatures.author_bio
        : typeof advancedFeatures.speaker_bio === "string"
          ? advancedFeatures.speaker_bio
          : undefined
    }
  };
};

export const mapLead = (raw: any): any => ({
  id: raw.id,
  email: raw.email || '',
  name: raw.full_name || raw.name || raw.crm_metadata?.name || raw.email?.split('@')[0] || 'Anonymous',
  source: raw.source || 'Organic Discovery',
  created_at: raw.created_at,
  stage: raw.stage || 'NEW',
  status: raw.stage || 'NEW', // compatibility
  score: Number(raw.score) || 0,
  is_hot: Boolean(raw.is_hot),
  last_action_at: raw.last_action_at,
  conversion_probability: Number(raw.conversion_probability) || 0,
  priority_tag: raw.priority_tag || 'Standard',
  referred_by_code: raw.referred_by_code,
  assigned_to: raw.assigned_to,
  crm_metadata: typeof raw.crm_metadata === 'string' ? JSON.parse(raw.crm_metadata) : (raw.crm_metadata || {}),
  metadata: typeof raw.metadata === 'string' ? JSON.parse(raw.metadata) : (raw.metadata || {}),
  active_licenses: Array.isArray(raw.bot_licenses) ? raw.bot_licenses.length : 0,
  webinar_count: Array.isArray(raw.webinar_registrations) ? raw.webinar_registrations.length : 0,
});

export const mapReview = (raw: any): Review => ({
  id: raw.id,
  name: raw.name || 'Anonymous Node',
  role: raw.role || 'Institutional Trader',
  text: raw.text || '',
  rating: Number(raw.rating) || 5,
  created_at: raw.created_at,
  image_url: raw.image_url || `https://ui-avatars.com/api/?name=${encodeURIComponent(raw.name || 'A')}&background=10b981&color=fff`,
  region: raw.region || 'Global',
  status: raw.status || 'pending',
  priority: Number(raw.priority) || 0,
});

export const mapMarketTicker = (raw: any): any => ({
  id: raw.id,
  symbol: raw.symbol?.toUpperCase() || '',
  price: Number(raw.price) || 0,
  change: Number(raw.change) || 0,
  change_percent: Number(raw.change_percent) || 0,
  volume: Number(raw.volume) || 0,
  last_updated: raw.last_updated || raw.updated_at,
  high_24h: Number(raw.high_24h) || 0,
  low_24h: Number(raw.low_24h) || 0,
});
