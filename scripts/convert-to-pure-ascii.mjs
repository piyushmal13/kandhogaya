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

  // Convert all non-ASCII punctuation to 100% pure 7-bit ASCII
  content = content
    // Bullets and middle dots to ASCII pipe or dash
    .replace(/[\u2022\u00B7\u25E6\u2219]/g, " | ")
    // Dashes to ASCII dash
    .replace(/[\u2014\u2013\u2015]/g, " - ")
    // Ellipsis to ASCII ...
    .replace(/\u2026/g, "...")
    // Smart quotes to ASCII quotes
    .replace(/[\u2018\u2019\u201A\u201B]/g, "'")
    .replace(/[\u201C\u201D\u201E\u201F]/g, '"')
    // Copyright to &copy; or (c)
    .replace(/\u00A9/g, "&copy;")
    // Registered / Trademark
    .replace(/\u00AE/g, "(R)")
    .replace(/\u2122/g, "(TM)")
    // Clean up multiple spaces around pipes
    .replace(/\s+\|\s+/g, " | ")
    .replace(/\s+-\s+/g, " - ");

  if (content !== original) {
    fs.writeFileSync(f, content, "utf8");
    totalFixed++;
  }
}

console.log(`Converted non-ASCII symbols to pure 7-bit ASCII in ${totalFixed} files.`);
