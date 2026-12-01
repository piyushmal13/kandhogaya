export const SiteBackdrop = () => (
  <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-[#090F1E]">
    <div
      className="absolute inset-0"
      style={{
        background:
          "radial-gradient(circle at 15% 0%, rgba(212,175,55,0.12) 0%, transparent 45%), radial-gradient(circle at 85% 15%, rgba(56,189,248,0.10) 0%, transparent 48%), linear-gradient(180deg, #0D1528 0%, #090F1E 50%, #0C1324 100%)",
      }}
    />
    <div
      className="absolute inset-0 opacity-[0.045]"
      style={{
        backgroundImage:
          "linear-gradient(to right, rgba(226,232,240,0.45) 1px, transparent 1px), linear-gradient(to bottom, rgba(226,232,240,0.45) 1px, transparent 1px)",
        backgroundSize: "64px 64px",
      }}
    />
  </div>
);
