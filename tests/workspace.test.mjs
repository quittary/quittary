// Home and Projects board: who needs a person comes first, then activity.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createContext, runInContext } from 'node:vm';
import { touched, byRecent, cardReasons, boardGroups, projectProgress, WORKSPACE_CLIENT } from '../src/qtr-dash-workspace.mjs';

const at = (day) => `2026-01-${String(day).padStart(2, '0')}T00:00:00.000Z`;
const project = (project_id, extra = {}) => ({ project_id, lifecycle: 'active', registered_at: at(1), ...extra });
const needs = (day) => ({ at: at(day), attention: ['Decision needed: pick'] });
const ids = (groups) => groups.map((g) => [g.label, g.items.map((x) => x.p.project_id)]);

test('waiting projects lead, then activity; closed and samples stay back', () => {
  const list = [
    ...[9, 8, 7, 6, 5].map((d) => project(`new-${d}`, { resume: { at: at(d) } })),
    project('old-human', { resume: needs(2) }),
    project('blocked-only', { resume: { at: at(3), blocker: 'no logs' }, unavailable: true }),
    project('done', { lifecycle: 'finished', resume: needs(20) }),
    project('sample', { example: true, resume: needs(21) }),
  ];
  const before = JSON.stringify(list);
  assert.deepEqual(ids(boardGroups(list)), [
    ['Needs your input', ['old-human']],
    ['Other projects', ['new-9', 'new-8', 'new-7', 'new-6', 'new-5', 'blocked-only']],
    ['Examples', ['sample']],
    ['Closed projects', ['done']],
  ]);
  assert.equal(boardGroups([list[0]])[0].label, 'Projects');
  assert.equal(JSON.stringify(list), before);
});

test('latest of checkpoint, task and check-in wins; ties go by id', () => {
  assert.equal(touched(project('a', { resume: { at: at(3), task_at: at(5) }, last_checkin_at: at(4) })), at(5));
  assert.equal(touched(project('a', { resume: { at: at(3) }, last_checkin_at: at(4) })), at(4));
  assert.equal(touched(project('a', { resume: { at: 'nonsense' } })), at(1));
  assert.equal(touched({ project_id: 'a' }), '');
  const list = [project('b'), { project_id: 'none' }, project('a'), project('c', { last_checkin_at: at(2) })];
  assert.deepEqual(byRecent(list).map((p) => p.project_id), ['c', 'a', 'b', 'none']);
});

test('queue entries count only for their own open project', () => {
  const queues = { scope_pending: [{ project_id: 'a' }], tool_requests: [{ project_id: 'a-2' }], moderation_pending: null };
  assert.deepEqual(cardReasons(project('a'), queues), ['Scope change pending']);
  assert.deepEqual(cardReasons(project('a', { lifecycle: 'archived' }), queues), []);
});

test('percent is the checked share of the checklist and nothing else', () => {
  const steps = (done, total) => Array.from({ length: total }, (_, i) => ({ done: i < done }));
  const shown = (done, total) => />([^<]*)<\/span><\/span>$/.exec(projectProgress(steps(done, total)).ring)[1];
  assert.equal(shown(0, 0), '&mdash;');
  assert.equal(projectProgress([]).label, 'No steps yet');
  assert.doesNotMatch(projectProgress([]).ring, /ring-value|%/);
  assert.equal(shown(0, 1), '0%');
  assert.doesNotMatch(projectProgress(steps(0, 1)).ring, /ring-value/);
  assert.equal(projectProgress(steps(0, 1)).label, '0 of 1 step done');
  assert.equal(shown(2, 3), '67%');
  assert.equal(shown(199, 200), '99%');
  assert.equal(shown(3, 3), '100%');
  assert.equal(projectProgress([{ done: true }, { done: false, done_at: 'earlier' }]).label, '1 of 2 steps done');
  assert.equal(projectProgress([{ done: 'yes' }]).label, '0 of 1 step done');

  // Lifecycle, blockers, open gates and activity never move the number.
  const context = createContext({ ICONS: { arrow: '>' } });
  runInContext(`const esc = (s) => String(s);\n${WORKSPACE_CLIENT.slice(WORKSPACE_CLIENT.indexOf('function humanize('))}`, context);
  const card = (extra) => context.projectCard({ p: project('a', extra), reasons: extra.resume?.attention || [] });
  assert.match(card({ lifecycle: 'finished', deliverables: steps(1, 4) }), />25%</);
  assert.match(card({ lifecycle: 'finished', resume: { blocker: 'x', at: at(20) } }), /untracked[^]*No steps yet/);
  assert.match(card({ resume: needs(2), deliverables: steps(4, 4) }), /attention[^]*>100%<[^]*4 of 4 steps done/);
});

test('the open project lists every card reason beside its progress', () => {
  const context = createContext({ ICONS: { arrow: '>' } });
  runInContext(`const esc = (s) => String(s).replace(/</g, '&lt;');\n${WORKSPACE_CLIENT.slice(WORKSPACE_CLIENT.indexOf('function humanize('))}`, context);
  const waiting = project('a', { resume: { attention: ['Review needed: <x>', 'Human input: y'] }, deliverables: [{ done: true }] });
  const html = context.progressSummary(waiting);
  assert.match(html, /project-summary attention[^]*>100%<[^]*1 of 1 step done[^]*<li>Review needed: &lt;x><\/li><li><a href="#project-steps">Human input: y<\/a><\/li>/);
  // Human input waiting anywhere deep-links the steps card and says exactly
  // where the answer goes - the panel never dead-ends the owner.
  assert.match(html, /shows its questions in <a href="#project-steps">Project steps<\/a>/);
  const noHuman = context.progressSummary(project('a', { resume: { attention: ['Review needed: x'] }, deliverables: [{ done: true }] }));
  assert.doesNotMatch(noHuman, /#project-steps|shows its questions/);
  const cleared = context.progressSummary(project('a', { deliverables: [{ done: true }] }));
  assert.match(cleared, /class="project-summary" aria-label="Project progress"[^]*1 of 1 step done/);
  assert.doesNotMatch(cleared, /Needs your input|<li>/);
  assert.equal(context.progressSummary(project('a')), '');
  assert.equal(context.progressSummary(undefined, { tool_requests: [{ project_id: 'a' }] }), '');
  const queued = context.progressSummary(project('a'), { tool_requests: [{ project_id: 'a', note: 'SECRET' }, { project_id: 'a' }, { project_id: 'b' }] });
  assert.match(queued, /No steps yet[^]*<li>Tool request pending \(2\)<\/li><\/ul>/);
  assert.doesNotMatch(queued, /SECRET/);
});

test('each card is one native button, escaped, and Enter opens the first shown', () => {
  const nodes = {};
  const node = (id) => (nodes[id] ??= { id, value: '', dataset: {}, contains: () => false, querySelector: () => null, focus() {}, select() {} });
  const opened = [];
  const context = createContext({
    STATUS: null, TOK: null, PAGE: 'projects', RETURN: null, ICONS: { arrow: '>', ticket: 'T' }, ART: '',
    document: { activeElement: null, getElementById: node },
  });
  runInContext(`const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
${WORKSPACE_CLIENT.slice(WORKSPACE_CLIENT.indexOf('function paint('))}`, context);
  context.openProject = (pid) => opened.push(pid);
  context.STATUS = {
    viewer_clearance: 'owner', queues: {}, projects: [],
    tree: { projects: [
      project('plain', { name: '<img src=x>', resume: { at: at(9), blocker: '<b>stuck</b>' }, deliverables: [{ done: true }, { done: false }] }),
      project('waiting', { name: 'Waiting', checked_out_by: '<maya>', resume: { at: at(2), attention: ['Review needed: <x>', 'Human input: y'] } }),
    ] },
  };
  context.renderProjects(true);
  const html = node('projects').innerHTML;
  assert.doesNotMatch(html, /<img|<b>stuck|<maya>|<x>/);
  assert.equal(html.match(/<button type="button" class="project-card[^"]*" data-open="/g).length, 2);
  assert.ok(html.indexOf('data-open="waiting"') < html.indexOf('data-open="plain"'));
  assert.match(html, /Review needed: &#60;x&#62; \+ 1 more/);
  assert.match(html, /Blocked: &#60;b&#62;stuck/);
  assert.match(html, /1 of 2 steps done/);
  assert.match(html, />50%</);
  assert.match(html, /completion untracked" title="No steps yet"/);
  assert.equal(html.match(/class="ring-value"/g).length, 1);
  assert.doesNotMatch(html, />0%<|<button[^>]*>(?:(?!<\/button>).)*<button/);
  assert.equal(context.heroHtml(), '');

  context.document.activeElement = node('psearch');
  context.onKey({ key: 'Enter' });
  node('psearch').value = 'img';
  context.onKey({ key: 'Enter' });
  context.onClick({ target: { closest: () => ({ dataset: { open: 'waiting' }, hasAttribute: () => false }) } });
  assert.deepEqual(opened, ['waiting', 'plain', 'waiting']);
});

test('steps stage production-shape questions - never [object Object] - escaped', async () => {
  const { stepQuestionsHtml } = await import('../src/qtr-dash-project.mjs');
  globalThis.esc = (s) => String(s).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
  // A step with nothing waiting renders no answer furniture at all.
  assert.equal(stepQuestionsHtml({ id: 'plain', name: 'Plain', requires: {} }), '');
  assert.equal(stepQuestionsHtml({ id: 'plain', name: 'Plain' }), '');
  // Production questions are OBJECTS {id, text, kind?, options?, grant?} -
  // the regression this test guards: objects rendered as strings produce
  // '[object Object]' in the UI, which is what shipped before the fix.
  const html = stepQuestionsHtml({
    id: 'web-upload', name: 'Upload clips',
    requires: {
      human_input: true,
      questions: [
        { id: 'q-chan', text: 'Which <channel>?' },
        { id: 'q-yn', text: 'May it publish?', kind: 'yesno' },
        { id: 'q-vis', text: 'Visibility?', kind: 'choice', options: ['public', 'unlisted'] },
      ],
      decisions: ['publish-target'],
    },
  });
  assert.doesNotMatch(html, /\[object Object\]/, 'object questions must never render as [object Object]');
  assert.match(html, /Open questions waiting on you/);
  assert.match(html, /Decisions waiting on you/);
  assert.match(html, /Which &#60;channel&#62;\?/);
  assert.doesNotMatch(html, /<channel>/);
  // Structured kinds render their affordances: yes/no picks, choice options,
  // and every answer is addressed to its question - deliverable and question
  // id both ride the record button.
  assert.match(html, /data-q-value="Yes"/);
  assert.match(html, /data-q-value="public"/);
  assert.match(html, /data-q-value="unlisted"/);
  assert.match(html, /data-q-deliv="web-upload"/);
  assert.match(html, /data-q-question="q-chan"/);
  assert.match(html, /data-q-decision="publish-target"/);
  assert.match(html, /every future agent brief carries them/);
  // human_input alone - no explicit questions - still offers the recorder.
  const flagOnly = stepQuestionsHtml({ id: 's', name: 'S', requires: { human_input: true } });
  assert.match(flagOnly, /data-q-question="human-input"/);
  // Permission questions show the grant itself - the consequence, not prose.
  const perm = stepQuestionsHtml({
    id: 's', name: 'S',
    requires: {
      questions: [{
        id: 'q-perm', text: 'May the work write outside the project?', kind: 'permission',
        grant: { allowed_dirs: ['C:\\Users\\x\\Desktop'], network: true },
      }],
    },
  });
  assert.match(perm, /Approving widens the signed perimeter/);
  assert.match(perm, /Write access to/);
  assert.match(perm, /C:\\Users\\x\\Desktop/);
  assert.match(perm, /Network/);
  assert.match(perm, /data-q-value="Approve"/);
  assert.match(perm, /data-q-value="Refuse"/);
  assert.match(perm, /re-signs the project perimeter/);
  delete globalThis.esc;
});
