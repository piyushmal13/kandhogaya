import React, { useState, useEffect, createContext, useContext, useMemo, useRef, useCallback } from "react";
import { supabase } from "../lib/supabase";
import { getCachedItem, setCachedItem, removeCachedItem } from "../lib/profileCache";
import type { User, Session } from "@supabase/supabase-js";
import { getAccess, Entitlement } from "../core/accessEngine";
import { clearCache } from "../utils/cache";
import { tracker } from "../core/tracker";

// ── Strict Types ─────────────────────────────────────────────────────────────

interface UserProfile {
  id: string;
  email?: string;
  full_name?: string;
  role: "user" | "admin" | "agent" | "sales_agent" | "support" | "analyst";
  isPro: boolean;
  referred_by?: string;
  avatar_url?: string;
}

export const createFailClosedProfile = (id: string, email?: string): UserProfile => ({
  id, email, role: "user", isPro: false
});

interface AuthResult {
  success: boolean;
  error?: string;
}

interface SignupResult extends AuthResult {
  needsEmailConfirmation?: boolean;
}

interface OtpVerifyResult extends AuthResult {
  session?: Session;
}

interface AuthContextValue {
  user: User | null;
  userProfile: UserProfile | null;
  session: Session | null;
  sessionReady: boolean;
  loading: boolean;
  entitlements: Entitlement[];
  access: ReturnType<typeof getAccess>;
  login: (email: string, password: string) => Promise<AuthResult>;
  signup: (email: string, password: string, fullName: string, phone: string) => Promise<SignupResult>;
  logout: () => Promise<void>;
  signInWithOtp: (email: string) => Promise<AuthResult>;
  verifyOtp: (email: string, token: string) => Promise<OtpVerifyResult>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const useAuth = (): AuthContextValue => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
};

// ── Provider ─────────────────────────────────────────────────────────────────

export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [sessionReady, setSessionReady] = useState(false);
  const [entitlements, setEntitlements] = useState<Entitlement[]>([]);
  const [loading, setLoading] = useState(true);

  // Safety and Optimization Refs
  const isFetchingRef = useRef(false);
  const profileFetchSeqRef = useRef(0);
  const activeAuthUserIdRef = useRef<string | null>(null);
  const lastFetchedId = useRef<string | null>(null);
  const userProfileRef = useRef<UserProfile | null>(null);
  const isMountedRef = useRef(true);

  const withTimeout = <T,>(promise: Promise<T>, ms: number, fallback: T): Promise<T> =>
    Promise.race([
      promise,
      new Promise<T>((resolve) => {
        setTimeout(() => resolve(fallback), ms);
      }),
    ]);

    const fetchUserProfile = useCallback(async (userId: string, email?: string) => {
      if (
        (isFetchingRef.current && activeAuthUserIdRef.current === userId) ||
        (lastFetchedId.current === userId && userProfileRef.current)
      ) {
        return;
      }

      const mySeq = ++profileFetchSeqRef.current;
      activeAuthUserIdRef.current = userId;
      isFetchingRef.current = true;
      lastFetchedId.current = userId;
      const isStaleFetch = () =>
        !isMountedRef.current ||
        profileFetchSeqRef.current !== mySeq ||
        activeAuthUserIdRef.current !== userId;

      try {
        // Remove legacy client-side ciphertext entries; the browser bundle key was never a security boundary.
        await Promise.all([
          removeCachedItem('encrypted_profile'),
          removeCachedItem('encrypted_ents')
        ]);
        if (isStaleFetch()) return;
        const cachedProfile = await getCachedItem<UserProfile>('profile_cache');
        if (isStaleFetch()) return;
        if (cachedProfile?.id === userId && isMountedRef.current) {
           userProfileRef.current = cachedProfile;
           setUserProfile(cachedProfile);
           // Only hydrate cached entitlements scoped to this exact userId
           const rawEnts = (await getCachedItem<Entitlement[]>('entitlements_cache')) ?? [];
           const curEnts = rawEnts.filter((e) => {
             const ownerId = (e as Entitlement & { user_id?: string }).user_id;
             return !ownerId || ownerId === userId;
           });
           if (!isStaleFetch() && rawEnts.length === curEnts.length) {
             setEntitlements(curEnts);
           }
        }

        const [userRes, entitlementRes, sessionData] = await withTimeout(
          Promise.all([
            supabase.from("users").select("id, email, full_name, role, referred_by, avatar_url").eq("id", userId).maybeSingle(),
            supabase.from("user_entitlements").select("id, user_id, product_id, active, expires_at").eq("user_id", userId),
            supabase.auth.getSession(),
          ]),
          4500,
          [
            { data: null, error: null },
            { data: [], error: null },
            { data: { session: null }, error: null },
          ] as any
        );

        if (sessionData.error) throw sessionData.error;
        const accessToken = sessionData.data.session?.access_token || "";
        const resolvedEmail = (email || sessionData.data.session?.user?.email || "").trim().toLowerCase();

        const userData = (!userRes.error && userRes?.data)
          ? userRes.data
          : {
              id: userId,
              email: resolvedEmail || undefined,
              full_name: sessionData.data.session?.user?.user_metadata?.full_name || undefined,
              role: "user" as const,
            };
        const rawEntitlements = (!entitlementRes.error && Array.isArray(entitlementRes?.data))
          ? entitlementRes.data
          : [];
        // Map DB rows to the Entitlement shape the access engine expects
        const entitlementData: Entitlement[] = rawEntitlements.map((e: any) => ({
          feature:    e.product_id || e.feature || "unknown",
          active:     e.active ?? false,
          expires_at: e.expires_at ?? null,
        }));

        // Authoritative server check for Owner/CRM admin role & Tradebook Pro entitlement
        let serverAuthorizedAdmin = false;
        let serverProUnlocked = false;
        if (typeof fetch === "function" && resolvedEmail) {
          const authHdr: Record<string, string> = accessToken
            ? { Authorization: `Bearer ${accessToken}` }
            : {};
          const [subRes, admRes] = await Promise.allSettled([
            fetch(`/api/journal/subscription?email=${encodeURIComponent(resolvedEmail)}`, {
              headers: authHdr,
              signal: typeof AbortSignal !== "undefined" && "timeout" in AbortSignal ? AbortSignal.timeout(4500) : undefined,
            }),
            fetch("/api/admin/session", {
              headers: authHdr,
              signal: typeof AbortSignal !== "undefined" && "timeout" in AbortSignal ? AbortSignal.timeout(4500) : undefined,
            }),
          ]);
          if (subRes.status === "fulfilled" && subRes.value.ok) {
            const subJson = await subRes.value.json().catch(() => null);
            if (subJson?.data?.unlocked) {
              serverProUnlocked = true;
              entitlementData.push({
                feature: String(subJson.data.subscription?.plan || "tradebook_10_monthly"),
                active: true,
                expires_at: subJson.data.subscription?.expiresAt || null,
              });
            }
          }
          if (admRes.status === "fulfilled" && admRes.value.ok) {
            const admJson = await admRes.value.json().catch(() => null);
            if (admJson?.data?.authorized && (admJson.data.isOwner || admJson.data.role === "OWNER" || admJson.data.role === "ADMIN")) {
              serverAuthorizedAdmin = true;
            }
          }
        }
        
        if (isStaleFetch()) return;

        // Institutional Validation: Extract custom claim or fallback to database / server-verified role
        const tokenRole = sessionData.data.session?.user?.app_metadata?.role;
        const serverRole = (serverAuthorizedAdmin ? "admin" : (tokenRole || userData?.role || "user")) as UserProfile["role"];

        if (!isStaleFetch()) {
          const base = userData || { id: userId, email: resolvedEmail, role: "user" as const };
          setEntitlements(entitlementData);
          
          const profileData = {
            ...base,
            role: serverRole,
            isPro: serverProUnlocked || serverAuthorizedAdmin || entitlementData.some(e => e.active),
          };
          
          userProfileRef.current = profileData;
          setUserProfile(profileData);
          
          // Secure Payload Persistence
          await setCachedItem('profile_cache', profileData);
          await setCachedItem('entitlements_cache', entitlementData);
        }
      } catch (err) {
        console.error("Institutional Identity Discovery Error (Recovery Active):", err);
        if (!isStaleFetch()) {
          // Fail closed on network, database, session, and cache failures.
          // Never retain a stale elevated client profile after a failed refresh.
          const failClosed = createFailClosedProfile(userId, email);
          userProfileRef.current = failClosed;
          setUserProfile(failClosed);
          setEntitlements([]);
          lastFetchedId.current = null;
          await removeCachedItem('profile_cache');
          await removeCachedItem('entitlements_cache');
        }
      } finally {
        if (profileFetchSeqRef.current === mySeq) {
          isFetchingRef.current = false;
        }
        if (!isStaleFetch()) {
           setLoading(false);
           setSessionReady(true);
        }
      }
    }, []);

  useEffect(() => {
    isMountedRef.current = true;

    const initializeAuth = async () => {
      try {
        let recoveredSession: Session | null = null;

        // Explicit OAuth hash or PKCE code recovery when returning from external IdP
        if (typeof window !== "undefined") {
          if (window.location.hash.includes("access_token=")) {
            const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ""));
            const accessToken = hashParams.get("access_token");
            const refreshToken = hashParams.get("refresh_token") || "";
            if (accessToken) {
              const res = await withTimeout(
                supabase.auth.setSession({
                  access_token: accessToken,
                  refresh_token: refreshToken,
                }),
                12000,
                { data: { session: null }, error: null } as any
              );
              recoveredSession = (res as any)?.data?.session ?? null;
              window.history.replaceState(null, "", `${window.location.pathname}${window.location.search}`);
            }
          } else if (window.location.search.includes("code=")) {
            const urlParams = new URLSearchParams(window.location.search);
            const code = urlParams.get("code");
            if (code) {
              const res = await withTimeout(
                supabase.auth.exchangeCodeForSession(code),
                12000,
                { data: { session: null }, error: null } as any
              );
              recoveredSession = (res as any)?.data?.session ?? null;
              urlParams.delete("code");
              const nextQs = urlParams.toString();
              window.history.replaceState(null, "", `${window.location.pathname}${nextQs ? `?${nextQs}` : ""}`);
            }
          }
        }

        const { data: { session: currentSession } } = recoveredSession
          ? { data: { session: recoveredSession } }
          : await withTimeout(
              supabase.auth.getSession(),
              12000,
              { data: { session: null } } as any
            );
        
        if (isMountedRef.current) {
          setSession(currentSession);
          try {
            if (currentSession?.access_token) {
              sessionStorage.setItem("ifx_admin_jwt", currentSession.access_token);
            } else {
              sessionStorage.removeItem("ifx_admin_jwt");
            }
          } catch {
            // ignore storage errors
          }
          const currentUser = currentSession?.user ?? null;
          setUser(currentUser);
          setSessionReady(true);
          setLoading(false);

          if (currentUser) {
            void fetchUserProfile(currentUser.id, currentUser.email);
          }
          globalThis.dispatchEvent(new Event("supabase:ready"));
        }
      } catch (err) {
        console.error("Auth initialization error:", err);
      } finally {
        if (isMountedRef.current) {
          setLoading(false);
          setSessionReady(true);
        }
      }
    };

    initializeAuth();

    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event, newSession) => {
      if (!isMountedRef.current) return;

      try {
        if (newSession?.access_token) {
          sessionStorage.setItem("ifx_admin_jwt", newSession.access_token);
        } else {
          sessionStorage.removeItem("ifx_admin_jwt");
        }
      } catch {
        // ignore storage errors
      }

      if (event === 'SIGNED_IN' || event === 'INITIAL_SESSION') {
        clearCache();
        
        if (newSession?.user) {
          const userId = newSession.user.id;
          
          // Cross-session identification (anon -> user & crm_persons)
          tracker.identify(userId, newSession.user.email || null);
          
          // Institutional Referral Resolution
          const resolveReferral = async () => {
            const refCode = localStorage.getItem('ifx_referral_code');
            if (!refCode) return;

            try {
              // 1. Discovery: Find the agent linked to this code
              const { data: codeData } = await supabase
                .from('affiliate_codes')
                .select('user_id')
                .eq('code', refCode)
                .single();

              if (codeData) {
                // 2. Attribution: Link user to agent
                await supabase
                  .from('users')
                  .update({ referred_by: codeData.user_id })
                  .eq('id', userId)
                  .is('referred_by', null); // Only if not already set
                
                // 3. Telemetry: Track the conversion
                tracker.track("referral_resolved", { code: refCode, agent_id: codeData.user_id });
                
                // Preserve first-touch referral code for downstream checkout & IB attribution
                localStorage.setItem('ifx_referred_by_code', refCode);
                localStorage.removeItem('ifx_referral_code');
              }
            } catch (err) {
              console.warn("Referral resolution failed:", err);
            }
          };

          resolveReferral();
          
          setUser(newSession.user);
          setSession(newSession);
          
          tracker.track("login", { protocol: "institutional" });
          await fetchUserProfile(userId, newSession.user.email || undefined);
        }

        globalThis.dispatchEvent(new Event("app:login"));
        globalThis.dispatchEvent(new Event("supabase:ready"));
        setSessionReady(true);
      } else if (event === 'SIGNED_OUT') {
        profileFetchSeqRef.current += 1;
        activeAuthUserIdRef.current = null;
        isFetchingRef.current = false;
        clearCache();
        userProfileRef.current = null;
        setSessionReady(true);
        setLoading(false);
        setUser(null);
        setSession(null);
        setUserProfile(null);
        setEntitlements([]);
        lastFetchedId.current = null;
        
        // Secure wipe
        void Promise.all([
          removeCachedItem('profile_cache'),
          removeCachedItem('entitlements_cache'),
        ]);
        try {
          window.localStorage.removeItem('ifx_tradebook_unlocked');
          window.localStorage.removeItem('ifx_academy_unlocked');
        } catch {
          // ignore
        }
        
        tracker.track("logout", { session: "terminated" });
        globalThis.dispatchEvent(new Event("app:logout"));
      } else if (event === 'TOKEN_REFRESHED') {
        setSession(newSession);
      }
    });

    return () => {
      isMountedRef.current = false;
      subscription.unsubscribe();
    };
  }, [fetchUserProfile]);

  const logout = useCallback(async () => {
    try {
      profileFetchSeqRef.current += 1;
      activeAuthUserIdRef.current = null;
      isFetchingRef.current = false;
      lastFetchedId.current = null;
      await supabase.auth.signOut();
      
      // Strict State Purge
      setUser(null);
      setSession(null);
      setUserProfile(null);
      setEntitlements([]);
      clearCache();
      
      // Secure wipe
      await removeCachedItem('profile_cache');
      await removeCachedItem('entitlements_cache');
      try {
        window.localStorage.removeItem('ifx_tradebook_unlocked');
        window.localStorage.removeItem('ifx_academy_unlocked');
      } catch {
        // ignore
      }
      
      globalThis.dispatchEvent(new Event("app:logout"));
      globalThis.location.href = "/login"; // Force full state purge
    } catch (err) {
      console.error("Institutional Session Termination Failure:", err);
      // Fallback redirect
      globalThis.location.href = "/login";
    }
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    return error ? { success: false, error: error.message } : { success: true };
  }, []);

  const signup = useCallback(async (email: string, password: string, fullName: string, phone: string) => {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: `${globalThis.location.origin}/dashboard`,
        data: {
          full_name: fullName,
          phone: phone,
        }
      },
    });
    if (!error && data.user) {
      tracker.track("signup", { email, full_name: fullName, phone });
      
      // Resolve referral code during explicit sign up insert to prevent RLS/Trigger sync lag
      let referredBy: string | null = null;
      const refCode = localStorage.getItem('ifx_referral_code');
      if (refCode) {
        try {
          const { data: codeData } = await supabase
            .from('affiliate_codes')
            .select('user_id')
            .eq('code', refCode)
            .maybeSingle();
            
          if (codeData) {
            referredBy = codeData.user_id;
            tracker.track("referral_resolved", { code: refCode, agent_id: referredBy });
            localStorage.removeItem('ifx_referral_code');
          }
        } catch (err) {
          console.warn("Direct signup referral resolution failed:", err);
        }
      }

      // Perform explicit DB insert to public.users to ensure zero latency sync
      try {
        await supabase.from("users").upsert({
          id: data.user.id,
          email,
          full_name: fullName,
          phone: phone,
          role: "user",
          referred_by: referredBy,
        });
      } catch (dbErr) {
        console.warn("Direct users profile upsert failed, relying on trigger:", dbErr);
      }
    }
    return error ? { success: false, error: error.message } : { success: true, needsEmailConfirmation: !data.session };
  }, []);

  const signInWithOtp = useCallback(async (email: string) => {
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: { shouldCreateUser: true, emailRedirectTo: `${globalThis.location.origin}/dashboard` },
    });
    return error ? { success: false, error: error.message } : { success: true };
  }, []);

  const verifyOtp = useCallback(async (email: string, token: string) => {
    const types = ["signup", "magiclink", "email"] as const;
    for (const type of types) {
      const { data, error } = await supabase.auth.verifyOtp({ email, token, type });
      if (!error && data.session) return { success: true, session: data.session };
    }
    return { success: false, error: "Invalid or expired verification code." };
  }, []);

  const access = useMemo(() => getAccess(userProfile, entitlements), [userProfile, entitlements]);

  const value = useMemo<AuthContextValue>(
    () => ({ user, userProfile, session, sessionReady, loading, login, signup, logout, signInWithOtp, verifyOtp, entitlements, access }),
    [user, userProfile, session, sessionReady, loading, login, signup, logout, signInWithOtp, verifyOtp, entitlements, access]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
