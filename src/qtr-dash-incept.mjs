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
<section class="ipane" id="ipane-2" hidden>
<div class="card"><h2>The structure of the work</h2>
<p class="lead">Every field here answers one question: <em>what machine behavior changes because you filled it?</em> If a field does not gate execution, feed verification or shape supervision, it is not in this form.</p>
<label for="i-objective">Objective - what done looks like for the whole project</label>
<p class="fieldhelp">Carried into every agent brief; completed work is compared against it to detect drift. Write the observable outcome, not the aspiration.</p>
<textarea id="i-objective" rows="2" maxlength="500" placeholder="Example: new clips in my recordings folder are prepared and queued for upload without me touching them"></textarea>
<h3>Constraints <span class="msg">- what the work must never violate</span></h3>
<p class="fieldhelp">Constraints bind every agent that touches this project: privacy holds, scope limits, cost ceilings. Leave empty if none - but know that an empty list means nothing is forbidden.</p>
<div id="i-constraints"></div>
<div class="row"><button type="button" class="btn small" id="i-add-constraint">Add a constraint</button></div>
<h3>Steps <span class="msg">- the plan in prerequisite order</span></h3>
<p class="fieldhelp">Each step is one concrete piece of work with its own proof of completion. Steps feed the map, the permissions perimeter, and later the supervision itself.</p>
<div id="i-steps"></div>
<div class="row"><button type="button" class="btn small dark" id="i-add-step">Add a step</button><button type="button" class="btn gold" id="i-structure-next">See the map</button><span id="i-structure-msg" class="msg" role="status"></span></div>
</div></section>
<section class="ipane" id="ipane-3" hidden>
<div class="card"><h2>The map of the work</h2>
<p class="lead">This is what the structure means: what can start now, what waits, and how deep the chain runs. It updates live as you edit - and after approval, this same map becomes the supervision surface the project is run from.</p>
<div id="i-map-summary" class="mapsummary" role="status"></div>
<div id="i-map"></div>
<div class="row"><button type="button" class="btn small" id="i-map-back">Back to structure</button><button type="button" class="btn gold" id="i-map-next">Continue to permissions</button></div>
</div></section>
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
  if (!st.steps.length) inceptAddStep();
  inceptGo(2);
}

export function inceptSlug(name, taken) {
  const base = String(name || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 30) || 'step';
  let slug = 'dl-' + base;
  let n = 2;
  while (taken.has(slug)) { slug = 'dl-' + base + '-' + n; n++; }
  return slug;
}

export function inceptListParse(text) {
  return String(text || '').split(',').map((x) => x.trim()).filter(Boolean);
}

// Renders the structure pane from state. Input handlers write straight back
// into state without re-rendering - re-rendering on keystrokes would steal
// focus. Structural changes (add/remove) do re-render.
export function inceptRenderStructure() {
  const st = inceptState();
  const obj = document.getElementById('i-objective');
  if (obj.value !== st.objective) obj.value = st.objective;
  if (!obj.wired) { obj.wired = true; obj.addEventListener('input', () => { inceptState().objective = obj.value.trim(); }); }

  // constraints: simple rows with remove buttons
  const cwrap = document.getElementById('i-constraints');
  cwrap.innerHTML = st.constraints.map((con, i) => '<div class="row" style="margin-top:6px"><input data-con="' + i + '" value="' + esc(con) + '" maxlength="300" placeholder="Example: never upload raw clips anywhere public" style="flex:1;min-width:200px"><button type="button" class="link" data-con-rm="' + i + '">Remove</button></div>').join('');
  cwrap.querySelectorAll('[data-con]').forEach((inp) => {
    inp.addEventListener('input', () => { inceptState().constraints[Number(inp.dataset.con)] = inp.value; });
  });
  cwrap.querySelectorAll('[data-con-rm]').forEach((b) => {
    b.onclick = () => { inceptState().constraints.splice(Number(b.dataset.conRm), 1); inceptRenderStructure(); };
  });

  // steps: one card each
  const swrap = document.getElementById('i-steps');
  swrap.innerHTML = st.steps.map((step, i) => {
    const earlier = st.steps.slice(0, i);
    const deps = earlier.map((o, oi) => {
      const cur = (step.deps.find((d) => d.id === o.id) || {}).strength || '';
      return '<label class="dep-row"><span data-dep-label="' + oi + '">' + esc(o.name || o.id) + '</span><select data-dep-of="' + i + '" data-dep-idx="' + oi + '">'
        + '<option value=""' + (cur === '' ? ' selected' : '') + '>no dependency</option>'
        + '<option value="hard"' + (cur === 'hard' ? ' selected' : '') + '>hard - must finish first</option>'
        + '<option value="soft"' + (cur === 'soft' ? ' selected' : '') + '>soft - prefer this order</option></select></label>';
    }).join('');
    return '<div class="card flat stepcard" data-step="' + i + '"><div class="row" style="justify-content:space-between"><h4>Step ' + (i + 1) + ' <span class="msg mono">' + esc(step.id) + '</span></h4><button type="button" class="link" data-step-rm="' + i + '">Remove step</button></div>'
      + '<label>Name <span class="msg">- one concrete piece of work</span></label><input data-f="name" value="' + esc(step.name) + '" maxlength="200" placeholder="Example: watch the recordings folder for new files">'
      + '<label>Done when <span class="msg">- the observable proof of completion</span></label><p class="fieldhelp">What a reviewer or machine can check. Without this, the step can only be narrated as done, never verified.</p><input data-f="acceptance" value="' + esc(step.acceptance) + '" maxlength="300" placeholder="Example: a new clip file produces a matching entry in the upload queue">'
      + '<div class="form-grid"><div><label>Who does it</label><p class="fieldhelp">agent: may execute inside the perimeter. human: only you. joint: agent works, you act at the boundary.</p><select data-f="who">'
      + '<option value="joint"' + (step.who === 'joint' ? ' selected' : '') + '>joint</option>'
      + '<option value="agent"' + (step.who === 'agent' ? ' selected' : '') + '>agent</option>'
      + '<option value="human"' + (step.who === 'human' ? ' selected' : '') + '>human</option></select></div>'
      + '<div><label>Where <span class="msg">- work location (optional)</span></label><input data-f="where" value="' + esc(step.where) + '" maxlength="200" placeholder="this computer"></div></div>'
      + '<label>Tools needed <span class="msg">- comma-separated programs</span></label><p class="fieldhelp">These union into the signed perimeter. A tool not listed here cannot be approved later without a scope change.</p><input data-f="tools" value="' + esc(step.tools.join(', ')) + '" placeholder="Example: node, ffmpeg">'
      + '<label>Services needed <span class="msg">- comma-separated names of external access</span></label><p class="fieldhelp">Names only, never secrets: stripe-key, youtube-upload. The name tells the supervisor when to ask you for the credential; the secret itself never lives in the plan.</p><input data-f="services" value="' + esc(step.services.join(', ')) + '" placeholder="Example: youtube-upload">'
      + '<label>Decisions needed first <span class="msg">- comma-separated (optional)</span></label><input data-f="decisions" value="' + esc(step.decisions.join(', ')) + '" placeholder="Example: which channel, public or unlisted">'
      + (earlier.length ? '<fieldset class="depset"><legend>Depends on</legend><p class="fieldhelp">hard: cannot start until that step completes. soft: ordering preference.</p>' + deps + '</fieldset>' : '')
      + '<label class="checkrow"><input type="checkbox" data-f="human_input"' + (step.human_input ? ' checked' : '') + '> Needs me at the keyboard <span class="msg">- waits for a human even when everything else is automatic</span></label>'
      + '</div>';
  }).join('');

  swrap.querySelectorAll('[data-step]').forEach((card) => {
    const i = Number(card.dataset.step);
    card.querySelectorAll('[data-f]').forEach((inp) => {
      const f = inp.dataset.f;
      const write = () => {
        const step = inceptState().steps[i];
        if (!step) return;
        if (f === 'tools' || f === 'services' || f === 'decisions') step[f] = inceptListParse(inp.value);
        else if (f === 'human_input') step.human_input = inp.checked;
        else {
          step[f] = inp.value;
          if (f === 'name') {
            document.querySelectorAll('[data-dep-label="' + i + '"]').forEach((span) => { span.textContent = inp.value || step.id; });
          }
          if (f === 'name' && inp.value.trim() && /^dl-step-\d+$/.test(step.id)) {
            const taken = new Set(inceptState().steps.filter((o) => o !== step).map((o) => o.id));
            const renamed = inceptSlug(inp.value, taken);
            if (renamed !== step.id) {
              for (const o of inceptState().steps) for (const d of o.deps) if (d.id === step.id) d.id = renamed;
              step.id = renamed;
              const tag = card.querySelector('h4 .mono');
              if (tag) tag.textContent = renamed;
            }
          }
        }
      };
      inp.addEventListener('input', write);
      inp.addEventListener('change', write);
    });
    card.querySelectorAll('[data-dep-of]').forEach((sel) => {
      sel.addEventListener('change', () => {
        const step = inceptState().steps[Number(sel.dataset.depOf)];
        const depStep = inceptState().steps[Number(sel.dataset.depIdx)];
        step.deps = step.deps.filter((d) => d.id !== depStep.id);
        if (sel.value) step.deps.push({ id: depStep.id, strength: sel.value });
      });
    });
  });
  swrap.querySelectorAll('[data-step-rm]').forEach((b) => {
    b.onclick = () => {
      const i = Number(b.dataset.stepRm);
      const st2 = inceptState();
      const removed = st2.steps.splice(i, 1)[0];
      // dependencies on the removed step die with it
      for (const s of st2.steps) s.deps = s.deps.filter((d) => d.id !== removed.id);
      inceptRenderStructure();
    };
  });
}

export function inceptAddStep() {
  const st = inceptState();
  const taken = new Set(st.steps.map((s) => s.id));
  st.steps.push({
    id: inceptSlug('step ' + (st.steps.length + 1), taken),
    name: '', acceptance: '', who: 'joint', where: '',
    tools: [], services: [], decisions: [], questions: [], deps: [],
    human_input: false, complexity: '', skills: [],
  });
  inceptRenderStructure();
  const cards = document.querySelectorAll('#i-steps .stepcard');
  const last = cards[cards.length - 1];
  if (last) { const inp = last.querySelector('[data-f=name]'); if (inp) inp.focus(); }
}

export function inceptStructureNext() {
  const st = inceptState();
  const msg = document.getElementById('i-structure-msg');
  if (!st.objective) { msg.textContent = 'The objective is required - it is what every agent brief is measured against.'; document.getElementById('i-objective').focus(); return; }
  if (!st.steps.length) { msg.textContent = 'Add at least one step - a plan with no steps supervises nothing.'; return; }
  const unnamed = st.steps.findIndex((s) => !s.name.trim());
  if (unnamed !== -1) { msg.textContent = 'Step ' + (unnamed + 1) + ' needs a name.'; return; }
  msg.textContent = '';
  inceptRenderMap();
  inceptGo(3);
}

export function inceptRenderMap() {
  const st = inceptState();
  const wrap = document.getElementById('i-map');
  const summary = document.getElementById('i-map-summary');
  if (!st.steps.length) { wrap.innerHTML = '<p class="msg">No steps yet - the map is empty.</p>'; summary.textContent = ''; return; }

  // Layer depth: 0 for independent steps, else one past the deepest hard
  // dependency. Soft deps order within a layer but never deepen the chain.
  // Deps only reference earlier steps, so acyclic by construction; the cap
  // is defensive against hand-edited state.
  const depth = new Map();
  st.steps.forEach((s, i) => {
    // deps only reference earlier steps, so their depths are already computed
    let best = 0;
    for (const dep of s.deps) {
      if (dep.strength !== 'hard') continue;
      const idx = st.steps.findIndex((x) => x.id === dep.id);
      if (idx !== -1) best = Math.max(best, (depth.get(idx) || 0) + 1);
    }
    depth.set(i, best);
  });
  const maxDepth = Math.max(0, ...depth.values());
  const layers = [];
  for (let d = 0; d <= maxDepth; d++) layers.push([]);
  st.steps.forEach((s, i) => layers[depth.get(i)].push({ s, i }));

  const hardCount = st.steps.reduce((n, s) => n + s.deps.filter((d) => d.strength === 'hard').length, 0);
  const softCount = st.steps.reduce((n, s) => n + s.deps.filter((d) => d.strength === 'soft').length, 0);
  const unproven = st.steps.filter((s) => !s.acceptance.trim()).length;
  summary.textContent = st.steps.length + ' step' + (st.steps.length === 1 ? '' : 's')
    + (hardCount ? ', ' + hardCount + ' hard dependenc' + (hardCount === 1 ? 'y' : 'ies') : '')
    + (softCount ? ', ' + softCount + ' soft' : '')
    + (maxDepth ? ', chain ' + (maxDepth + 1) + ' deep' : ', everything can start at once')
    + (unproven ? ' - ' + unproven + ' step' + (unproven === 1 ? '' : 's') + ' without proof of completion' : '');

  const layerNames = ['Can start immediately', 'Unlocked next', 'Deeper in the chain', 'Further down', 'Near the end'];
  wrap.innerHTML = layers.map((layer, d) => {
    if (!layer.length) return '';
    const label = d === 0 ? layerNames[0] : (layerNames[Math.min(d, layerNames.length - 1)] + (d > 1 ? ' (depth ' + d + ')' : ''));
    const cards = layer.map(({ s, i }) => {
      const reqs = s.deps.filter((x) => x.strength === 'hard').map((x) => {
        const dep = st.steps.find((y) => y.id === x.id);
        return esc((dep && dep.name) || x.id);
      });
      const prefs = s.deps.filter((x) => x.strength === 'soft').map((x) => {
        const dep = st.steps.find((y) => y.id === x.id);
        return esc((dep && dep.name) || x.id);
      });
      return '<div class="mapstep' + (s.acceptance.trim() ? '' : ' unproven') + '">'
        + '<b>' + esc(s.name || s.id) + '</b>'
        + '<span class="msg" style="display:block">' + (s.who === 'agent' ? 'agent' : s.who === 'human' ? 'you' : 'joint') + (s.acceptance.trim() ? ' - done when: ' + esc(s.acceptance) : ' - no proof of completion yet') + '</span>'
        + (reqs.length ? '<span class="depnote hard">requires: ' + reqs.join(', ') + '</span>' : '')
        + (prefs.length ? '<span class="depnote soft">prefers after: ' + prefs.join(', ') + '</span>' : '')
        + '</div>';
    }).join('');
    return '<div class="maplayer"><h3>' + label + '</h3><div class="maplane">' + cards + '</div></div>';
  }).join('');
}

export function inceptRenderPerimeter() {
  // Slice A4 replaces this with the permissions pane logic.
}

export function wireIncept() {
  document.querySelectorAll('[data-ipane]').forEach((b) => { b.onclick = () => inceptGo(Number(b.dataset.ipane)); });
  document.getElementById('i-browse').onclick = () => toggleBrowse('i-path');
  document.getElementById('i-scan').onclick = inceptScanFolder;
  document.getElementById('i-seed-next').onclick = inceptSeedNext;
  document.getElementById('i-quicklink').onclick = () => go('add');
  document.getElementById('i-add-step').onclick = inceptAddStep;
  document.getElementById('i-structure-next').onclick = inceptStructureNext;
  document.getElementById('i-map-back').onclick = () => { inceptRenderStructure(); inceptGo(2); };
  document.getElementById('i-map-next').onclick = () => { inceptRenderPerimeter(); inceptGo(4); };
  document.getElementById('i-add-constraint').onclick = () => { inceptState().constraints.push(''); inceptRenderStructure(); const inps = document.querySelectorAll('[data-con]'); if (inps.length) inps[inps.length - 1].focus(); };
}

export const INCEPT_CLIENT = [inceptState, inceptGo, inceptSeedCollect, inceptScanFolder, inceptSeedNext, inceptRenderStructure, inceptSlug, inceptListParse, inceptAddStep, inceptStructureNext, inceptRenderMap, inceptRenderPerimeter, wireIncept]
  .map(String).join('\n');
