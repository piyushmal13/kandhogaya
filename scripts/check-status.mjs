import { spawn } from 'node:child_process';

function getToken() {
  return new Promise((resolve, reject) => {
    const p = spawn('git', ['credential', 'fill'], { stdio: ['pipe', 'pipe', 'pipe'] });
    let out = '';
    p.stdout.on('data', d => out += d);
    p.on('close', code => {
      if (code !== 0) return reject(new Error('git credential fill exited with code ' + code));
      const match = out.match(/password=([^\r\n]+)/);
      if (match && match[1]) {
        resolve(match[1].trim());
      } else {
        reject(new Error('No token found in git credential output'));
      }
    });
    p.stdin.write('protocol=https\nhost=github.com\n\n');
    p.stdin.end();
  });
}

async function main() {
  const token = await getToken();
  const commit = process.argv[2] || '6f4c954';
  
  const checkRes = await fetch(`https://api.github.com/repos/piyushmal13/kandhogaya/commits/${commit}/check-runs`, {
    headers: { Authorization: 'token ' + token, Accept: 'application/vnd.github.v3+json', 'User-Agent': 'Antigravity' }
  });
  const checkData = await checkRes.json();
  console.log('Check runs:', checkData.check_runs?.map(c => ({ name: c.name, status: c.status, conclusion: c.conclusion, url: c.html_url, details: c.details_url })));

  const statusRes = await fetch(`https://api.github.com/repos/piyushmal13/kandhogaya/commits/${commit}/statuses`, {
    headers: { Authorization: 'token ' + token, Accept: 'application/vnd.github.v3+json', 'User-Agent': 'Antigravity' }
  });
  const statusData = await statusRes.json();
  console.log('Statuses:', statusData.map(s => ({ context: s.context, state: s.state, target_url: s.target_url, description: s.description })));

  const depRes = await fetch('https://api.github.com/repos/piyushmal13/kandhogaya/deployments', {
    headers: { Authorization: 'token ' + token, Accept: 'application/vnd.github.v3+json', 'User-Agent': 'Antigravity' }
  });
  const depData = await depRes.json();
  console.log('Recent deployments:', depData.slice(0, 3)?.map(d => ({ ref: d.ref, env: d.environment, id: d.id })));
  if (depData && depData[0]) {
    const stRes = await fetch(`https://api.github.com/repos/piyushmal13/kandhogaya/deployments/${depData[0].id}/statuses`, {
      headers: { Authorization: 'token ' + token, Accept: 'application/vnd.github.v3+json', 'User-Agent': 'Antigravity' }
    });
    const stData = await stRes.json();
    console.log('Deployment statuses:', stData.map(s => ({ state: s.state, target_url: s.target_url, env_url: s.environment_url })));
  }
}

main().catch(console.error);
