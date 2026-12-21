import { useEffect, useState } from "react";
import { useAuth } from "../contexts/AuthContext";

const proEmailCache = new Map<string, boolean>();

export function useProStatus(): boolean {
  const { user, userProfile } = useAuth();
  const basePro = Boolean(user && userProfile?.isPro);
  const email = user?.email?.trim().toLowerCase() || "";
  const [remotePro, setRemotePro] = useState<boolean>(() =>
    email ? proEmailCache.get(email) ?? false : false
  );

  useEffect(() => {
    if (!email) {
      setRemotePro(false);
      return;
    }
    let active = true;
    const check = () => {
      fetch(`/api/journal/subscription?email=${encodeURIComponent(email)}`)
        .then((res) => (res.ok ? res.json() : null))
        .then((json: { success?: boolean; data?: { unlocked?: boolean; active?: boolean; subscription?: { active?: boolean } | null } | null } | null) => {
          if (!active) return;
          const isActive = Boolean(
            json?.success &&
              (json.data?.unlocked || json.data?.active || json.data?.subscription?.active)
          );
          proEmailCache.set(email, isActive);
          setRemotePro(isActive);
        })
        .catch(() => {});
    };

    check();
    const onChanged = () => {
      proEmailCache.delete(email);
      check();
    };
    globalThis.addEventListener("ifx:pro-status-changed", onChanged);
    return () => {
      active = false;
      globalThis.removeEventListener("ifx:pro-status-changed", onChanged);
    };
  }, [email]);

  return basePro || remotePro;
}
