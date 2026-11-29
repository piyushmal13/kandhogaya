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

  // Clean literal double-encoded mojibake strings
  content = content
    .replace(/Â©/g, "©")
    .replace(/â€¢/g, " • ")
    .replace(/â€™/g, "'")
    .replace(/â€œ/g, '"')
    .replace(/â€\x9d/g, '"')
    .replace(/â€”/g, " - ")
    .replace(/â€“/g, "-")
    .replace(/â€¦/g, "...")
    .replace(/Â/g, "");

  if (content !== original) {
    fs.writeFileSync(f, content, "utf8");
    totalFixed++;
    console.log(`Cleaned mojibake: ${f}`);
  }
}

console.log(`Total files cleaned: ${totalFixed}`);
