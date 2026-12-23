import { readFileSync, writeFileSync, copyFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const saves = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const root = resolve(saves, '..');
const code = 'javascript:' + readFileSync(join(root, 'drafts', 'assignment_settings.js'), 'utf8').trim();

const p = join(saves, 'bookmarklets.json');
const data = JSON.parse(readFileSync(p, 'utf8'));
let group = null;
let idx = -1;
for (const candidate of data.groups || []) {
  const found = (candidate.items || []).findIndex(i => i.id === 'asgnset1' || /^(Assignment Settings|Dropbox Settings|Dropbox)$/i.test(i.name));
  if (found >= 0) {
    group = candidate;
    idx = found;
    break;
  }
}
if (!group || idx < 0) throw new Error('Dropbox item not found');

const prev = group.items[idx];
group.items[idx] = {
  ...prev,
  id: 'asgnset1',
  name: prev.name || 'Dropbox',
  type: 'script',
  emoji: prev.emoji || '📥',
  bg: prev.bg || '#1a2433',
  description:
    'Quiz-style Dropbox editor: add draft folders, copy cards or selected folders, edit existing cards, then Save Changes (or Close to discard). Reloads the page after a successful save.',
  notes:
    'Run on any page inside a course. Existing dropbox folders appear as editable cards (expand to set name, score, submission, grade, group, rubric, category). ' +
    'Card copy and Copy Selected add local drafts until you click Save Changes. Copied folders keep settings, dates, and rubric, but grade items stay unlinked. ' +
    'Quick add / New folder also create local drafts. Close discards unsaved drafts and edits. ' +
    'Rubrics are discovered from the course Rubrics list page and linked via LE 1.100+ associations API.',
  config: { code }
};

writeFileSync(p, JSON.stringify(data, null, 2) + '\n');
copyFileSync(p, join(saves, 'bookmarklets.local-wip.json'));

console.log((group.name || 'Dropbox group') + ' now:', group.items.map(i => i.name).join(' | '));
