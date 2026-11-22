import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();

function extractRoutes(source, receiver) {
  const routes = [];
  const callPattern = new RegExp("\\b" + receiver + "\\.(get|post|put|patch|delete|all)\\s*\\(", "g");
  let call;

  while ((call = callPattern.exec(source)) !== null) {
    let index = callPattern.lastIndex;
    let depth = 0;
    let quote = null;
    let escaped = false;

    for (; index < source.length; index += 1) {
      const char = source[index];
      if (quote) {
        if (escaped) escaped = false;
        else if (char === "\\") escaped = true;
        else if (char === quote) quote = null;
        continue;
      }
      if (char === "'" || char === '"') quote = char;
      else if (char === '[' || char === '(' || char === '{') depth += 1;
      else if (char === ']' || char === ')' || char === '}') {
        if (depth === 0) break;
        depth -= 1;
      } else if (char === ',' && depth === 0) break;
    }

    const firstArgument = source.slice(callPattern.lastIndex, index);
    const paths = [...firstArgument.matchAll(/["']([^"']+)["']/g)].map(match => match[1]);
    for (const routePath of paths) routes.push({ method: call[1].toUpperCase(), path: routePath });
  }

  return routes;
}

function normalize(method, routePath, prefix = '') {
  const joined = (prefix + routePath).replace(/\/+/g, '/').replace(/\/$/, '') || '/';
  return method + ' ' + joined;
}

const localSource = fs.readFileSync(path.join(root, 'server.ts'), 'utf8');
const serverlessPath = fs.existsSync(path.join(root, 'api/_index.ts'))
  ? path.join(root, 'api/_index.ts')
  : path.join(root, 'api/index.ts');
const serverlessSource = fs.readFileSync(serverlessPath, 'utf8');

const localRoutes = extractRoutes(localSource, 'apiRouter')
  .map(route => normalize(route.method, route.path, '/api'));
const serverlessRoutes = extractRoutes(serverlessSource, 'app')
  .filter(route => route.path === '/api' || route.path.startsWith('/api/'))
  .map(route => normalize(route.method, route.path));

const localSet = new Set(localRoutes);
const serverlessSet = new Set(serverlessRoutes);
const missingInServerless = [...localSet].filter(route => !serverlessSet.has(route)).sort();
const missingInLocal = [...serverlessSet].filter(route => !localSet.has(route)).sort();

console.log('Local API routes: ' + localSet.size);
console.log('Serverless API routes: ' + serverlessSet.size);

if (missingInServerless.length || missingInLocal.length) {
  if (missingInServerless.length) {
    console.error('Missing from api/index.ts:\n' + missingInServerless.map(route => '  - ' + route).join('\n'));
  }
  if (missingInLocal.length) {
    console.error('Missing from server.ts:\n' + missingInLocal.map(route => '  - ' + route).join('\n'));
  }
  process.exit(1);
}

console.log('API route parity verified: both entrypoints expose identical method/path pairs.');
