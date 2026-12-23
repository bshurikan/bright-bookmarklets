import { readFileSync, writeFileSync, copyFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const saves = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const root = resolve(saves, '..');
const code = 'javascript:' + readFileSync(join(root, 'drafts', 'assignment_settings.js'), 'utf8').trim();

const p = join(saves, 'bookmarklets.json');
const data = JSON.parse(readFileSync(p, 'utf8'));
const group = data.groups.find(g => g.id === 'grp-course-misc') || data.groups.find(g => /misc/i.test(g.name));
if (!group) throw new Error('Course Misc group not found');

const idx = group.items.findIndex(i => i.id === 'asgnset1' || /^(Assignment Settings|Dropbox Settings|Dropbox)$/i.test(i.name));
if (idx < 0) throw new Error('Dropbox item not found');

const prev = group.items[idx];
group.items[idx] = {
  ...prev,
  id: 'asgnset1',
  name: prev.name || 'Dropbox',
  type: 'script',
  emoji: prev.emoji || '📥',
  bg: prev.bg || '#1a2433',
  description:
    'Quiz-style Dropbox editor: add draft folders, edit existing cards, then Save Changes (or Close to discard). Reloads the page after a successful save.',
  notes:
    'Run on any page inside a course. Existing dropbox folders appear as editable cards (expand to set name, score, submission, grade, group, rubric, category). ' +
    'Quick add / New folder create local drafts until you click Save Changes. Close discards unsaved drafts and edits. ' +
    'Rubrics are discovered from the course Rubrics list page and linked via LE 1.100+ associations API. Named Dropbox Settings to match institutional terminology for Brightspace Assignments.',
  config: { code }
};

writeFileSync(p, JSON.stringify(data, null, 2) + '\n');
for (const dest of [
  join(saves, 'bookmarklets.local-wip.json'),
  join(root, 'bookmarklets.json'),
  join(root, 'bookmarklets.local-wip.json')
]) {
  copyFileSync(p, dest);
}

console.log('Course Misc now:', group.items.map(i => i.name).join(' | '));
