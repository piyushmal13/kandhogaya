import fs from "node:fs";
import path from "node:path";

const distIndexPath = path.resolve(process.cwd(), "dist", "index.html");
const targetDir = path.resolve(process.cwd(), "server-api", "generated");
const targetFile = path.join(targetDir, "distHtmlShell.ts");

fs.mkdirSync(targetDir, { recursive: true });

const html = fs.existsSync(distIndexPath)
  ? fs.readFileSync(distIndexPath, "utf8")
  : "";

const output = `// Auto-generated during production build by scripts/embed-html-shell.mjs\nexport const BUILT_INDEX_HTML = ${JSON.stringify(html)};\n`;
fs.writeFileSync(targetFile, output, "utf8");
console.log(`[embed-html-shell] Embedded ${html.length} bytes into ${path.relative(process.cwd(), targetFile)}`);
