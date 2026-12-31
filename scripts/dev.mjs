import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = new URL('../', import.meta.url);
const services = [
  {
    directory: 'backend',
    args: ['--env-file=.env', '--import', 'tsx', '--watch', 'src/server.ts']
  },
  {
    directory: 'frontend',
    args: ['node_modules/vite/bin/vite.js']
  }
];

const children = services.map(({ directory, args }) => spawn(process.execPath, args, {
  cwd: fileURLToPath(new URL(`${directory}/`, root)),
  stdio: 'inherit'
}));

let stopping = false;
function stop(code = 0) {
  if (stopping) return;
  stopping = true;
  process.exitCode = code;
  for (const child of children) child.kill();
}

for (const child of children) {
  child.on('error', error => {
    console.error(error.message);
    stop(1);
  });
  child.on('exit', code => stop(code ?? 1));
}

process.on('SIGINT', () => stop());
process.on('SIGTERM', () => stop());
