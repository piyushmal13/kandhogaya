import React from "react";

export const SiteBackdrop: React.FC = () => (
  <div aria-hidden className="fi-backdrop pointer-events-none fixed inset-0 -z-10 overflow-hidden">
    <div className="fi-backdrop-glow absolute inset-0" />
    <div
      className="fi-backdrop-grid absolute inset-0"
      style={{
        backgroundSize: "64px 64px",
      }}
    />
  </div>
);
