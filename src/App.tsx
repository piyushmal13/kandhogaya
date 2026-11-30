import React, { lazy, Suspense, useEffect } from "react";
import { BrowserRouter as Router, Routes, Route, useLocation, Navigate, useSearchParams } from "react-router-dom";
import { motion, AnimatePresence } from "motion/react";

import { ErrorBoundary } from "./components/ui/ErrorBoundary";
import { AuthProvider, useAuth } from "./contexts/AuthContext";
import { LanguageProvider } from "./contexts/LanguageContext";
import { DataPulseProvider } from "./hooks/useDataPulse";
import { ToastProvider } from "./contexts/ToastContext";
import { StandardLayout } from "./components/site/StandardLayout";
import { SmoothScrollProvider } from "./components/institutional/SmoothScrollProvider";
import { ProtectedRoute } from "./components/ui/ProtectedRoute";
import { QueryClientProvider } from "@tanstack/react-query";
import { queryClient } from "./lib/reactQuery";
import { loadSystem } from "./core/systemLoader";
import { HelmetProvider } from "react-helmet-async";
import { FeatureGuard } from "./components/ui/FeatureGuard";
import { useReferral } from "./hooks/useReferral";
import { CartProvider } from "./contexts/CartContext";
import { CartSlideover } from "./components/payments/CartSlideover";
import { captureAttribution } from "./lib/attribution";
import { GlobalAuthModal } from "./components/auth/GlobalAuthModal";
import { LegacyRedirect } from "./components/ui/LegacyRedirect";

import Home from "./pages/Home";
import { NewsletterPopup } from "./components/ui/NewsletterPopup";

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
const Brokers = lazy(() => import("./pages/Brokers").then(m => ({ default: m.Brokers })));
const Partners = lazy(() => import("./pages/Partners").then(m => ({ default: m.Partners })));
const Academy = lazy(() => import("./pages/Academy").then(m => ({ default: m.Academy })));
const Algorithms = lazy(() => import("./pages/Algorithms").then(m => ({ default: m.Algorithms })));
const CustomRequestTerminal = lazy(() => import("./pages/CustomRequestTerminal").then(m => ({ default: m.CustomRequestTerminal })));
const Auditor = lazy(() => import("./pages/Auditor").then(m => ({ default: m.Auditor })));
const Solutions = lazy(() => import("./pages/Solutions").then(m => ({ default: m.Solutions })));
const Marketplace = lazy(() => import("./pages/Marketplace").then(m => ({ default: m.Marketplace })));
const Pricing = lazy(() => import("./pages/Pricing").then(m => ({ default: m.Pricing })));
const About = lazy(() => import("./pages/About").then(m => ({ default: m.About })));
const Contact = lazy(() => import("./pages/Contact").then(m => ({ default: m.Contact })));
const Consultation = lazy(() => import("./pages/Consultation").then(m => ({ default: m.Consultation })));

// Flagship $10 Quant Tradebook Web App
const TradingJournal = lazy(() => import("./pages/TradingJournal").then(m => ({ default: m.TradingJournal })));
const SovereignQuantJournal = lazy(() => import("./pages/SovereignQuantJournal").then(m => ({ default: m.SovereignQuantJournal })));
const VerifiedRecordPage = lazy(() => import("./pages/VerifiedRecordPage").then(m => ({ default: m.VerifiedRecordPage })));
const VerifiedTradeCardPage = lazy(() => import("./pages/journal/VerifiedTradeCardPage").then(m => ({ default: m.VerifiedTradeCardPage })));

// Auth, Admin & CRM Command Center
const Login = lazy(() => import("./pages/Login").then(m => ({ default: m.Login })));
const Dashboard = lazy(() => import("./pages/Dashboard").then(m => ({ default: m.Dashboard })));
const Admin = lazy(() => import("./pages/Admin").then(m => ({ default: m.Admin })));
const Settings = lazy(() => import("./pages/Settings").then(m => ({ default: m.Settings })));
const InstitutionalError = lazy(() => import("./pages/Error").then(m => ({ default: m.InstitutionalError })));
const InstitutionalSkeleton = lazy(() => import("./components/institutional/InstitutionalSkeleton").then(m => ({ default: m.InstitutionalSkeleton })));

// Legal Disclosures
const PrivacyPolicy = lazy(() => import("./pages/legal/PrivacyPolicy").then(m => ({ default: m.PrivacyPolicy })));
const TermsOfService = lazy(() => import("./pages/legal/TermsOfService").then(m => ({ default: m.TermsOfService })));
const RiskDisclosure = lazy(() => import("./pages/legal/RiskDisclosure").then(m => ({ default: m.RiskDisclosure })));
const CookiePolicy = lazy(() => import("./pages/legal/CookiePolicy").then(m => ({ default: m.CookiePolicy })));

const SearchRedirect = () => {
  const [searchParams] = useSearchParams();
  const q = searchParams.get("q") || searchParams.get("search") || "";
  return <Navigate to={`/blog?q=${encodeURIComponent(q)}`} replace />;
};

const AnimatedRoutes = () => {
  const location = useLocation();
  return (
    <ErrorBoundary key={location.pathname}>
      <AnimatePresence mode="wait">
        <motion.div
          key={location.pathname}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
        >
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
              <Route path="/search" element={<SearchRedirect />} />

              {/* Flagship $10 Tradebook & Quant Journal App */}
              <Route path="/journal" element={<TradingJournal />} />
              <Route path="/journal/verified/:hash" element={<VerifiedTradeCardPage />} />
              <Route path="/terminal/journal" element={<Navigate to="/journal" replace />} />
              <Route path="/journal/pro" element={<Navigate to="/journal?upgrade=pro" replace />} />
              <Route path="/tradebook" element={<Navigate to="/journal" replace />} />
              <Route path="/verify/journal/:hash" element={<Navigate to="/journal" replace />} />

              {/* 10 Institutional Calculators */}
              <Route path="/calculators" element={<CalculatorsHub />} />
              <Route path="/calculators/:tool" element={<CalculatorsHub />} />
              <Route path="/calculators/:tool/:pair" element={<CalculatorsHub />} />

              {/* Community & Live Webinars */}
              <Route path="/community" element={<Community />} />
              <Route path="/webinars" element={<FeatureGuard flag="webinars" redirect="/academy"><Webinars /></FeatureGuard>} />
              <Route path="/webinars/:id" element={<WebinarDetail />} />
              <Route path="/academy" element={<Academy />} />

              {/* Verified Brokers Directory, Partners & Custom Algo Engineering */}
              <Route path="/brokers" element={<Brokers />} />
              <Route path="/brokers/compare/:comparison" element={<Brokers />} />
              <Route path="/partners" element={<Partners />} />
              <Route path="/algorithms" element={<Algorithms />} />
              <Route path="/auditor" element={<Auditor />} />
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
              <Route path="/dashboard" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
              <Route path="/settings" element={<ProtectedRoute><Settings /></ProtectedRoute>} />
              <Route path="/admin" element={<Admin />} />
              <Route path="/admin/crm" element={<Admin />} />
              <Route path="/crm" element={<Navigate to="/admin/crm" replace />} />

              {/* Clean SEO Redirects for Retired Off-Business Paths */}
              <Route path="/markets" element={<Navigate to="/intelligence" replace />} />
              <Route path="/accounts" element={<Navigate to="/brokers" replace />} />
              <Route path="/payments" element={<Navigate to="/pricing" replace />} />
              <Route path="/quantx" element={<Navigate to="/algorithms" replace />} />
              <Route path="/platforms" element={<Navigate to="/solutions" replace />} />
              <Route path="/solutions/bridge" element={<Navigate to="/solutions/custom" replace />} />
              <Route path="/solutions/seo-agent" element={<Navigate to="/blog" replace />} />
              <Route path="/courses" element={<Navigate to="/academy" replace />} />
              <Route path="/courses/:courseId" element={<Navigate to="/academy" replace />} />
              <Route path="/results" element={<Navigate to="/journal" replace />} />
              <Route path="/b2b/liquidity" element={<Navigate to="/brokers" replace />} />
              <Route path="/b2b/white-label" element={<Navigate to="/brokers" replace />} />
              <Route path="/affiliate" element={<Navigate to="/partners" replace />} />
              <Route path="/hiring" element={<Navigate to="/about" replace />} />
              <Route path="/careers" element={<Navigate to="/about" replace />} />
              <Route path="/broker-talent" element={<Navigate to="/brokers" replace />} />
              <Route path="/agent" element={<Navigate to="/admin/crm" replace />} />

              {/* Legal Disclosures */}
              <Route path="/privacy" element={<PrivacyPolicy />} />
              <Route path="/terms" element={<TermsOfService />} />
              <Route path="/risk" element={<RiskDisclosure />} />
              <Route path="/cookies" element={<CookiePolicy />} />
              <Route path="*" element={<InstitutionalError />} />
            </Routes>
          </Suspense>
        </motion.div>
      </AnimatePresence>
    </ErrorBoundary>
  );
};

function AppContent() {
  useReferral();
  const location = useLocation();
  const isPlainLayout = ["/login", "/dashboard", "/admin", "/settings"].some((path) =>
    location.pathname.startsWith(path)
  );

  if (isPlainLayout) {
    return (
      <>
        <LegacyRedirect />
        <AnimatedRoutes />
        <CartSlideover />
        <GlobalAuthModal />
      </>
    );
  }

  return (
    <StandardLayout>
      <LegacyRedirect />
      <AnimatedRoutes />
      <NewsletterPopup />
      <CartSlideover />
    </StandardLayout>
  );
}

export default function App() {
  useEffect(() => {
    loadSystem();
    captureAttribution();
    void import("./lib/webMcp").then(({ registerWebMcpTools }) => registerWebMcpTools());
  }, []);

  return (
    <HelmetProvider>
      <ErrorBoundary>
        <QueryClientProvider client={queryClient}>
          <ToastProvider>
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
          </ToastProvider>
        </QueryClientProvider>
      </ErrorBoundary>
    </HelmetProvider>
  );
}
