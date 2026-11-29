import { useEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";

/**
 * LegacyRedirect  -  SEO Recovery Interceptor
 * Intercepts Google Search legacy index URLs and maps them instantly 
 * to the cinematic platform Home Page (/) to prevent 404 client drop-offs.
 */
export const LegacyRedirect = () => {
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    const path = location.pathname.toLowerCase();
    
    // Redirect legacy indexed paths that are permanently retired to appropriate canonical targets
    if (
      path === "/signals" || 
      path === "/live-signals" ||
      path.startsWith("/signals/") ||
      path === "/forex-academy" || 
      path === "/forex-course"
    ) {
      navigate("/research", { replace: true });
    }
  }, [location, navigate]);

  return null;
};
