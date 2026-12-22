import React, { lazy, Suspense, useEffect } from "react";
import { BrowserRouter as Router, Routes, Route, useLocation, Navigate } from "react-router-dom";

import { ErrorBoundary } from "./components/ui/ErrorBoundary";
import { AuthProvider } from "./contexts/AuthContext";
import { LanguageProvider } from "./contexts/LanguageContext";
import { ThemeProvider } from "./contexts/ThemeContext";
import { DataPulseProvider } from "./hooks/useDataPulse";
import { ToastProvider } from "./contexts/ToastContext";
import { StandardLayout, TelemetryBeacon } from "./components/site/StandardLayout";
import { SmoothScrollProvider } from "./components/institutional/SmoothScrollProvider";
import { ProtectedRoute } from "./components/ui/ProtectedRoute";
import { QueryClientProvider } from "@tanstack/react-query";
import { queryClient } from "./lib/reactQuery";
import { loadSystem } from "./core/systemLoader";
import { HelmetProvider } from "react-helmet-async";
import { FeatureGuard } from "./components/ui/FeatureGuard";
import { useReferral } from "./hooks/useReferral";
import { CartProvider } from "./contexts/CartContext";
import { captureAttribution } from "./lib/attribution";
import { hydrateSiteTrackingFromConfig, trackPageView } from "./lib/tracking";
import { LegacyRedirect } from "./components/ui/LegacyRedirect";
import { InstitutionalSkeleton } from "./components/institutional/InstitutionalSkeleton";
import { warmPlatformDataAndRoutes } from "./lib/liveFeedCache";

import Home from "./pages/Home";
const CartSlideover = lazy(() => import("./components/payments/CartSlideover").then(m => ({ default: m.CartSlideover })));
const GlobalAuthModal = lazy(() => import("./components/auth/GlobalAuthModal").then(m => ({ default: m.GlobalAuthModal })));
const NewsletterPopup = lazy(() => import("./components/ui/NewsletterPopup").then(m => ({ default: m.NewsletterPopup })));

// Core Business Product Suites (Lazy chunks)
const Webinars = lazy(() => import("./pages/Webinars").then(m => ({ default: m.Webinars })));
const WebinarDetail = lazy(() => import("./pages/WebinarDetail").then(m => ({ default: m.WebinarDetail })));
const Blog = lazy(() => import("./pages/Blog").then(m => ({ default: m.Blog })));
const BlogDetail = lazy(() => import("./pages/BlogDetail").then(m => ({ default: m.BlogDetail })));
const Intelligence = lazy(() => import("./pages/Intelligence").then(m => ({ default: m.Intelligence })));
const NewsArticleDetail = lazy(() => import("./pages/NewsArticleDetail").then(m => ({ default: m.NewsArticleDetail })));
const EconomicCalendar = lazy(() => import("./pages/EconomicCalendar").then(m => ({ default: m.EconomicCalendar })));
const CalculatorsHub = lazy(() => import("./pages/CalculatorsHub").then(m => ({ default: m.CalculatorsHub })));
const Community = lazy(() => import("./pages/Community").then(m => ({ default: m.Community })));
const Partners = lazy(() => import("./pages/Partners").then(m => ({ default: m.Partners })));
const Brokers = lazy(() => import("./pages/Brokers").then(m => ({ default: m.Brokers })));
const CohortAcademy = lazy(() => import("./pages/Academy").then(m => ({ default: m.Academy })));
const GlobalMarketsAcademy = lazy(() => import("./pages/GlobalMarketsAcademy").then(m => ({ default: m.GlobalMarketsAcademy })));

function Academy() {
  const location = useLocation();
  const params = new URLSearchParams(location.search);
  const localized = /^\/(ar|zh-hans|de|fr|es|hi)\/academy\/?$/.test(location.pathname);
  const cohort = params.has("lesson") || params.get("program") === "cohort" || location.hash === "#curriculum-tracks";
  return cohort || (localized && !params.has("study")) ? <CohortAcademy /> : <GlobalMarketsAcademy />;
}
const ResearchStudio = lazy(() => import("./pages/ResearchStudio").then(m => ({ default: m.ResearchStudio })));
const Algorithms = lazy(() => import("./pages/Algorithms").then(m => ({ default: m.Algorithms })));
const CustomRequestTerminal = lazy(() => import("./pages/CustomRequestTerminal").then(m => ({ default: m.CustomRequestTerminal })));
const Auditor = lazy(() => import("./pages/Auditor").then(m => ({ default: m.Auditor })));
const Developer = lazy(() => import("./pages/Developer").then(m => ({ default: m.Developer })));
const SearchPage = lazy(() => import("./pages/Search").then(m => ({ default: m.Search })));
const Pricing = lazy(() => import("./pages/Pricing").then(m => ({ default: m.Pricing })));
const About = lazy(() => import("./pages/About").then(m => ({ default: m.About })));
const Contact = lazy(() => import("./pages/Contact").then(m => ({ default: m.Contact })));

// Flagship $10 Quant Tradebook Web App
const TradingJournal = lazy(() => import("./pages/TradingJournal").then(m => ({ default: m.TradingJournal })));
const VerifiedTradeCardPage = lazy(() => import("./pages/journal/VerifiedTradeCardPage").then(m => ({ default: m.VerifiedTradeCardPage })));

// Auth, Admin & CRM Command Center
const Login = lazy(() => import("./pages/Login").then(m => ({ default: m.Login })));
const Dashboard = lazy(() => import("./pages/Dashboard").then(m => ({ default: m.Dashboard })));
const Admin = lazy(() => import("./pages/Admin").then(m => ({ default: m.Admin })));
const Settings = lazy(() => import("./pages/Settings").then(m => ({ default: m.Settings })));
const InstitutionalError = lazy(() => import("./pages/Error").then(m => ({ default: m.InstitutionalError })));

// Legal Disclosures
const PrivacyPolicy = lazy(() => import("./pages/legal/PrivacyPolicy").then(m => ({ default: m.PrivacyPolicy })));
const TermsOfService = lazy(() => import("./pages/legal/TermsOfService").then(m => ({ default: m.TermsOfService })));
const RiskDisclosure = lazy(() => import("./pages/legal/RiskDisclosure").then(m => ({ default: m.RiskDisclosure })));
const CookiePolicy = lazy(() => import("./pages/legal/CookiePolicy").then(m => ({ default: m.CookiePolicy })));

export const PreserveLoginRedirect = () => {
  const location = useLocation();
  return (
    <Navigate
      to={{
        pathname: "/login",
        search: location.search,
        hash: location.hash,
      }}
      state={location.state}
      replace
    />
  );
};

function JournalAlias() {
  const { search } = useLocation();
  const incoming = new URLSearchParams(search);
  const output = new URLSearchParams();
  const tab = incoming.get("tab") ?? "";
  if (incoming.get("import") || tab === "import") output.set("tab", "import");
  else if (["log", "risk", "diagnostics", "edge", "playbooks"].includes(tab)) output.set("tab", tab);
  if (incoming.get("upgrade") === "pro" || incoming.get("pro") === "1") output.set("upgrade", "pro");
  return <Navigate to={{ pathname: "/journal", search: output.toString() }} replace />;
}

export const AnimatedRoutes = () => {
  const location = useLocation();
  return (
    <ErrorBoundary key={location.pathname}>
      <Suspense fallback={<InstitutionalSkeleton />}>
        <Routes location={location}>
              <Route path="/" element={<Home />} />

              {/* Markets, Intelligence, Calendar, Research & Blog */}
              <Route path="/intelligence" element={<Intelligence />} />
              <Route path="/intelligence/:id" element={<NewsArticleDetail />} />
              <Route path="/calendar" element={<EconomicCalendar />} />
              <Route path="/calendar/:currency" element={<EconomicCalendar />} />
              <Route path="/research" element={<Academy />} />
              <Route path="/blog" element={<Blog />} />
              <Route path="/blog/:slug" element={<BlogDetail />} />
              <Route path="/playbooks" element={<Blog />} />
              <Route path="/playbooks/:slug" element={<BlogDetail />} />
              <Route path="/search" element={<SearchPage />} />

              {/* Flagship $10 Tradebook & Quant Journal App */}
              <Route path="/journal" element={<TradingJournal />} />
              <Route path="/journal/verified/:hash" element={<VerifiedTradeCardPage />} />
              <Route path="/terminal/journal" element={<JournalAlias />} />
              <Route path="/journal/pro" element={<Navigate to="/journal?upgrade=pro" replace />} />
              <Route path="/tradebook" element={<JournalAlias />} />
              <Route path="/verify/journal/:hash" element={<VerifiedTradeCardPage />} />

              {/* 10 Institutional Calculators */}
              <Route path="/calculators" element={<CalculatorsHub />} />
              <Route path="/calculators/:tool" element={<CalculatorsHub />} />
              <Route path="/calculators/:tool/:pair" element={<CalculatorsHub />} />

              {/* Community & Live Webinars */}
              <Route path="/community" element={<Community />} />
              <Route path="/webinars" element={<FeatureGuard flag="webinars" redirect="/academy"><Webinars /></FeatureGuard>} />
              <Route path="/webinars/:id" element={<WebinarDetail />} />
              <Route path="/academy" element={<Academy />} />

              {/* Institutional Desk & Custom Algo Engineering */}
              <Route path="/brokers" element={<Brokers />} />
              <Route path="/brokers/compare/:comparison" element={<Brokers />} />

              {/* Multi-Region Localized Landing Hubs (MENA, China, Asia, Europe) */}
              {["ar", "zh-hans", "de", "fr", "es", "hi"].map((locale) => (
                <React.Fragment key={locale}>
                  <Route path={`/${locale}`} element={<Home />} />
                  <Route path={`/${locale}/intelligence`} element={<Intelligence />} />
                  <Route path={`/${locale}/journal`} element={<TradingJournal />} />
                  <Route path={`/${locale}/calculators`} element={<CalculatorsHub />} />
                  <Route path={`/${locale}/academy`} element={<Academy />} />
                  <Route path={`/${locale}/pricing`} element={<Pricing />} />
                  <Route path={`/${locale}/brokers`} element={<Brokers />} />
                </React.Fragment>
              ))}
              <Route path="/partners" element={<Partners />} />
              <Route path="/algorithms/studio" element={<ResearchStudio />} />
              <Route path="/studio" element={<Navigate to="/algorithms/studio" replace />} />
              <Route path="/algorithms" element={<Algorithms />} />
              <Route path="/auditor" element={<Auditor />} />
              <Route path="/developer" element={<Developer />} />
              <Route path="/solutions" element={<Navigate to="/algorithms" replace />} />
              <Route path="/solutions/custom" element={<CustomRequestTerminal />} />
              <Route path="/marketplace" element={<Navigate to="/algorithms" replace />} />
              <Route path="/pricing" element={<Pricing />} />
              <Route path="/consultation" element={<Navigate to="/contact" replace />} />
              <Route path="/coming-soon" element={<Navigate to="/webinars" replace />} />
              <Route path="/about" element={<About />} />
              <Route path="/contact" element={<Contact />} />

              {/* Auth, Dashboard & Stealth B2B CRM / Ad Ops Console */}
              <Route path="/login" element={<Login />} />
              <Route path="/sign-in" element={<PreserveLoginRedirect />} />
              <Route path="/signin" element={<PreserveLoginRedirect />} />
              <Route path="/dashboard" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
              <Route path="/settings" element={<ProtectedRoute><Settings /></ProtectedRoute>} />
              <Route path="/admin" element={<Admin />} />
              <Route path="/admin/crm" element={<Admin />} />
              <Route path="/crm" element={<Admin />} />

              {/* Clean SEO Redirects for Retired Off-Business Paths */}
              <Route path="/markets" element={<Navigate to="/intelligence" replace />} />
              <Route path="/accounts" element={<Navigate to="/pricing" replace />} />
              <Route path="/payments" element={<Navigate to="/pricing" replace />} />
              <Route path="/quantx" element={<Navigate to="/algorithms" replace />} />
              <Route path="/platforms" element={<Navigate to="/algorithms" replace />} />
              <Route path="/solutions/bridge" element={<Navigate to="/solutions/custom" replace />} />
              <Route path="/solutions/seo-agent" element={<Navigate to="/blog" replace />} />
              <Route path="/courses" element={<Navigate to="/academy" replace />} />
              <Route path="/courses/:courseId" element={<Navigate to="/academy" replace />} />
              <Route path="/results" element={<Navigate to="/journal" replace />} />
              <Route path="/b2b/liquidity" element={<Navigate to="/partners" replace />} />
              <Route path="/b2b/white-label" element={<Navigate to="/partners" replace />} />
              <Route path="/affiliate" element={<Navigate to="/partners" replace />} />
              <Route path="/hiring" element={<Navigate to="/about" replace />} />
              <Route path="/careers" element={<Navigate to="/about" replace />} />
              <Route path="/broker-talent" element={<Navigate to="/partners" replace />} />
              <Route path="/agent" element={<Navigate to="/admin/crm" replace />} />

              {/* Legal Disclosures */}
              <Route path="/privacy" element={<PrivacyPolicy />} />
              <Route path="/terms" element={<TermsOfService />} />
              <Route path="/risk" element={<RiskDisclosure />} />
              <Route path="/cookies" element={<CookiePolicy />} />
              <Route path="*" element={<InstitutionalError />} />
            </Routes>
      </Suspense>
    </ErrorBoundary>
  );
};

function AppContent() {
  useReferral();
  const location = useLocation();
  useEffect(() => {
    trackPageView(location.pathname, location.search);
  }, [location.pathname, location.search]);
  const isPlainLayout = ["/login", "/dashboard", "/admin", "/crm", "/settings"].some((path) =>
    location.pathname.startsWith(path)
  );

  if (isPlainLayout) {
    return (
      <div className="site-shell fi-backdrop min-h-screen">
        <TelemetryBeacon />
        <LegacyRedirect />
        <AnimatedRoutes />
        <Suspense fallback={null}>
          <CartSlideover />
          <GlobalAuthModal />
        </Suspense>
      </div>
    );
  }

  return (
    <StandardLayout>
      <TelemetryBeacon />
      <LegacyRedirect />
      <AnimatedRoutes />
      <Suspense fallback={null}>
        <NewsletterPopup />
        <CartSlideover />
      </Suspense>
    </StandardLayout>
  );
}

export default function App() {
  useEffect(() => {
    loadSystem();
    captureAttribution();
    void hydrateSiteTrackingFromConfig();
    warmPlatformDataAndRoutes();
    void import("./lib/webMcp").then(({ registerWebMcpTools }) => registerWebMcpTools());

    if (typeof window === "undefined") return;
    try {
      window.localStorage.removeItem("ifx_theme_v1");
    } catch {
      // ignore storage errors
    }
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker
        .getRegistrations()
        .then((regs) => Promise.all(regs.map((r) => r.unregister())))
        .catch(() => {});
    }
  }, []);

  return (
    <HelmetProvider>
      <ErrorBoundary>
        <QueryClientProvider client={queryClient}>
          <ToastProvider>
            <ThemeProvider>
              <AuthProvider>
                <LanguageProvider>
                  <CartProvider>
                    <DataPulseProvider>
                      <SmoothScrollProvider>
                        <Router>
                          <AppContent />
                        </Router>
                      </SmoothScrollProvider>
                    </DataPulseProvider>
                  </CartProvider>
                </LanguageProvider>
              </AuthProvider>
            </ThemeProvider>
          </ToastProvider>
        </QueryClientProvider>
      </ErrorBoundary>
    </HelmetProvider>
  );
}
