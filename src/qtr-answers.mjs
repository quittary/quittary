// qtr-answers.mjs - answering staged questions is a governed act, not a note.
//
// A staged question is part of the signed perimeter: it blocks the step that
// carries it. Recording an answer without closing the question leaves the
// step blocked forever and the answer floating free - the two-store reality
// (owner-facing tree record, execution-gating signed manifest) makes that
// worse, because the stores can diverge. This module is the whole lifecycle
// in one act:
//
//   answer    the human's input, validated against the question's kind
//   decision  recorded as a checkpoint - it travels in every future brief
//   closure   the question leaves requires in BOTH stores
//   grant     kind permission + approved widens the signed perimeter itself,
//             re-signed through the same machinery as every scope mutation
//
// Security spine: the grant that gets applied is re-read from the project's
// own signed data, never from the request. A client can answer the question
// that was asked; it cannot invent a wider one. Authorization is owner or
// master with admin rights on the project - the same tier as deciding scope
// changes, because approving a permission question IS deciding one.

import { existsSync, readFileSync, writeFileSync, mkdirSync, realpathSync } from 'node:fs';
import { join } from 'node:path';
import {
  verifySession, isTop, isAdminFor, saveTree, treeAudit,
} from './qtr-tree.mjs';
import { checkpoint, readContinuity, nextStep } from './qtr-continuity.mjs';
import {
  loadProjectSigningKey, signManifest,
} from './qtr-scope.mjs';

function fail(message) {
  throw new Error(`qtr-answers: ${message}`);
}

const scopePath = (dir) => join(dir, 'state', 'scope.json');

function loadSignedScope(dir) {
  if (!existsSync(scopePath(dir))) return null;
  try { return JSON.parse(readFileSync(scopePath(dir), 'utf8')); } catch { return null; }
}

// Additive widening only. A grant never narrows: directories and tools union,
// network/paid can only turn on. Narrowing is a separate owner act through
// the scope-change machinery, deliberately not reachable from an answer.
export function widenPerimeter(manifest, grant) {
  const widened = [];
  if (Array.isArray(grant.allowed_dirs)) {
    const have = new Set(manifest.allowed_dirs || []);
    for (const dir of grant.allowed_dirs) {
      if (!have.has(dir)) { (manifest.allowed_dirs = manifest.allowed_dirs || []).push(dir); widened.push(`dir:${dir}`); }
    }
  }
  if (Array.isArray(grant.allowed_tools)) {
    const have = new Set(manifest.allowed_tools || []);
    for (const tool of grant.allowed_tools) {
      if (!have.has(tool)) { (manifest.allowed_tools = manifest.allowed_tools || []).push(tool); widened.push(`tool:${tool}`); }
    }
  }
  for (const k of ['network', 'paid']) {
    if (grant[k] === true && manifest[k] !== true) { manifest[k] = true; widened.push(k); }
  }
  return widened;
}

function grantSummary(grant) {
  const parts = [];
  if (Array.isArray(grant.allowed_dirs) && grant.allowed_dirs.length) parts.push(`write access to ${grant.allowed_dirs.join(', ')}`);
  if (Array.isArray(grant.allowed_tools) && grant.allowed_tools.length) parts.push(`tools ${grant.allowed_tools.join(', ')}`);
  if (grant.network === true) parts.push('network access');
  if (grant.paid === true) parts.push('paid services');
  return parts.join('; ') || 'nothing';
}

// Locate one deliverable and one staged question within it. Questions are
// matched by id - the id is the stable address the dashboard renders.
function findQuestion(deliverables, deliverable_id, question_id) {
  const d = (deliverables || []).find((x) => x.id === deliverable_id);
  if (!d) return {};
  const q = ((d.requires && d.requires.questions) || []).find((x) => x && x.id === question_id);
  return { deliverable: d, question: q };
}

export function answerQuestion(tree, root, actorToken, {
  project_id, deliverable_id, question_id, decision: decisionSlug, answer, elaboration,
}) {
  const { user: actor } = verifySession(tree, actorToken);
  if (!isTop(actor) || !isAdminFor(actor, project_id))
    fail('owner or master with admin rights on this project required');
  const p = tree.projects[project_id];
  if (!p) fail(`unknown project '${project_id}'`);
  if (p.lifecycle && p.lifecycle !== 'active') fail(`project '${project_id}' is ${p.lifecycle}`);

  // Decision slugs are the machine-checkable half of the same holds system:
  // a bare key awaiting its value. They carry no kind and no grant - the
  // answer is always freeform - but they close with the same lifecycle.
  if (decisionSlug !== undefined) {
    return answerDecision(tree, root, actor, p, {
      project_id, deliverable_id, decisionSlug, answer,
    });
  }

  // The question comes from the project's own records - the request names it,
  // but everything consequential is re-read here, never trusted from the wire.
  const { deliverable, question } = findQuestion(p.deliverables, deliverable_id, question_id);
  if (!deliverable) fail(`no step '${deliverable_id}' in project '${project_id}'`);
  if (!question) fail(`step '${deliverable_id}' has no open question '${question_id}'`);
  const kind = question.kind || 'text';
  const note = typeof elaboration === 'string' ? elaboration.trim().slice(0, 2000) : '';

  // Validate the answer against the kind, server-side, exactly as staged.
  let answerText;
  if (kind === 'yesno' || kind === 'permission') {
    if (typeof answer !== 'boolean') fail(`question '${question_id}' needs a yes or no answer`);
    answerText = answer ? 'Yes' : 'No';
  } else if (kind === 'choice') {
    const options = Array.isArray(question.options) ? question.options : [];
    if (typeof answer !== 'string' || !options.includes(answer))
      fail(`question '${question_id}' needs one of its declared options`);
    answerText = answer;
  } else {
    if (typeof answer !== 'string' || !answer.trim()) fail(`question '${question_id}' needs a written answer`);
    answerText = answer.trim().slice(0, 2000);
  }
  if (note && kind !== 'text') answerText += ` - ${note}`;

  const approved = kind === 'permission' ? answer === true : null;

  // ---- preflight the whole consequence before mutating anything -------------
  // The signing key decides whether closure can reach the signed manifest at
  // all. Locked or broken keys fail HERE, before the answer is recorded -
  // half-applied answers are how stores diverge.
  const dir = realpathSync(p.canonical_root);
  const signed = loadSignedScope(dir);
  let manifestCopy = null;
  if (signed && signed.manifest) {
    const inManifest = findQuestion(signed.manifest.deliverables, deliverable_id, question_id);
    manifestCopy = inManifest.question ? inManifest : null;
    const needsSignature = !!manifestCopy || (kind === 'permission' && approved === true);
    if (needsSignature) {
      const key = loadProjectSigningKey(dir);
      if (!key) fail('the project signing key is missing - the perimeter cannot be re-signed');
      if (key.locked) fail('the project signing key is passphrase-locked - unlock it (qtr keys) before approving, then answer again');
      if (key.error) fail(`the project signing key cannot be read: ${key.error}`);
      if (!key.privatePem) fail('the project signing key is unusable - the perimeter cannot be re-signed');
    }
  } else if (kind === 'permission' && approved) {
    fail(`project '${project_id}' has no signed perimeter to widen - the grant cannot be applied`);
  }

  // ---- compose the decision checkpoint --------------------------------------
  // summary + next are required. The answer changes nothing about what comes
  // next, so carry the recorded one forward - the same doctrine as before.
  const memory = readContinuity(dir, project_id);
  const currentNext = memory ? nextStep(memory) : '';
  const shortQ = question.text.length > 90 ? `${question.text.slice(0, 87)}...` : question.text;
  const decisionText = kind === 'permission'
    ? `${approved ? 'Approved' : 'Refused'}: ${grantSummary(question.grant || {})}${note ? ` - ${note}` : ''}`
    : answerText;

  checkpoint(dir, project_id, {
    summary: `Answered: ${shortQ}`,
    decision: decisionText,
    next: currentNext || `act on the answer to '${question_id}'`,
  });

  // ---- close the question and apply the grant in the signed manifest --------
  // One re-signing carries the whole consequence: the question leaves the
  // execution-gating copy and the widened perimeter becomes true together.
  let widened = [];
  if (signed && signed.manifest) {
    let mutated = false;
    if (manifestCopy) {
      const mq = manifestCopy.deliverable.requires.questions;
      const ix = mq.findIndex((x) => x && x.id === question_id);
      if (ix >= 0) { mq.splice(ix, 1); mutated = true; }
    }
    if (kind === 'permission' && approved) {
      widened = widenPerimeter(signed.manifest, question.grant || {});
      mutated = true;
    }
    if (mutated) {
      const key = loadProjectSigningKey(dir);
      const out = signManifest(signed.manifest, key.privatePem, key.key_id);
      mkdirSync(join(dir, 'state'), { recursive: true });
      writeFileSync(scopePath(dir), JSON.stringify(out, null, 2) + '\n');
    }
  }

  // ---- close the question in the owner-facing record ------------------------
  const tq = deliverable.requires.questions;
  const tix = tq.findIndex((x) => x && x.id === question_id);
  if (tix >= 0) tq.splice(tix, 1);
  saveTree(tree, root);

  treeAudit(root, {
    actor: actor.user_id,
    action: kind === 'permission'
      ? (approved ? 'permission-granted' : 'permission-refused')
      : 'question-answered',
    target: `${project_id}:${deliverable_id}:${question_id}${widened.length ? ` widened=${widened.join(',')}` : ''}`,
  });

  return {
    project_id, deliverable_id, question_id,
    answer: decisionText, closed: true,
    widened,
    note: kind === 'permission' && approved && !widened.length
      ? 'the perimeter already covered everything asked - nothing needed widening'
      : undefined,
  };
}
// The decision-slug half. The value the human assigns is the answer; closure
// removes the key from requires.decisions in both stores. There is no grant
// machinery here - permissions are questions, never bare keys.
function answerDecision(tree, root, actor, p, {
  project_id, deliverable_id, decisionSlug, answer,
}) {
  const d = (p.deliverables || []).find((x) => x.id === deliverable_id);
  if (!d) fail(`no step '${deliverable_id}' in project '${project_id}'`);
  const slugs = (d.requires && d.requires.decisions) || [];
  if (!slugs.includes(decisionSlug)) fail(`step '${deliverable_id}' has no waiting decision '${decisionSlug}'`);
  if (typeof answer !== 'string' || !answer.trim()) fail(`decision '${decisionSlug}' needs a written value`);
  const value = answer.trim().slice(0, 2000);

  const dir = realpathSync(p.canonical_root);
  const signed = loadSignedScope(dir);
  let inManifest = null;
  if (signed && signed.manifest) {
    const md = (signed.manifest.deliverables || []).find((x) => x.id === deliverable_id);
    if (md && ((md.requires && md.requires.decisions) || []).includes(decisionSlug)) {
      inManifest = md;
      const key = loadProjectSigningKey(dir);
      if (!key || !key.privatePem) fail('the project signing key is missing or unusable - the manifest cannot be re-signed');
      if (key.locked) fail('the project signing key is passphrase-locked - unlock it (qtr keys) before answering, then answer again');
      if (key.error) fail(`the project signing key cannot be read: ${key.error}`);
    }
  }

  const memory = readContinuity(dir, project_id);
  const currentNext = memory ? nextStep(memory) : '';
  checkpoint(dir, project_id, {
    summary: `Decided: ${decisionSlug}`,
    decision: `${decisionSlug}: ${value}`,
    next: currentNext || `act on the recorded decision '${decisionSlug}'`,
  });

  if (inManifest) {
    const mslugs = inManifest.requires.decisions;
    mslugs.splice(mslugs.indexOf(decisionSlug), 1);
    const key = loadProjectSigningKey(dir);
    const out = signManifest(signed.manifest, key.privatePem, key.key_id);
    mkdirSync(join(dir, 'state'), { recursive: true });
    writeFileSync(scopePath(dir), JSON.stringify(out, null, 2) + '\n');
  }

  slugs.splice(slugs.indexOf(decisionSlug), 1);
  saveTree(tree, root);
  treeAudit(root, {
    actor: actor.user_id,
    action: 'decision-recorded',
    target: `${project_id}:${deliverable_id}:${decisionSlug}`,
  });
  return { project_id, deliverable_id, decision: decisionSlug, answer: value, closed: true };
}
