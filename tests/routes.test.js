import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync, existsSync } from 'node:fs';

const config = JSON.parse(readFileSync('vercel.json'));
test('legacy URLs have one temporary same-origin hop to a published page', () => {
  assert.equal(config.outputDirectory, 'web');
  for (const suffix of ['', '/', '/index.html', '/lab.html', '/models.html']) {
    const source = '/web' + suffix, destination = suffix || '/';
    assert.deepEqual(config.redirects.filter(r => r.source === source), [{ source, destination, permanent: false }]);
    assert.ok(!config.redirects.some(r => r.source === destination));
    assert.ok(statSync('web' + (destination === '/' ? '/index.html' : destination)).isFile());
  }
});
test('internal files stay outside the published tree', () => {
  assert.ok(!config.rewrites?.length);
  for (const path of ['docs', 'references', 'tests', 'orchestration', 'assets-src', 'package.json']) {
    assert.ok(!existsSync('web/' + path));
  }
});
