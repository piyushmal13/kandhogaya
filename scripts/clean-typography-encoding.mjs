import fs from "fs";
import path from "path";

function walk(dir) {
  let results = [];
  const list = fs.readdirSync(dir);
  for (const file of list) {
    const full = path.join(dir, file);
    const stat = fs.statSync(full);
    if (stat && stat.isDirectory()) {
      if (!full.includes("node_modules") && !full.includes(".git") && !full.includes("dist") && !full.includes(".tools")) {
        results = results.concat(walk(full));
      }
    } else if (/\.(tsx|ts|jsx|js|html)$/.test(file)) {
      results.push(full);
    }
  }
  return results;
}

const files = walk("./src");
let totalFixed = 0;

for (const f of files) {
  let content = fs.readFileSync(f, "utf8");
  const original = content;

  // Replace typographic punctuation that mojibakes in non-UTF-8 client windows
  // 1. Middle dot "·" (\u00B7) -> standard safe "|" or "•"
  // For UI separators, "·" is where users see "A cap with dot" (Â·). Replace with clean "·" written as safe entity or standard ASCII "•"
  content = content.replace(/\u00B7/g, "•");
  // 2. Horizontal ellipsis "…" (\u2026) -> "..."
  content = content.replace(/\u2026/g, "...");
  // 3. Em dash "—" (\u2014) -> " - "
  content = content.replace(/\u2014/g, " - ");
  // 4. En dash "–" (\u2013) -> "-"
  content = content.replace(/\u2013/g, "-");
  // 5. Smart curly single quotes ‘ ’ (\u2018 \u2019) -> "'"
  content = content.replace(/[\u2018\u2019]/g, "'");
  // 6. Smart curly double quotes “ ” (\u201C \u201D) -> "\""
  content = content.replace(/[\u201C\u201D]/g, '"');

  if (content !== original) {
    fs.writeFileSync(f, content, "utf8");
    totalFixed++;
  }
}

console.log(`Successfully sanitized ${totalFixed} files against Windows/Latin-1 mojibake.`);
