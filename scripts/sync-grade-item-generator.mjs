import { readFileSync, writeFileSync, copyFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const saves = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const root = resolve(saves, '..');
const code = 'javascript:' + readFileSync(join(root, 'drafts', 'grade_item_generator.js'), 'utf8').trim();

const p = join(saves, 'bookmarklets.json');
const data = JSON.parse(readFileSync(p, 'utf8'));
const item = data.groups.flatMap(g => g.items).find(i => i.id === 'bulk-create-grades' || i.name === 'Grades' || i.name === 'Grade Item Generator');
if (!item) throw new Error('Grades item not found');

item.config = { ...(item.config || {}), code };
item.notes =
  'Run on any page inside a course. Auto-detects Weighted vs Points gradebook and loads existing categories. ' +
  'Add individual rows or a numbered series (e.g. Quiz 1–10) with Name, Type, Points, Weight, and Category, then Create All via the Brightspace LE API. ' +
  'Uses LE 1.89+ so Weight sticks (older APIs ignore Weight and Brightspace defaults to 10%). ' +
  'Categories marked auto-weight distribute item weights themselves.';

writeFileSync(p, JSON.stringify(data, null, 2) + '\n');
for (const dest of [
  join(saves, 'bookmarklets.local-wip.json'),
  join(root, 'bookmarklets.json'),
  join(root, 'bookmarklets.local-wip.json')
]) {
  copyFileSync(p, dest);
}

const ok = code.includes("API_VER = '1.89'") && code.includes('weightApiSupported');
console.log(ok ? 'synced Grade Item Generator (Weight fix)' : 'synced but markers missing');
