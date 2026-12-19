import { spawn, spawnSync } from 'node:child_process';
import { isAbsolute } from 'node:path';

const [mode, ...extra] = process.argv.slice(2);
const npm = process.env.npm_execpath;
if (!['dev', 'start'].includes(mode) || extra.length || !npm || !isAbsolute(npm)) {
  throw Error('Run npm run dev or npm start from the project root');
}
const windows = process.platform === 'win32';
const children = [];
let stopping = false;
function terminate(child, signal) {
  if (!child.pid) return;
  try {
    if (windows) spawnSync('taskkill.exe', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore', timeout: 5000 });
    else process.kill(-child.pid, signal);
  } catch (error) {
    if (error.code !== 'ESRCH') process.exitCode = 1;
  }
}
function stop(code) {
  if (stopping) return;
  stopping = true;
  process.exitCode = code;
  for (const child of children) terminate(child, 'SIGTERM');
  if (!windows) setTimeout(() => {
    for (const child of children) terminate(child, 'SIGKILL');
  }, 2000);
}
process.once('SIGINT', () => stop(130));
process.once('SIGTERM', () => stop(143));
for (const workspace of ['@openadminjs/api', '@openadminjs/admin']) {
  const child = spawn(process.execPath, [npm, 'run', mode, '--workspace=' + workspace], {
    stdio: 'inherit', detached: !windows, shell: false
  });
  children.push(child);
  child.once('error', () => stop(1));
  child.once('exit', (code) => stop(code && code > 0 ? code : 1));
}
