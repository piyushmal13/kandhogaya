import React, { useState, useEffect } from "react";
import { AuthModal } from "./AuthModal";

export const GlobalAuthModal: React.FC = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [mode, setMode] = useState<"signin" | "signup">("signin");

  useEffect(() => {
    const handleOpenAuth = (e: Event) => {
      const customEvent = e as CustomEvent<{ mode?: "signin" | "signup" }>;
      setMode(customEvent.detail?.mode || "signin");
      setIsOpen(true);
    };

    window.addEventListener("ifx:open-auth", handleOpenAuth);
    return () => {
      window.removeEventListener("ifx:open-auth", handleOpenAuth);
    };
  }, []);

  return (
    <AuthModal
      isOpen={isOpen}
      onClose={() => setIsOpen(false)}
      defaultMode={mode}
    />
  );
};
