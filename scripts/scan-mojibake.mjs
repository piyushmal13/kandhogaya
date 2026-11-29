import fs from "fs";
import path from "path";

function walk(dir) {
  let results = [];
  const list = fs.readdirSync(dir);
  for (const file of list) {
    const full = path.join(dir, file);
    const stat = fs.statSync(full);
    if (stat && stat.isDirectory()) {
      if (!full.includes("node_modules") && !full.includes(".git") && !full.includes("dist") && !full.includes(".tools") && !full.includes(".gemini")) {
        results = results.concat(walk(full));
      }
    } else if (/\.(tsx|ts|jsx|js|html|md)$/.test(file)) {
      results.push(full);
    }
  }
  return results;
}

const files = walk("./src");
const mojibakeRegex = /[\u00C2\u00C3\u00E2\uFFFD]|â€|â€™|â€”|â€œ|â€|ðŸ|Â/;
const hits = [];

for (const f of files) {
  const content = fs.readFileSync(f, "utf8");
  const lines = content.split("\n");
  lines.forEach((line, idx) => {
    if (mojibakeRegex.test(line)) {
      hits.push({ file: f, line: idx + 1, text: line.trim().slice(0, 100) });
    }
  });
}

console.log(`Found ${hits.length} lines with potential encoding / mojibake characters:`);
hits.slice(0, 30).forEach(h => console.log(`${h.file}:${h.line} -> ${h.text}`));
