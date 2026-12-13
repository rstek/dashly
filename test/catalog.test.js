import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadConfig } from '../src/config-loader.js';
import { filterCatalog } from '../src/filter.js';

const example = (name) =>
  JSON.parse(readFileSync(new URL('../examples/' + name + '.json', import.meta.url), 'utf8'));

for (const name of ['engineering', 'personal', 'education']) {
  test(name + ' uses the same loader and filters', () => {
    const raw = example(name);
    const catalog = loadConfig(raw);
    const filter = (env = 'all', group = 'all', query = '') =>
      filterCatalog(catalog, env, group, query);
    assert.equal(filter().visible, raw.services.length);
    for (const env of raw.environments) {
      const expected = raw.services.filter((s) => s.environment === env.id);
      const result = filter(env.id);
      assert.equal(result.visible, expected.length);
      assert.equal(result.environmentCounts.get(env.id), expected.length);
      for (const group of raw.groups) {
        const count = expected.filter((s) => s.group === group.id).length;
        assert.equal(result.counts.get(group.id) || 0, count);
        assert.equal(filter(env.id, group.id).visible, count);
      }
    }
    for (const view of raw.views)
      assert.ok(filter(view.environment, view.group, view.query).visible);
    const first = raw.services[0];
    assert.equal(filter('all', 'all', '  ESSENTIAL   ' + first.description).visible, 1);
    assert.equal(filter('all', 'all', 'missing-query').visible, 0);
  });
}

test('repeated URLs and local group metadata survive across environments', () => {
  const data = example('education');
  data.groups.push({
    ...data.groups[0],
    environment: 'home',
    name: 'Independent',
    domain: 'remote.example',
  });
  data.services[1].url = data.services[0].url;
  const catalog = loadConfig(data);
  const all = filterCatalog(catalog, 'all', 'math', '');
  assert.equal(all.visible, 2);
  assert.deepEqual(
    all.sections.map((s) => s.name),
    ['Math', 'Independent']
  );
  const home = filterCatalog(catalog, 'home', 'all', 'independent remote.example');
  assert.equal(home.visible, 1);
  assert.equal(home.choices[0].name, 'Independent');
});

test('legacy shape, relative URLs and object property names', () => {
  const catalog = loadConfig({
    dashboard: { title: 'Home', subtitle: '', badge: '', footer: '', groupLabel: 'Groups' },
    environments: [{ id: '__proto__', name: 'Local' }],
    groups: [
      {
        id: 'constructor',
        name: 'Tools',
        environment: '__proto__',
        color: '#abcdef',
        icon: '',
        domain: '',
      },
    ],
    services: [
      {
        name: 'Mail',
        url: '/mail',
        description: '',
        icon: '',
        group: 'constructor',
        environment: '__proto__',
      },
    ],
  });
  assert.equal(filterCatalog(catalog, '__proto__', 'constructor', 'mail').visible, 1);
});

for (const [path, change] of [
  ['services[0].url', (d) => (d.services[0].url = ' Java\nscript:alert(1)')],
  ['services[0].url', (d) => (d.services[0].url = 'data:text/html,hi')],
  ['services[0].group', (d) => (d.services[0].group = 'missing')],
  ['services[0].environment', (d) => (d.services[0].environment = 'missing')],
  ['services[0].tags', (d) => (d.services[0].tags = [3])],
  ['groups[2].id', (d) => d.groups.push(d.groups[0])],
  ['groups[0].color', (d) => (d.groups[0].color = 'red; background:url(x)')],
  ['environments[0].id', (d) => (d.environments[0].id = 'all')],
  ['views[0].group', (d) => (d.views[0].group = 'missing')],
  ['dashboard.title', (d) => (d.dashboard.title = ' ')],
])
  test('reports invalid ' + path, () => {
    const data = example('education');
    change(data);
    assert.throws(
      () => loadConfig(data),
      (err) => err.message.startsWith(path)
    );
  });

import { loadWorkspace } from '../src/config-loader.js';
test('workspace variables respect environment overrides and validate expanded URLs', () => {
  const cfg = example('workspace');
  assert.equal(loadWorkspace(cfg)[0].services[0].url, 'https://github.com/rstek/dashly');
  cfg.dashboards[0].environments[0].variables = { host: 'dev.example.org' };
  assert.equal(loadWorkspace(cfg)[0].services[0].url, 'https://dev.example.org/rstek/dashly');
  cfg.dashboards[0].services[0].url = '{{missing}}';
  assert.throws(() => loadWorkspace(cfg), /unknown variable/);
  cfg.dashboards[0].services[0].url = '{{scheme}}:alert(1)';
  cfg.variables.scheme = 'javascript';
  assert.throws(() => loadWorkspace(cfg), /HTTP/);
});

import { changes } from '../src/changes.js';
test('comparison lists additions, removals and changed array entries, ignoring key order', () => {
  const from = { a: [{ name: 'One' }], b: 0, blank: null };
  const to = { b: 0, a: [{ name: 'Two' }, false], newKey: '' };
  assert.deepEqual(changes(from, to), [
    { path: 'a[0].name', previous: 'One', next: 'Two' },
    { path: 'a[1]', previous: undefined, next: false },
    { path: 'blank', previous: null, next: undefined },
    { path: 'newKey', previous: undefined, next: '' },
  ]);
});
