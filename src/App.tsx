import React, { lazy, Suspense, useEffect } from "react";
import { BrowserRouter as Router, Routes, Route, useLocation, Navigate, useSearchParams } from "react-router-dom";
import { motion, AnimatePresence } from "motion/react";

import { ErrorBoundary } from "./components/ui/ErrorBoundary";
import { AuthProvider, useAuth } from "./contexts/AuthContext";
import { LanguageProvider } from "./contexts/LanguageContext";
import { DataPulseProvider } from "./hooks/useDataPulse";
import { ToastProvider } from "./contexts/ToastContext";
import { StandardLayout } from "./components/site/StandardLayout";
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

// ⚡ STATIC IMPORTS FOR EAGER PUBLIC PAGES (0ms chunk latency)
import Home from "./pages/Home";
import { NewsletterPopup } from "./components/ui/NewsletterPopup";

// 🦥 LAZY IMPORTS FOR PRIVATE & ADMIN SECTIONS (Maintains clean bundle sizes)
const Marketplace = lazy(() => import("./pages/Marketplace").then(m => ({ default: m.Marketplace })));
const Webinars = lazy(() => import("./pages/Webinars").then(m => ({ default: m.Webinars })));
const Blog = lazy(() => import("./pages/Blog").then(m => ({ default: m.Blog })));
const Contact = lazy(() => import("./pages/Contact").then(m => ({ default: m.Contact })));
const About = lazy(() => import("./pages/About").then(m => ({ default: m.About })));
const Results = lazy(() => import("./pages/Results").then(m => ({ default: m.Results })));
const Pricing = lazy(() => import("./pages/Pricing").then(m => ({ default: m.Pricing })));
const Solutions = lazy(() => import("./pages/Solutions").then(m => ({ default: m.Solutions })));
const QuantX = lazy(() => import("./pages/QuantX").then(m => ({ default: m.QuantX })));
const Platforms = lazy(() => import("./pages/Platforms").then(m => ({ default: m.Platforms })));
const Research = lazy(() => import("./pages/Research").then(m => ({ default: m.Research })));
const Intelligence = lazy(() => import("./pages/Intelligence").then(m => ({ default: m.Intelligence })));
const Algorithms = lazy(() => import("./pages/Algorithms").then(m => ({ default: m.Algorithms })));
const Auditor = lazy(() => import("./pages/Auditor").then(m => ({ default: m.Auditor })));
const Courses = lazy(() => import("./pages/Courses").then(m => ({ default: m.Courses })));
const CourseDetail = lazy(() => import("./pages/CourseDetail").then(m => ({ default: m.CourseDetail })));
const Academy = lazy(() => import("./pages/Academy").then(m => ({ default: m.Academy })));
const Partners = lazy(() => import("./pages/Partners").then(m => ({ default: m.Partners })));
const Brokers = lazy(() => import("./pages/Brokers").then(m => ({ default: m.Brokers })));
const BrokerResearch = lazy(() => import("./pages/BrokerResearch").then(m => ({ default: m.BrokerResearch })));
const BrokerResearch = lazy(() => import("./pages/BrokerResearch").then(m => ({ default: m.BrokerResearch })));
const EconomicCalendar = lazy(() => import("./pages/EconomicCalendar").then(m => ({ default: m.EconomicCalendar })));
const TradingJournal = lazy(() => import("./pages/TradingJournal").then(m => ({ default: m.TradingJournal })));
const SovereignQuantJournal = lazy(() => import("./pages/SovereignQuantJournal").then(m => ({ default: m.SovereignQuantJournal })));
const VerifiedRecordPage = lazy(() => import("./pages/VerifiedRecordPage").then(m => ({ default: m.VerifiedRecordPage })));
const CalculatorsHub = lazy(() => import("./pages/CalculatorsHub").then(m => ({ default: m.CalculatorsHub })));
const Community = lazy(() => import("./pages/Community").then(m => ({ default: m.Community })));

// 🦥 LAZY IMPORTS FOR PRIVATE & ADMIN SECTIONS (Maintains clean bundle sizes)
const WebinarDetail = lazy(() => import("./pages/WebinarDetail").then(m => ({ default: m.WebinarDetail })));
const BlogDetail = lazy(() => import("./pages/BlogDetail").then(m => ({ default: m.BlogDetail })));
const Login = lazy(() => import("./pages/Login").then(m => ({ default: m.Login })));
const Dashboard = lazy(() => import("./pages/Dashboard").then(m => ({ default: m.Dashboard })));
const Admin = lazy(() => import("./pages/Admin").then(m => ({ default: m.Admin })));
const AgentDashboard = lazy(() => import("./pages/AgentDashboard").then(m => ({ default: m.AgentDashboard })));
const SeoAgent = lazy(() => import("./pages/SeoAgent").then(m => ({ default: m.SeoAgent })));
const Hiring = lazy(() => import("./pages/Hiring").then(m => ({ default: m.Hiring })));
const BrokerTalent = lazy(() => import("./pages/BrokerTalent").then(m => ({ default: m.BrokerTalent })));
const NotFound = lazy(() => import("./pages/NotFound").then(m => ({ default: m.NotFound })));
const InstitutionalError = lazy(() => import("./pages/Error").then(m => ({ default: m.InstitutionalError })));
const Consultation = lazy(() => import("./pages/Consultation").then(m => ({ default: m.Consultation })));
const CustomRequestTerminal = lazy(() => import("./pages/CustomRequestTerminal").then(m => ({ default: m.CustomRequestTerminal })));
const InstitutionalSkeleton = lazy(() => import("./components/institutional/InstitutionalSkeleton").then(m => ({ default: m.InstitutionalSkeleton })));
const DashboardLayout = lazy(() => import("./components/institutional/DashboardLayout").then(m => ({ default: m.DashboardLayout })));

const PrivacyPolicy = lazy(() => import("./pages/legal/PrivacyPolicy").then(m => ({ default: m.PrivacyPolicy })));
const TermsOfService = lazy(() => import("./pages/legal/TermsOfService").then(m => ({ default: m.TermsOfService })));
const RiskDisclosure = lazy(() => import("./pages/legal/RiskDisclosure").then(m => ({ default: m.RiskDisclosure })));
const CookiePolicy = lazy(() => import("./pages/legal/CookiePolicy").then(m => ({ default: m.CookiePolicy })));
const AffiliateHub = lazy(() => import("./pages/AffiliateHub").then(m => ({ default: m.AffiliateHub })));
const B2BLiquidity = lazy(() => import("./pages/B2BLiquidity").then(m => ({ default: m.B2BLiquidity })));
const B2BWhiteLabel = lazy(() => import("./pages/B2BWhiteLabel").then(m => ({ default: m.B2BWhiteLabel })));
const MT4MT5Bridge = lazy(() => import("./pages/MT4MT5Bridge").then(m => ({ default: m.MT4MT5Bridge })));
const Settings = lazy(() => import("./pages/Settings").then(m => ({ default: m.Settings })));

import { LegacyRedirect } from "./components/ui/LegacyRedirect";

const SearchRedirect = () => {
  const [searchParams] = useSearchParams();
  const q = searchParams.get("q") || searchParams.get("search") || "";
  return <Navigate to={`/marketplace?q=${encodeURIComponent(q)}`} replace />;
};

const AnimatedRoutes = () => {
  const location = useLocation();
  return (
    <ErrorBoundary key={location.pathname}>
      <AnimatePresence>
      <motion.div
        key={location.pathname}
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -10 }}
        transition={{ duration: 0.3 }}
      >
        <Suspense fallback={<InstitutionalSkeleton />}>
          <Routes location={location}>
            <Route path="/" element={<Home />} />
            <Route path="/markets" element={<Navigate to="/marketplace" replace />} />
            <Route path="/accounts" element={<Navigate to="/marketplace" replace />} />
            <Route path="/payments" element={<Navigate to="/pricing" replace />} />
            <Route path="/platforms" element={<Platforms />} />
            <Route path="/algorithms" element={<Algorithms />} />
            <Route path="/research" element={<Research />} />
            <Route path="/intelligence" element={<Intelligence />} />
            <Route path="/calendar" element={<EconomicCalendar />} />
            <Route path="/terminal/journal" element={<SovereignQuantJournal />} />
            <Route path="/journal" element={<SovereignQuantJournal />} />
            <Route path="/journal/classic" element={<ProtectedRoute><TradingJournal /></ProtectedRoute>} />
            <Route path="/tradebook" element={<Navigate to="/journal" replace />} />
            <Route path="/verify/journal/:hash" element={<VerifiedRecordPage />} />
            <Route path="/calculators" element={<CalculatorsHub />} />
            <Route path="/community" element={<Community />} />
            <Route path="/auditor" element={<Auditor />} />
            <Route path="/courses" element={<Courses />} />
            <Route path="/courses/:courseId" element={<CourseDetail />} />
            <Route path="/academy" element={<Academy />} />
            <Route path="/partners" element={<Partners />} />
            <Route path="/brokers" element={<Brokers />} />
            <Route path="/broker-research" element={<BrokerResearch />} />
            <Route path="/broker-research" element={<BrokerResearch />} />
            <Route path="/solutions" element={<Solutions />} />
            <Route path="/solutions/bridge" element={<MT4MT5Bridge />} />
            <Route path="/solutions/custom" element={<CustomRequestTerminal />} />
            <Route path="/solutions/seo-agent" element={<SeoAgent />} />
            <Route path="/search" element={<SearchRedirect />} />
            <Route path="/consultation" element={<Consultation />} />
            <Route path="/marketplace" element={<FeatureGuard flag="marketplace" redirect="/dashboard"><Marketplace /></FeatureGuard>} />
            <Route path="/quantx" element={<QuantX />} />
            <Route path="/webinars" element={<FeatureGuard flag="webinars" redirect="/dashboard"><Webinars /></FeatureGuard>} />
            <Route path="/webinars/:id" element={<WebinarDetail />} />
            <Route path="/blog" element={<Blog />} />
            <Route path="/blog/:slug" element={<BlogDetail />} />
            <Route path="/login" element={<Login />} />
            <Route path="/dashboard" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
            <Route path="/admin" element={<Admin />} />
            <Route path="/agent" element={<ProtectedRoute><AgentDashboard /></ProtectedRoute>} />
            <Route path="/affiliate" element={<AffiliateHub />} />
            <Route path="/results" element={<Results />} />
            <Route path="/pricing" element={<Pricing />} />
            <Route path="/hiring" element={<Hiring />} />
            <Route path="/careers" element={<Hiring />} />
            <Route path="/broker-talent" element={<BrokerTalent />} />
            <Route path="/about" element={<About />} />
            <Route path="/contact" element={<Contact />} />
            <Route path="/b2b/liquidity" element={<B2BLiquidity />} />
            <Route path="/b2b/white-label" element={<B2BWhiteLabel />} />
            <Route path="/privacy" element={<PrivacyPolicy />} />
            <Route path="/terms" element={<TermsOfService />} />
            <Route path="/risk" element={<RiskDisclosure />} />
            <Route path="/cookies" element={<CookiePolicy />} />
            <Route path="/settings" element={<ProtectedRoute><Settings /></ProtectedRoute>} />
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
  const { user } = useAuth();
  const isPlainLayout = ['/login', '/dashboard', '/admin', '/agent', '/settings'].some(path => location.pathname.startsWith(path)) || (location.pathname.startsWith('/affiliate') && !!user);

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
      {/* <GlobalPromotionBanner /> - Deactivated per CEO's 'zero pop-up' directive */}
      <AnimatedRoutes />
      <NewsletterPopup />
      <CartSlideover />
    </StandardLayout>
  );
}

export default function App() {
  useEffect(() => {
    loadSystem();
    captureAttribution(); // Capture UTM/referral params on first load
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
                    <Router>
                      <AppContent />
                    </Router>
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
