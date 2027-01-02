// Inception wizard: guided project birth. Five panes - seed, structure, map,
// permissions, approval. Manual-first: every field explains what machine
// behavior it gates, and nothing exists server-side until the approval click
// mints continuity + brief + the signed founding manifest. Agent assistance
// (intake paste-loop, later MCP proposals and the embedded interviewer) only
// ever PRE-FILLS these same fields - the human edit-and-approve act is the
// product, not a fallback.

// ---------------------------------------------------------------- shell ---

export function inceptView() {
  return `<header class="pagehead"><div><p class="eyebrow">Inception</p><h1 class="page-title" tabindex="-1">Bring a project to life</h1>
<p class="lead">Five steps from idea to a governed project. Everything you fill in here shapes what agents may do, how completion is checked, and where you must supervise - nothing here is decoration.</p></div></header>
<ol class="inceptrack" id="inceptrack" aria-label="Inception steps">
<li><button type="button" data-ipane="1" aria-current="step"><b>1</b> Seed</button></li>
<li><button type="button" data-ipane="2"><b>2</b> Structure</button></li>
<li><button type="button" data-ipane="3"><b>3</b> Map</button></li>
<li><button type="button" data-ipane="4"><b>4</b> Permissions</button></li>
<li><button type="button" data-ipane="5"><b>5</b> Approval</button></li></ol>
<section class="ipane" id="ipane-1">
<div class="card"><h2>Start from what you have</h2>
<p class="lead">Any one of these is enough to begin - combine them if you like. Nothing leaves this computer; a folder is only read when you ask, and you will see exactly what was read.</p>
<label for="i-idea">Describe the idea <span class="msg">- one honest sentence is a fine start</span></label>
<textarea id="i-idea" rows="3" maxlength="2000" placeholder="Example: a tool that watches my game clips folder and uploads new clips to my channel backlog"></textarea>
<details class="card flat"><summary>Paste a README, notes or a spec instead</summary>
<label for="i-pasted">Pasted text</label><textarea id="i-pasted" rows="8" maxlength="60000" placeholder="Paste any project text - it stays on this machine."></textarea></details>
<div class="card flat"><h3>Or connect a project folder</h3>
<p class="msg">Quittary reads only well-known document names (README, CHARTER, package.json and similar), never everything, and shows you what it found. Secret-shaped file names are excluded before reading.</p>
<div class="row" style="margin-top:0"><input id="i-path" autocomplete="off" placeholder="C:\\Projects\\my-project" style="flex:1;min-width:200px"><button type="button" class="btn small" id="i-browse">Browse…</button><button type="button" class="btn small dark" id="i-scan">Read this folder</button></div><div class="picker" id="pick-i-path" hidden><div class="pickbar"><button type="button" class="btn small pick-up">Up</button><span class="pickpath" role="status"></span></div><div class="pick-list"></div><div class="pickact"><button type="button" class="btn small gold pick-select">Use this folder</button><button type="button" class="link pick-cancel">Cancel</button></div></div>
<div id="i-evidence"></div></div>
<div class="row"><button type="button" class="btn gold" id="i-seed-next">Start building the structure</button><span id="i-seed-msg" class="msg" role="status"></span></div>
<p class="msg">Already have a project folder that just needs enrolling? <button type="button" class="link" id="i-quicklink">Use quick enroll instead</button>.</p>
</div></section>
<section class="ipane" id="ipane-2" hidden><div class="card"><h2>Structure</h2><p class="msg">Pane under construction in this build.</p></div></section>
<section class="ipane" id="ipane-3" hidden><div class="card"><h2>Map</h2><p class="msg">Pane under construction in this build.</p></div></section>
<section class="ipane" id="ipane-4" hidden><div class="card"><h2>Permissions</h2><p class="msg">Pane under construction in this build.</p></div></section>
<section class="ipane" id="ipane-5" hidden><div class="card"><h2>Approval</h2><p class="msg">Pane under construction in this build.</p></div></section>`;
}

// --------------------------------------------------------------- client ---

// The wizard draft lives on window.INCEPT - this module ships as serialized
// function source, so no module-scope state survives. The shape:
//   seed: { idea, pasted, folder, evidence }
//   objective, constraints[], questions[]
//   steps: [{ id, name, acceptance, who, where, tools[], services[],
//             decisions[], questions[], deps[{id,strength}], human_input,
//             complexity, skills[] }]
//   perimeter: { allowed_dirs[], allowed_tools[], network, paid,
//                never_include[], approver, run_policy }
export function inceptState() {
  if (!window.INCEPT) {
    window.INCEPT = {
      seed: { idea: '', pasted: '', folder: '', evidence: null },
      objective: '', constraints: [], questions: [],
      steps: [],
      perimeter: { allowed_dirs: [], allowed_tools: [], network: false, paid: false, never_include: [], approver: '', run_policy: 'barrier' },
      name: '', project_id: '',
    };
  }
  return window.INCEPT;
}

export function inceptGo(n) {
  for (let i = 1; i <= 5; i++) {
    const pane = document.getElementById('ipane-' + i);
    if (pane) pane.hidden = i !== n;
  }
  document.querySelectorAll('[data-ipane]').forEach((b) => {
    if (Number(b.dataset.ipane) === n) b.setAttribute('aria-current', 'step');
    else b.removeAttribute('aria-current');
  });
  const pane = document.getElementById('ipane-' + n);
  if (pane) { const h = pane.querySelector('h2'); if (h) { h.setAttribute('tabindex', '-1'); h.focus(); } }
}

export function inceptSeedCollect() {
  const st = inceptState();
  st.seed.idea = document.getElementById('i-idea').value.trim();
  st.seed.pasted = document.getElementById('i-pasted').value.trim();
  st.seed.folder = document.getElementById('i-path').value.trim();
  return st.seed;
}

export async function inceptScanFolder() {
  const msg = document.getElementById('i-seed-msg');
  const out = document.getElementById('i-evidence');
  const path = document.getElementById('i-path').value.trim();
  if (!path) { msg.textContent = 'Choose a folder first.'; return; }
  msg.textContent = 'Reading folder…';
  out.innerHTML = '';
  const r = await api('/api/admin/intake', { action: 'preview', path });
  if (r.error) { msg.textContent = ''; out.innerHTML = '<p class="msg bad">' + esc(r.error) + '</p>'; return; }
  msg.textContent = '';
  const st = inceptState();
  inceptSeedCollect();
  st.seed.evidence = { sources: r.sources.map((s) => s.name), fingerprint: r.fingerprint };
  const rows = r.sources.map((s) => '<div class="item"><span class="grow"><b>' + esc(s.name) + '</b>'
    + '<span class="msg" style="display:block;white-space:pre-wrap">' + esc((s.excerpt || '').slice(0, 400)) + '</span></span></div>').join('');
  out.innerHTML = '<div class="card flat"><h3>What was read</h3>'
    + (rows || '<p class="msg">No well-known project documents found in that folder.</p>')
    + (r.omitted && r.omitted.length ? '<p class="msg">' + esc(r.omitted.length) + ' file(s) left out by the safety rules.</p>' : '')
    + '</div>';
}

export function inceptSeedNext() {
  const seed = inceptSeedCollect();
  if (!seed.idea && !seed.pasted && !seed.folder) {
    document.getElementById('i-seed-msg').textContent = 'Give at least one seed - an idea, pasted text, or a folder.';
    return;
  }
  // The objective seed: the idea text wins, then the first pasted line.
  const st = inceptState();
  if (!st.objective) {
    if (seed.idea) st.objective = seed.idea.split('\n')[0].slice(0, 300);
    else if (seed.pasted) st.objective = (seed.pasted.split('\n').find((l) => l.trim() && !l.trim().startsWith('#')) || '').trim().slice(0, 300);
  }
  inceptRenderStructure();
  inceptGo(2);
}

export function inceptRenderStructure() {
  // Slice A2 replaces this with the full editable structure pane.
  const pane = document.getElementById('ipane-2');
  if (pane) pane.querySelector('.msg').textContent = 'Structure editing arrives in the next build slice - the seed has been captured.';
}

export function wireIncept() {
  document.querySelectorAll('[data-ipane]').forEach((b) => { b.onclick = () => inceptGo(Number(b.dataset.ipane)); });
  document.getElementById('i-browse').onclick = () => toggleBrowse('i-path');
  document.getElementById('i-scan').onclick = inceptScanFolder;
  document.getElementById('i-seed-next').onclick = inceptSeedNext;
  document.getElementById('i-quicklink').onclick = () => go('add');
}

export const INCEPT_CLIENT = [inceptState, inceptGo, inceptSeedCollect, inceptScanFolder, inceptSeedNext, inceptRenderStructure, wireIncept]
  .map(String).join('\n');
