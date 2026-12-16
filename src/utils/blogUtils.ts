import { Blog } from "../types";
import { resolveUniqueEditorialCover } from "./hqEditorialPhotos";

/**
 * Institutional Image Resolver for Blog Posts
 * Ensures total consistency across Home, Blog List, and Blog Detail views,
 * upgrading legacy dark-gradient card paths to verified high-resolution photography
 * and deduplicating covers across multi-card views when `usedImageKeys` is provided.
 */
export const resolveBlogImage = (
  blog: Blog,
  size: "thumb" | "full" = "full",
  usedImageKeys?: Set<string>
) => {
  const meta = blog.metadata || {};
  const targetWidth = size === "thumb" ? 640 : 1400;

  const candidates = [
    meta.cover_image,
    meta.image,
    blog.image_url,
    blog.featured_image,
  ];
  const firstCandidate = candidates.find((c): c is string => typeof c === "string" && c.trim().length > 0);

  return resolveUniqueEditorialCover(
    firstCandidate,
    blog.category || "macro",
    blog.title || blog.slug || String(blog.id || "brief"),
    usedImageKeys,
    targetWidth,
    "webp"
  );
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
