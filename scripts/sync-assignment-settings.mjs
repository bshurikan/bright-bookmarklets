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

const idx = group.items.findIndex(i => i.id === 'asgnset1' || /^(Assignment|Dropbox) Settings$/i.test(i.name));
if (idx < 0) throw new Error('Dropbox Settings item not found');

const prev = group.items[idx];
group.items[idx] = {
  ...prev,
  id: 'asgnset1',
  name: 'Dropbox Settings',
  type: 'script',
  emoji: prev.emoji || '📥',
  bg: prev.bg || '#1a2433',
  description:
    'Create and bulk-edit Dropbox folders: numbered series, grade items, rubrics, group assignments, after-end visibility, and date shifts.',
  notes:
    'Run on any page inside a course. Create dropbox folders with a Grade Item Generator-style series/rows UI (even when none exist), ' +
    'link existing grade items and rubrics, set group vs individual submission (group category), and bulk-edit after-end visibility or shift Start / Due / End dates. ' +
    'Rubric linking uses LE 1.100+ associations API (Add to Dropbox activity). Named Dropbox Settings to match institutional terminology for Brightspace Assignments.',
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
