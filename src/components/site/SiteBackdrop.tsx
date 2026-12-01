export const SiteBackdrop = () => (
  <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-[#05080F]">
    <div
      className="absolute inset-0"
      style={{
        background:
          "radial-gradient(circle at 14% 0%, rgba(212,175,55,0.085) 0%, transparent 42%), radial-gradient(circle at 86% 18%, rgba(56,189,248,0.065) 0%, transparent 45%), linear-gradient(180deg, #070B14 0%, #05080F 55%, #060A13 100%)",
      }}
    />
    <div
      className="absolute inset-0 opacity-[0.04]"
      style={{
        backgroundImage:
          "linear-gradient(to right, rgba(226,232,240,0.45) 1px, transparent 1px), linear-gradient(to bottom, rgba(226,232,240,0.45) 1px, transparent 1px)",
        backgroundSize: "72px 72px",
      }}
    />
  </div>
);
