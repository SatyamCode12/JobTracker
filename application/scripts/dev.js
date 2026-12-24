const { spawn } = require('node:child_process');
const path = require('node:path');

const APP_ROOT = path.resolve(__dirname, '..');

function run(label, cmd, args, cwd) {
  const child = spawn(cmd, args, {
    cwd,
    stdio: 'inherit',
    shell: process.platform === 'win32',
  });
  child.on('exit', (code) => {
    if (code !== null && code !== 0) {
      console.error(`[${label}] exited with code ${code}`);
    }
  });
  return child;
}

const server = run('server', 'node', ['--watch', 'src/index.js'], path.join(APP_ROOT, 'server'));
const client = run('client', 'npm', ['run', 'dev'], path.join(APP_ROOT, 'client'));

const shutdown = () => {
  server.kill();
  client.kill();
  process.exit(0);
};

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
