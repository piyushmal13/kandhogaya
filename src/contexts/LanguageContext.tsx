import React, { createContext, useContext, useState, useEffect, ReactNode } from "react";

export type LanguageCode = "en" | "ar" | "zh-hans" | "de" | "fr" | "es" | "hi";

export const SUPPORTED_LOCALE_PREFIXES: ReadonlyArray<Exclude<LanguageCode, "en">> = [
  "ar",
  "zh-hans",
  "de",
  "fr",
  "es",
  "hi",
];

export const LOCALE_LABELS: Record<LanguageCode, string> = {
  en: "English (Global)",
  ar: "العربية (MENA)",
  "zh-hans": "简体中文 (APAC/China)",
  de: "Deutsch (Europe)",
  fr: "Français (Europe)",
  es: "Español (Global)",
  hi: "हिन्दी (India)",
};

interface LanguageContextProps {
  language: LanguageCode;
  setLanguage: (lang: LanguageCode) => void;
  t: (key: string) => string;
  isRtl: boolean;
}

const LanguageContext = createContext<LanguageContextProps | null>(null);

const translations: Record<LanguageCode, Record<string, string>> = {
  en: {
    hero_world_class: "World-Class",
    hero_inst_fx: "Institutional FX",
    hero_macro: "& Macro.",
    hero_sub: "Build, audit, and run transparent systematic Expert Advisors (EAs) and quantitative risk workflows. Deploy client-owned MQL4/MQL5, Python, or PineScript logic on your own MT5 or broker environment with deterministic execution guardrails.",
    badge_research: "Institutional Research Desk",
    cta_request: "Unlock Tradebook Pro ($10/mo)",
    cta_results: "Explore Macro Desk",
    cta_explore: "Explore",
    nav_home: "Home",
    nav_ecosystem: "Ecosystem",
    nav_webinars: "Webinars",
    nav_market: "Marketplace",
    nav_research: "Courses",
    nav_academy: "Courses",
    nav_about: "About",
    portal: "Portal",
    payment_notice: "Automated USDT/USDC crypto checkout & verified CRM coupon codes — instant 30-day rolling unlock"
  },
  ar: {
    hero_world_class: "معايير عالمية",
    hero_inst_fx: "الفوركس المؤسسي",
    hero_macro: "والتحليل الكلي.",
    hero_sub: "صمّم وراجع وشغّل خوارزميات تداول شفافة (MQL4/MQL5 وPython وPineScript) وسير عمل إدارة المخاطر الكمي مباشرة ضمن بيئة MT5 والوسيط المرخص الخاصة بك مع ضوابط حماية السحب.",
    badge_research: "مكتب الأبحاث الكمي المؤسسي",
    cta_request: "افتح Tradebook Pro ($10/شهرياً)",
    cta_results: "استكشف مكتب الماكرو",
    cta_explore: "استكشف",
    nav_home: "الرئيسية",
    nav_ecosystem: "النظام البيئي",
    nav_webinars: "الندوات المباشرة",
    nav_market: "الخوارزميات",
    nav_research: "الدورات",
    nav_academy: "الدورات",
    nav_about: "من نحن",
    portal: "البوابة",
    payment_notice: "دفع تلقائي بعملات USDT/USDC أو عبر أكواد تفعيل CRM المعتمدة — وصول فوري لمدة 30 يوماً"
  },
  "zh-hans": {
    hero_world_class: "机构级标准",
    hero_inst_fx: "全球外汇黄金",
    hero_macro: "与宏观量化。",
    hero_sub: "构建、审计并运行透明的白盒量化策略 (MQL4/MQL5、Python、PineScript) 与风险控制系统，直接在您自己的 MT5 与受监管经纪商账户中执行确定性风控护栏。",
    badge_research: "机构宏观与量化研究台",
    cta_request: "解锁 Tradebook Pro ($10/月)",
    cta_results: "探索宏观情报台",
    cta_explore: "探索工具",
    nav_home: "首页",
    nav_ecosystem: "生态矩阵",
    nav_webinars: "周末直播",
    nav_market: "定制算法",
    nav_research: "量化课程",
    nav_academy: "量化课程",
    nav_about: "关于我们",
    portal: "终端入口",
    payment_notice: "支持 USDT/USDC 链上自动结算与认证 CRM 优惠码 — 即时开通 30 天专业权限"
  },
  de: {
    hero_world_class: "Weltklasse",
    hero_inst_fx: "Institutionelles FX",
    hero_macro: "& Makro.",
    hero_sub: "Entwickeln, prüfen und betreiben Sie transparente systematische Expert Advisors (MQL4/MQL5, Python, PineScript) und quantitative Risiko-Workflows direkt in Ihrer eigenen MT5-Brokerumgebung.",
    badge_research: "Institutioneller Research Desk",
    cta_request: "Tradebook Pro freischalten ($10/Monat)",
    cta_results: "Makro Desk ansehen",
    cta_explore: "Erkunden",
    nav_home: "Startseite",
    nav_ecosystem: "Ökosystem",
    nav_webinars: "Webinare",
    nav_market: "Algorithmen",
    nav_research: "Kurse",
    nav_academy: "Kurse",
    nav_about: "Über uns",
    portal: "Portal",
    payment_notice: "Automatisierte USDT/USDC-Krypto-Abrechnung & verifizierte CRM-Gutscheincodes — sofortige 30-Tage-Freischaltung"
  },
  fr: {
    hero_world_class: "Classe Mondiale",
    hero_inst_fx: "FX Institutionnel",
    hero_macro: "& Macro.",
    hero_sub: "Concevez, auditez et déployez des Expert Advisors transparents (MQL4/MQL5, Python, PineScript) et des outils de gestion quantitative du risque directement sur votre environnement MT5 et courtier régulé.",
    badge_research: "Bureau de Recherche Quantitative",
    cta_request: "Activer Tradebook Pro ($10/mois)",
    cta_results: "Explorer le Desk Macro",
    cta_explore: "Explorer",
    nav_home: "Accueil",
    nav_ecosystem: "Écosystème",
    nav_webinars: "Webinaires",
    nav_market: "Algorithmes",
    nav_research: "Cours",
    nav_academy: "Cours",
    nav_about: "À Propos",
    portal: "Portail",
    payment_notice: "Paiement automatisé USDT/USDC et codes partenaires CRM vérifiés — accès immédiat de 30 jours"
  },
  es: {
    hero_world_class: "Clase Mundial",
    hero_inst_fx: "FX Institucional",
    hero_macro: "y Macro.",
    hero_sub: "Diseñe, audite y opere Expert Advisors transparentes (MQL4/MQL5, Python, PineScript) y flujos cuantitativos de control de riesgo directamente en su propio entorno MT5 y bróker regulado.",
    badge_research: "Mesa de Análisis Cuantitativo",
    cta_request: "Activar Tradebook Pro ($10/mes)",
    cta_results: "Explorar Mesa Macro",
    cta_explore: "Explorar",
    nav_home: "Inicio",
    nav_ecosystem: "Ecosistema",
    nav_webinars: "Webinarios",
    nav_market: "Algoritmos",
    nav_research: "Cursos",
    nav_academy: "Cursos",
    nav_about: "Nosotros",
    portal: "Portal",
    payment_notice: "Checkout automatizado USDT/USDC y códigos verificados CRM — activación inmediata por 30 días"
  },
  hi: {
    hero_world_class: "विश्व-स्तरीय",
    hero_inst_fx: "संस्थागत FX",
    hero_macro: "और मैक्रो।",
    hero_sub: "अपने स्वयं के MT5 और विनियमित ब्रोकर वातावरण पर पारदर्शी MQL4/MQL5, Python और PineScript सिस्टेमेटिक रणनीतियाँ तथा सख्त ड्रॉडाउन जोखिम नियंत्रण वर्कफ़्लो तैयार और ऑडिट करें।",
    badge_research: "संस्थागत क्वांट अनुसंधान डेस्क",
    cta_request: "Tradebook Pro अनलॉक करें ($10/माह)",
    cta_results: "मैक्रो डेस्क देखें",
    cta_explore: "एक्सप्लोर करें",
    nav_home: "होम",
    nav_ecosystem: "इकोसिस्टम",
    nav_webinars: "वेबिनार",
    nav_market: "एल्गोरिदम",
    nav_research: "कोर्स",
    nav_academy: "कोर्स",
    nav_about: "हमारे बारे में",
    portal: "पोर्टल",
    payment_notice: "स्वचालित USDT/USDC क्रिप्टो चेकआउट और सत्यापित CRM कूपन कोड — 30-दिवसीय तत्काल एक्सेस"
  }
};

function detectLocaleFromPath(): LanguageCode | null {
  if (typeof window === "undefined") return null;
  const seg = window.location.pathname.split("/").filter(Boolean)[0]?.toLowerCase();
  if (seg && (SUPPORTED_LOCALE_PREFIXES as ReadonlyArray<string>).includes(seg)) {
    return seg as LanguageCode;
  }
  return null;
}

export const LanguageProvider = ({ children }: { children: ReactNode }) => {
  const [language, setLanguageState] = useState<LanguageCode>(() => {
    const pathLocale = detectLocaleFromPath();
    if (pathLocale) return pathLocale;

    try {
      const saved = localStorage.getItem("ifx_locale") as LanguageCode;
      if (saved && translations[saved]) return saved;
    } catch {
      // ignore storage errors
    }

    if (typeof navigator !== "undefined" && navigator.language) {
      const lower = navigator.language.toLowerCase();
      if (lower.startsWith("zh")) return "zh-hans";
      const two = lower.slice(0, 2) as LanguageCode;
      if (two && translations[two]) return two;
    }

    return "en";
  });

  const setLanguage = (lang: LanguageCode) => {
    if (translations[lang]) {
      setLanguageState(lang);
      try {
        localStorage.setItem("ifx_locale", lang);
      } catch {
        // ignore storage errors
      }
    }
  };

  const t = (key: string): string => {
    return translations[language]?.[key] ?? translations["en"]?.[key] ?? key;
  };

  const isRtl = language === "ar";

  useEffect(() => {
    document.documentElement.dir = isRtl ? "rtl" : "ltr";
    document.documentElement.lang = language === "zh-hans" ? "zh-Hans" : language;
  }, [language, isRtl]);

  return (
    <LanguageContext.Provider value={{ language, setLanguage, t, isRtl }}>
      {children}
    </LanguageContext.Provider>
  );
};

export const useLanguage = () => {
  const context = useContext(LanguageContext);
  if (!context) throw new Error("useLanguage must be used inside <LanguageProvider>");
  return context;
};
