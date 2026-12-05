import { Blog } from "../types";
import { resolveApiUrl } from "../lib/installApiBase";

/**
 * Institutional Image Resolver for Blog Posts
 * Ensures total consistency across Home, Blog List, and Blog Detail views.
 */
export const resolveBlogImage = (blog: Blog, size: "thumb" | "full" = "full") => {
  const meta = blog.metadata || {};
  
  // 1. Direct metadata cover image
  if (meta.cover_image) return meta.cover_image;
  
  // 2. Metadata image field
  if (meta.image) return meta.image;
  
  // 3. Main table image columns
  if (blog.image_url) return blog.image_url;
  if (blog.featured_image) return blog.featured_image;
  
  // 4. Fallback to zero-API deterministic IFX Satori WebP / PNG card generator
  const title = encodeURIComponent(blog.title || "IFXTrades Institutional Brief");
  const cat = encodeURIComponent(blog.category || "Macro Research");
  return resolveApiUrl(`/api/og/blog?slug=${encodeURIComponent(blog.slug || String(blog.id || "brief"))}&title=${title}&category=${cat}&format=${size === "thumb" ? "webp" : "png"}`);
};

/**
 * stripHtml - Institutional Preview Sanitization
 * Removes HTML tags from content to prevent display bugs in card previews.
 */
export const stripHtml = (html: string = "") => {
  if (!html) return "";
  const stripped = html
    .replaceAll(/<[^>]*>?/gm, " ") // Remove tags
    .replaceAll("&nbsp;", " ")      // Institutional space normalization
    .replaceAll(/\s+/g, " ")       // Triple whitespace cleanup
    .trim();
  
  return stripped.length > 160 ? stripped.slice(0, 157) + "..." : stripped;
};
