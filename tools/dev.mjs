import { spawn } from 'node:child_process';

const apiPort = process.env.RUEGE_PREVIEW_API_PORT;
const commands = [
  ['npm', ['run', 'dev:server'], apiPort ? { ...process.env, PORT: apiPort } : process.env],
  ['npm', ['run', 'dev:client', '--', ...process.argv.slice(2)], process.env],
];

const children = commands.map(([cmd, args, env]) => spawn(cmd, args, { stdio: 'inherit', shell: false, env }));
let stopping = false;

function stop(code = 0) {
  if (stopping) return;
  stopping = true;
  for (const child of children) {
    if (!child.killed) child.kill('SIGTERM');
  }
  setTimeout(() => process.exit(code), 250);
}

for (const child of children) {
  child.on('exit', (code) => {
    if (!stopping) stop(code ?? 1);
  });
}

process.on('SIGINT', () => stop(0));
process.on('SIGTERM', () => stop(0));
