import { spawn } from 'node:child_process';

const commands = [
  ['npm', ['run', 'dev:server']],
  ['npm', ['run', 'dev:client']],
];

const children = commands.map(([cmd, args]) => spawn(cmd, args, { stdio: 'inherit', shell: false }));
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
