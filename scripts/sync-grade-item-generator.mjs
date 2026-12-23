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
item.description =
  'Gradebook editor: view existing items, edit cards, copy cards or selected items as drafts, then Save Changes (or Close to discard). Reloads after a successful save.';
item.notes =
  'Run on any page inside a course. Existing grade items appear as editable cards (expand to set name, type, points, weight, category, and scheme). ' +
  'Card copy and Copy Selected add local drafts until you click Save Changes. Copied items keep settings, but linked tools stay unlinked. Existing item types stay locked. ' +
  'Quick add / New item also create local drafts. Close discards unsaved drafts and edits. ' +
  'Uses LE 1.89+ so Weight sticks (older APIs ignore Weight and Brightspace defaults to 10%). Categories marked auto-weight distribute item weights themselves.';

writeFileSync(p, JSON.stringify(data, null, 2) + '\n');
copyFileSync(p, join(saves, 'bookmarklets.local-wip.json'));

const ok = code.includes('Copy Selected') && code.includes("API_VER = '1.89'") && code.includes('Save Changes');
console.log(ok ? 'synced Grades editor' : 'synced but markers missing');
