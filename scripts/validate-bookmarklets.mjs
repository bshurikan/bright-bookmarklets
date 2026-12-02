// Validates bookmarklets.json, the library the extension seeds and syncs.
// Rules mirror what content.js / background.js actually read, so a failing
// check means a broken sidebar entry, not a style preference.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

export const ITEM_TYPES = new Set(['path', 'query', 'script', 'replace', 'switchroot']);

// Config keys content.js reads per type before it can run the entry.
const CONFIG_FIELDS = {
  path: ['path'],
  query: ['query'],
  script: ['code'],
  replace: ['find'],
  switchroot: ['targetRoot'],
};

const HOTKEY_SLOTS = new Set(['1', '2', '3', '4', '5', '6', '7', '8', '9']);
const BG_COLOUR = /^#[0-9a-f]{6}$/i;
const JAVASCRIPT_PREFIX = /^\s*javascript:/i;

const isObject = value => !!value && typeof value === 'object' && !Array.isArray(value);
const filled = value => typeof value === 'string' && value.trim() !== '';

export function validateLibrary(data) {
  const errors = [];
  const fail = (where, message) => errors.push({ path: where, message });
  const result = () => ({ ok: errors.length === 0, errors });

  if (!isObject(data)) {
    fail('root', 'root must be an object');
    return result();
  }
  if (!Array.isArray(data.groups)) {
    fail('groups', 'groups must be an array');
    return result();
  }
  if (!data.groups.length) fail('groups', 'library needs at least one group');
  if (data.hotkeys !== undefined && !isObject(data.hotkeys)) {
    fail('hotkeys', 'hotkeys must be an object mapping slots 1-9 to item ids');
  }

  const groupIds = new Set();
  const itemIds = new Set();
  const itemSeenAt = new Map();

  data.groups.forEach((group, groupIndex) => {
    const groupPath = `groups[${groupIndex}]`;
    if (!isObject(group)) {
      fail(groupPath, 'group must be an object');
      return;
    }
    if (!filled(group.id)) fail(`${groupPath}.id`, 'group id must be a non-empty string');
    else if (groupIds.has(group.id)) fail(`${groupPath}.id`, `duplicate group id "${group.id}"`);
    else groupIds.add(group.id);

    if (!filled(group.name)) fail(`${groupPath}.name`, 'group name must be a non-empty string');
    if (group.emoji !== undefined && !filled(group.emoji)) {
      fail(`${groupPath}.emoji`, 'group emoji must be a non-empty string');
    }
    if (group.collapsed !== undefined && typeof group.collapsed !== 'boolean') {
      fail(`${groupPath}.collapsed`, 'group collapsed must be a boolean');
    }
    if (!Array.isArray(group.items)) {
      fail(`${groupPath}.items`, 'group items must be an array');
      return;
    }

    group.items.forEach((item, itemIndex) => {
      const itemPath = `${groupPath}.items[${itemIndex}]`;
      if (!isObject(item)) {
        fail(itemPath, 'item must be an object');
        return;
      }

      if (!filled(item.id)) fail(`${itemPath}.id`, 'item id must be a non-empty string');
      else if (itemIds.has(item.id)) {
        fail(`${itemPath}.id`, `duplicate item id "${item.id}" (already used at ${itemSeenAt.get(item.id)})`);
      } else {
        itemIds.add(item.id);
        itemSeenAt.set(item.id, itemPath);
      }

      if (!filled(item.name)) fail(`${itemPath}.name`, 'item name must be a non-empty string');
      if (!ITEM_TYPES.has(item.type)) {
        fail(`${itemPath}.type`, `item type must be one of ${[...ITEM_TYPES].join(', ')}`);
      }
      if (item.emoji !== undefined && !filled(item.emoji)) {
        fail(`${itemPath}.emoji`, 'item emoji must be a non-empty string');
      }
      if (item.notes !== undefined && typeof item.notes !== 'string') {
        fail(`${itemPath}.notes`, 'item notes must be a string');
      }
      if (item.bg !== undefined && !(typeof item.bg === 'string' && BG_COLOUR.test(item.bg))) {
        fail(`${itemPath}.bg`, 'item bg must be a #rrggbb colour');
      }

      if (!isObject(item.config)) {
        fail(`${itemPath}.config`, 'item config must be an object');
        return;
      }
      for (const field of CONFIG_FIELDS[item.type] || []) {
        if (!filled(item.config[field])) {
          fail(`${itemPath}.config.${field}`, `${item.type} config.${field} must be a non-empty string`);
        }
      }
      if (item.type === 'script' && filled(item.config.code)) {
        const code = item.config.code.replace(JAVASCRIPT_PREFIX, '').trim();
        if (!code) {
          fail(`${itemPath}.config.code`, 'script code is empty once the javascript: prefix is removed');
        } else {
          try {
            // The sidebar evals the snippet in the page; syntax errors surface there instead of here.
            new Function(code);
          } catch (error) {
            fail(`${itemPath}.config.code`, `script code is not valid JavaScript: ${error.message}`);
          }
        }
      }
    });
  });

  if (isObject(data.hotkeys)) {
    for (const [slot, target] of Object.entries(data.hotkeys)) {
      const slotPath = `hotkeys.${slot}`;
      if (!HOTKEY_SLOTS.has(slot)) fail(slotPath, 'hotkey slot must be 1-9');
      if (!filled(target)) fail(slotPath, 'hotkey target must be a non-empty item id');
      else if (!itemIds.has(target)) fail(slotPath, `hotkey target "${target}" is not an item id in this library`);
    }
  }

  return result();
}

export function loadLibrary(file) {
  return JSON.parse(readFileSync(file, 'utf8'));
}

function main(argv) {
  const file = argv[2] || 'bookmarklets.json';
  let data;
  try {
    data = loadLibrary(file);
  } catch (error) {
    const reason = error instanceof SyntaxError ? `invalid JSON: ${error.message}` : error.message;
    process.stderr.write(`fail: ${file} - ${reason}\n`);
    return 1;
  }

  const { ok, errors } = validateLibrary(data);
  if (!ok) {
    process.stderr.write(`fail: ${file} - ${errors.length} problem(s)\n`);
    for (const { path: where, message } of errors) process.stderr.write(`  ${where}: ${message}\n`);
    return 1;
  }

  const items = data.groups.reduce((total, group) => total + group.items.length, 0);
  process.stdout.write(`ok: ${file} - ${items} item(s) in ${data.groups.length} group(s)\n`);
  return 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = main(process.argv);
}
