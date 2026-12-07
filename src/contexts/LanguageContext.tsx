import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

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

export type TranslationDictionary = {
  hero_world_class: string;
  hero_inst_fx: string;
  hero_macro: string;
  hero_sub: string;
  badge_research: string;
  cta_request: string;
  cta_results: string;
  cta_calendar: string;
  cta_explore: string;
  nav_home: string;
  nav_ecosystem: string;
  nav_market: string;
  nav_calendar: string;
  nav_tradebook: string;
  nav_calculators: string;
  nav_algos: string;
  nav_academy: string;
  nav_research: string;
  nav_webinars: string;
  nav_pricing: string;
  nav_about: string;
  portal: string;
  payment_notice: string;
  wf_mt5_title: string;
  wf_mt5_desc: string;
  wf_audit_title: string;
  wf_audit_desc: string;
  wf_wire_title: string;
  wf_wire_desc: string;
  sec_news_heading: string;
  sec_news_sub: string;
  sec_news_cta: string;
};

export type TranslationKey = keyof TranslationDictionary;

interface LanguageContextProps {
  language: LanguageCode;
  setLanguage: (lang: LanguageCode) => void;
  t: (key: string) => string;
  isRtl: boolean;
}

const LanguageContext = createContext<LanguageContextProps | null>(null);

const translations: Record<LanguageCode, TranslationDictionary> = {
  en: {
    hero_world_class: "Precision Tradebook,",
    hero_inst_fx: "Institutional FX",
    hero_macro: "& Macro.",
    hero_sub:
      "Build, audit, and run transparent MQL4, MQL5, Python, and PineScript rules on your own MT5 or broker account, with read-only execution sync and strict drawdown limits.",
    badge_research: "Institutional Desk Infrastructure",
    cta_request: "Unlock Tradebook Pro ($10/mo)",
    cta_results: "Macro Intelligence",
    cta_calendar: "Economic Calendar",
    cta_explore: "Explore",
    nav_home: "Home",
    nav_ecosystem: "Ecosystem",
    nav_market: "Markets",
    nav_calendar: "Calendar",
    nav_tradebook: "Tradebook",
    nav_calculators: "Calculators",
    nav_algos: "Algos",
    nav_academy: "Courses",
    nav_research: "Courses",
    nav_webinars: "Webinars",
    nav_pricing: "Pricing",
    nav_about: "About",
    portal: "Portal",
    payment_notice:
      "Automated USDT/USDC crypto checkout and verified CRM coupon codes for instant 30-day access",
    wf_mt5_title: "MT5 & Tradebook",
    wf_mt5_desc: "Read-only sync and fast logging for FX, gold, and crypto trades.",
    wf_audit_title: "Pre-Trade Risk Audit",
    wf_audit_desc: "Position sizing, liquidation buffers, and prop-firm drawdown limits.",
    wf_wire_title: "24/7 Macro Wire",
    wf_wire_desc: "CPI, FOMC, and gold order-flow updates with scenario levels.",
    sec_news_heading: "Gold, FX, and macro briefings",
    sec_news_sub: "Live wire coverage with asset bias levels and scheduled catalyst scenarios.",
    sec_news_cta: "Open Market Intelligence",
  },
  ar: {
    hero_world_class: "سجل تداول دقيق،",
    hero_inst_fx: "الفوركس المؤسسي",
    hero_macro: "والتحليل الكلي.",
    hero_sub:
      "صمّم وراجع وشغّل قواعد MQL4 وMQL5 وPython وPineScript بشفافية على حساب MT5 أو الوسيط الخاص بك، مع مزامنة للقراءة فقط وضوابط صارمة للسحب.",
    badge_research: "بنية التحليل والتداول المؤسسي",
    cta_request: "تفعيل Tradebook Pro ($10/شهرياً)",
    cta_results: "استكشف مكتب الماكرو",
    cta_calendar: "التقويم الاقتصادي",
    cta_explore: "استكشف",
    nav_home: "الرئيسية",
    nav_ecosystem: "النظام البيئي",
    nav_market: "الأسواق",
    nav_calendar: "التقويم",
    nav_tradebook: "سجل التداول",
    nav_calculators: "الحاسبات",
    nav_algos: "الخوارزميات",
    nav_academy: "الدورات",
    nav_research: "الدورات",
    nav_webinars: "الندوات",
    nav_pricing: "الأسعار",
    nav_about: "من نحن",
    portal: "البوابة",
    payment_notice:
      "دفع تلقائي بعملات USDT/USDC أو عبر أكواد تفعيل CRM المعتمدة لوصول فوري لمدة 30 يوماً",
    wf_mt5_title: "ربط MT5 ودفتر التداول",
    wf_mt5_desc: "مزامنة للقراءة فقط وتوثيق سريع لصفقات الفوركس والذهب والعملات الرقمية.",
    wf_audit_title: "تدقيق المخاطر قبل الصفقة",
    wf_audit_desc: "حساب حجم العقود وهوامش التصفية وحدود التراجع لشركات التمويل.",
    wf_wire_title: "النشرات الكلية على مدار الساعة",
    wf_wire_desc: "تحديثات التضخم والفيدرالي وتدفقات الذهب مع مستويات السيناريو.",
    sec_news_heading: "تحليلات الذهب والفوركس والأسواق الكلية",
    sec_news_sub: "تغطية حية للأسواق مع مستويات الاتجاه وسيناريوهات المحفزات الاقتصادية.",
    sec_news_cta: "فتح مركز استخبارات السوق",
  },
  "zh-hans": {
    hero_world_class: "精准交易账本，",
    hero_inst_fx: "机构外汇黄金",
    hero_macro: "与宏观情报。",
    hero_sub:
      "在您自己的 MT5 与受监管经纪商账户中构建、审计并运行透明的 MQL4、MQL5、Python 与 PineScript 策略，配合只读执行同步与严格回撤风控。",
    badge_research: "机构宏观与量化研究台",
    cta_request: "开通 Tradebook Pro ($10/月)",
    cta_results: "探索宏观情报",
    cta_calendar: "财经日历",
    cta_explore: "探索工具",
    nav_home: "首页",
    nav_ecosystem: "生态矩阵",
    nav_market: "市场情报",
    nav_calendar: "财经日历",
    nav_tradebook: "交易账本",
    nav_calculators: "计算工具",
    nav_algos: "定制算法",
    nav_academy: "量化课程",
    nav_research: "量化课程",
    nav_webinars: "直播讲座",
    nav_pricing: "方案定价",
    nav_about: "关于我们",
    portal: "终端入口",
    payment_notice:
      "支持 USDT/USDC 自动结算与认证 CRM 优惠码，即时开通 30 天使用权限",
    wf_mt5_title: "MT5 与交易账本",
    wf_mt5_desc: "外汇、黄金与加密交易的只读同步及高速复盘记录。",
    wf_audit_title: "盘前风险审计",
    wf_audit_desc: "仓位测算、强平缓冲与自营考核回撤红线校验。",
    wf_wire_title: "全天候宏观快讯",
    wf_wire_desc: "CPI、美联储决议与黄金订单流更新，附关键情景价位。",
    sec_news_heading: "黄金、外汇与宏观深度简报",
    sec_news_sub: "实时市场快讯，涵盖核心资产偏向与重要数据情景预案。",
    sec_news_cta: "打开市场情报中心",
  },
  de: {
    hero_world_class: "Präzises Tradebook,",
    hero_inst_fx: "institutionelles FX",
    hero_macro: "& Makro.",
    hero_sub:
      "Erstellen, prüfen und betreiben Sie transparente MQL4-, MQL5-, Python- und PineScript-Regeln auf Ihrem eigenen MT5- oder Broker-Konto, mit schreibgeschützter Synchronisierung und klaren Drawdown-Grenzen.",
    badge_research: "Institutioneller Research Desk",
    cta_request: "Tradebook Pro freischalten ($10/Monat)",
    cta_results: "Makro-Desk öffnen",
    cta_calendar: "Wirtschaftskalender",
    cta_explore: "Erkunden",
    nav_home: "Startseite",
    nav_ecosystem: "Ökosystem",
    nav_market: "Märkte",
    nav_calendar: "Kalender",
    nav_tradebook: "Tradebook",
    nav_calculators: "Rechner",
    nav_algos: "Algos",
    nav_academy: "Kurse",
    nav_research: "Kurse",
    nav_webinars: "Webinare",
    nav_pricing: "Preise",
    nav_about: "Über uns",
    portal: "Portal",
    payment_notice:
      "Automatisierte USDT/USDC-Zahlung und verifizierte CRM-Gutscheincodes für sofortige 30-Tage-Freischaltung",
    wf_mt5_title: "MT5 & Tradebook",
    wf_mt5_desc: "Nur-Lese-Synchronisierung und schnelle Erfassung für FX-, Gold- und Krypto-Trades.",
    wf_audit_title: "Pre-Trade Risiko-Audit",
    wf_audit_desc: "Positionsgröße, Liquidationspuffer und Prop-Firm-Drawdown-Limits.",
    wf_wire_title: "24/7 Makro-Wire",
    wf_wire_desc: "CPI-, FOMC- und Gold-Orderflow-Updates mit Szenario-Leveln.",
    sec_news_heading: "Gold-, FX- und Makro-Briefings",
    sec_news_sub: "Live-Marktberichte mit Asset-Bias-Levels und geplanten Katalysator-Szenarien.",
    sec_news_cta: "Market Intelligence öffnen",
  },
  fr: {
    hero_world_class: "Tradebook précis,",
    hero_inst_fx: "FX institutionnel",
    hero_macro: "& Macro.",
    hero_sub:
      "Concevez, auditez et exécutez des règles transparentes en MQL4, MQL5, Python et PineScript sur votre propre compte MT5 ou courtier régulé, avec synchronisation en lecture seule et limites strictes de drawdown.",
    badge_research: "Bureau de Recherche Quantitative",
    cta_request: "Activer Tradebook Pro ($10/mois)",
    cta_results: "Explorer le Desk Macro",
    cta_calendar: "Calendrier économique",
    cta_explore: "Explorer",
    nav_home: "Accueil",
    nav_ecosystem: "Écosystème",
    nav_market: "Marchés",
    nav_calendar: "Calendrier",
    nav_tradebook: "Tradebook",
    nav_calculators: "Calculateurs",
    nav_algos: "Algos",
    nav_academy: "Cours",
    nav_research: "Cours",
    nav_webinars: "Webinaires",
    nav_pricing: "Tarifs",
    nav_about: "À propos",
    portal: "Portail",
    payment_notice:
      "Paiement automatisé en USDT/USDC et codes CRM vérifiés pour un accès immédiat de 30 jours",
    wf_mt5_title: "MT5 & Tradebook",
    wf_mt5_desc: "Synchronisation en lecture seule et journalisation rapide pour le FX, l'or et la crypto.",
    wf_audit_title: "Audit de risque pré-trade",
    wf_audit_desc: "Dimensionnement des positions, marges de liquidation et limites de drawdown.",
    wf_wire_title: "Fil Macro 24/7",
    wf_wire_desc: "Mises à jour IPC, FOMC et flux sur l'or avec niveaux de scénario.",
    sec_news_heading: "Briefings Or, FX et Macroéconomie",
    sec_news_sub: "Couverture en direct avec biais d'actifs et scénarios de catalyseurs économiques.",
    sec_news_cta: "Ouvrir Market Intelligence",
  },
  es: {
    hero_world_class: "Tradebook preciso,",
    hero_inst_fx: "FX institucional",
    hero_macro: "y Macro.",
    hero_sub:
      "Diseñe, audite y opere reglas transparentes en MQL4, MQL5, Python y PineScript en su propia cuenta MT5 o bróker regulado, con sincronización de solo lectura y límites claros de drawdown.",
    badge_research: "Mesa de Análisis Cuantitativo",
    cta_request: "Activar Tradebook Pro ($10/mes)",
    cta_results: "Explorar Mesa Macro",
    cta_calendar: "Calendario económico",
    cta_explore: "Explorar",
    nav_home: "Inicio",
    nav_ecosystem: "Ecosistema",
    nav_market: "Mercados",
    nav_calendar: "Calendario",
    nav_tradebook: "Tradebook",
    nav_calculators: "Calculadoras",
    nav_algos: "Algos",
    nav_academy: "Cursos",
    nav_research: "Cursos",
    nav_webinars: "Webinarios",
    nav_pricing: "Precios",
    nav_about: "Nosotros",
    portal: "Portal",
    payment_notice:
      "Pago automatizado con USDT/USDC y códigos CRM verificados para acceso inmediato por 30 días",
    wf_mt5_title: "MT5 y Tradebook",
    wf_mt5_desc: "Sincronización de solo lectura y registro rápido para operaciones de FX, oro y cripto.",
    wf_audit_title: "Auditoría de riesgo previa",
    wf_audit_desc: "Cálculo de lotaje, márgenes de liquidación y límites de drawdown.",
    wf_wire_title: "Cable Macro 24/7",
    wf_wire_desc: "Actualizaciones de IPC, FOMC y flujo en oro con niveles de escenario.",
    sec_news_heading: "Análisis de Oro, FX y Macroeconomía",
    sec_news_sub: "Cobertura en vivo con niveles de sesgo por activo y escenarios de catalizadores.",
    sec_news_cta: "Abrir Inteligencia de Mercado",
  },
  hi: {
    hero_world_class: "सटीक ट्रेडबुक,",
    hero_inst_fx: "संस्थागत FX",
    hero_macro: "और मैक्रो।",
    hero_sub:
      "अपने स्वयं के MT5 या विनियमित ब्रोकर खाते पर पारदर्शी MQL4, MQL5, Python और PineScript नियम बनाएं, ऑडिट करें और चलाएं, रीड-ओनली सिंक और सख्त ड्रॉडाउन सीमाओं के साथ।",
    badge_research: "संस्थागत क्वांट अनुसंधान डेस्क",
    cta_request: "Tradebook Pro अनलॉक करें ($10/माह)",
    cta_results: "मैक्रो डेस्क देखें",
    cta_calendar: "आर्थिक कैलेंडर",
    cta_explore: "देखें",
    nav_home: "होम",
    nav_ecosystem: "इकोसिस्टम",
    nav_market: "बाज़ार",
    nav_calendar: "कैलेंडर",
    nav_tradebook: "ट्रेडबुक",
    nav_calculators: "कैलकुलेटर",
    nav_algos: "एल्गो",
    nav_academy: "कोर्स",
    nav_research: "कोर्स",
    nav_webinars: "वेबिनार",
    nav_pricing: "कीमतें",
    nav_about: "हमारे बारे में",
    portal: "पोर्टल",
    payment_notice:
      "स्वचालित USDT/USDC क्रिप्टो पेमेंट और सत्यापित CRM कूपन कोड से 30 दिनों की तुरंत सुविधा",
    wf_mt5_title: "MT5 और ट्रेडबुक",
    wf_mt5_desc: "FX, गोल्ड और क्रिप्टो ट्रेड के लिए रीड-ओनली सिंक और तेज़ जर्नल लॉगिंग।",
    wf_audit_title: "प्री-ट्रेड रिस्क ऑडिट",
    wf_audit_desc: "पोजिशन साइजिंग, लिक्विडेशन बफर और प्रॉप-फर्म ड्रॉडाउन सीमाएं।",
    wf_wire_title: "24/7 मैक्रो वायर",
    wf_wire_desc: "CPI, FOMC और गोल्ड ऑर्डर-फ्लो अपडेट्स सटीक परिदृश्य स्तरों के साथ।",
    sec_news_heading: "गोल्ड, FX और मैक्रो मार्केट ब्रीफिंग",
    sec_news_sub: "प्रमुख एसेट बायस स्तरों और आगामी आर्थिक उत्प्रेरक परिदृश्यों के साथ लाइव कवरेज।",
    sec_news_cta: "मार्केट इंटेलिजेंस खोलें",
  },
};

const STORAGE_KEY = "ifx_locale";

function isLanguageCode(value: string | null | undefined): value is LanguageCode {
  return Boolean(value && Object.prototype.hasOwnProperty.call(translations, value));
}

function detectLocaleFromPath(): LanguageCode | null {
  if (typeof window === "undefined") return null;
  const seg = window.location.pathname.split("/").filter(Boolean)[0]?.toLowerCase();
  if (seg && (SUPPORTED_LOCALE_PREFIXES as ReadonlyArray<string>).includes(seg)) {
    return seg as LanguageCode;
  }
  return null;
}

function applyDocumentLocale(lang: LanguageCode) {
  if (typeof document === "undefined") return;
  document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
  document.documentElement.lang = lang === "zh-hans" ? "zh-Hans" : lang;
}

export const LanguageProvider = ({ children }: { children: ReactNode }) => {
  const [language, setLanguageState] = useState<LanguageCode>(() => {
    const pathLocale = detectLocaleFromPath();
    if (pathLocale) return pathLocale;

    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (isLanguageCode(saved)) return saved;
    } catch {
      // ignore storage errors
    }

    if (typeof navigator !== "undefined" && navigator.language) {
      const lower = navigator.language.toLowerCase();
      if (lower.startsWith("zh")) return "zh-hans";
      const two = lower.slice(0, 2);
      if (isLanguageCode(two)) return two;
    }

    return "en";
  });

  const setLanguage = useCallback((lang: LanguageCode) => {
    if (!isLanguageCode(lang)) return;
    setLanguageState(lang);
    applyDocumentLocale(lang);
    try {
      localStorage.setItem(STORAGE_KEY, lang);
    } catch {
      // ignore storage errors
    }
  }, []);

  const t = useCallback(
    (key: string): string => {
      const activeTable: Record<string, string> = translations[language];
      const englishTable: Record<string, string> = translations.en;
      const activeVal = activeTable[key];
      if (typeof activeVal === "string" && activeVal.length > 0) return activeVal;
      const fallbackVal = englishTable[key];
      if (typeof fallbackVal === "string" && fallbackVal.length > 0) return fallbackVal;
      return key;
    },
    [language]
  );

  const isRtl = language === "ar";

  useEffect(() => {
    applyDocumentLocale(language);
  }, [language]);

  // Auto-detect visitor language from IP country (/api/geo) when no manual selection or localized URL exists
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (detectLocaleFromPath()) return;
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (isLanguageCode(saved)) return;
    } catch {
      // ignore storage errors
    }

    let cancelled = false;
    fetch("/api/geo", { headers: { Accept: "application/json" } })
      .then((res) => (res.ok ? res.json() : null))
      .then((json: { data?: { language?: string } } | null) => {
        if (cancelled) return;
        const detected = json?.data?.language;
        if (isLanguageCode(detected) && detected !== "en") {
          setLanguageState(detected);
          applyDocumentLocale(detected);
        }
      })
      .catch(() => {
        // Keep English / navigator fallback silently
      });

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const handleStorage = (event: StorageEvent) => {
      if (event.key === STORAGE_KEY && isLanguageCode(event.newValue)) {
        setLanguageState(event.newValue);
      }
    };
    const handlePopState = () => {
      const pathLocale = detectLocaleFromPath();
      if (pathLocale) {
        setLanguageState(pathLocale);
        try {
          localStorage.setItem(STORAGE_KEY, pathLocale);
        } catch {
          // ignore storage errors
        }
      }
    };
    window.addEventListener("storage", handleStorage);
    window.addEventListener("popstate", handlePopState);
    return () => {
      window.removeEventListener("storage", handleStorage);
      window.removeEventListener("popstate", handlePopState);
    };
  }, []);

  const contextValue = useMemo<LanguageContextProps>(
    () => ({ language, setLanguage, t, isRtl }),
    [language, setLanguage, t, isRtl]
  );

  return (
    <LanguageContext.Provider value={contextValue}>
      {children}
    </LanguageContext.Provider>
  );
};

export const useLanguage = () => {
  const context = useContext(LanguageContext);
  if (!context) throw new Error("useLanguage must be used inside <LanguageProvider>");
  return context;
};
