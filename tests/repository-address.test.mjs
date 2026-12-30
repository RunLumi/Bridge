import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import test from 'node:test';

// GitHub Pages does not redirect after a repository changes owner, and a workflow
// guard that names the old owner skips the deployment without an error. Files that
// publish the site, or send people to it, must agree with the repository it links to.
// This reads the committed defaults, because CI also builds with other SITE_URLs.
const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const all = (text, pattern) => [...text.matchAll(pattern)].map((match) => match[1]);

const config = read('config/site.mjs');
const repository = /repository: '([^']+)'/.exec(config)[1];
const [owner, name] = new URL(repository).pathname.slice(1).split('/');
const { official: site, mirror } = JSON.parse(read('hosting.json'));

test('workflow guards name the repository the site links to', () => {
  const guards = readdirSync(new URL('../.github/workflows/', import.meta.url)).flatMap((file) =>
    all(read(`.github/workflows/${file}`), /github\.repository\s*==\s*'([^']+)'/g),
  );
  assert.ok(guards.length >= 1, 'Expected the Pages build to be guarded');
  assert.deepEqual([...new Set(guards)], [`${owner}/${name}`]);
});

test('the mirror address belongs to the repository', () => {
  assert.equal(mirror, `https://${owner.toLowerCase()}.github.io/${name}/`);
});

test('the default build, its audit and CI use the official address', () => {
  assert.deepEqual(all(config, /SITE_URL \|\| '([^']+)'/g), [site]);
  assert.deepEqual(all(read('scripts/audit-seo.mjs'), /DEFAULT_SITE = '([^']+)'/g), [site]);
  assert.deepEqual(all(read('.env.example'), /^SITE_URL=(\S+)/gm), [site]);
  assert.deepEqual(
    [...new Set(all(read('.github/workflows/ci.yml'), /(https:\/\/runlumi\.\S*)/g))],
    [site],
  );
});

test('pilot handouts and instructions send people to the current site', () => {
  // download-sources.test.mjs ties the host PDF to this Markdown. The QR code is
  // generated from its learner link. Printed copies name the mirror, which stays online.
  const host = read('public/downloads/bridge-pilot-host.md');
  assert.deepEqual(all(host, /^Learner page (\S+)$/gm), [`${mirror}pilot/task/`]);
  assert.deepEqual(all(read('src/pages/pilot/index.astro'), /SITE\.url === '([^']+)'/g), [site]);
  for (const file of [
    'README.md',
    'docs/OFFLINE.md',
    'docs/SEO-GEO.md',
    'docs/VALIDATION.md',
    '.github/ISSUE_TEMPLATE/pilot-report.yml',
    'public/downloads/bridge-pilot-observation.md',
  ]) {
    const origins = all(read(file), /(https:\/\/(?:[a-z0-9-]+\.github\.io|runlumi\.app))/g);
    assert.ok(origins.length, `${file}: expected a link to the site`);
    assert.deepEqual([...new Set(origins)], [new URL(site).origin], file);
  }
});
