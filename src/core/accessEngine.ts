export interface Entitlement {
  feature: string;
  active: boolean;
  expires_at: string | null;
}

export interface PlatformAccess {
  signals: boolean;
  algo: boolean;
  academy: boolean;
  academyCohort: boolean;
  tradebook: boolean;
  tradebookPro: boolean;
  webinars: boolean;
  admin: boolean;
  revenue: boolean;
  crm: boolean;
  fulfillment: boolean;
  logs: boolean;
}

const TRADEBOOK_PRO_FEATURES = new Set([
  "tradebook_pro",
  "tradebook_10_pass",
  "tradebook_10_monthly",
  "tradebook-pro-monthly",
  "tradebook_pro_lifetime",
  "owner_full_access",
  "signals",
]);

const ACADEMY_COHORT_FEATURES = new Set([
  "academy",
  "academy_cohort",
  "academy_full_99",
  "academy_partner_unlock",
  "owner_full_access",
]);

export const getAccess = (userProfile: any, entitlements: Entitlement[] = []): PlatformAccess => {
  const access: PlatformAccess = {
    signals: false,
    algo: false,
    academy: false,
    academyCohort: false,
    tradebook: true,
    tradebookPro: false,
    webinars: false,
    admin: false,
    revenue: false,
    crm: false,
    fulfillment: false,
    logs: false,
  };

  if (!userProfile) return access;

  const role = String(userProfile.role || "trader").toLowerCase();

  switch (role) {
    case "admin":
    case "owner":
      return {
        signals: true,
        algo: true,
        academy: true,
        academyCohort: true,
        tradebook: true,
        tradebookPro: true,
        webinars: true,
        admin: true,
        revenue: true,
        crm: true,
        fulfillment: true,
        logs: true,
      };
    case "sales_agent":
      return {
        ...access,
        admin: true,
        signals: true,
        crm: true,
        webinars: true,
      };
    case "support":
      return {
        ...access,
        admin: true,
        academy: true,
        academyCohort: true,
        crm: true,
        fulfillment: true,
      };
    case "analyst":
      return {
        ...access,
        admin: true,
        signals: true,
        tradebookPro: true,
        revenue: true,
        logs: true,
      };
  }

  const nowMs = Date.now();

  for (const e of entitlements) {
    if (!e || !e.active) continue;
    if (e.expires_at) {
      const exp = Date.parse(e.expires_at);
      if (Number.isFinite(exp) && exp < nowMs) continue;
    }
    const feat = String(e.feature || "").trim().toLowerCase();
    if (!feat) continue;

    if (TRADEBOOK_PRO_FEATURES.has(feat)) {
      access.tradebookPro = true;
      access.signals = true;
    }
    if (ACADEMY_COHORT_FEATURES.has(feat)) {
      access.academy = true;
      access.academyCohort = true;
    }
    if (feat === "algo" || feat === "webinars" || feat === "signals") {
      access[feat] = true;
    }
  }

  if (userProfile.isPro) {
    access.signals = true;
    access.algo = true;
    access.tradebookPro = true;
    access.webinars = true;
  }

  return access;
};
