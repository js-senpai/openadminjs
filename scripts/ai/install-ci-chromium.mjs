import { spawnSync } from 'node:child_process';
import { lstatSync, readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const url = 'https://packages.microsoft.com/ubuntu/24.04/prod';
const sameUrl = value => value === url || value === url + '/';

// Only the unrelated Microsoft Ubuntu Noble feed, never a mixed source file.
export function isMicrosoftNobleSource(name, content) {
  const lines = content.split(/\r?\n/).filter(line => !/^\s*#/.test(line));
  if (name.endsWith('.list')) {
    const entries = lines.map(line => line.trim()).filter(Boolean);
    return entries.length > 0 && entries.every(line => {
      const match = /^deb(?:-src)?\s+(?:\[[^\]]+\]\s+)?(\S+)\s+noble\s+\S+(?:\s+\S+)*$/.exec(line);
      return match && sameUrl(match[1]);
    });
  }
  if (!name.endsWith('.sources')) return false;
  const blocks = lines.join('\n').trim().split(/\n\s*\n/);
  return blocks.every(block => {
    const fields = new Map();
    for (const line of block.split('\n')) {
      const match = /^([A-Za-z-]+):[ \t]*(\S.*)$/.exec(line);
      if (!match || fields.has(match[1].toLowerCase())) return false;
      fields.set(match[1].toLowerCase(), match[2].trim());
    }
    return sameUrl(fields.get('uris')) && fields.get('suites') === 'noble';
  });
}

export function withIsolatedSources(paths, move, install) {
  const moved = [];
  try {
    for (const path of paths) {
      const backup = path + '.openadminjs-disabled';
      move(path, backup);
      moved.push([path, backup]);
    }
    return install();
  } finally {
    const failures = [];
    for (const [path, backup] of moved.reverse()) {
      try { move(backup, path); } catch (error) { failures.push(error); }
    }
    if (failures.length) throw new AggregateError(failures, 'Could not restore runner APT sources');
  }
}

function run(command, args) {
  const result = spawnSync(command, args, { stdio: 'inherit' });
  if (result.error || result.status !== 0) throw new Error(command + ' failed');
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const [playwright, ...extra] = process.argv.slice(2);
  if (!playwright || extra.length) throw new Error('Provide the pinned local Playwright executable');
  const install = () => run(playwright, ['install', '--with-deps', 'chromium']);
  if (process.platform !== 'linux' || process.env.GITHUB_ACTIONS !== 'true' || process.env.RUNNER_ENVIRONMENT !== 'github-hosted') {
    install();
  } else {
    const directory = '/etc/apt/sources.list.d';
    const paths = readdirSync(directory).filter(name => /\.(list|sources)$/.test(name)).map(name => join(directory, name)).filter(path => lstatSync(path).isFile() && isMicrosoftNobleSource(path, readFileSync(path, 'utf8')));
    for (const path of paths) {
      try { lstatSync(path + '.openadminjs-disabled'); } catch (error) { if (error.code === 'ENOENT') continue; throw error; }
      throw new Error('Unexpected existing APT source backup');
    }
    console.log('Temporarily isolating ' + paths.length + ' unrelated Microsoft Noble APT source file(s)');
    withIsolatedSources(paths, (from, to) => run('sudo', ['mv', '--', from, to]), install);
  }
}
