// launch-public.js - Starts local server and Cloudflare tunnel, exposing public URL
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

console.log('=============================================================');
console.log('  South Indian Menu - Public Demo Launcher');
console.log('  Location: Kinathukadavu, Coimbatore');
console.log('=============================================================');
console.log('1. Starting local HTTP server on port 3000...');

const server = spawn('node', ['server.js'], {
  cwd: __dirname,
  stdio: 'inherit'
});

server.on('error', (err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});

let publicUrl = null;
let pollTimer = null;

function checkUrlReachable(url) {
  fetch(url + '/api/info')
    .then(res => {
      if (res.status === 200) {
        clearInterval(pollTimer);
        console.log('\n=============================================================');
        console.log('🎉 PUBLIC LIVE URL IS FULLY ONLINE & REACHABLE:');
        console.log('   ' + url);
        console.log('   Customer Menu: ' + url);
        console.log('   Track Order:   ' + url + '/#track');
        console.log('   Counter Staff: ' + url + '/#counter');
        console.log('=============================================================');
        console.log('Share this link with testers on any Chrome browser or Wi-Fi!\n');
      }
    })
    .catch(() => {
      // warming up
    });
}

function startTunnel() {
  console.log('2. Starting open-source Cloudflare public tunnel...');
  const cfExe = path.join(__dirname, 'cloudflared.exe');
  const cf = spawn(cfExe, ['tunnel', '--url', 'http://localhost:3000'], {
    cwd: __dirname,
    stdio: ['ignore', 'pipe', 'pipe']
  });

  function handleData(chunk) {
    const text = chunk.toString();
    const matches = text.match(/https:\/\/([a-z0-9-]+)\.trycloudflare\.com/gi);
    if (matches) {
      for (const m of matches) {
        if (!m.includes('api.trycloudflare.com') && !publicUrl) {
          publicUrl = m;
          fs.writeFileSync(path.join(__dirname, 'PUBLIC_URL.txt'), publicUrl, 'utf8');
          console.log('\nAssigned Tunnel URL:', publicUrl);
          console.log('Checking connection...');
          pollTimer = setInterval(() => checkUrlReachable(publicUrl), 4000);
          setTimeout(() => checkUrlReachable(publicUrl), 2000);
          break;
        }
      }
    }
  }

  cf.stdout.on('data', handleData);
  cf.stderr.on('data', handleData);

  cf.on('close', (code) => {
    console.log(`Tunnel process ended (code ${code}). Reconnecting in 3 seconds...`);
    publicUrl = null;
    if (pollTimer) clearInterval(pollTimer);
    setTimeout(startTunnel, 3000);
  });
}

setTimeout(startTunnel, 2000);

process.on('SIGINT', () => {
  console.log('\nStopping server and tunnel...');
  server.kill();
  process.exit(0);
});
