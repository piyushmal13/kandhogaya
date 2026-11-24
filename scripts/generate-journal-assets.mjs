import sharp from 'sharp';
import fs from 'node:fs';
import path from 'node:path';

const outDir = path.resolve('public/assets/journal');
if (!fs.existsSync(outDir)) {
  fs.mkdirSync(outDir, { recursive: true });
}

// 1. Vault Hero Visual (1920x800) - Abstract Architectural Vault
const vaultHeroSvg = `
<svg width="1920" height="800" viewBox="0 0 1920 800" fill="none" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <radialGradient id="bgGlow" cx="50%" cy="40%" r="60%">
      <stop offset="0%" stop-color="#141C2B" stop-opacity="0.8"/>
      <stop offset="45%" stop-color="#090E17" stop-opacity="0.95"/>
      <stop offset="100%" stop-color="#06080D" stop-opacity="1"/>
    </radialGradient>
    <linearGradient id="goldRib1" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#F8E7A2" stop-opacity="0.8"/>
      <stop offset="50%" stop-color="#D4AF37" stop-opacity="0.5"/>
      <stop offset="100%" stop-color="#8C7320" stop-opacity="0.1"/>
    </linearGradient>
    <linearGradient id="goldRib2" x1="100%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#D4AF37" stop-opacity="0.6"/>
      <stop offset="50%" stop-color="#A5821F" stop-opacity="0.3"/>
      <stop offset="100%" stop-color="#06080D" stop-opacity="0"/>
    </linearGradient>
    <linearGradient id="cyanAccent" x1="0%" y1="50%" x2="100%" y2="50%">
      <stop offset="0%" stop-color="#38BDF8" stop-opacity="0.3"/>
      <stop offset="100%" stop-color="#38BDF8" stop-opacity="0"/>
    </linearGradient>
    <pattern id="vaultGrid" width="40" height="40" patternUnits="userSpaceOnUse">
      <path d="M 40 0 L 0 0 0 40" fill="none" stroke="#D4AF37" stroke-width="0.5" stroke-opacity="0.08"/>
    </pattern>
    <filter id="vaultGlow" x="-20%" y="-20%" width="140%" height="140%">
      <feGaussianBlur stdDeviation="35" result="blur"/>
      <feComposite in="SourceGraphic" in2="blur" operator="over"/>
    </filter>
  </defs>

  <!-- Deep Obsidian Background -->
  <rect width="1920" height="800" fill="#06080D"/>
  <rect width="1920" height="800" fill="url(#bgGlow)"/>

  <!-- Precision Matrix Grid -->
  <rect width="1920" height="800" fill="url(#vaultGrid)" opacity="0.6"/>

  <!-- Central Vault Perspective Ribs -->
  <g opacity="0.85">
    <!-- Concentric Vault Arcs -->
    <ellipse cx="960" cy="400" rx="720" ry="280" stroke="url(#goldRib1)" stroke-width="1.5" fill="none"/>
    <ellipse cx="960" cy="400" rx="580" ry="220" stroke="url(#goldRib2)" stroke-width="1.2" fill="none"/>
    <ellipse cx="960" cy="400" rx="440" ry="160" stroke="url(#goldRib1)" stroke-width="1" fill="none"/>
    <ellipse cx="960" cy="400" rx="300" ry="100" stroke="url(#goldRib2)" stroke-width="0.8" fill="none"/>
    <ellipse cx="960" cy="400" rx="160" ry="50" stroke="url(#goldRib1)" stroke-width="1" fill="none"/>

    <!-- Dynamic Architectural Ray Facets -->
    <line x1="0" y1="0" x2="960" y2="400" stroke="url(#goldRib1)" stroke-width="1.2" stroke-opacity="0.4"/>
    <line x1="1920" y1="0" x2="960" y2="400" stroke="url(#goldRib1)" stroke-width="1.2" stroke-opacity="0.4"/>
    <line x1="0" y1="800" x2="960" y2="400" stroke="url(#goldRib2)" stroke-width="1" stroke-opacity="0.3"/>
    <line x1="1920" y1="800" x2="960" y2="400" stroke="url(#goldRib2)" stroke-width="1" stroke-opacity="0.3"/>

    <line x1="480" y1="0" x2="960" y2="400" stroke="url(#goldRib2)" stroke-width="0.7" stroke-opacity="0.3"/>
    <line x1="1440" y1="0" x2="960" y2="400" stroke="url(#goldRib2)" stroke-width="0.7" stroke-opacity="0.3"/>
    <line x1="240" y1="800" x2="960" y2="400" stroke="url(#goldRib2)" stroke-width="0.7" stroke-opacity="0.25"/>
    <line x1="1680" y1="800" x2="960" y2="400" stroke="url(#goldRib2)" stroke-width="0.7" stroke-opacity="0.25"/>

    <!-- Vault Polygon Chamber Core -->
    <polygon points="960,330 1020,365 1020,435 960,470 900,435 900,365" stroke="#D4AF37" stroke-width="1.5" fill="#0D121D" fill-opacity="0.6"/>
    <polygon points="960,350 1000,375 1000,425 960,450 920,425 920,375" stroke="#F8E7A2" stroke-width="0.8" fill="none"/>
    <circle cx="960" cy="400" r="12" fill="#D4AF37" fill-opacity="0.3" stroke="#D4AF37" stroke-width="1"/>
    <circle cx="960" cy="400" r="4" fill="#F8E7A2"/>
  </g>

  <!-- Ambient Golden Atmospheric Bloom -->
  <circle cx="960" cy="400" r="160" fill="#D4AF37" opacity="0.06" filter="url(#vaultGlow)"/>
  <ellipse cx="960" cy="760" rx="600" ry="40" fill="#D4AF37" opacity="0.04" filter="url(#vaultGlow)"/>
</svg>
`;

// 2. Verified Sovereign Crest (800x800) - Guilloché Security Geometry
const verifiedCrestSvg = `
<svg width="800" height="800" viewBox="0 0 800 800" fill="none" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <radialGradient id="crestGlow" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#141C2B" stop-opacity="0.9"/>
      <stop offset="70%" stop-color="#0A0E17" stop-opacity="0.98"/>
      <stop offset="100%" stop-color="#06080D" stop-opacity="1"/>
    </radialGradient>
    <linearGradient id="crestGold" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#FFF2B2"/>
      <stop offset="35%" stop-color="#D4AF37"/>
      <stop offset="70%" stop-color="#9A7B20"/>
      <stop offset="100%" stop-color="#E5C158"/>
    </linearGradient>
    <linearGradient id="shieldGold" x1="50%" y1="0%" x2="50%" y2="100%">
      <stop offset="0%" stop-color="#D4AF37" stop-opacity="0.8"/>
      <stop offset="100%" stop-color="#8C7320" stop-opacity="0.1"/>
    </linearGradient>
    <filter id="crestBloom" x="-20%" y="-20%" width="140%" height="140%">
      <feGaussianBlur stdDeviation="20" result="blur"/>
      <feComposite in="SourceGraphic" in2="blur" operator="over"/>
    </filter>
  </defs>

  <!-- Background Layer -->
  <rect width="800" height="800" rx="400" fill="#06080D"/>
  <circle cx="400" cy="400" r="390" fill="url(#crestGlow)"/>
  <circle cx="400" cy="400" r="380" stroke="url(#crestGold)" stroke-width="1.5" stroke-opacity="0.4"/>
  <circle cx="400" cy="400" r="372" stroke="#D4AF37" stroke-width="0.5" stroke-opacity="0.25"/>

  <!-- Outer Guilloché Facet Ring -->
  <g opacity="0.8">
    ${Array.from({ length: 36 }).map((_, i) => {
      const angle = (i * 10) * Math.PI / 180;
      const x1 = 400 + 355 * Math.cos(angle);
      const y1 = 400 + 355 * Math.sin(angle);
      const x2 = 400 + 340 * Math.cos(angle);
      const y2 = 400 + 340 * Math.sin(angle);
      return `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="url(#crestGold)" stroke-width="1.2"/>`;
    }).join('\n    ')}
  </g>

  <!-- Secondary Concentric Rosette -->
  <circle cx="400" cy="400" r="330" stroke="url(#crestGold)" stroke-width="1.5" stroke-dasharray="4 8" stroke-opacity="0.5"/>
  <circle cx="400" cy="400" r="300" stroke="#D4AF37" stroke-width="1" stroke-opacity="0.3"/>
  <circle cx="400" cy="400" r="260" stroke="url(#crestGold)" stroke-width="1.2" stroke-opacity="0.6"/>

  <!-- 24-Pointed Star Lattice -->
  <g opacity="0.75">
    ${Array.from({ length: 24 }).map((_, i) => {
      const a1 = (i * 15) * Math.PI / 180;
      const a2 = ((i * 15) + 45) * Math.PI / 180;
      const x1 = 400 + 260 * Math.cos(a1);
      const y1 = 400 + 260 * Math.sin(a1);
      const x2 = 400 + 140 * Math.cos(a2);
      const y2 = 400 + 140 * Math.sin(a2);
      return `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="#D4AF37" stroke-width="0.8" stroke-opacity="0.35"/>`;
    }).join('\n    ')}
  </g>

  <!-- Central Shield of Sovereign Integrity -->
  <path d="M400,190 L520,240 L520,430 C520,530 400,600 400,600 C400,600 280,530 280,430 L280,240 Z"
        fill="#0D121D" stroke="url(#crestGold)" stroke-width="2.5" filter="url(#crestBloom)"/>
  <path d="M400,215 L495,255 L495,420 C495,505 400,565 400,565 C400,565 305,505 305,420 L305,255 Z"
        fill="none" stroke="#D4AF37" stroke-width="1" stroke-opacity="0.5"/>

  <!-- Isometric Vault Key Node inside Shield -->
  <polygon points="400,290 445,315 445,365 400,390 355,365 355,315" fill="#141C2B" stroke="url(#crestGold)" stroke-width="1.5"/>
  <polygon points="400,310 425,325 425,355 400,370 375,355 375,325" fill="none" stroke="#FFF2B2" stroke-width="0.8"/>
  <circle cx="400" cy="340" r="6" fill="#D4AF37"/>

  <!-- Chevron Telemetry Wings -->
  <path d="M360,420 L400,455 L440,420" stroke="url(#crestGold)" stroke-width="2" fill="none"/>
  <path d="M375,445 L400,470 L425,445" stroke="#D4AF37" stroke-width="1.5" stroke-opacity="0.7" fill="none"/>
  <circle cx="400" cy="505" r="3" fill="#D4AF37"/>
</svg>
`;

async function buildAssets() {
  console.log('Rendering vault-hero.webp (1920x800)...');
  await sharp(Buffer.from(vaultHeroSvg))
    .webp({ quality: 90, effort: 6 })
    .toFile(path.join(outDir, 'vault-hero.webp'));

  console.log('Rendering verified-crest.webp (800x800)...');
  await sharp(Buffer.from(verifiedCrestSvg))
    .webp({ quality: 92, effort: 6 })
    .toFile(path.join(outDir, 'verified-crest.webp'));

  console.log('✔ Vault hero & Verified crest generated successfully!');
}

buildAssets().catch(err => {
  console.error(err);
  process.exit(1);
});
