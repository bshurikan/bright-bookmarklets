// Validates the shipped bookmarklet library (bookmarklets.json).
// Fixtures are mutations of the real file so every case stays representative
// of what the extension actually stores.
import { after, test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import path from 'node:path';

import {
  ITEM_TYPES,
  validateLibrary,
} from '../scripts/validate-bookmarklets.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const LIBRARY = path.join(ROOT, 'bookmarklets.json');
const CLI = path.join(ROOT, 'scripts', 'validate-bookmarklets.mjs');

// CLI fixtures go to a throwaway dir; the repo tree stays untouched.
const scratch = mkdtempSync(path.join(tmpdir(), 'bml-validate-'));
const writeFixture = (name, contents) => {
  const file = path.join(scratch, name);
  writeFileSync(file, contents);
  return file;
};
after(() => rmSync(scratch, { recursive: true, force: true }));

const clone = value => structuredClone(value);

const shipped = () => JSON.parse(readFileSync(LIBRARY, 'utf8'));

const firstItem = lib => lib.groups[0].items[0];

const messages = result => result.errors.map(e => `${e.path}: ${e.message}`).join('\n');

const expectInvalid = (lib, pattern) => {
  const result = validateLibrary(lib);
  assert.equal(result.ok, false, 'expected the library to be rejected');
  assert.match(messages(result), pattern);
};

const expectValid = lib => {
  const result = validateLibrary(lib);
  assert.deepEqual(result.errors, []);
  assert.equal(result.ok, true);
};

describe('shipped library', () => {
  test('is valid as committed', () => {
    const lib = shipped();
    const result = validateLibrary(lib);
    assert.deepEqual(result.errors, [], messages(result));
    assert.ok(lib.groups.length >= 1);
    assert.ok(lib.groups.some(g => g.items.length >= 1));
  });

  test('every item type is one the sidebar can render', () => {
    for (const group of shipped().groups) {
      for (const item of group.items) {
        assert.ok(ITEM_TYPES.has(item.type), `unknown type ${item.type} on ${item.id}`);
      }
    }
  });

  test('runs the CLI successfully', () => {
    const run = spawnSync(process.execPath, [CLI, LIBRARY], { encoding: 'utf8' });
    assert.equal(run.status, 0, run.stderr || run.stdout);
    assert.match(run.stdout, /ok/i);
  });
});

describe('root shape', () => {
  test('rejects a non-object root', () => {
    expectInvalid([], /root .*object/i);
    expectInvalid(null, /root .*object/i);
  });

  test('rejects a missing or empty groups array', () => {
    expectInvalid({ hotkeys: {} }, /groups .*array/i);
    expectInvalid({ groups: [], hotkeys: {} }, /at least one group/i);
  });

  test('rejects a group that is not an object', () => {
    expectInvalid({ groups: ['nope'], hotkeys: {} }, /groups\[0\].*object/i);
  });

  test('rejects hotkeys that are not an object', () => {
    const lib = shipped();
    lib.hotkeys = ['1'];
    expectInvalid(lib, /hotkeys .*object/i);
  });

  test('allows an omitted hotkeys map', () => {
    const lib = shipped();
    delete lib.hotkeys;
    expectValid(lib);
  });
});

describe('groups', () => {
  test('rejects a blank or missing group id', () => {
    const lib = shipped();
    lib.groups[0].id = '   ';
    expectInvalid(lib, /groups\[0\]\.id/);

    const missing = shipped();
    delete missing.groups[0].id;
    expectInvalid(missing, /groups\[0\]\.id/);
  });

  test('rejects duplicate group ids', () => {
    const lib = shipped();
    lib.groups.push(clone(lib.groups[0]));
    expectInvalid(lib, /duplicate group id/i);
  });

  test('rejects a blank group name', () => {
    const lib = shipped();
    lib.groups[0].name = '';
    expectInvalid(lib, /groups\[0\]\.name/);
  });

  test('rejects items that are not an array', () => {
    const lib = shipped();
    lib.groups[0].items = {};
    expectInvalid(lib, /groups\[0\]\.items:.*array/i);
  });

  test('allows an empty group', () => {
    const lib = shipped();
    lib.groups.push({ id: 'empty', name: 'Empty', emoji: '🫙', collapsed: true, items: [] });
    expectValid(lib);
  });
});

describe('items', () => {
  test('rejects a non-object item', () => {
    const lib = shipped();
    lib.groups[0].items[0] = 'nope';
    expectInvalid(lib, /items\[0\].*object/i);
  });

  test('rejects a blank or missing item id', () => {
    const lib = shipped();
    firstItem(lib).id = '';
    expectInvalid(lib, /items\[0\]\.id/);

    const missing = shipped();
    delete firstItem(missing).id;
    expectInvalid(missing, /items\[0\]\.id/);
  });

  test('rejects a non-string item id', () => {
    const lib = shipped();
    firstItem(lib).id = 42;
    expectInvalid(lib, /items\[0\]\.id/);
  });

  test('rejects duplicate item ids across groups', () => {
    const lib = shipped();
    const copy = clone(firstItem(lib));
    lib.groups.push({ id: 'g9', name: 'Other', emoji: '🗂', collapsed: false, items: [copy] });
    expectInvalid(lib, /duplicate item id/i);
  });

  test('rejects a blank item name', () => {
    const lib = shipped();
    firstItem(lib).name = '  ';
    expectInvalid(lib, /items\[0\]\.name/);
  });

  test('rejects an unknown item type', () => {
    const lib = shipped();
    firstItem(lib).type = 'webhook';
    expectInvalid(lib, /items\[0\]\.type/);
  });

  test('rejects a missing config', () => {
    const lib = shipped();
    delete firstItem(lib).config;
    expectInvalid(lib, /items\[0\]\.config/);
  });

  test('rejects a missing or blank config field for the item type', () => {
    const cases = [
      ['script', 'code'],
      ['path', 'path'],
      ['query', 'query'],
      ['replace', 'find'],
      ['switchroot', 'targetRoot'],
    ];
    for (const [type, field] of cases) {
      const lib = shipped();
      const item = firstItem(lib);
      item.type = type;
      item.config = {};
      expectInvalid(lib, new RegExp(`config\\.${field}`));

      const blank = shipped();
      blank.groups[0].items[0].type = type;
      blank.groups[0].items[0].config = { [field]: '   ' };
      expectInvalid(blank, new RegExp(`config\\.${field}`));
    }
  });

  test('accepts every supported type with its required config', () => {
    const lib = shipped();
    const base = firstItem(lib);
    lib.groups[0].items = [
      { ...clone(base), id: 'i-path', type: 'path', config: { path: '/d2l/home' } },
      { ...clone(base), id: 'i-query', type: 'query', config: { query: 'ou=1' } },
      { ...clone(base), id: 'i-script', type: 'script', config: { code: 'javascript:void 0' } },
      { ...clone(base), id: 'i-replace', type: 'replace', config: { find: 'a', replaceWith: 'b' } },
      { ...clone(base), id: 'i-switchroot', type: 'switchroot', config: { targetRoot: 'https://x.test' } },
    ];
    expectValid(lib);
  });

  test('rejects script code that is not valid JavaScript', () => {
    const lib = shipped();
    const item = firstItem(lib);
    item.type = 'script';
    item.config = { code: 'javascript:(() => { const = ; })()' };
    expectInvalid(lib, /config\.code:.*JavaScript/i);
  });

  test('rejects script code that parses to nothing', () => {
    const lib = shipped();
    const item = firstItem(lib);
    item.type = 'script';
    item.config = { code: 'javascript:   ' };
    expectInvalid(lib, /config\.code/);
  });

  test('accepts script code with and without the javascript: prefix', () => {
    for (const code of ['javascript:void 0', 'void 0', 'JAVASCRIPT:void 0']) {
      const lib = shipped();
      const item = firstItem(lib);
      item.type = 'script';
      item.config = { code };
      expectValid(lib);
    }
  });

  test('rejects a malformed bg colour', () => {
    const lib = shipped();
    firstItem(lib).bg = 'blue';
    expectInvalid(lib, /items\[0\]\.bg/);
  });

  test('rejects non-string notes or emoji', () => {
    const notes = shipped();
    firstItem(notes).notes = 12;
    expectInvalid(notes, /items\[0\]\.notes/);

    const emoji = shipped();
    firstItem(emoji).emoji = '';
    expectInvalid(emoji, /items\[0\]\.emoji/);
  });

  test('allows notes and emoji to be omitted', () => {
    const lib = shipped();
    delete firstItem(lib).notes;
    delete firstItem(lib).emoji;
    expectValid(lib);
  });
});

describe('hotkeys', () => {
  test('rejects a slot outside 1-9', () => {
    const lib = shipped();
    lib.hotkeys = { 0: firstItem(lib).id };
    expectInvalid(lib, /hotkeys\.0/);
  });

  test('rejects a slot pointing at a missing item', () => {
    const lib = shipped();
    lib.hotkeys = { 1: 'nope' };
    expectInvalid(lib, /hotkeys\.1:.*not an item id/i);
  });

  test('accepts slots that point at real items', () => {
    const lib = shipped();
    lib.hotkeys = { 1: lib.groups[0].items[0].id, 9: lib.groups[0].items[1].id };
    expectValid(lib);
  });
});

describe('error reporting', () => {
  test('reports every problem, not just the first', () => {
    const lib = shipped();
    firstItem(lib).name = '';
    firstItem(lib).bg = 'nope';
    lib.groups[0].items.push(clone(firstItem(lib)));
    const result = validateLibrary(lib);
    assert.ok(result.errors.length >= 3, messages(result));
    assert.ok(result.errors.some(e => /\.name/.test(e.path)));
    assert.ok(result.errors.some(e => /\.bg/.test(e.path)));
    assert.ok(result.errors.some(e => /duplicate item id/i.test(e.message)));
  });
});

describe('CLI', () => {
  test('exits 1 and prints errors on a broken file', () => {
    const broken = clone(shipped());
    delete firstItem(broken).name;
    const file = writeFixture('broken-bookmarklets.json', JSON.stringify(broken));
    const run = spawnSync(process.execPath, [CLI, file], { encoding: 'utf8' });
    assert.equal(run.status, 1, run.stdout);
    assert.match(run.stderr + run.stdout, /items\[0\]\.name/);
  });

  test('exits 1 on unparseable JSON', () => {
    const file = writeFixture('not-json.json', '{"groups": [');
    const run = spawnSync(process.execPath, [CLI, file], { encoding: 'utf8' });
    assert.equal(run.status, 1);
    assert.match(run.stderr + run.stdout, /JSON/i);
  });
});
