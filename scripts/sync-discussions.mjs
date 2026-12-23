import { readFileSync, writeFileSync, copyFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const saves = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const root = resolve(saves, '..');
const code = 'javascript:' + readFileSync(join(root, 'drafts', 'discussions.js'), 'utf8').trim();

const p = join(saves, 'bookmarklets.json');
const data = JSON.parse(readFileSync(p, 'utf8'));
const group = (data.groups || []).find(g => g.id === 'grp-course-build' || g.name === 'Course Tools');
if (!group) throw new Error('Course Tools group not found');

const item = {
  id: 'bulk-discussions',
  name: 'Discussions',
  type: 'script',
  emoji: '💬',
  bg: '#1a2a1a',
  description:
    'Discussion editor: view forums and topics, edit cards, copy cards or selected items as drafts, then Save Changes (or Close to discard). Reloads after a successful save.',
  notes:
    'Run on any page inside a course. Existing forums and topics appear as cards (expand to set name, description, dates, visibility, scoring, and groups). ' +
    'Card copy and Copy Selected add local drafts until you click Save Changes. Copying a forum also copies its topics. Copies keep settings and descriptions, and do not copy posts or link a grade item. ' +
    'Quick add, New forum, and New topic also create local drafts. Close discards unsaved drafts and edits. Existing topics stay in their current forum.',
  config: { code }
};

const idx = group.items.findIndex(i => i.id === 'bulk-discussions' || i.name === 'Discussions');
if (idx >= 0) group.items[idx] = { ...group.items[idx], ...item, config: { code } };
else {
  const quizIdx = group.items.findIndex(i => i.id === 'bulk-quiz-settings' || i.name === 'Quizzes');
  group.items.splice(quizIdx >= 0 ? quizIdx + 1 : group.items.length, 0, item);
}

writeFileSync(p, JSON.stringify(data, null, 2) + '\n');
copyFileSync(p, join(saves, 'bookmarklets.local-wip.json'));

const ok = code.includes('Copy Selected') && code.includes('Save Changes') && code.includes('bml-disc-list');
console.log(ok ? 'synced Discussions editor' : 'synced but markers missing');
console.log(group.items.map(i => i.name).join(' | '));
