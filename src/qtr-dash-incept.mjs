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
<div class="card flat"><h3>The project's home folder <span class="msg">- required before signing; a new path is created when you sign</span></h3>
<p class="msg">Every project needs a home on this computer - the folder its files, memory and signed records live in. Point at a folder that exists, or type a path that does not exist yet: it is created for you when you approve, one level inside a folder that does. If the folder already has documents, you can read them as evidence - Quittary reads only well-known document names (README, CHARTER, package.json and similar), never everything, and shows you what it found. Secret-shaped file names are excluded before reading.</p>
<div class="row" style="margin-top:0"><input id="i-path" autocomplete="off" placeholder="C:\\Projects\\my-project" style="flex:1;min-width:200px"><button type="button" class="btn small" id="i-browse">Browse…</button><button type="button" class="btn small dark" id="i-scan">Read this folder</button></div><div class="picker" id="pick-i-path" hidden><div class="pickbar"><button type="button" class="btn small pick-up">Up</button><span class="pickpath" role="status"></span></div><div class="pick-list"></div><div class="pickact"><button type="button" class="btn small gold pick-select">Use this folder</button><button type="button" class="link pick-cancel">Cancel</button></div></div>
<div id="i-evidence"></div></div>
<div class="row"><button type="button" class="btn gold" id="i-seed-next">Start building the structure</button><span id="i-seed-msg" class="msg" role="status"></span></div>
<p class="msg">Already have a project folder that just needs enrolling? <button type="button" class="link" id="i-quicklink">Use quick enroll instead</button>.</p>
</div></section>
<section class="ipane" id="ipane-2" hidden>
<div class="card"><h2>The structure of the work</h2>
<p class="lead">Every field here answers one question: <em>what machine behavior changes because you filled it?</em> If a field does not gate execution, feed verification or shape supervision, it is not in this form.</p>
<div class="card flat assistcard"><h3>Let an agent you already use draft this <span class="msg">- optional; you stay the editor</span></h3>
<p class="fieldhelp">You do not have to write this structure by hand. The instruction below carries your seed - and any folder evidence you read - to whatever agent you already use: a chatbot in your browser, a coding agent, a local model. Its answer lands in these same editable fields. The agent proposes; you shape; you sign.</p>
<div class="row"><button type="button" class="btn small dark" id="i-assist-copy">1. Copy the instruction for your agent</button><span class="msg" id="i-assist-copy-msg" role="status"></span></div>
<details class="assistdetail" id="i-assist-detail" hidden><summary>See the instruction itself</summary><textarea id="i-assist-message" rows="8" readonly tabindex="0" aria-label="The instruction and evidence for your agent"></textarea></details>
<label for="i-assist-reply">2. Paste the agent's answer here <span class="msg">- it is one JSON object; or open the file you saved it in</span></label>
<textarea id="i-assist-reply" rows="6" maxlength="70000" placeholder="Paste the reply here - it never leaves this computer until you approve the project"></textarea>
<div class="row"><button type="button" class="btn small" id="i-assist-filebtn">Open a saved file…</button><input type="file" id="i-assist-file" accept=".json,.txt,application/json" hidden><button type="button" class="btn gold" id="i-assist-load">3. Read the draft into the fields below</button><span id="i-assist-msg" class="msg" role="status"></span></div>
<p class="msg">The answer is bound to the exact seed it was written from - edit the seed afterwards and you copy the instruction again. A malformed or secret-shaped answer is refused, honestly, with the reason.</p>
</div>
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
<section class="ipane" id="ipane-4" hidden>
<div class="card"><h2>What agents may use</h2>
<p class="lead">This is the signed perimeter: the exact tools, folders and capabilities an agent may use on this project. Your approval signature attests to exactly this - pre-filled from your steps, editable before you sign.</p>
<label for="i-perm-dirs">Folders agents may touch <span class="msg">- comma-separated, absolute paths</span></label>
<p class="fieldhelp">Nothing outside these folders may be read or written by any agent, ever. The project's home folder is always included - add any further folders here, comma-separated or with Browse.</p>
<div class="row" style="margin-top:0"><input id="i-perm-dirs" autocomplete="off" placeholder="C:\\Projects\\my-project" style="flex:1;min-width:200px"><button type="button" class="btn small" id="i-perm-dirs-browse">Browse…</button></div><div class="picker" id="pick-i-perm-dirs" hidden><div class="pickbar"><button type="button" class="btn small pick-up">Up</button><span class="pickpath" role="status"></span></div><div class="pick-list"></div><div class="pickact"><button type="button" class="btn small gold pick-select">Add this folder</button><button type="button" class="link pick-cancel">Cancel</button></div></div>
<label for="i-perm-tools">Tools agents may run <span class="msg">- comma-separated program names</span></label>
<p class="fieldhelp">Pre-filled as the union of what your steps asked for. Removing one here does not remove it from the step - it means the step cannot run, which the supervisor will surface instead of silently failing.</p>
<input id="i-perm-tools" autocomplete="off" placeholder="node, ffmpeg">
<div class="permgate"><label class="checkrow"><input type="checkbox" id="i-perm-network"> <b>Network access</b></label>
<p class="fieldhelp">May agents reach the network at all? Any step naming a service needs this. Without it those steps wait for a human - honestly surfaced, never silently retried.</p>
<p class="msg warn" id="i-perm-network-note" hidden></p></div>
<div class="permgate"><label class="checkrow"><input type="checkbox" id="i-perm-paid"> <b>Paid services</b></label>
<p class="fieldhelp">May agents spend money (paid APIs, metered services)? Off means cost-incurring actions always wait for you.</p></div>
<label for="i-perm-never">Never include <span class="msg">- comma-separated file patterns agents may not read or carry</span></label>
<p class="fieldhelp">Secret-shaped files are excluded from bundles and disclosures even when they sit inside an allowed folder.</p>
<input id="i-perm-never" autocomplete="off">
<label for="i-perm-policy">Run policy <span class="msg">- how steps may execute after approval</span></label>
<p class="fieldhelp"><b>barrier</b>: every step waits for your go. <b>auto</b>: eligible steps run when unblocked. <b>auto-skip</b>: may skip steps blocked on decisions or reviews - never the hard barriers (checkout, sign-in, quarantine). Steps missing requirements stay human-gated in every mode.</p>
<select id="i-perm-policy"><option value="barrier" selected>barrier - I approve each step</option><option value="auto">auto - run eligible steps when unblocked</option><option value="auto-skip">auto-skip - run and skip decision/review blockers</option></select>
<div class="row"><button type="button" class="btn small" id="i-perm-back">Back to the map</button><button type="button" class="btn gold" id="i-perm-next">Review and approve</button></div>
</div></section>
<section class="ipane" id="ipane-5" hidden>
<div class="card"><h2>Review and approve</h2>
<p class="lead">This is the signing act. Approving mints the project's birth certificate in one governed pass: the continuity record agents resume from, the manager brief, and the signed scope manifest that bounds everything agents may do. Until you approve, none of this exists.</p>
<div id="i-review"></div>
<div class="form-grid"><div><label for="i-proj-name">Project name</label><input id="i-proj-name" maxlength="100" autocomplete="off"></div>
<div><label for="i-proj-id">Project ID <span class="msg">- lowercase letters, numbers, hyphens</span></label><input id="i-proj-id" pattern="[a-z0-9][a-z0-9\-]{1,60}" autocomplete="off"></div></div>
<p class="msg" id="i-approval-folder"></p>
<div id="i-approval-folderbox"><label for="i-afpath">Project home folder <span class="msg">- existing, or a new path created when you sign</span></label>
<div class="row" style="margin-top:0"><input id="i-afpath" autocomplete="off" placeholder="C:\\Projects\\my-project" style="flex:1;min-width:200px"><button type="button" class="btn small" id="i-afbrowse">Browse…</button></div><div class="picker" id="pick-i-afpath" hidden><div class="pickbar"><button type="button" class="btn small pick-up">Up</button><span class="pickpath" role="status"></span></div><div class="pick-list"></div><div class="pickact"><button type="button" class="btn small gold pick-select">Use this folder</button><button type="button" class="link pick-cancel">Cancel</button></div></div></div>
<div class="row"><button type="button" class="btn small" id="i-approval-back">Back to permissions</button><button type="button" class="btn gold" id="i-approve">Approve and mint the project</button><span id="i-approval-msg" class="msg bad" role="alert"></span></div>
</div></section>`;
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
    + '<p class="msg">Nothing is filled in yet - reading never writes. This evidence travels with the instruction you can copy on the next pane, so an agent you already use can draft the structure from it. You stay the editor either way.</p>'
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
  const st = inceptState();
  const perm = st.perimeter;
  // prefill only while untouched - user edits win over re-derivation
  if (!perm.touched) {
    perm.allowed_dirs = st.seed.folder ? [st.seed.folder] : [];
    const tools = new Set();
    for (const s of st.steps) for (const t of s.tools) tools.add(t);
    perm.allowed_tools = [...tools];
    perm.network = st.steps.some((s) => s.services.length);
    perm.never_include = ['*.pem', '*.key', '.env*', 'secrets.*', '*credential*'];
    perm.run_policy = 'barrier';
  }
  // The project home is inside the perimeter no matter what - it is the
  // canonical root every agent brief is measured against. Keep it visible and
  // first even when the folder was connected after an earlier pass through
  // this pane, so the list never pretends the home is out of scope.
  if (st.seed.folder) {
    const home = st.seed.folder.toLowerCase();
    perm.allowed_dirs = [st.seed.folder, ...perm.allowed_dirs.filter((d) => d.toLowerCase() !== home)];
  }
  document.getElementById('i-perm-dirs').value = perm.allowed_dirs.join(', ');
  document.getElementById('i-perm-tools').value = perm.allowed_tools.join(', ');
  document.getElementById('i-perm-network').checked = perm.network;
  document.getElementById('i-perm-paid').checked = perm.paid;
  document.getElementById('i-perm-never').value = perm.never_include.join(', ');
  document.getElementById('i-perm-policy').value = perm.run_policy;
  inceptPermNetworkNote();
}

export function inceptPermNetworkNote() {
  const st = inceptState();
  const on = document.getElementById('i-perm-network').checked;
  const note = document.getElementById('i-perm-network-note');
  const services = [...new Set(st.steps.flatMap((s) => s.services))];
  if (!on && services.length) {
    note.hidden = false;
    note.textContent = 'Steps name services (' + services.join(', ') + ') but network is off - those steps will wait for a human.';
  } else note.hidden = true;
}

export function inceptPermCollect() {
  const perm = inceptState().perimeter;
  perm.touched = true;
  perm.allowed_dirs = inceptListParse(document.getElementById('i-perm-dirs').value);
  perm.allowed_tools = inceptListParse(document.getElementById('i-perm-tools').value);
  perm.network = document.getElementById('i-perm-network').checked;
  perm.paid = document.getElementById('i-perm-paid').checked;
  perm.never_include = inceptListParse(document.getElementById('i-perm-never').value);
  perm.run_policy = document.getElementById('i-perm-policy').value;
  return perm;
}

export function inceptRenderApproval() {
  const st = inceptState();
  const perm = st.perimeter;
  const review = document.getElementById('i-review');
  const steps = st.steps.map((s, i) => {
    const deps = s.deps.map((d) => {
      const dep = st.steps.find((x) => x.id === d.id);
      return esc((dep && dep.name) || d.id) + ' (' + d.strength + ')';
    });
    return '<div class="item"><span class="grow"><b>' + (i + 1) + '. ' + esc(s.name) + '</b>'
      + '<span class="msg" style="display:block">done when: ' + (esc(s.acceptance) || '<em>not set - cannot be machine-closed</em>')
      + ' · ' + esc(s.who)
      + (s.tools.length ? ' · tools: ' + esc(s.tools.join(', ')) : '')
      + (s.services.length ? ' · services: ' + esc(s.services.join(', ')) : '')
      + (deps.length ? ' · depends on: ' + deps.join(', ') : '')
      + (s.human_input ? ' · waits for a human' : '')
      + '</span></span></div>';
  }).join('');
  review.innerHTML = '<div class="card flat"><h3>Objective</h3><p>' + esc(st.objective) + '</p>'
    + (st.constraints.filter((x) => x.trim()).length ? '<h3>Constraints</h3><ul>' + st.constraints.filter((x) => x.trim()).map((x) => '<li>' + esc(x) + '</li>').join('') + '</ul>' : '')
    + '<h3>' + st.steps.length + ' step' + (st.steps.length === 1 ? '' : 's') + '</h3>' + steps
    + '<h3>Signed perimeter</h3><p class="msg">folders: ' + (esc(perm.allowed_dirs.join(', ')) || '<em>none - agents touch nothing</em>')
    + '<br>tools: ' + (esc(perm.allowed_tools.join(', ')) || '<em>none</em>')
    + '<br>network: ' + (perm.network ? 'allowed' : 'not allowed') + ' · paid services: ' + (perm.paid ? 'allowed' : 'not allowed')
    + '<br>never include: ' + esc(perm.never_include.join(', '))
    + '<br>run policy: ' + esc(perm.run_policy) + '</p></div>';
  document.getElementById('i-approval-folder').textContent = st.seed.folder
    ? 'Project folder: ' + st.seed.folder
    : 'No project folder yet - every project needs a home before it can be signed. Type a path below or browse for one; a path that does not exist is created when you sign.';
  const afpath = document.getElementById('i-afpath');
  if (st.seed.folder && afpath.value !== st.seed.folder) afpath.value = st.seed.folder;
  if (!afpath.wired) {
    afpath.wired = true;
    afpath.addEventListener('input', () => { inceptState().seed.folder = afpath.value.trim(); });
  }
  // identity prefill
  if (!st.project_id) {
    const base = st.name || (st.seed.folder ? st.seed.folder.split(/[\\/]/).filter(Boolean).pop() : '') || st.objective;
    st.project_id = slugFrom(base) || 'new-project';
  }
  if (!st.name) st.name = st.seed.folder ? st.seed.folder.split(/[\\/]/).filter(Boolean).pop() : '';
  document.getElementById('i-proj-id').value = st.project_id;
  document.getElementById('i-proj-name').value = st.name;
}

export function inceptPayload() {
  const st = inceptState();
  return {
    project_id: document.getElementById('i-proj-id').value.trim(),
    name: document.getElementById('i-proj-name').value.trim(),
    canonical_root: st.seed.folder,
    objective: st.objective,
    constraints: st.constraints.filter((x) => x.trim()),
    deliverables: st.steps.map((s) => ({
      id: s.id, name: s.name.trim(), acceptance: s.acceptance,
      who: s.who, where: s.where,
      requires: {
        human_input: s.human_input === true,
        tools: s.tools, services: s.services, decisions: s.decisions,
        questions: s.questions,
        depends_on: s.deps,
      },
    })),
    run_policy: { mode: st.perimeter.run_policy, skip: [] },
    perimeter: {
      allowed_tools: st.perimeter.allowed_tools,
      network: st.perimeter.network,
      paid: st.perimeter.paid,
      never_include: st.perimeter.never_include,
      extra_dirs: st.perimeter.allowed_dirs.filter((d) => d !== st.seed.folder),
    },
  };
}

export async function inceptApprove() {
  const msg = document.getElementById('i-approval-msg');
  msg.textContent = '';
  const st = inceptState();
  // The approval pane carries its own folder input - collect it now so a
  // folder chosen here counts without a trip back to the seed pane.
  const afpath = document.getElementById('i-afpath');
  if (afpath && afpath.value.trim()) st.seed.folder = afpath.value.trim();
  if (!st.seed.folder) { msg.textContent = 'Give the project a home first - type a path or browse in the folder field just above. A new path is created when you sign.'; afpath.focus(); return; }
  const id = document.getElementById('i-proj-id').value.trim();
  if (!/^[a-z0-9][a-z0-9-]{1,60}$/.test(id)) { msg.textContent = 'The project id must be lowercase letters, numbers and hyphens.'; return; }
  const btn = document.getElementById('i-approve');
  btn.disabled = true;
  msg.textContent = '';
  const r = await api('/api/admin/incept', inceptPayload());
  btn.disabled = false;
  if (!r.project_id) { msg.textContent = r.error || 'Inception failed.'; return; }
  // birth complete: clear the draft so a second inception starts clean
  delete window.INCEPT;
  await load(true);
  openProject(r.project_id);
}

// ------------------------------------------------------ the agent bridge ---

export async function inceptAssistCopy() {
  const msg = document.getElementById('i-assist-copy-msg');
  msg.textContent = 'Building…';
  const seed = inceptSeedCollect();
  if (!seed.idea && !seed.pasted && !seed.folder) {
    msg.textContent = 'Go back and give a seed first - the instruction is written from it.';
    return;
  }
  const r = await api('/api/admin/incept-assist', {
    action: 'instruct', idea: seed.idea, pasted: seed.pasted, path: seed.folder || undefined,
  });
  if (r.error) { msg.textContent = r.error; return; }
  const st = inceptState();
  st.assist = { fingerprint: r.fingerprint, message: r.message };
  const detail = document.getElementById('i-assist-detail');
  detail.hidden = false;
  document.getElementById('i-assist-message').value = r.message;
  try {
    await navigator.clipboard.writeText(r.message);
    msg.textContent = 'Copied. Paste it into your agent - the whole instruction travels as one block.';
  } catch {
    msg.textContent = 'Clipboard was blocked - open "See the instruction itself", select all and copy by hand.';
  }
}

export function inceptAssistFileOpen() {
  document.getElementById('i-assist-file').click();
}

export async function inceptAssistFileRead(file) {
  const msg = document.getElementById('i-assist-msg');
  if (!file) return;
  if (file.size > 100 * 1024) { msg.textContent = 'That file is larger than a reply can be - replies are at most 64 KiB.'; return; }
  const text = await file.text();
  document.getElementById('i-assist-reply').value = text;
  msg.textContent = 'File read - nothing has been sent anywhere yet.';
}

export async function inceptAssistLoad() {
  const msg = document.getElementById('i-assist-msg');
  const btn = document.getElementById('i-assist-load');
  const reply = document.getElementById('i-assist-reply').value.trim();
  if (!reply) { msg.textContent = 'Paste the reply or open a file first.'; return; }
  const st = inceptState();
  if (!st.assist || !st.assist.fingerprint) {
    msg.textContent = 'Copy the instruction first - the answer is checked against the exact seed it was written from.';
    return;
  }
  // Two-click protection: a loaded draft replaces the objective, constraints
  // and every step. Never silently destroy typing.
  const hasContent = st.objective.trim() || st.constraints.some((x) => x.trim())
    || st.steps.some((s) => s.name.trim() || s.acceptance.trim());
  if (hasContent && btn.dataset.armed !== '1') {
    btn.dataset.armed = '1';
    btn.textContent = 'Replace what is below with the draft?';
    msg.textContent = 'Click the button again within 8 seconds to confirm - or keep editing and nothing is lost.';
    setTimeout(() => { btn.dataset.armed = ''; btn.textContent = '3. Read the draft into the fields below'; }, 8000);
    return;
  }
  btn.dataset.armed = '';
  btn.textContent = '3. Read the draft into the fields below';
  const seed = inceptSeedCollect();
  msg.textContent = 'Reading…';
  const r = await api('/api/admin/incept-assist', {
    action: 'parse', idea: seed.idea, pasted: seed.pasted, path: seed.folder || undefined,
    fingerprint: st.assist.fingerprint, reply,
  });
  if (r.error) { msg.textContent = r.error; return; }
  const d = r.draft;
  st.objective = d.objective;
  st.constraints = d.constraints.slice();
  st.questions = d.questions.slice();
  st.steps = d.deliverables.map((x) => ({
    id: x.id,
    name: x.name,
    acceptance: x.acceptance,
    who: x.who,
    where: x.where,
    tools: x.requires.tools.slice(),
    services: (x.requires.services || []).slice(),
    decisions: x.requires.decisions.slice(),
    questions: (x.requires.questions || []).slice(),
    deps: x.requires.depends_on.map((dep) => ({ id: dep.id, strength: dep.strength })),
    human_input: x.requires.human_input === true,
    complexity: x.requires.complexity || '',
    skills: (x.requires.skills || []).slice(),
  }));
  msg.textContent = 'The draft is in the fields below - ' + st.steps.length + ' steps. Edit anything; nothing is approved until you sign.';
  inceptRenderStructure();
  document.getElementById('i-objective').scrollIntoView({ block: 'start', behavior: 'smooth' });
}

export function wireIncept() {
  document.querySelectorAll('[data-ipane]').forEach((b) => { b.onclick = () => inceptGo(Number(b.dataset.ipane)); });
  document.getElementById('i-browse').onclick = () => toggleBrowse('i-path');
  document.getElementById('i-scan').onclick = inceptScanFolder;
  document.getElementById('i-seed-next').onclick = inceptSeedNext;
  document.getElementById('i-quicklink').onclick = () => go('add');
  document.getElementById('i-assist-copy').onclick = inceptAssistCopy;
  document.getElementById('i-assist-filebtn').onclick = inceptAssistFileOpen;
  document.getElementById('i-assist-file').addEventListener('change', (e) => inceptAssistFileRead(e.target.files[0]));
  document.getElementById('i-assist-load').onclick = inceptAssistLoad;
  document.getElementById('i-add-step').onclick = inceptAddStep;
  document.getElementById('i-structure-next').onclick = inceptStructureNext;
  document.getElementById('i-map-back').onclick = () => { inceptRenderStructure(); inceptGo(2); };
  document.getElementById('i-map-next').onclick = () => { inceptRenderPerimeter(); inceptGo(4); };
  document.getElementById('i-perm-dirs-browse').onclick = () => toggleBrowse('i-perm-dirs', true);
  document.getElementById('i-perm-back').onclick = () => { inceptRenderMap(); inceptGo(3); };
  document.getElementById('i-perm-network').addEventListener('change', inceptPermNetworkNote);
  document.getElementById('i-perm-next').onclick = () => { inceptPermCollect(); inceptRenderApproval(); inceptGo(5); };
  document.getElementById('i-approval-back').onclick = () => { inceptRenderPerimeter(); inceptGo(4); };
  document.getElementById('i-afbrowse').onclick = () => toggleBrowse('i-afpath');
  document.getElementById('i-approve').onclick = inceptApprove;
  document.getElementById('i-add-constraint').onclick = () => { inceptState().constraints.push(''); inceptRenderStructure(); const inps = document.querySelectorAll('[data-con]'); if (inps.length) inps[inps.length - 1].focus(); };
}

export const INCEPT_CLIENT = [inceptState, inceptGo, inceptSeedCollect, inceptScanFolder, inceptSeedNext, inceptRenderStructure, inceptSlug, inceptListParse, inceptAddStep, inceptStructureNext, inceptRenderMap, inceptRenderPerimeter, inceptPermNetworkNote, inceptPermCollect, inceptRenderApproval, inceptPayload, inceptApprove, inceptAssistCopy, inceptAssistFileOpen, inceptAssistFileRead, inceptAssistLoad, wireIncept]
  .map(String).join('\n');
