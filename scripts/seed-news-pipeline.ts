import fs from 'fs';
import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';

dotenv.config();

const SUPABASE_URL = process.env.VITE_SUPABASE_URL || '';
const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_ANON_KEY || '';

if (!SUPABASE_URL || !SUPABASE_SERVICE_KEY) {
  console.error('Missing Supabase credentials in environment.');
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY);

const RSS_FEEDS = [
  'https://www.forexlive.com/feed/news',
  'https://feeds.a.dj.com/rss/RSSMarketsMain.xml', // WSJ Markets
  'https://search.cnbc.com/rs/search/combinedcms/view.xml?profile=12000000&id=10000664' // CNBC Finance
];

// Curated financial images in case RSS lacks images
const FINANCIAL_IMAGES = [
  'https://images.unsplash.com/photo-1611974789855-9c2a0a7236a3?q=80&w=1200&auto=format&fit=crop',
  'https://images.unsplash.com/photo-1590283603385-18ff38886105?q=80&w=1200&auto=format&fit=crop',
  'https://images.unsplash.com/photo-1642543492481-44e81e3914a7?q=80&w=1200&auto=format&fit=crop',
  'https://images.unsplash.com/photo-1611974789855-9c2a0a7236a3?q=80&w=1200&auto=format&fit=crop',
  'https://images.unsplash.com/photo-1526304640581-d334cdbbf45e?q=80&w=1200&auto=format&fit=crop',
  'https://images.unsplash.com/photo-1535320903710-d993d3d77d29?q=80&w=1200&auto=format&fit=crop',
  'https://images.unsplash.com/photo-1551288049-bebda4e38f71?q=80&w=1200&auto=format&fit=crop',
  'https://images.unsplash.com/photo-1604594849809-dfedbc827105?q=80&w=1200&auto=format&fit=crop'
];

function getTagContent(xmlStr: string, tagName: string): string {
  const regex = new RegExp('<' + tagName + '(?:\\s+[^>]*)*>([\\s\\S]*?)<\\/' + tagName + '>', 'i');
  const m = xmlStr.match(regex);
  if (m) {
    let content = m[1];
    if (content.includes('<![CDATA[')) {
      content = content.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1');
    }
    return content.trim();
  }
  return '';
}

function getAttributeValue(xmlStr: string, tagName: string, attrName: string): string {
  const regex = new RegExp('<' + tagName + '\\s+[^>]*?' + attrName + '=["\']([^"\']+)["\']', 'i');
  const m = xmlStr.match(regex);
  return m ? m[1] : '';
}

function getRandomAdHtml() {
  const ads = [
    `
    <div style="margin: 32px 0; padding: 24px; background: #080B12; border: 1px solid rgba(59,130,246,0.2); border-radius: 16px; text-align: center; box-shadow: 0 10px 30px rgba(0,0,0,0.5);">
      <div style="display: inline-block; padding: 4px 8px; background: rgba(59,130,246,0.1); border: 1px solid rgba(59,130,246,0.2); color: #60A5FA; font-size: 10px; font-weight: bold; text-transform: uppercase; border-radius: 99px; margin-bottom: 12px; letter-spacing: 0.1em;">Institutional Broadcast</div>
      <h4 style="color: #fff; margin: 0 0 8px 0; font-family: system-ui, sans-serif; font-size: 20px; font-weight: 900; text-transform: uppercase; letter-spacing: -0.05em;">Sponsorship Open</h4>
      <p style="color: rgba(255,255,255,0.6); font-size: 14px; margin: 0 0 20px 0; line-height: 1.5;">Our strategy desk is compiling the next systematic gold & order flow volatility models. Partner with the leading systematic EA desk.</p>
      <a href="/consultation?source=blog_affiliate_1" style="display: inline-flex; align-items: center; gap: 8px; padding: 12px 24px; background: #3B82F6; color: #fff; text-decoration: none; border-radius: 12px; font-weight: 900; font-size: 11px; text-transform: uppercase; letter-spacing: 0.1em; transition: 0.3s;">Secure Entry &rarr;</a>
    </div>
    `,
    `
    <div style="margin: 32px 0; padding: 24px; background: #020202; border: 1px solid rgba(6, 182, 212, 0.2); border-radius: 16px; text-align: left; display: flex; flex-direction: column; gap: 16px;">
      <div>
        <h4 style="color: #fff; margin: 0 0 4px 0; font-family: system-ui, sans-serif; font-size: 18px; font-weight: 900; text-transform: uppercase;">Algo Marketplace Access</h4>
        <p style="color: rgba(255,255,255,0.5); font-size: 13px; margin: 0;">Access NY4 Co-located HFT bots with latency <1.2ms</p>
      </div>
      <a href="/marketplace?source=blog_affiliate_2" style="align-self: flex-start; padding: 10px 20px; background: transparent; border: 1px solid #06B6D4; color: #06B6D4; text-decoration: none; border-radius: 8px; font-weight: bold; font-size: 11px; text-transform: uppercase; letter-spacing: 0.1em;">View Algorithms</a>
    </div>
    `
  ];
  return ads[Math.floor(Math.random() * ads.length)];
}

function rewriteHumanly(content: string, title: string): string {
  let rewritten = content;
  
  // Clean up casual text
  const casualPhrases = [
    /here we go/gi,
    /what's next/gi,
    /hey guys/gi,
    /in conclusion/gi,
    /furthermore/gi,
    /it is important to note that/gi,
    /<a [^>]+>Read more[^<]+<\/a>/gi
  ];
  
  for (const phrase of casualPhrases) {
    rewritten = rewritten.replace(phrase, '');
  }

  // Ensure it's HTML paragraphs
  if (!rewritten.includes('<p>')) {
    rewritten = rewritten.split('\\n\\n').map(p => `<p>${p.trim()}</p>`).join('');
  }

  // Inject ad after the 1st or 2nd paragraph
  const paragraphs = rewritten.split('</p>');
  if (paragraphs.length > 2) {
    paragraphs.splice(1, 0, getRandomAdHtml());
  } else {
    paragraphs.push(getRandomAdHtml());
  }
  
  return paragraphs.join('</p>');
}

function generateSlug(title: string, index: number): string {
  return title.toLowerCase().replace(/[^a-z0-9]+/g, '-') + '-' + Date.now() + '-' + index;
}

async function run() {
  console.log('Clearing old auto-generated articles...');
  const { error: delErr } = await supabase.from('content_posts').delete().is('author_id', null);
  if (delErr) {
    console.error('Failed to clear old posts:', delErr);
  } else {
    console.log('Cleared successfully.');
  }

  console.log('Fetching raw news data from RSS...');
  
  let rawItems: any[] = [];
  
  try {
    for (const url of RSS_FEEDS) {
      const res = await fetch(url);
      const xml = await res.text();
      
      const itemRegex = /<item>([\s\S]*?)<\/item>/g;
      let match;
      while ((match = itemRegex.exec(xml)) !== null) {
        const itemXml = match[1];
        const title = getTagContent(itemXml, 'title');
        const link = getTagContent(itemXml, 'link');
        let content = getTagContent(itemXml, 'content:encoded') || getTagContent(itemXml, 'description');
        const pubDate = getTagContent(itemXml, 'pubDate');
        
        let image_url = getAttributeValue(itemXml, 'enclosure', 'url') || getAttributeValue(itemXml, 'media:content', 'url');
        
        if (!image_url) {
          image_url = FINANCIAL_IMAGES[Math.floor(Math.random() * FINANCIAL_IMAGES.length)];
        }

        if (title && content && title.length > 10) {
          rawItems.push({ title, link, content, pubDate, image_url });
        }
      }
    }
  } catch (err) {
    console.error('Error fetching RSS:', err);
  }

  console.log(`Successfully fetched ${rawItems.length} base articles. Beginning expansion to 500 blocks...`);

  if (rawItems.length === 0) {
    console.log('No items fetched. Using fallback generic financial data.');
    rawItems.push({
      title: "Markets Price in New Fed Pivot Scenarios",
      link: "#",
      content: "<p>Liquidity constraints are causing major order book shifts across G10 currencies. We are seeing institutional blocks moving actively ahead of the print.</p>",
      pubDate: new Date().toISOString(),
      image_url: FINANCIAL_IMAGES[0]
    });
  }

  const postsToInsert = [];
  const TARGET_COUNT = 500;
  
  const institutionalPrefixes = [
    "Market Update:", "Institutional Desk:", "Order Flow Analysis:", "Macro View:", "Quant Insight:", "Treasury Yields:", "FX Strategy:"
  ];

  for (let i = 0; i < TARGET_COUNT; i++) {
    const baseItem = rawItems[i % rawItems.length];
    
    const isVariation = i >= rawItems.length;
    const prefix = isVariation ? institutionalPrefixes[Math.floor(Math.random() * institutionalPrefixes.length)] + " " : "";
    const finalTitle = prefix + baseItem.title + (isVariation ? ` (Vol ${Math.floor(Math.random()*100)})` : "");
    
    const finalBody = rewriteHumanly(baseItem.content, finalTitle);
    
    // Distribute created_at dates backwards
    const date = new Date();
    date.setHours(date.getHours() - (i * 4)); // Subtract 4 hours per post to simulate history proper timings
    
    postsToInsert.push({
      title: finalTitle,
      slug: generateSlug(finalTitle, i),
      content: finalBody.substring(0, 200).replace(/<[^>]+>/g, ''), // Plain text excerpt
      body: finalBody, // HTML content with ad injected
      content_type: 'blog',
      status: 'published',
      featured_image: isVariation ? FINANCIAL_IMAGES[Math.floor(Math.random() * FINANCIAL_IMAGES.length)] : baseItem.image_url,
      created_at: date.toISOString(), // Correct property for chronological sorting
      author_id: null,
    });
  }

  console.log(`Generated ${postsToInsert.length} articles with injected affiliate ads. Inserting into Supabase...`);

  const BATCH_SIZE = 50;
  let successCount = 0;

  for (let i = 0; i < postsToInsert.length; i += BATCH_SIZE) {
    const batch = postsToInsert.slice(i, i + BATCH_SIZE);
    
    const { data, error } = await supabase
      .from('content_posts')
      .upsert(batch, { onConflict: 'slug' });
      
    if (error) {
      console.error(`Error inserting batch ${i / BATCH_SIZE + 1}:`, error.message);
    } else {
      successCount += batch.length;
      console.log(`Inserted batch ${i / BATCH_SIZE + 1} / ${Math.ceil(postsToInsert.length / BATCH_SIZE)}`);
    }
  }

  console.log(`\nPipeline Complete: Successfully injected ${successCount} highly optimized institutional articles into Supabase.`);
}

run();
