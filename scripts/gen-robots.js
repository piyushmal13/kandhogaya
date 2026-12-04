import fs from 'fs';
import path from 'path';

const ROBOTS_TXT = `User-agent: *
Allow: /
Allow: /api/og/
Allow: /api/img-proxy
Disallow: /admin
Disallow: /crm
Disallow: /dashboard
Disallow: /settings
Disallow: /agent
Disallow: /api/

User-agent: Googlebot
Allow: /

User-agent: Bingbot
Allow: /

User-agent: Applebot
Allow: /

User-agent: GPTBot
Allow: /

User-agent: ChatGPT-User
Allow: /

User-agent: OAI-SearchBot
Allow: /

User-agent: PerplexityBot
Allow: /

User-agent: ClaudeBot
Allow: /

User-agent: Claude-Web
Allow: /

User-agent: Google-Extended
Allow: /

User-agent: meta-externalagent
Allow: /

Sitemap: https://www.ifxtrades.com/sitemap.xml
Sitemap: https://www.ifxtrades.com/news-sitemap.xml
`;

function generateRobots() {
  const publicDir = path.join(process.cwd(), 'public');
  if (!fs.existsSync(publicDir)) {
    fs.mkdirSync(publicDir, { recursive: true });
  }

  const filePath = path.join(publicDir, 'robots.txt');
  fs.writeFileSync(filePath, ROBOTS_TXT);
  console.log('✅ [SEO] robots.txt generated successfully.');
}

generateRobots();
