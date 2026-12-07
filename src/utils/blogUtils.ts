import { Blog } from "../types";
import { isKnownLowResOrGenericImage, pickHqCategoryPhoto } from "./hqEditorialPhotos";

/**
 * Institutional Image Resolver for Blog Posts
 * Ensures total consistency across Home, Blog List, and Blog Detail views,
 * upgrading legacy dark-gradient card paths to verified high-resolution photography.
 */
export const resolveBlogImage = (blog: Blog, size: "thumb" | "full" = "full") => {
  const meta = blog.metadata || {};
  const targetWidth = size === "thumb" ? 640 : 1400;

  const candidates = [
    meta.cover_image,
    meta.image,
    blog.image_url,
    blog.featured_image,
  ];
  for (const candidate of candidates) {
    if (typeof candidate === "string" && candidate.trim() && !isKnownLowResOrGenericImage(candidate)) {
      return candidate.trim();
    }
  }

  return pickHqCategoryPhoto(
    blog.category || "macro",
    blog.title || blog.slug || String(blog.id || "brief"),
    undefined,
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
