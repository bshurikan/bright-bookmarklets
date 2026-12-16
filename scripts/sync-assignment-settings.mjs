import { readFileSync, writeFileSync, copyFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const saves = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const root = resolve(saves, '..');
const code = 'javascript:' + readFileSync(join(root, 'drafts', 'assignment_settings.js'), 'utf8').trim();

const item = {
  id: 'asgnset1',
  name: 'Assignment Settings',
  type: 'script',
  emoji: '📥',
  bg: '#1a2433',
  description: 'Bulk-edit Brightspace Assignments (Dropbox folders): after-end visibility and optional date shifts.',
  notes:
    'Run on any page inside a course. Lists assignment (dropbox) folders, lets you select folders, set After end ' +
    '(submission restricted vs access restricted), and optionally shift Start / Due / End by ±N days via the LE Dropbox API. ' +
    'Uses GET-then-PUT so other folder settings are preserved.',
  config: { code }
};

const p = join(saves, 'bookmarklets.json');
const data = JSON.parse(readFileSync(p, 'utf8'));
const group = data.groups.find(g => g.id === 'grp-course-misc') || data.groups.find(g => /misc/i.test(g.name));
if (!group) throw new Error('Course Misc group not found');

const idx = group.items.findIndex(i => i.id === item.id || i.name === item.name);
if (idx >= 0) group.items[idx] = { ...group.items[idx], ...item };
else {
  // Place near Discussion After End Visibility when present
  const after = group.items.findIndex(i => /Discussion After End/i.test(i.name));
  if (after >= 0) group.items.splice(after + 1, 0, item);
  else group.items.push(item);
}

writeFileSync(p, JSON.stringify(data, null, 2) + '\n');
for (const dest of [
  join(saves, 'bookmarklets.local-wip.json'),
  join(root, 'bookmarklets.json'),
  join(root, 'bookmarklets.local-wip.json')
]) {
  copyFileSync(p, dest);
}

console.log('Course Misc now:', group.items.map(i => i.name).join(' | '));
