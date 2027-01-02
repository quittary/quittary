import test from 'node:test';
import assert from 'node:assert/strict';
import {
  mkdtempSync, rmSync, mkdirSync, writeFileSync, readFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  createTree, saveTree, loadTree, addUser, authenticate, registerTreeProject,
} from '../src/qtr-tree.mjs';
import {
  createScopeManifest, signManifest, ensureProjectKeys, loadProjectSigningKey, verifyManifest,
} from '../src/qtr-scope.mjs';
import { createRegistry, saveRegistry } from '../src/qtr-identity.mjs';
import { answerQuestion, widenPerimeter } from '../src/qtr-answers.mjs';
import { readContinuity } from '../src/qtr-continuity.mjs';

const APW = 'admin-' + 'pw-123';

// Mirror production: deliverables live in BOTH the owner-facing tree record
// and the signed manifest, with identical requires blocks.
const DELIVERABLES = [
  {
    id: 'dl-one', name: 'Answer scope', requires: {
      human_input: true,
      questions: [
        { id: 'q-free', text: 'What is the approved next action?' },
        { id: 'q-yn', text: 'Is local-only mandatory?', kind: 'yesno' },
        {
          id: 'q-pick', text: 'Shortcut or hotkey?', kind: 'choice',
          options: ['desktop shortcut', 'keyboard hotkey', 'either'],
        },
        {
          id: 'q-perm', text: 'May the work write to the Desktop?', kind: 'permission',
          grant: { allowed_dirs: ['C:\\Users\\test\\Desktop'], network: true },
        },
      ],
      decisions: ['approved-next-action'],
      depends_on: [],
    },
  },
];

function setup({ withScope = true } = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'qtr-ans-'));
  mkdirSync(join(dir, 'state'), { recursive: true });
  const tree = createTree({ adminId: 'nate', adminPassword: APW });
  addUser(tree, { user_id: 'peon', kind: 'human', password: 'p-pw', clearance: 'operator' });
  registerTreeProject(tree, dir, { project_id: 'proj-a', canonical_root: dir });
  tree.projects['proj-a'].deliverables = JSON.parse(JSON.stringify(DELIVERABLES));
  saveTree(tree, dir);
  ensureProjectKeys(dir, 'proj-a');
  saveRegistry(createRegistry({ projectId: 'proj-a', name: 'A', root: dir }), join(dir, 'state', 'registry.json'));
  if (withScope) {
    const m = createScopeManifest({
      project_id: 'proj-a',
      allowed_dirs: [dir],
      deliverables: JSON.parse(JSON.stringify(DELIVERABLES)),
    });
    const key = loadProjectSigningKey(dir);
    writeFileSync(join(dir, 'state', 'scope.json'), JSON.stringify(signManifest(m, key.privatePem, key.key_id), null, 2));
  }
  return {
    dir,
    tree: () => loadTree(dir),
    oTok: authenticate(loadTree(dir), dir, { user_id: 'nate', password: APW }),
    pTok: authenticate(loadTree(dir), dir, { user_id: 'peon', password: 'p-pw' }),
    cleanup: () => rmSync(dir, { recursive: true, force: true }),
  };
}

const questionsIn = (dir, store) => {
  if (store === 'tree') {
    return loadTree(dir).projects['proj-a'].deliverables[0].requires.questions.map((q) => q.id);
  }
  const signed = JSON.parse(readFileSync(join(dir, 'state', 'scope.json'), 'utf8'));
  return signed.manifest.deliverables[0].requires.questions.map((q) => q.id);
};

test('text question: answer validated, closed in both stores, checkpoint carries it', () => {
  const { dir, tree, oTok, cleanup } = setup();
  try {
    assert.throws(
      () => answerQuestion(tree(), dir, oTok, { project_id: 'proj-a', deliverable_id: 'dl-one', question_id: 'q-free', answer: '  ' }),
      /needs a written answer/,
    );
    const r = answerQuestion(tree(), dir, oTok, {
      project_id: 'proj-a', deliverable_id: 'dl-one', question_id: 'q-free', answer: 'implement the toggle first',
    });
    assert.equal(r.closed, true);
    assert.ok(!questionsIn(dir, 'tree').includes('q-free'), 'closed in tree record');
    assert.ok(!questionsIn(dir, 'scope').includes('q-free'), 'closed in signed manifest');
    assert.ok(questionsIn(dir, 'tree').includes('q-yn'), 'other questions untouched');
    const mem = readContinuity(dir, 'proj-a');
    const last = mem.history.at(-1);
    assert.equal(last.decision, 'implement the toggle first');
    assert.match(last.summary, /^Answered: What is the approved next action/);
    const signed = JSON.parse(readFileSync(join(dir, 'state', 'scope.json'), 'utf8'));
    const pub = readFileSync(join(dir, 'state', 'keys', 'proj-a.ed25519.pub'), 'utf8');
    assert.equal(verifyManifest(signed, pub).ok, true);
  } finally { cleanup(); }
});

test('yesno composes with elaboration; choice requires a declared option', () => {
  const { dir, tree, oTok, cleanup } = setup();
  try {
    answerQuestion(tree(), dir, oTok, {
      project_id: 'proj-a', deliverable_id: 'dl-one', question_id: 'q-yn', answer: true, elaboration: 'no external services at all',
    });
    const mem = readContinuity(dir, 'proj-a');
    assert.equal(mem.history.at(-1).decision, 'Yes - no external services at all');
    assert.throws(
      () => answerQuestion(tree(), dir, oTok, { project_id: 'proj-a', deliverable_id: 'dl-one', question_id: 'q-pick', answer: 'telepathy' }),
      /declared options/,
    );
    answerQuestion(tree(), dir, oTok, {
      project_id: 'proj-a', deliverable_id: 'dl-one', question_id: 'q-pick', answer: 'either',
    });
    assert.equal(readContinuity(dir, 'proj-a').history.at(-1).decision, 'either');
  } finally { cleanup(); }
});

test('permission approve: perimeter widened, re-signed, audited, decision names the grant', () => {
  const { dir, tree, oTok, cleanup } = setup();
  try {
    const before = JSON.parse(readFileSync(join(dir, 'state', 'scope.json'), 'utf8'));
    assert.equal(before.manifest.network, false);
    const r = answerQuestion(tree(), dir, oTok, {
      project_id: 'proj-a', deliverable_id: 'dl-one', question_id: 'q-perm', answer: true,
    });
    assert.ok(r.widened.includes('dir:C:\\Users\\test\\Desktop'));
    assert.ok(r.widened.includes('network'));
    const after = JSON.parse(readFileSync(join(dir, 'state', 'scope.json'), 'utf8'));
    assert.ok(after.manifest.allowed_dirs.includes('C:\\Users\\test\\Desktop'));
    assert.equal(after.manifest.network, true);
    assert.ok(!questionsIn(dir, 'scope').includes('q-perm'), 'permission question closed');
    const pub = readFileSync(join(dir, 'state', 'keys', 'proj-a.ed25519.pub'), 'utf8');
    assert.equal(verifyManifest(after, pub).ok, true);
    const mem = readContinuity(dir, 'proj-a');
    assert.match(mem.history.at(-1).decision, /^Approved: write access to C:\\Users\\test\\Desktop; network access/);
    const audit = readFileSync(join(dir, 'state', 'audit.jsonl'), 'utf8');
    assert.match(audit, /permission-granted/);
    assert.match(audit, /widened=dir:C:/);
  } finally { cleanup(); }
});

test('permission refuse: no widening, refusal on record, question still closes', () => {
  const { dir, tree, oTok, cleanup } = setup();
  try {
    const r = answerQuestion(tree(), dir, oTok, {
      project_id: 'proj-a', deliverable_id: 'dl-one', question_id: 'q-perm', answer: false, elaboration: 'too broad',
    });
    assert.deepEqual(r.widened, []);
    const after = JSON.parse(readFileSync(join(dir, 'state', 'scope.json'), 'utf8'));
    assert.ok(!after.manifest.allowed_dirs.includes('C:\\Users\\test\\Desktop'));
    assert.equal(after.manifest.network, false);
    assert.match(readContinuity(dir, 'proj-a').history.at(-1).decision, /^Refused: /);
    const audit = readFileSync(join(dir, 'state', 'audit.jsonl'), 'utf8');
    assert.match(audit, /permission-refused/);
  } finally { cleanup(); }
});

test('permission approve without a signed perimeter fails BEFORE any mutation', () => {
  const { dir, tree, oTok, cleanup } = setup({ withScope: false });
  try {
    assert.throws(
      () => answerQuestion(tree(), dir, oTok, { project_id: 'proj-a', deliverable_id: 'dl-one', question_id: 'q-perm', answer: true }),
      /no signed perimeter/,
    );
    const mem = readContinuity(dir, 'proj-a');
    assert.equal(mem.history.length, 0);
    assert.ok(questionsIn(dir, 'tree').includes('q-perm'));
  } finally { cleanup(); }
});

test('authorization: operator cannot answer; unknown question fails honestly', () => {
  const { dir, tree, oTok, pTok, cleanup } = setup();
  try {
    assert.throws(
      () => answerQuestion(tree(), dir, pTok, { project_id: 'proj-a', deliverable_id: 'dl-one', question_id: 'q-free', answer: 'x' }),
      /owner or master/,
    );
    assert.throws(
      () => answerQuestion(tree(), dir, oTok, { project_id: 'proj-a', deliverable_id: 'dl-one', question_id: 'q-nonexistent', answer: 'x' }),
      /no open question/,
    );
    assert.throws(
      () => answerQuestion(tree(), dir, oTok, { project_id: 'proj-a', deliverable_id: 'dl-nope', question_id: 'q-free', answer: 'x' }),
      /no step/,
    );
  } finally { cleanup(); }
});

test('decision slug: value recorded, closed in both stores', () => {
  const { dir, tree, oTok, cleanup } = setup();
  try {
    const r = answerQuestion(tree(), dir, oTok, {
      project_id: 'proj-a', deliverable_id: 'dl-one', decision: 'approved-next-action', answer: 'build the toggle',
    });
    assert.equal(r.closed, true);
    const slugsTree = loadTree(dir).projects['proj-a'].deliverables[0].requires.decisions;
    assert.ok(!slugsTree.includes('approved-next-action'), 'closed in tree record');
    const signed = JSON.parse(readFileSync(join(dir, 'state', 'scope.json'), 'utf8'));
    assert.ok(!signed.manifest.deliverables[0].requires.decisions.includes('approved-next-action'), 'closed in manifest');
    assert.equal(readContinuity(dir, 'proj-a').history.at(-1).decision, 'approved-next-action: build the toggle');
    assert.throws(
      () => answerQuestion(tree(), dir, oTok, { project_id: 'proj-a', deliverable_id: 'dl-one', decision: 'approved-next-action', answer: 'again' }),
      /no waiting decision/,
    );
  } finally { cleanup(); }
});

test('widenPerimeter is additive-only: unions, never narrows, never duplicates', () => {
  const manifest = {
    allowed_dirs: ['C:\\a'], allowed_tools: ['shell'], network: false, paid: true,
  };
  const widened = widenPerimeter(manifest, {
    allowed_dirs: ['C:\\a', 'C:\\b'], allowed_tools: ['shell', 'browser'], network: true, paid: true,
  });
  assert.deepEqual(manifest.allowed_dirs, ['C:\\a', 'C:\\b']);
  assert.deepEqual(manifest.allowed_tools, ['shell', 'browser']);
  assert.equal(manifest.network, true);
  assert.equal(manifest.paid, true);
  assert.deepEqual(widened.sort(), ['dir:C:\\b', 'network', 'tool:browser'].sort());
  const again = widenPerimeter(manifest, { network: true });
  assert.deepEqual(again, [], 'already-true grants widen nothing');
});