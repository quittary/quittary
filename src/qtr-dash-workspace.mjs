// qtr-dash-workspace.mjs - the dashboard shell, sign-in, home, projects,
// travelers, activity and add-project pages. The markup is built here; the
// browser functions are inlined by qtr-serve.mjs from their own source, so
// they use page globals (ICONS, ART, TOK, STATUS, PAGE, NAVSEQ, KEPT).
/* global stopFileCheck, wireIntake, ICONS, ART, TOK, STATUS, PAGE, NAVSEQ, KEPT, LOADSEQ, LOADING, FORCE, SHOWN, RETURN, openProject, actionLabel, renderManage, renderQueues, renderSecurity, wireSecurity, clearSecurity */
/* eslint-disable no-global-assign */

import { readFileSync } from 'node:fs';
import { intakePanel } from './qtr-dash-intake.mjs';
import { inceptView } from './qtr-dash-incept.mjs';
import { SECURITY_HTML } from './qtr-dash-security.mjs';

const icon = (paths) => `<svg class="icon" aria-hidden="true" viewBox="0 0 24 24">${paths}</svg>`;
export const ICONS = {
  plug: icon('<circle cx="7" cy="7" r="3"/><circle cx="17" cy="17" r="3"/><path d="M9.5 9.5l5 5"/>'),
  home: icon('<path d="M4 11l8-7 8 7"/><path d="M6 10v10h12V10"/><path d="M10 20v-6h4v6"/>'),
  folder: icon('<path d="M3 7a2 2 0 012-2h4l2 2h8a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2z"/>'),
  ticket: icon('<path d="M4 7h16v3a2 2 0 000 4v3H4v-3a2 2 0 000-4z"/><path d="M14 7v10" stroke-dasharray="2 2"/>'),
  clock: icon('<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>'),
  chart: icon('<path d="M4 20h16"/><path d="M7 16v-5m5 5V6m5 10v-8"/>'),
  people: icon('<circle cx="9" cy="8" r="3.2"/><path d="M3.5 19c.6-3.3 2.6-5 5.5-5s4.900 1.700 5.500 5"/><path d="M15.5 5.3a3 3 0 010 5.6M17 14.3c2 .6 3.1 2.200 3.500 4.700"/>'),
  box: icon('<path d="M4 8l8-4 8 4v8l-8 4-8-4z"/><path d="M4 8l8 4 8-4M12 12v8"/>'),
  settings: icon('<path d="M4 7h10m4 0h2M4 17h4m4 0h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/>'),
  upload: icon('<path d="M12 15V4m0 0L8 8m4-4l4 4"/><path d="M5 14v5h14v-5"/>'),
  plus: icon('<path d="M12 5v14M5 12h14"/>'),
  arrow: icon('<path d="M5 12h14m-5-5l5 5-5 5"/>'),
  chevron: icon('<path d="M10 7l5 5-5 5"/>'),
  menu: icon('<path d="M4 7h16M4 12h16M4 17h16"/>'),
  out: icon('<path d="M10 5H5v14h5M15 8l4 4-4 4m4-4H9"/>'),
};

// The circular golden-hour badge - the canonical small-format brand face,
// byte-identical to the site favicon and the desktop icon artwork.
const BRANDMARK = '<img class="brandmark" alt="" width="28" height="28" src="data:image/png;base64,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">';
const LOGO = '<svg aria-hidden="true" viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round"><path d="M6 3h11l6 6v13H6z"/><path d="M17 3v6h6"/><circle cx="13.5" cy="15.5" r="4"/><path d="M16 18l5 6"/></svg>';

// The golden-hour field-guide landscape - the public brand identity
// (brand/quittary-cover.svg) carried into the dashboard. No embedded text:
// the wordmark beside it is the dashboards own. Derived, not copied, so
// the cover can evolve independently.
export const LANDSCAPE = "<svg class=\"landscape\" aria-hidden=\"true\" viewBox=\"0 0 1200 400\" preserveAspectRatio=\"xMidYMid slice\"><defs>\n    <linearGradient id=\"lq-sky\" x1=\"0\" y1=\"0\" x2=\"0\" y2=\"1\">\n      <stop stop-color=\"#f6c56d\"/><stop offset=\".46\" stop-color=\"#ffe6ad\"/><stop offset=\"1\" stop-color=\"#fff3d2\"/>\n    </linearGradient>\n    <linearGradient id=\"lq-road\" x1=\"0\" y1=\"0\" x2=\"0\" y2=\"1\">\n      <stop stop-color=\"#ffe6a1\"/><stop offset=\"1\" stop-color=\"#f4b33e\"/>\n    </linearGradient>\n    <path id=\"lq-fir\" d=\"M-3 0V-17H-32L-16-43H-26L-12-66H-20L0-106L20-66H12L26-43H16L32-17H3V0Z\"/>\n    <g id=\"lq-grove\"><use href=\"#lq-fir\" transform=\"translate(0 2) scale(.48)\"/><use href=\"#lq-fir\" transform=\"translate(20 0) scale(.82)\"/><use href=\"#lq-fir\" transform=\"translate(45 6) scale(.55)\"/><use href=\"#lq-fir\" transform=\"translate(66 0) scale(1.09)\"/><use href=\"#lq-fir\" transform=\"translate(94 0) scale(.7)\"/><use href=\"#lq-fir\" transform=\"translate(115 4) scale(.4)\"/></g>\n    <path id=\"lq-bird\" d=\"M-14-5Q-5-6 0 2Q5-5 14-4Q4-2 0 7Q-6-3-14-5Z\"/>\n  </defs>\n  <rect width=\"1200\" height=\"400\" fill=\"url(#lq-sky)\"/><g class=\"lq-stars\" fill=\"#eef4ff\"><circle cx=\"88\" cy=\"42\" r=\"1.6\"/><circle cx=\"180\" cy=\"88\" r=\"1.2\"/><circle cx=\"255\" cy=\"30\" r=\"1.9\"/><circle cx=\"340\" cy=\"66\" r=\"1.3\"/><circle cx=\"430\" cy=\"38\" r=\"1.5\"/><circle cx=\"520\" cy=\"82\" r=\"1.1\"/><circle cx=\"600\" cy=\"28\" r=\"1.7\"/><circle cx=\"690\" cy=\"60\" r=\"1.2\"/><circle cx=\"770\" cy=\"36\" r=\"1.5\"/><circle cx=\"850\" cy=\"70\" r=\"1.1\"/><circle cx=\"1030\" cy=\"40\" r=\"1.6\"/><circle cx=\"1110\" cy=\"86\" r=\"1.2\"/><circle cx=\"1156\" cy=\"30\" r=\"1.8\"/><circle cx=\"40\" cy=\"110\" r=\"1.2\"/><circle cx=\"480\" cy=\"110\" r=\"1\"/><circle cx=\"740\" cy=\"104\" r=\"1.2\"/></g>\n  <circle class=\"lq-sunhalo\" cx=\"930\" cy=\"137\" r=\"92\" fill=\"#ffdb87\"/><circle class=\"lq-suncore\" cx=\"930\" cy=\"137\" r=\"76\" fill=\"#f49a2a\"/><g class=\"lq-craters\" fill=\"#c3cedd\"><circle cx=\"908\" cy=\"118\" r=\"11\"/><circle cx=\"948\" cy=\"151\" r=\"8\"/><circle cx=\"927\" cy=\"160\" r=\"5\"/><circle cx=\"952\" cy=\"112\" r=\"6\"/></g>\n  <g class=\"lq-clouds\" fill=\"#fff4d5\">\n    <path d=\"M0 73H71Q102 49 134 70Q144 43 191 54Q214 24 257 54Q283 53 300 72H350Q372 73 376 79H0Z\"/>\n    <path d=\"M0 107H188Q214 91 234 101Q256 82 282 102H319L337 108H0ZM1025 69H1058Q1073 46 1104 54Q1128 24 1172 54H1200V71H1025Z\"/>\n    <path d=\"M954 123Q985 121 1001 113Q1026 105 1046 116Q1080 93 1116 111H1200V125H954Z\"/>\n  </g>\n  <g class=\"lq-birds\" fill=\"#265247\"><use href=\"#lq-bird\" transform=\"translate(331 113) rotate(-13) scale(.9)\"/><use href=\"#lq-bird\" transform=\"translate(370 94) rotate(-6) scale(.65)\"/><use href=\"#lq-bird\" transform=\"translate(377 128) rotate(8) scale(.5)\"/></g>\n  <path class=\"lq-m1\" fill=\"#b5c2a2\" d=\"M0 166L89 117 176 193 258 150 336 217 402 199 500 229 553 209 640 235 730 204 760 214 807 197 841 206 912 149 991 197 1140 116 1200 143V400H0Z\"/>\n  <path class=\"lq-m2\" fill=\"#739989\" d=\"M0 183L100 147 138 166 229 94 356 207 412 191 482 246 570 225 662 263 791 198 832 218 893 184 946 203 1050 98 1200 242V400H0Z\"/>\n  <path class=\"lq-snow\" fill=\"#fff3d0\" d=\"M163 146L229 94 297 155 248 130 228 150 213 131ZM979 170L1050 98 1120 165 1073 141 1058 155 1033 132Z\"/>\n  <path class=\"lq-m3\" fill=\"#487767\" d=\"M0 106L122 198 162 178 289 238 341 210 475 260 522 246 652 279 781 217 843 235 942 191 1003 217 1126 148 1200 192V400H0Z\"/>\n  <path class=\"lq-m4\" fill=\"#2e604e\" d=\"M0 207Q108 166 255 240T581 276Q681 248 810 270T1088 211L1200 170V400H0Z\"/>\n  <g class=\"lq-m4\" fill=\"#2e604e\"><use href=\"#lq-grove\" transform=\"translate(38 221) scale(.67)\"/><use href=\"#lq-grove\" transform=\"translate(1017 263) scale(.52)\"/><use href=\"#lq-grove\" transform=\"translate(859 283) scale(.33)\"/></g>\n  <path class=\"lq-m5\" fill=\"#1f4c3e\" d=\"M0 244Q122 202 321 281Q451 328 639 271Q737 240 900 289L1200 195V400H0Z\"/>\n  <g class=\"lq-m5\" fill=\"#1f4c3e\"><use href=\"#lq-grove\" transform=\"translate(105 267) scale(.65)\"/><use href=\"#lq-grove\" transform=\"translate(241 294) scale(.49)\"/><use href=\"#lq-grove\" transform=\"translate(346 306) scale(.29)\"/><use href=\"#lq-grove\" transform=\"translate(967 290) scale(.78)\"/></g>\n  <path class=\"lq-m6\" fill=\"#13382f\" d=\"M0 230Q129 253 288 320T676 321Q812 270 966 285T1200 251V400H0Z\"/>\n  <g class=\"lq-m6\" fill=\"#13382f\"><use href=\"#lq-grove\" transform=\"translate(-32 274) scale(1.65)\"/><use href=\"#lq-grove\" transform=\"translate(113 305) scale(.96)\"/><use href=\"#lq-grove\" transform=\"translate(248 349) scale(.66)\"/><use href=\"#lq-grove\" transform=\"translate(894 302) scale(.58)\"/><use href=\"#lq-grove\" transform=\"translate(996 316) scale(1.17)\"/><use href=\"#lq-grove\" transform=\"translate(1065 311) scale(1.84)\"/></g>\n  <path fill=\"url(#lq-road)\" d=\"M643 259C727 260 737 273 628 284C483 298 511 307 661 326C824 347 826 370 747 400H471C666 367 754 362 603 339C454 316 422 295 613 282C709 275 715 265 643 259Z\"/></svg>";

export const ART = '<svg class="art" aria-hidden="true" viewBox="0 0 264 224" fill="none" stroke-linejoin="round" stroke-linecap="round">'
  + '<defs><pattern id="qDots" width="12" height="12" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r=".8" fill="#eac581" opacity=".25"/></pattern></defs>'
  + '<rect width="264" height="224" fill="url(#qDots)" stroke="none"/>'
  + '<g stroke="#cfa55e"><path d="M30 82v62m98 0v60m104-126v63M132 23v66" stroke-dasharray="3 5" opacity=".6"/>'
  + '<path d="M30 144l102-58 100 55-104 61Z" fill="#343c33"/><path d="M30 113l102-58 100 55-104 61Z" fill="#414638"/>'
  + '<path d="M30 82l102-58 100 55-104 61Z" fill="#544f38" stroke="#f5d48a"/></g>'
  + '<g transform="matrix(.88 -.5 .86 .49 50 82)" stroke="#f5d48a" stroke-width="2"><path d="M8 10H55M8 29l4 4 8-10m10 5h56M8 49l4 4 8-10m10 5h40M8 69h10m12 0h48"/></g>'
  + '<g stroke="#f1be56" stroke-width="3"><path d="M30 92V82l9-5M123 29l9-5 9 5M232 89V79l-9-5"/></g></svg>';

const navButton = ([page, label, glyph]) => `<button type="button" class="navbtn" data-page="${page}">${ICONS[glyph]}<span>${label}</span></button>`;
const head = (eyebrow, title, actions = '') => `<header class="pagehead"><div><p class="eyebrow">${eyebrow}</p><h1 class="page-title" tabindex="-1">${title}</h1></div>${actions}</header>`;
const view = (id, body) => `<section id="view-${id}" class="view" hidden>${body}</section>`;
const fold = (id, title) => `<details class="card"><summary>${title}</summary><div id="${id}"></div></details>`;

export const SIGNIN_HTML = `<div id="signin" class="signin" hidden><main class="signin-box">
<div class="signin-art">${LANDSCAPE}<div class="brand"><a class="wordmark" href="https://quittary.com" target="_blank" rel="noreferrer">Quittary</a></div></div>
<form id="loginform">
<h1>Sign in</h1>
<label for="lu">Username</label><input id="lu" name="username" autocomplete="username" required>
<label for="lp">Password</label><input id="lp" name="password" type="password" autocomplete="current-password" required>
<label for="lf">Authentication code <span class="msg">(only if two-factor is on)</span></label><input id="lf" name="otp" autocomplete="one-time-code">
<button type="submit" class="btn gold">Sign in</button>
<p id="lmsg" class="msg bad" role="alert"></p>
<p id="loginstatus" class="msg" role="status"></p>
<details class="signin-help"><summary>Trouble signing in?</summary><p>This address is Quittary's permanent home - it never changes again. If your browser saved your sign-in at the old numeric address, it will not offer it here: browsers keep passwords per exact address. Type it once more and save it for this address.</p><p>Lost the password entirely? The workspace owner can reset it from the Quittary terminal - type <b>recover</b> there and press Enter.</p></details>
<button type="button" class="btn" id="forgot" hidden>Forgot password?</button>
<p class="msg signin-register">No account yet? <button type="button" class="link" id="showregister">Create one</button> - the workspace owner approves new accounts.</p>
</form>
<form id="registerform" hidden autocomplete="off">
<h1>Create an account</h1>
<p class="msg">This is someone&rsquo;s workspace: they approve new accounts by hand. You can sign in as soon as they do - nothing here grants access on its own.</p>
<label for="ru">Username <span class="msg">- lowercase letters, numbers, hyphens</span></label><input id="ru" name="username" autocomplete="username" required pattern="[a-z0-9][a-z0-9\-]*" maxlength="64">
<label for="rp">Password <span class="msg">- at least 8 characters</span></label><input id="rp" name="new-password" type="password" autocomplete="new-password" minlength="8" maxlength="256" required>
<label for="rc">Confirm password</label><input id="rc" type="password" autocomplete="new-password" minlength="8" maxlength="256" required>
<button type="submit" class="btn gold">Request access</button>
<p id="regmsg" class="msg" role="status"></p>
<button type="button" class="link" id="cancelregister">Back to sign in</button>
</form>
<div class="feedback-invite">
<p><b>New here?</b> How was your first experience with Quittary? <b>Returning?</b> What brought you back?</p>
<button type="button" class="link" data-feedback aria-haspopup="dialog">Share feedback</button>
</div>
<form id="ownerreset" hidden autocomplete="off">
<h1>Reset owner password</h1>
<p class="msg">Switch to the Quittary Dashboard terminal for this page. Type <b>recover</b> and press Enter. Paste the code below within five minutes. You can request another code if you need more time. Never share it.</p>
<label for="rcode">One-time reset code</label><input id="rcode" type="password" required autocomplete="off" maxlength="64">
<label for="rpass">New password</label><input id="rpass" type="password" aria-describedby="resethelp" autocomplete="new-password" minlength="8" maxlength="256" required>
<label for="rconfirm">Confirm new password</label><input id="rconfirm" type="password" autocomplete="new-password" minlength="8" maxlength="256" required>
<p id="resethelp" class="msg">Use at least 8 characters. This signs the owner out on all devices. Two-factor authentication stays on if enabled.</p>
<p id="rmsg" class="msg bad" role="alert"></p>
<button type="submit" class="btn gold">Reset password</button>
<button type="button" class="btn" id="cancelreset">Back to sign in</button>
</form>
<form id="setupbox" hidden><h1 style="margin-top:12px">Set up this folder</h1>
<p class="lead">No administrator exists yet. Run <code>qtr init</code> in this workspace from an interactive terminal and complete the administrator prompts, then reload. If you used the installer, restart it.</p></form>
</main></div>
<dialog id="feedback" class="feedback-box" aria-labelledby="feedback-title" aria-describedby="feedback-intro" data-nodirty>
<p class="eyebrow">Quittary &middot; Optional</p>
<h2 id="feedback-title">How did it go?</h2>
<p id="feedback-intro">What worked, what got in your way, or what brought you back? If a Traveler helped, we&rsquo;d love to hear how.</p>
<label for="feedback-note">Your comment (up to 500 characters)</label>
<textarea id="feedback-note" rows="5" maxlength="500" autofocus autocomplete="off" spellcheck="false" aria-describedby="feedback-privacy"></textarea>
<p class="msg" id="feedback-privacy">Leave out passwords, codes and private project details. Quittary doesn&rsquo;t save this comment. Closing this box clears it.</p>
<p>Send feedback to <b>support@quittary.dev</b>. We&rsquo;ll see your email address if you send it. We won&rsquo;t publish your story without permission.</p>
<div class="row">
<button type="button" class="btn gold" id="feedback-copy">Copy comment</button>
<button type="button" class="btn" id="feedback-draft">Draft in default mail app</button>
</div>
<p class="msg" id="feedback-status" role="status"></p>
<p class="msg" id="feedback-webmail">Using webmail? Copy your comment, then paste it into a new draft. These buttons open a new tab with only the address and subject filled in.</p>
<div class="row">
<button type="button" class="btn" id="feedback-gmail" aria-describedby="feedback-webmail">Gmail <span aria-hidden="true">&nearr;</span></button>
<button type="button" class="btn" id="feedback-outlook" aria-describedby="feedback-webmail">Outlook.com <span aria-hidden="true">&nearr;</span></button>
<button type="button" class="link" id="feedback-close">Close and clear</button>
</div>
</dialog>`;

const appVersion = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')).version;
export const SHELL_HTML = `<div id="shell" class="shell" hidden>
<a class="skip" href="#main">Skip to content</a>
<aside class="rail" id="rail">
<div class="brand">${BRANDMARK}<a class="wordmark" href="https://quittary.com" target="_blank" rel="noreferrer" title="quittary.com">Quittary</a></div>
<button type="button" class="iconbtn menu-toggle" id="menubtn" aria-expanded="false" aria-controls="railnav" aria-label="Menu">${ICONS.menu}</button>
<div id="railnav">
<nav aria-label="Workspace">${[['home', 'Home', 'home'], ['projects', 'Projects', 'folder'], ['travelers', 'Travelers', 'ticket'], ['activity', 'Activity', 'clock'], ['security', 'Security', 'settings']].map(navButton).join('')}</nav>
<div class="manage"><button type="button" class="navbtn" id="managebtn" aria-expanded="false" aria-controls="managenav"><span>Manage</span>${ICONS.chevron}</button>
<nav id="managenav" aria-label="Manage" hidden>${[['usage', 'Usage', 'chart'], ['access', 'People &amp; access', 'people'], ['locker', 'Tools and permissions', 'box'], ['agents', 'Connect agents', 'plug'], ['admin', 'Administration', 'settings']].map(navButton).join('')}</nav></div>
<div class="release-info"><span>Quittary <b id="appversion">${appVersion}</b></span>
<button type="button" id="checkversion" aria-describedby="versionnote" title="Contact the public npm registry only when clicked">Check for updates</button>
<small id="versionnote" role="status"></small>
<button type="button" id="installupdate" hidden>Install update</button>
<div id="installresult" role="status"></div>
<details id="updateguide" hidden><summary>Manual update instructions</summary><p>Save drafts. Stop the dashboard and back up the workspace, including state and metrics. Keep the original project folders. In the original workspace, with Node 22+ and npm, run:</p><code id="updatecmd"></code><p>Use this command for future launches. Check your projects and latest checkpoint. To roll back, stop it and use the previous launcher. Never run init to update.</p><span id="updatedocs"></span></details></div>
<details class="displayprefs" id="displayprefs"><summary>Display</summary>
<div class="dp-body" role="group" aria-label="Display preferences">
<label><input type="radio" name="dp-theme" value="system"> System</label>
<label><input type="radio" name="dp-theme" value="light"> Light</label>
<label><input type="radio" name="dp-theme" value="dark"> Dark</label>
<label><input type="checkbox" id="dp-cb"> Colorblind-safe colors</label>
</div></details>
<nav class="reslinks" aria-label="Resources"><a href="https://quittary.com/howto" target="_blank" rel="noreferrer">Guide</a><a href="https://quittary.com/privacy" target="_blank" rel="noreferrer">Privacy</a><a href="https://quittary.com/accessibility" target="_blank" rel="noreferrer">Accessibility</a><a href="https://ko-fi.com/quittary" target="_blank" rel="noreferrer" title="Support Quittary on Ko-fi">Support</a></nav>
<p class="keyhint"><kbd>Ctrl</kbd> <kbd>K</kbd> find a project</p>
<div class="who"><span class="avatar" id="avatar"></span><div><b id="whoname"></b><small id="whorole"></small></div>
<button type="button" class="iconbtn" id="signoutbtn" aria-label="Sign out" title="Sign out">${ICONS.out}</button></div>
</div></aside>
<main class="workspace" id="main" tabindex="-1">
<div id="offline" class="notice bad" role="alert" hidden><div></div></div>
<div id="openstatus" class="notice plain" role="status" aria-live="polite" hidden style="position:fixed;bottom:16px;right:16px;max-width:min(380px,calc(100vw - 32px));z-index:10;pointer-events:none;margin:0"><div><span></span><progress aria-label="Opening project"></progress></div></div>
${view('home', `${head('<span id="today"></span>', 'Your workspace', `<div class="actions"><button type="button" class="btn outline" id="h-open">${ICONS.upload} Open traveler</button><button type="button" class="btn dark" data-add>${ICONS.plus} Add project</button></div>`)}
<div id="homealerts"></div><div id="hero"></div><p id="heromsg" class="msg" role="status"></p>
<div id="recent"></div>
<button type="button" class="link" data-feedback aria-haspopup="dialog">Share feedback about Quittary</button>`)}
${view('projects', `${head('Everything enrolled', 'Projects', `<div class="actions"><button type="button" class="btn dark" data-add>${ICONS.plus} Add project</button></div>`)}
<div data-nodirty><label for="psearch">Find a project (Ctrl or Cmd + K). Enter opens the first match.</label><input id="psearch" type="search" autocomplete="off" placeholder="Name, goal or status"></div>
<p><button type="button" class="link" data-example>Try an example</button> <span id="examplemsg" class="msg bad" role="alert"></span></p>
<div id="projects" style="margin-top:16px"></div><div id="launcheronly"></div>`)}
${view('travelers', `${head('Move work between machines', 'Travelers')}
<div class="card"><h2>Open a traveler</h2><p class="lead">Choose the traveler you received. Nothing is unpacked until you have compared the signer fingerprint and confirmed.</p>
<label for="impfile">${ICONS.ticket} Traveler file (.qtb.json)</label><input id="impfile" type="file" accept=".json,.qtb.json">
<label for="imppem">Signer key (.pem) - the sender's public key, needed the first time</label><input id="imppem" type="file" accept=".pem">
<label for="imppass">Transfer passphrase (only for an encrypted traveler)</label><input id="imppass" type="password" autocomplete="off">
<div class="row"><button type="button" class="btn gold" id="impbtn">Check traveler</button><span id="impmsg" class="msg" role="status"></span></div>
<div id="impstage"></div></div>
<div class="card" id="createcard"><h2>Create a traveler</h2><p class="lead">Pick the project. You will review its brief before creating the file.</p>
<div id="tpick"><div data-nodirty><label for="tproject">Project</label><select id="tproject"></select></div>
<div class="row"><button type="button" class="btn dark" id="tnext">Continue to project</button></div></div>
<div id="tempty" hidden><p class="msg">There is no project to pack yet.</p><div class="row"><button type="button" class="btn dark" data-add>Add project</button></div></div></div>
<button type="button" class="link" data-feedback aria-haspopup="dialog">Tell us how your Traveler handoff went</button>`)}
${view('activity', `${head('Signed audit trail', 'Activity')}
<div id="allalerts"></div><div class="list" id="activity"></div>
<div class="section-head"><h2>Records</h2></div>
${fold('queues', 'Pending queues')}${fold('tasks', 'Tasks')}${fold('threads', 'Threads')}${fold('integrity', 'Audit integrity')}${fold('events', 'Event log')}`)}
${view('usage', `${head('Plan, people and spend', 'Usage')}<p id="usagemsg" class="msg" role="status"></p><div class="card" id="seats"></div>
<form class="card" id="actform" hidden><h2>Activate a purchase</h2><p class="lead">Individual local use needs no purchase. Activating or re-checking an existing purchase sends the serial to quittary.dev. New paid plans are paused.</p>
<label for="actserial">Purchase serial</label><input id="actserial" type="password" autocomplete="off" spellcheck="false">
<div class="row"><button type="submit" class="btn dark">Activate</button><button type="button" class="btn" id="actcheck">Re-check current purchase</button><span id="actmsg" class="msg" role="status"></span></div></form>
<div class="card" id="reportcard" hidden><h2>Portfolio report · Pro</h2><p class="lead">State, progress, last checkpoint, blocker and next action for every project. For your workspace, not a client delivery.</p>
<div class="row"><button type="button" class="btn" id="repcopy">Copy report</button><button type="button" class="btn" id="repsave">Download .md</button><span id="repmsg" class="msg" role="status"></span></div>
<textarea id="repfallback" rows="10" readonly hidden aria-label="Portfolio report to copy"></textarea></div>
<div id="usage"></div>`)}
${view('access', `${head('Who is in what', 'People &amp; access')}<div id="access"></div>`)}
${SECURITY_HTML}
${view('locker', `${head('Which tools exist and who holds them', 'Tools and permissions')}
<form class="card" id="lkform"><h2>Declare a tool</h2><div class="form-grid"><div><label for="lktool">Tool id</label><input id="lktool" placeholder="shell, browser" required></div>
<div><label for="lkcap">Capability</label><input id="lkcap" placeholder="shell, network-read" required></div></div>
<label class="check"><input type="checkbox" id="lkorg"> Offer to the whole organization</label>
<div class="row"><button type="submit" class="btn dark">Declare tool</button><span id="lkmsg" class="msg" role="status"></span></div></form><div id="locker"></div>`)}
${view('agents', `${head('Read-only memory for agents', 'Connect agents')}
<div class="card"><h2>What an agent can read</h2><p class="lead">Quittary speaks MCP - the Model Context Protocol. An agent you approve can read this workspace's saved memory: what a project is for, what has been tried, what is next. It cannot change anything. Every tool is read-only by design.</p>
<div class="mcptools">
<div class="mcptool"><code>quittary_resume</code><span>The project's goal, original intent, constraints, latest checkpoint, blocker and next step - the brief a fresh session starts from.</span></div>
<div class="mcptool"><code>quittary_decisions</code><span>Up to five recent active decisions with reasons, and five failed approaches, so the work is not repeated or relitigated.</span></div>
<div class="mcptool"><code>quittary_evaluate_project</code><span>A structured read of the saved project before planning - original vs current goal, reported work, blockers. Not independent verification.</span></div>
<div class="mcptool"><code>quittary_interrupt</code><span>Before an action, the agent checks it against the evaluation and the recorded next step. Read-only advice, not enforcement.</span></div>
<div class="mcptool"><code>quittary_discover</code><span>Starts a connection request. Nothing is shared until you approve the matching code here in the dashboard.</span></div>
</div></div>
<div class="card"><h2>How connecting works</h2><p class="lead">The approved way: the agent asks, you compare a code, access expires on its own. In your client's MCP settings, use <code>npx</code> as the command with <code>--yes quittary mcp --dashboard 4173</code> as its arguments - no project path, no password. Exact client syntax lives at quittary.com/mcp.</p>
<ol class="plainlist">
<li>The agent calls <code>quittary_discover</code>, which shows it a short code.</li>
<li>Open the project here, unfold <b>Connect an agent</b>, and approve only the code your editor is showing. A fresh authenticator code is required once two-factor is on.</li>
<li>Access lasts up to ten minutes, covers one project, and you can stop it early from the same place.</li>
</ol>
<p class="msg">The other way is static wiring: <code>npx --yes quittary mcp --project &lt;folder&gt;</code> reads the folder you name directly, with no approval step and <b>no expiry</b> - connecting it is itself the act of trust, and disconnecting means removing it from the client's settings. It also carries no <code>quittary_discover</code>. Prefer the approved way; keep static wiring, if you use it at all, scoped to one workspace.</p></div>
<div class="card"><h2>The boundaries, honestly</h2><p class="lead">Read-only means read-only: there is no MCP tool that writes a checkpoint, changes a scope or touches a file. Writes stay in the audited paths - the CLI and this dashboard - where they belong.</p>
<p class="msg">Two things to know: results the agent reads are sent to its provider under that provider's terms, not ours. And MCP memory is what the record says - it is evidence about the work, not proof the work happened.</p>
<p class="msg">The full tool reference lives at <a href="https://quittary.com/mcp" target="_blank" rel="noreferrer">quittary.com/mcp</a>.</p></div>
`)}
${view('admin', `${head('People and settings', 'Administration')}
<p id="admmsg" class="msg" role="status"></p>
<div class="card"><h2>People</h2><div id="users"></div>
<details><summary>Add a person or model</summary><form id="userform"><div class="form-grid">
<div><label for="nu">User id</label><input id="nu" required autocomplete="off"></div><div><label for="np">Password</label><input id="np" type="password" autocomplete="new-password" required></div>
<div><label for="nk">Kind</label><select id="nk"><option>human</option><option>model</option></select></div>
<div><label for="nc">Access level</label><select id="nc"><option>viewer</option><option>operator</option><option>admin</option><option>master</option></select></div></div>
<div class="row"><button type="submit" class="btn dark">Add user</button></div></form></details></div>
<div class="card"><h2>Who is working</h2><div id="tprojects"></div></div>
<div class="card dangerzone"><h2>Danger zone</h2>
<p class="lead">Destructive acts live here, away from everyday controls. Each one asks you to type the name back, so a stray click cannot cost you. Nothing here touches files on disk, and every act is recorded in the signed audit trail.</p>
<details><summary>Remove a project from this workspace</summary>
<p class="msg">The folder on disk is never touched. Assignments end, live checkouts and tool grants are revoked, and the audit chain keeps a record that this happened. Re-enrolling the folder later starts a fresh project.</p>
<div class="form-grid"><div data-nodirty><label for="dz-project">Project</label><select id="dz-project"></select></div>
<div data-nodirty><label for="dz-project-type">Type the project id back to confirm</label><input id="dz-project-type" autocomplete="off" spellcheck="false"></div></div>
<div class="row"><button type="button" class="btn bad" id="dz-project-go" disabled>Remove project</button><span id="dz-project-msg" class="msg" role="status"></span></div></details>
<details><summary>Remove a person or model</summary>
<p class="msg">Their access ends immediately, sessions included. The account record stays - marked removed, with who did it and when - because the audit trail must keep attesting what they did while active. Nothing is erased.</p>
<div class="form-grid"><div data-nodirty><label for="dz-user">Account</label><select id="dz-user"></select></div>
<div data-nodirty><label for="dz-user-type">Type the user id back to confirm</label><input id="dz-user-type" autocomplete="off" spellcheck="false"></div></div>
<div class="row"><button type="button" class="btn bad" id="dz-user-go" disabled>Remove account</button><span id="dz-user-msg" class="msg" role="status"></span></div></details>
<p class="msg dz-note">You cannot remove your own account, and the owner’s account can never be removed: the owner key is this workspace’s root of trust, and without it nothing could be verified or signed. Handing a whole workspace to someone else is an ownership transfer, not a deletion - it is not built yet.</p></div>
<form class="card" id="goalform"><h2>Session goal</h2><label for="intent">What are you working toward today?</label><input id="intent" maxlength="500" required>
<div class="row"><button type="submit" class="btn">Record goal</button><button type="button" class="link" data-add>Find projects in a folder</button><span id="intentmsg" class="msg" role="status"></span></div></form>`)}
${view('add', `${head('Enroll a local folder', 'Add project')}
<form class="card" id="addform"><label for="a-path">Folder path on this computer</label><div class="row" style="margin-top:0"><input id="a-path" required autocomplete="off" placeholder="C:\\Projects\\invoice-parser" style="flex:1;min-width:200px"><button type="button" class="btn small" id="a-browse">Browse…</button></div><div class="picker" id="pick-a-path" hidden><div class="pickbar"><button type="button" class="btn small pick-up">Up</button><span class="pickpath" role="status"></span></div><div class="pick-list"></div><div class="pickact"><button type="button" class="btn small gold pick-select">Use this folder</button><button type="button" class="link pick-cancel">Cancel</button></div></div>
<div class="form-grid"><div><label for="a-id">Project ID</label><input id="a-id" required pattern="[a-z0-9][a-z0-9\\-]{1,60}" title="lowercase letters, numbers and hyphens" autocomplete="off"></div>
<div><label for="a-clearance">Access level</label><select id="a-clearance"><option>viewer</option><option selected>operator</option><option>admin</option></select></div></div>
<label for="a-name">Name (optional)</label><input id="a-name" maxlength="100" autocomplete="off">
<label for="a-goal">Objective (optional) - what done looks like</label><input id="a-goal" maxlength="500">
<div class="row"><button type="submit" class="btn gold">Add project</button><span id="a-msg" class="msg bad" role="alert"></span></div></form>
${intakePanel('new')}
<form class="card" id="scanform"><h2>Not sure where it is?</h2><label for="dpath">Folder to scan for projects</label><div class="row" style="margin-top:0"><input id="dpath" required placeholder="C:\\Projects" style="flex:1;min-width:200px"><button type="button" class="btn small" id="d-browse">Browse…</button></div><div class="picker" id="pick-dpath" hidden><div class="pickbar"><button type="button" class="btn small pick-up">Up</button><span class="pickpath" role="status"></span></div><div class="pick-list"></div><div class="pickact"><button type="button" class="btn small gold pick-select">Use this folder</button><button type="button" class="link pick-cancel">Cancel</button></div></div>
<div class="row"><button type="submit" class="btn">Scan folder</button></div><div id="dresults"></div></form>`)}
${view('incept', inceptView())}
<section id="root" class="view" hidden></section>
</main></div>`;

// ---- browser --------------------------------------------------------------------

export function $(id) { return document.getElementById(id); }

export function esc(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// Repaint only when content changed, and never over focus or unsaved input.
export function paint(el, html, force) {
  if (!el || el.sig === html || el.querySelector('[data-dirty]')) return false;
  if (!force && el.contains(document.activeElement)) return false;
  el.innerHTML = html;
  el.sig = html;
  return true;
}

export function clean(el) {
  el.querySelectorAll('[data-dirty]').forEach((x) => x.removeAttribute('data-dirty'));
}

export async function request(path, options) {
  const opts = { ...(options || {}) };
  const timeout = opts.timeout;
  delete opts.timeout;
  let timer = null;
  let ac = null;
  if (timeout && typeof AbortController !== 'undefined' && !opts.signal) {
    ac = new AbortController();
    opts.signal = ac.signal;
    timer = setTimeout(() => ac.abort(), timeout);
  }
  try {
    const r = await fetch(path, { ...opts, headers: { 'x-qtr-session': TOK || '', ...(opts.headers || {}) } });
    try {
      return { status: r.status, data: await r.json() };
    } catch (err) {
      if ((err && err.name === 'AbortError') || (ac && ac.signal.aborted)) {
        return { status: 0, timeout: true, data: { error: 'Request timed out.' } };
      }
      return { status: r.status, invalid: true, data: { error: 'Invalid response.' } };
    }
  } catch (err) {
    if ((err && err.name === 'AbortError') || (ac && ac.signal.aborted)) {
      return { status: 0, timeout: true, data: { error: 'Request timed out.' } };
    }
    return { status: 0, data: { error: 'Could not reach the local server.' } };
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export async function api(path, body) {
  return (await request(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body || {}) })).data;
}

export async function dlFile(f) {
  const dl = await fetch('/api/download?f=' + encodeURIComponent(f), { headers: { 'x-qtr-session': TOK } });
  if (!dl.ok) throw new Error('the download failed (' + dl.status + ')');
  const u = URL.createObjectURL(await dl.blob());
  const a = document.createElement('a');
  a.href = u;
  a.download = f;
  a.click();
  setTimeout(() => URL.revokeObjectURL(u), 1000);
}

// A reload drops every draft, cached page and in-flight response at once.
export function signout() {
  stopFileCheck();
  if (TOK) void request('/api/admin/mcp', { method: 'POST', keepalive: true, headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action: 'signout' }) });
  sessionStorage.removeItem('QTR_tok');
  TOK = null;
  clearSecurity();
  location.reload();
}

export function humanize(id) {
  return String(id).split('-').filter(Boolean).map((w) => w[0].toUpperCase() + w.slice(1)).join(' ');
}

export function ago(at) {
  if (!at) return '';
  const s = Math.max(0, (Date.now() - Date.parse(at)) / 1000);
  if (s < 90) return 'just now';
  if (s < 5400) return Math.round(s / 60) + ' min ago';
  if (s < 129600) return Math.round(s / 3600) + ' h ago';
  return Math.round(s / 86400) + ' days ago';
}

export function isOwner() {
  return !!STATUS && ['master', 'owner'].includes(STATUS.viewer_clearance);
}

export function isManager() {
  return !!STATUS && ['admin', 'master', 'owner'].includes(STATUS.viewer_clearance);
}

// A hidden sample stays on disk and in administration, not in the workspace.
export function projectList() {
  return ((STATUS && STATUS.tree && STATUS.tree.projects) || []).filter((p) => !(p.example && p.lifecycle === 'archived'));
}

export function title(p) {
  return p.name || humanize(p.project_id);
}

export function touched(p) {
  return [p.resume?.at, p.resume?.task_at, p.last_checkin_at].filter((t) => Number.isFinite(Date.parse(t))).sort((a, b) => Date.parse(b) - Date.parse(a))[0]
    || (Number.isFinite(Date.parse(p.registered_at)) ? p.registered_at : '');
}

export function byRecent(list) {
  return [...list].sort((a, b) => (Date.parse(touched(b)) || 0) - (Date.parse(touched(a)) || 0) || a.project_id.localeCompare(b.project_id));
}

export function closedProject(p) {
  return ['archived', 'canceled', 'finished'].includes(p.lifecycle);
}

// Only what waits on a person. A recorded blocker alone may not.
export function cardReasons(p, queues) {
  if (closedProject(p)) return [];
  const reasons = [...(p.resume?.attention || [])];
  for (const [key, label] of [['scope_pending', 'Scope change pending'], ['tool_requests', 'Tool request pending'], ['moderation_pending', 'Comment awaiting review']]) {
    for (const r of queues?.[key] || []) if (r.project_id === p.project_id) reasons.push(label);
  }
  return reasons;
}

export function boardGroups(list, queues) {
  const groups = ['Needs your input', 'Other projects', 'Examples', 'Closed projects'].map((label) => ({ label, items: [] }));
  for (const p of byRecent(list)) {
    const reasons = cardReasons(p, queues);
    const i = closedProject(p) ? 3 : p.example ? 2 : reasons.length ? 0 : 1;
    groups[i].items.push({ p, reasons });
  }
  if (!groups[0].items.length) groups[1].label = 'Projects';
  return groups.filter((g) => g.items.length);
}

// Share of the checklist that is checked off: every step counts the same, and
// only a finished list reads 100%. No checklist means unknown, not 0%.
export function projectProgress(steps) {
  const total = steps.length;
  const done = steps.filter((s) => s.done === true).length;
  const percent = total ? Math.min(done === total ? 100 : 99, Math.round(100 * done / total)) : null;
  const label = total ? done + ' of ' + total + (total === 1 ? ' step' : ' steps') + ' done' : 'No steps yet';
  const value = total ? percent + '%' : '&mdash;';
  const ring = '<span class="completion' + (total ? '' : ' untracked') + '" title="' + label + '">'
    + '<svg aria-hidden="true" focusable="false" viewBox="0 0 48 48">'
    + '<circle class="ring-track" cx="24" cy="24" r="21" />'
    + (done ? '<circle class="ring-value" cx="24" cy="24" r="21" pathLength="100" stroke-dasharray="' + (100 * done / total) + ' 100" transform="rotate(-90 24 24)" />' : '')
    + '</svg><span' + (total ? '' : ' aria-hidden="true"') + '>' + value + '</span></span>';
  return { ring, label };
}

// The whole card opens the project, so it holds no other controls.
export function projectCard({ p, reasons }) {
  const progress = projectProgress(p.deliverables || []);
  const r = p.resume || {};
  const state = p.checked_out_by ? 'Checked out by ' + p.checked_out_by
    : p.lifecycle && p.lifecycle !== 'active' ? humanize(p.lifecycle) : reasons.length ? 'Needs your input' : 'Active';
  const line = reasons.length ? reasons[0] + (reasons.length > 1 ? ' + ' + (reasons.length - 1) + ' more' : '')
    : r.blocker ? 'Blocked: ' + r.blocker
      : r.next || (p.next_steps || [])[0] || p.status_line || p.description || 'No next step recorded';
  return '<button type="button" class="project-card' + (reasons.length ? ' attention' : '') + '" data-open="' + esc(p.project_id) + '">'
    + '<span class="card-heading"><span class="card-name"><span class="card-label">' + esc(state) + '</span>'
    + '<span class="card-title">' + esc(title(p)) + (p.example ? ' <span class="chip">Example</span>' : '') + '</span></span>' + progress.ring + '</span>'
    + '<span class="card-line">' + esc(line) + '</span>'
    + (p.unavailable ? '<span class="chip warn">Folder or saved context unavailable</span>' : '')
    + '<span class="card-steps">' + progress.label + '</span>'
    + '<span class="card-foot"><span class="time">' + esc(ago(touched(p)) || 'No activity') + '</span><span class="arrow">' + ICONS.arrow + '</span></span></button>';
}

// The open project keeps its card's ring and lists every reason behind it.
export function progressSummary(p, queues) {
  if (!p) return '';
  const steps = p.deliverables || [];
  const reasons = cardReasons(p, queues);
  if (!steps.length && !reasons.length) return '';
  const progress = projectProgress(steps);
  const counts = new Map();
  for (const reason of reasons) counts.set(reason, (counts.get(reason) || 0) + 1);
  const holdItem = (reason, n) => {
    const text = esc(n > 1 ? reason + ' (' + n + ')' : reason);
    // Human-input reasons resolve in the steps card on this same page - link
    // straight to it instead of leaving the owner to hunt.
    return '<li>' + (reason.startsWith('Human input:') ? '<a href="#project-steps">' + text + '</a>' : text) + '</li>';
  };
  const holds = [...counts].map(([reason, n]) => holdItem(reason, n)).join('');
  const humanWaiting = reasons.some((r) => r.startsWith('Human input:'));
  return '<section class="project-summary' + (reasons.length ? ' attention' : '') + '" aria-label="Project progress">'
    + '<div class="summary-count">' + progress.ring + '<div><span class="eyebrow">Project steps</span><div>' + progress.label + '</div></div></div>'
    + (holds ? '<div class="summary-holds"><b>Needs your input</b><ul>' + holds + '</ul>'
      + (humanWaiting ? '<p class="msg">Each step that needs you shows its questions in <a href="#project-steps">Project steps</a> below, with a place to record your answer. Answers are written into the project record as decisions and carried in every future agent brief.</p>' : '')
      + '</div>' : '')
    + '</section>';
}

export function boardHtml(groups) {
  return groups.map((g) => '<section class="board-group"><div class="section-head"><h2>' + esc(g.label) + '</h2><span class="msg">' + g.items.length + '</span></div>'
    + '<div class="project-grid">' + g.items.map(projectCard).join('') + '</div></section>').join('');
}

// Shown only when there is no project card to lead with.
export function heroHtml() {
  const all = projectList();
  if (all.some((p) => !closedProject(p))) return '';
  const art = '<div class="stub">' + ART + '</div>';
  if (all.length) {
    return '<div class="ticket"><div class="ticket-main"><p class="eyebrow">' + ICONS.ticket + ' All wrapped up</p><h2>No active projects</h2>'
      + '<p class="next">Your finished, canceled and archived projects are still listed under Projects.</p>'
      + '<div class="actions"><button type="button" class="btn gold" data-page="projects">View projects</button></div></div>' + art + '</div>';
  }
  const can = STATUS.can_enroll || isManager();
  return '<div class="ticket"><div class="ticket-main"><p class="eyebrow">' + ICONS.ticket + ' No projects yet</p><h2>Pick up where you left off.</h2>'
    + '<p class="next">A Traveler carries your recorded decisions and next step to another agent or computer.</p>'
    + (can ? '<div class="actions">' + (STATUS.can_enroll ? '<button type="button" class="btn gold" data-add>Add project</button>' : '')
      + (isOwner() ? '<button type="button" class="btn outline" data-example>Try an example</button>' : '')
      + (isManager() ? '<button type="button" class="btn outline" data-page="travelers">Open traveler</button>' : '') + '</div>'
      : '<p class="label">Ask an owner or administrator to assign you to a project.</p>')
    + '</div>' + art + '</div>';
}

export function alertHtml(a) {
  return '<div class="notice' + (a.level === 'bad' ? ' bad' : '') + '"' + (a.level === 'bad' ? ' role="alert"' : '') + '><div>' + esc(a.text) + '</div></div>';
}

export function renderHome() {
  const alerts = (STATUS.operator && STATUS.operator.alerts) || [];
  const bad = alerts.filter((a) => a.level === 'bad');
  const rest = alerts.length - Math.min(bad.length, 2);
  paint($('homealerts'), bad.slice(0, 2).map(alertHtml).join('')
    + (rest ? '<p><button type="button" class="link" data-page="activity">' + rest + ' more item' + (rest > 1 ? 's' : '') + ' to review</button></p>' : ''));
  paint($('hero'), heroHtml());
  paint($('recent'), boardHtml(boardGroups(projectList().filter((p) => !closedProject(p)), STATUS.queues)));
}

// In the order the board shows them, so Enter opens the first card.
export function matches() {
  const q = $('psearch').value.trim().toLowerCase();
  const found = projectList().filter((p) => [p.project_id, title(p), p.description, p.status_line].join(' ').toLowerCase().includes(q));
  return boardGroups(found, STATUS.queues).flatMap((g) => g.items.map((x) => x.p));
}

export function renderProjects(force) {
  const all = projectList();
  paint($('projects'), boardHtml(boardGroups(matches(), STATUS.queues))
    || '<div class="list"><div class="empty">' + (all.length ? 'No project matches that search.' : 'No projects yet.') + '</div></div>', force);
  const known = new Set(all.map((p) => p.project_id));
  const only = (STATUS.projects || []).filter((p) => !known.has(p.project_id));
  paint($('launcheronly'), only.length
    ? '<div class="section-head"><h2>Launcher only</h2></div><div class="list">' + only.map((p) => '<div class="item"><span class="grow">' + esc(p.project_id) + '</span><span class="msg">launch manifest only - no workspace</span></div>').join('') + '</div>'
    : '', force);
}

export function renderActivity(force) {
  const o = STATUS.operator || {};
  paint($('allalerts'), (o.alerts || []).map(alertHtml).join(''), force);
  paint($('activity'), o.activity
    ? o.activity.map((e) => '<div class="item"><span class="mono">' + esc(e.ts.slice(5, 16).replace('T', ' ')) + 'Z</span><span class="grow" title="' + esc(e.action) + '"><b>' + esc(e.actor) + '</b> ' + esc(actionLabel(e.action)) + (e.target ? ' · ' + esc(e.target) : '') + '</span></div>').join('') || '<div class="empty">Nothing recorded yet.</div>'
    : '<div class="empty">The audit feed needs the view-changelog capability.</div>', force);
  const none = (t) => '<p class="msg">' + t + '</p>';
  paint($('tasks'), STATUS.tasks.map((t) => '<div class="item"><span class="grow">' + esc(t.name) + '</span><span class="chip' + (t.status === 'completed' ? ' ok' : ['blocked', 'failed'].includes(t.status) ? ' bad' : '') + '">' + esc(t.status) + '</span></div>').join('') || none('No tasks.'), force);
  paint($('threads'), STATUS.threads.map((t) => '<div class="item"><span class="mono grow">' + esc(t.thread_id) + '</span><span>' + esc(t.harness) + '</span><span class="chip">' + esc(t.state) + '</span></div>').join('') || none('No threads.'), force);
  paint($('integrity'), STATUS.audit_ok === undefined ? '' : '<p class="' + (STATUS.audit_ok ? '' : 'bad') + '">Audit chain: ' + (STATUS.audit_ok ? 'intact (' + esc(STATUS.audit_checked) + ' entries)' : 'BROKEN at seq ' + esc(STATUS.first_bad)) + '</p>'
    + none('Events dropped: ' + esc(STATUS.dropped) + ' · metrics: ' + esc(STATUS.metrics_total) + ' entries'), force);
  paint($('events'), STATUS.lines.map((l) => '<div class="item">' + esc(l) + '</div>').join('') || none('Quiet.'), force);
}

export function renderShell() {
  const role = STATUS.viewer_clearance;
  $('whoname').textContent = STATUS.viewer_id;
  $('whoname').title = STATUS.viewer_id;
  $('whorole').textContent = role;
  $('avatar').textContent = STATUS.viewer_id.slice(0, 2);
  $('today').textContent = new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });
  const o = STATUS.operator || {};
  const q = STATUS.queues || {};
  const allowed = {
    travelers: isManager(), usage: !!(q.roster || (q.spend && q.spend.length)),
    access: !!o.access, locker: !!o.locker, admin: isManager(), security: !!STATUS.security?.human,
  };
  document.querySelectorAll('#railnav [data-page]').forEach((b) => { b.hidden = allowed[b.dataset.page] === false; });
  $('managebtn').parentElement.hidden = !['usage', 'access', 'locker', 'admin'].some((k) => allowed[k]);
  document.querySelectorAll('[data-add]').forEach((b) => { b.hidden = !STATUS.can_enroll; });
  document.querySelectorAll('[data-example]').forEach((b) => { b.hidden = !isOwner(); });
  $('actform').hidden = !q.subscription;
  $('reportcard').hidden = !isOwner();
  $('h-open').hidden = !isManager();
  $('createcard').hidden = !isOwner();
  $('intake-new').hidden = !isOwner();
  const none = !projectList().length;
  document.querySelector('#view-home .actions').hidden = none;
  $('tpick').hidden = none;
  $('tempty').hidden = !none;
}

export function render(force) {
  renderShell();
  if (STATUS.security) renderSecurity();
  renderHome();
  renderProjects(force);
  if (PAGE === 'project') {
    const current = projectList().find((p) => p.project_id === $('root').dataset.pid);
    paint($('project-summary'), progressSummary(current, STATUS.queues));
  }
  renderActivity(force);
  renderQueues(STATUS.queues, force);
  renderManage(STATUS, force);
  const options = byRecent(projectList()).map((p) => '<option value="' + esc(p.project_id) + '">' + esc(title(p)) + (p.unavailable ? ' (folder unavailable)' : '') + '</option>').join('');
  const last = $('tproject').value;
  if (paint($('tproject'), options, force) && projectList().some((p) => p.project_id === last)) $('tproject').value = last;
}

export function showMenu(open) {
  $('rail').classList.toggle('open', open);
  $('menubtn').setAttribute('aria-expanded', String(open));
}

export function showManage(open) {
  $('managenav').hidden = !open;
  $('managebtn').setAttribute('aria-expanded', String(open));
}

export function clearOpenStatus() {
  const el = $('openstatus');
  if (!el) return;
  if (el._timer) { clearTimeout(el._timer); el._timer = null; }
  el.hidden = true;
  if (el.querySelector('span')) el.querySelector('span').textContent = '';
}

export function startOpenStatus(seq) {
  const el = $('openstatus');
  if (!el) return;
  clearOpenStatus();
  if (el.querySelector('span')) el.querySelector('span').textContent = 'Opening project...';
  el.hidden = false;
  el._timer = setTimeout(() => {
    el._timer = null;
    if (seq !== NAVSEQ || el.hidden) return;
    if (el.querySelector('span')) el.querySelector('span').textContent = 'Still loading the project record...';
  }, 1200);
}

export function go(page, quiet) {
  if (PAGE === 'security' && page !== PAGE && !$('view-security').canLeave()) return;
  if (page !== 'project') { stopFileCheck(); NAVSEQ++; clearOpenStatus(); }
  const changed = PAGE !== page;
  if (PAGE === 'security' && changed) $('view-security').cancelSetup();
  PAGE = page;
  document.querySelectorAll('.view').forEach((v) => { v.hidden = v.id !== (page === 'project' ? 'root' : 'view-' + page); });
  const section = ['project', 'add', 'incept'].includes(page) ? 'projects' : page;
  document.querySelectorAll('#railnav [data-page]').forEach((b) => {
    if (b.dataset.page === section) b.setAttribute('aria-current', 'page');
    else b.removeAttribute('aria-current');
  });
  if (['usage', 'access', 'locker', 'admin'].includes(page)) showManage(true);
  showMenu(false);
  if (changed) {
    const shown = document.querySelector('.view:not([hidden])');
    shown.classList.remove('enter');
    void shown.offsetWidth;
    shown.classList.add('enter');
    window.scrollTo(0, 0);
  }
  // A new page or project moves focus to its heading; polling never does.
  const rootEl = $('root');
  const key = page === 'project' ? 'project:' + rootEl.dataset.pid + (rootEl.dataset.openState ? ':' + rootEl.dataset.openState : '') : page;
  const heading = document.querySelector('.view:not([hidden]) .page-title');
  if (heading) {
    document.title = heading.textContent + ' | Quittary';
    if (key !== SHOWN && !quiet) heading.focus({ preventScroll: true });
  }
  SHOWN = key;
}

export function addProject(path, id, goal) {
  go(path ? 'add' : 'incept');
  if (path) {
    $('intake-new').intakeReset?.();
    $('a-path').value = path;
    $('a-id').value = id || '';
    $('a-goal').value = goal || '';
    $('a-id').typed = !!id;
  }
  $('a-path').focus();
}

export function slugFrom(path) {
  return (String(path).split(/[\\/]/).filter(Boolean).pop() || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);
}

export async function load(force) {
  if (!TOK) return showSignin();
  const token = TOK;
  const seq = ++LOADSEQ;
  // A forced repaint stays owed even if a newer request replaces this one.
  FORCE = FORCE || force === true;
  LOADING++;
  const { status, data } = await request('/api/status');
  LOADING--;
  if (token !== TOK || seq !== LOADSEQ) return;
  if (status === 401) return signout();
  if (data.needs_setup) return showSignin();
  if (data.error) {
    if (!STATUS) $('boot').textContent = data.error;
    $('offline').firstElementChild.textContent = data.error;
    $('offline').hidden = false;
    return;
  }
  $('offline').hidden = true;
  STATUS = data;
  render(FORCE);
  FORCE = false;
  if ($('shell').hidden) {
    $('boot').hidden = true;
    $('signin').hidden = true;
    $('shell').hidden = false;
    go('home');
  }
}

export async function showSignin() {
  stopFileCheck();
  const { data } = await request('/api/status');
  $('boot').hidden = true;
  $('signin').hidden = false;
  document.title = 'Sign in | Quittary';
  $('loginform').hidden = !!data.needs_setup;
  $('setupbox').hidden = !data.needs_setup;
  if (!data.needs_setup) $('lu').focus();
}

export async function login(event) {
  event.preventDefault();
  $('lmsg').textContent = $('loginstatus').textContent = '';
  const r = await api('/api/auth', { user_id: $('lu').value, password: $('lp').value, second_factor: $('lf').value.trim() || undefined });
  if (!r.token) { $('lmsg').textContent = r.error || 'Sign-in failed.'; return; }
  TOK = r.token;
  sessionStorage.setItem('QTR_tok', TOK);
  $('lp').value = '';
  $('lf').value = '';
  load();
}

export async function checkVersion() {
  const button = $('checkversion'), note = $('versionnote');
  const install = $('installupdate'); install.hidden = true; install.onclick = null;
  $('updateguide').hidden = true; $('updatecmd').textContent = '';
  button.disabled = true;
  note.textContent = 'Checking npm...';
  try {
    const r = await fetch('https://registry.npmjs.org/quittary/latest', { credentials: 'omit', referrerPolicy: 'no-referrer', redirect: 'error', cache: 'no-store', signal: AbortSignal.timeout(8000) });
    if (!r.ok) throw Error();
    const { name, version } = await r.json();
    const current = $('appversion').textContent;
    if (name !== 'quittary' || ![current, version].every(v => typeof v === 'string' && /^\d{1,6}\.\d{1,6}\.\d{1,6}$/.test(v))) throw Error();
    const parts = current.split('.').map(Number);
    const delta = version.split('.').map((n, i) => Number(n) - parts[i]).find(n => n !== 0);
    note.textContent = delta > 0 ? 'Version ' + version + ' available. ' : delta < 0 ? 'Installed build is ahead of npm.' : 'Up to date. Latest public version: ' + version + '.';
    if (!(delta < 0) && isOwner() && STATUS?.viewer_clearance === 'owner' && ['127.0.0.1', 'quittary.localhost'].includes(location.hostname)) {
      install.textContent = delta > 0 ? 'Install update' : 'Install a local copy';
      install.hidden = false;
      install.onclick = () => installUpdate(version);
    }
    if (delta > 0) {
      if (isOwner()) {
        $('updatecmd').textContent = 'npx --prefix . --ignore-scripts quittary@' + version + ' serve --existing --open --port ' + location.port;
        $('updateguide').hidden = false;
        const docs = document.createElement('a');
        docs.href = 'https://quittary.com/travelers#update';
        docs.target = '_blank';
        docs.rel = 'noreferrer';
        docs.textContent = 'Desktop update instructions';
        $('updatedocs').replaceChildren(docs);
      }
      const a = document.createElement('a');
      a.href = 'https://github.com/quittary/quittary/releases'; a.target = '_blank'; a.rel = 'noreferrer'; a.textContent = 'Release notes'; note.append(a);
    }
  } catch { note.textContent = 'Unable to check for updates.'; }
  finally { button.disabled = false; }
}

export async function installUpdate(version) {
  if (!confirm('Install Quittary ' + version + ' on this computer? This downloads from npm, backs up workspace state and metrics locally (including private keys), and creates a separate launcher. Keep this backup private. Your current session will stay open.')) return;
  const button = $('installupdate'), check = $('checkversion'), result = $('installresult');
  button.disabled = check.disabled = true;
  result.textContent = 'Downloading, verifying and backing up your workspace...';
  try {
    const r = await api('/api/admin/install-update', {version,confirm:true});
    if (!r || r.error || r.version !== version || !r.launcher || !r.backup) {
      result.textContent = r?.error || 'Could not confirm installation. Check your connection and try again.';
      return;
    }
    button.hidden = true;
    result.textContent = 'Installed ' + version + '. ';
    const restart = document.createElement('button');
    restart.type = 'button'; restart.className = 'btn gold'; restart.textContent = 'Restart into ' + version + ' now';
    restart.onclick = () => restartUpdate(version, restart);
    result.append(restart);
    const manual = document.createElement('span');
    manual.className = 'msg'; manual.style.display = 'block'; manual.style.marginTop = '8px';
    manual.textContent = 'Or do it by hand: save drafts, stop this dashboard, then open ' + r.launcher + ' - backup at ' + r.backup + '. Keep your old launcher for rollback.';
    result.append(manual);
  } catch { result.textContent = 'Could not confirm installation. Keep your original launcher.'; }
  finally { button.disabled = check.disabled = false; }
}

export async function restartUpdate(version, button) {
  button.disabled = true;
  button.textContent = 'Restarting...';
  const r = await api('/api/admin/restart-update', { version, confirm: true });
  if (!r || r.error) {
    button.disabled = false;
    button.textContent = 'Restart into ' + version + ' now';
    button.insertAdjacentText('afterend', ' ' + (r?.error || 'The restart could not be confirmed - use the manual path.'));
    return;
  }
  // The old server exits within a second; the new one takes the port as soon
  // as it frees. Poll the probe endpoint: unreachable while the handoff is in
  // flight, then the NEW version answers and this tab reloads into it.
  const note = document.createElement('p');
  note.className = 'msg';
  note.textContent = 'The dashboard is restarting into ' + version + ' - this tab refreshes itself when the new version answers. Nothing here closes your work: drafts are workspace files, not session state.';
  button.replaceWith(note);
  const deadline = Date.now() + 45000;
  let sawDown = false;
  const poll = async () => {
    try {
      const who = await fetch('/api/who', { cache: 'no-store' }).then((x) => x.json());
      if (who && who.quittary === true && who.version === version) { location.reload(); return; }
      if (who && who.quittary === true) { /* old version still answering */
      } else sawDown = true;
    } catch { sawDown = true; }
    if (Date.now() > deadline) {
      note.textContent = 'The new version has not answered yet. It may still be starting - refresh this page in a few seconds, or open the new launcher manually.';
      return;
    }
    setTimeout(poll, sawDown ? 600 : 900);
  };
  setTimeout(poll, 1200);
}

export function onClick(event) {
  const b = event.target.closest('button');
  if (!b) return;
  if (b.dataset.open) openProject(b.dataset.open);
  else if (b.dataset.page) go(b.dataset.page);
  else if (b.hasAttribute('data-add')) addProject();
  else if (b.hasAttribute('data-example')) tryExample(b);
  else if (b.dataset.url) window.open(b.dataset.url, '_blank', 'noopener');
}

export async function tryExample(button) {
  const seq = NAVSEQ;
  button.disabled = true;
  const r = await api('/api/admin/example', {});
  button.disabled = false;
  const failed = r.project_id ? '' : r.error || 'The example could not be created.';
  $('heromsg').textContent = failed;
  $('examplemsg').textContent = failed;
  if (failed) return;
  await load(true);
  // Someone who moved on meanwhile is not pulled back.
  if (NAVSEQ === seq) openProject(r.project_id);
}

export function onKey(e) {
  if ($('feedback').open) return;
  if (e.key === 'Escape' && $('rail').classList.contains('open')) { showMenu(false); $('menubtn').focus(); return; }
  if ($('shell').hidden) return;
  const search = $('psearch');
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault();
    if (PAGE !== 'projects') RETURN = { page: PAGE, focus: document.activeElement };
    go('projects', true);
    search.focus();
    search.select();
  } else if (document.activeElement !== search) return;
  else if (e.key === 'Enter') {
    const first = matches()[0];
    if (first) openProject(first.project_id);
  } else if (e.key === 'Escape') {
    e.preventDefault();
    if (search.value) { search.value = ''; renderProjects(true); }
    else if (RETURN) { go(RETURN.page, true); RETURN.focus?.focus(); RETURN = null; }
  }
}

export async function submitProject(event) {
  event.preventDefault();
  const id = $('a-id').value.trim();
  $('a-msg').textContent = '';
  if (projectList().some((p) => p.project_id === id)) { $('a-msg').textContent = 'A project with this ID is already enrolled.'; return; }
  const button = event.target.querySelector('[type=submit]');
  button.disabled = true;
  const r = await api('/api/admin/enroll', {
    project_id: id, canonical_root: $('a-path').value.trim(), name: $('a-name').value.trim(),
    required_clearance: $('a-clearance').value, objective: $('a-goal').value.trim(),
  });
  button.disabled = false;
  if (!r.project_id) { $('a-msg').textContent = r.error || 'The project could not be added.'; return; }
  event.target.reset();
  $('a-id').typed = false;
  $('intake-new').intakeReset?.();
  clean(event.target);
  await load(true);
  if (PAGE !== 'add') return;
  await openProject(r.project_id);
  if (r.warning && $('pmsg')) $('pmsg').textContent = r.warning;
}

// Folder picker: navigates directories via /api/admin/browse. All state lives
// on the picker element (dataset.current) because this file ships as source.
export async function browseNav(picker, path) {
  const list = picker.querySelector('.pick-list');
  list.innerHTML = '<p class="msg">Reading folder…</p>';
  let r = await api('/api/admin/browse', { path });
  if (r.error && path) r = await api('/api/admin/browse', { path: '' });
  if (r.error) { list.innerHTML = '<p class="msg bad">' + esc(r.error) + '</p>'; picker.querySelector('.pick-select').disabled = true; return; }
  picker.dataset.current = r.path || '';
  picker.querySelector('.pickpath').textContent = r.path || 'This computer';
  picker.querySelector('.pick-up').disabled = !r.parent;
  picker.querySelector('.pick-select').disabled = !r.path;
  picker.dataset.parent = r.parent || '';
  list.innerHTML = r.entries.map((e) => '<button type="button" class="pick-dir" data-dir="' + esc(e.path) + '">' + ICONS.folder + ' ' + esc(e.name) + '</button>').join('')
    || '<p class="msg">No folders here - use this folder or go up.</p>';
  if (r.truncated) list.innerHTML += '<p class="msg">Showing the first 500 folders.</p>';
  list.querySelectorAll('.pick-dir').forEach((b) => { b.onclick = () => browseNav(picker, b.dataset.dir); });
}

export function toggleBrowse(inputId, append) {
  const picker = $('pick-' + inputId);
  if (!picker) return;
  if (!picker.hidden) { picker.hidden = true; return; }
  picker.hidden = false;
  if (!picker.wired) {
    picker.wired = true;
    picker.querySelector('.pick-up').onclick = () => browseNav(picker, picker.dataset.parent || '');
    picker.querySelector('.pick-cancel').onclick = () => { picker.hidden = true; $(inputId).focus(); };
    picker.querySelector('.pick-select').onclick = () => {
      const input = $(inputId);
      const chosen = picker.dataset.current || '';
      // Append mode serves comma-separated multi-folder fields: the picked
      // folder joins the list instead of replacing what is already typed.
      if (append) {
        const parts = input.value.split(',').map((x) => x.trim()).filter(Boolean);
        if (chosen && !parts.some((x) => x.toLowerCase() === chosen.toLowerCase())) parts.push(chosen);
        input.value = parts.join(', ');
      } else {
        input.value = chosen;
      }
      input.dispatchEvent(new Event('input'));
      picker.hidden = true;
      input.focus();
    };
  }
  browseNav(picker, picker.dataset.current || $(inputId).value.trim());
  picker.querySelector('.pick-up').focus();
}

export async function scanFolder(event) {
  event.preventDefault();
  const out = $('dresults');
  out.innerHTML = '<p class="msg">Scanning...</p>';
  const r = await api('/api/admin/discover', { path: $('dpath').value });
  if (r.error) { out.innerHTML = '<p class="msg bad">' + esc(r.error) + '</p>'; return; }
  out.innerHTML = r.candidates.map((c, i) => '<div class="item"><span class="grow"><b>' + esc(c.suggested_id || c.dir) + '</b> <span class="chip">' + esc(c.confidence) + '</span>'
    + '<span class="mono" style="display:block">' + esc(c.dir) + '</span><span class="msg">' + esc(c.signals.join(', ')) + (c.active ? ' · active' : ' · idle') + (c.goal ? ' · goal: ' + esc(c.goal) : '') + '</span>'
    + (c.exposure && c.exposure.secrets_found ? '<span class="msg warn" style="display:block">' + esc(c.exposure.secrets_found) + ' secret-shaped path(s), proposed restricted</span>' : '') + '</span>'
    + (c.confidence !== 'managed' && STATUS.can_enroll ? '<button type="button" class="btn small" data-found="' + i + '">Use this folder</button>' : '') + '</div>').join('')
    || '<p class="msg">No project-shaped folders found.</p>';
  out.querySelectorAll('[data-found]').forEach((b) => {
    const c = r.candidates[b.dataset.found];
    b.onclick = () => addProject(c.dir, c.suggested_id, c.goal);
  });
}

export function wireFeedback() {
  const dialog = $('feedback');
  const note = $('feedback-note');
  const status = $('feedback-status');
  for (const button of document.querySelectorAll('[data-feedback]')) {
    button.onclick = () => dialog.showModal();
  }
  dialog.onclose = () => { note.value = status.textContent = ''; };
  $('feedback-close').onclick = () => dialog.close();
  // Keep comments out of webmail URLs and browser history. Only the user pastes the text.
  function webmail(url) {
    window.open(url, '_blank', 'noopener,noreferrer');
    status.textContent = 'Paste your comment into the draft. If no tab opened, start a new message in your inbox.';
  }
  $('feedback-gmail').onclick = () => webmail('https://mail.google.com/mail/?view=cm&fs=1&to=support%40quittary.dev&su=Quittary%20feedback');
  $('feedback-outlook').onclick = () => webmail('https://outlook.live.com/mail/0/deeplink/compose?to=support%40quittary.dev&subject=Quittary%20feedback');
  note.oninput = () => { status.textContent = ''; };
  function comment() {
    const text = note.value.trim();
    if (!text) {
      status.textContent = 'Write a comment first.';
      note.focus();
    }
    return text;
  }
  $('feedback-copy').onclick = async () => {
    const text = comment();
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      if (dialog.open && note.value.trim() === text) status.textContent = 'Copied. Paste your comment into an email.';
    } catch {
      if (!dialog.open || note.value.trim() !== text) return;
      note.focus();
      note.select();
      status.textContent = 'Comment selected. Use your device\'s Copy command.';
    }
  };
  $('feedback-draft').onclick = () => {
    const text = comment();
    if (!text) return;
    const body = encodeURIComponent(text.toWellFormed().replaceAll('\n', '\r\n'));
    const url = 'mailto:support@quittary.dev?subject=Quittary%20feedback&body=' + body;
    if (url.length > 1800) {
      status.textContent = 'This text may be too long for an email link. Use Copy comment and paste it into your email app.';
      return;
    }
    status.textContent = 'Review the draft before sending. If no app opened, use Copy comment instead.';
    window.location.href = url;
  };
}

// Display preferences live in cookies rather than localStorage for one reason:
// the server reads them while composing the page, so the right theme is there
// in the very first paint - no flash of the wrong colors, ever. Applying them
// live is just attribute juggling, since every theme rule keys off the html
// element's data attributes. System-following needs no listener here: with no
// attribute set, the css media query tracks the os on its own.
export function wireDisplayPrefs() {
  const box = $('displayprefs');
  if (!box) return;
  const radios = [...box.querySelectorAll('input[name=dp-theme]')];
  const cb = $('dp-cb');
  const readCookie = (name) => {
    const m = document.cookie.match(new RegExp('(?:^|; )' + name + '=([^;]*)'));
    return m ? decodeURIComponent(m[1]) : '';
  };
  const writeCookie = (name, value) => {
    if (value) document.cookie = name + '=' + value + ';path=/;max-age=31536000;SameSite=Strict';
    else document.cookie = name + '=;path=/;max-age=0;SameSite=Strict';
  };
  const apply = () => {
    const theme = readCookie('qtr-theme');
    const root = document.documentElement;
    if (theme === 'dark' || theme === 'light') root.setAttribute('data-theme', theme);
    else root.removeAttribute('data-theme');
    if (readCookie('qtr-cb') === '1') root.setAttribute('data-cb', '');
    else root.removeAttribute('data-cb');
    const effective = theme || 'system';
    for (const r of radios) r.checked = r.value === effective;
    cb.checked = readCookie('qtr-cb') === '1';
  };
  for (const r of radios) r.onchange = () => {
    writeCookie('qtr-theme', r.value === 'system' ? '' : r.value);
    apply();
  };
  cb.onchange = () => { writeCookie('qtr-cb', cb.checked ? '1' : ''); apply(); };
  apply();
}

export function boot() {
  wireFeedback();
  wireDisplayPrefs();
  document.addEventListener('click', onClick);
  document.addEventListener('input', (e) => {
    if (e.target.matches('input,textarea,select') && !e.target.closest('[data-nodirty],#signin')) e.target.setAttribute('data-dirty', '');
  });
  document.addEventListener('keydown', onKey);
  $('loginform').onsubmit = login;
  const reset = $('ownerreset');
  function recoveryView(open) {
    reset.reset();
    $('lp').value = $('lf').value = $('lmsg').textContent = $('loginstatus').textContent = $('rmsg').textContent = '';
    $('loginform').hidden = open;
    reset.hidden = !open;
    $(open ? 'rcode' : 'lu').focus();
  }
  $('forgot').onclick = () => recoveryView(true);
  $('cancelreset').onclick = () => recoveryView(false);
  const regform = $('registerform');
  function registerView(open) {
    regform.reset();
    $('regmsg').textContent = '';
    $('regmsg').className = 'msg';
    $('loginform').hidden = open;
    regform.hidden = !open;
    $(open ? 'ru' : 'lu').focus();
  }
  $('showregister').onclick = () => registerView(true);
  $('cancelregister').onclick = () => registerView(false);
  regform.onsubmit = async (event) => {
    event.preventDefault();
    if ($('rp').value !== $('rc').value) {
      $('regmsg').className = 'msg bad';
      $('regmsg').textContent = 'The passwords do not match.';
      $('rc').focus();
      return;
    }
    const button = regform.querySelector('[type="submit"]');
    if (button.disabled) return;
    button.disabled = true;
    const result = await api('/api/register', { user_id: $('ru').value.trim(), password: $('rp').value });
    button.disabled = false;
    if (!result.registered) {
      $('regmsg').className = 'msg bad';
      $('regmsg').textContent = result.error || 'Registration failed.';
      $('ru').focus();
      return;
    }
    regform.hidden = true;
    $('loginform').hidden = false;
    $('lu').value = result.registered;
    $('loginstatus').textContent = 'Account requested. The workspace owner approves new accounts - you can sign in as soon as they do.';
    $('lp').focus();
  };
  reset.onsubmit = async (event) => {
    event.preventDefault();
    if ($('rpass').value !== $('rconfirm').value) {
      $('rmsg').textContent = 'The passwords do not match.';
      $('rconfirm').focus();
      return;
    }
    const button = reset.querySelector('[type="submit"]');
    if (button.disabled) return;
    button.disabled = $('cancelreset').disabled = true;
    const result = await api('/api/owner-recovery', { code: $('rcode').value.trim(), password: $('rpass').value });
    button.disabled = $('cancelreset').disabled = false;
    if (!result.user_id) { $('rmsg').textContent = result.error || 'Reset failed.'; $('rcode').focus(); return; }
    recoveryView(false);
    $('lu').value = result.user_id;
    $('loginstatus').textContent = 'Password updated. Sign in with your new password.';
    $('lp').focus();
  };
  $('setupbox').onsubmit = (e) => e.preventDefault();
  $('signoutbtn').onclick = () => { if ($('view-security').canLeave()) signout(); };
  $('menubtn').onclick = () => showMenu(!$('rail').classList.contains('open'));
  $('managebtn').onclick = () => showManage($('managenav').hidden);
  $('checkversion').onclick = checkVersion;
  $('psearch').oninput = () => renderProjects(true);
  $('h-open').onclick = () => { go('travelers'); $('impfile').focus(); };
  $('impbtn').onclick = () => impbundle();
  $('impfile').onchange = () => { $('impstage').textContent = ''; $('impmsg').textContent = ''; };
  $('tnext').onclick = async () => {
    const pid = $('tproject').value;
    if (!pid) return;
    await openProject(pid);
    const move = $('d-move');
    if (move && PAGE === 'project') { move.open = true; move.scrollIntoView({ block: 'center' }); $('tgo').focus(); }
  };
  $('addform').onsubmit = submitProject;
  $('a-browse').onclick = () => toggleBrowse('a-path');
  $('d-browse').onclick = () => toggleBrowse('dpath');
  $('scanform').onsubmit = scanFolder;
  $('a-path').addEventListener('input', () => {
    if (!$('a-id').typed) $('a-id').value = slugFrom($('a-path').value);
  });
  $('a-id').addEventListener('input', () => { $('a-id').typed = !!$('a-id').value; });
  wireSecurity();
  wireManage();
  wireIntake('new');
  wireIncept();
  load();
  setInterval(() => { if (TOK && !LOADING && !$('shell').hidden) load(); }, 5000);
}

export const WORKSPACE_CLIENT = [
  wireDisplayPrefs,
  $, esc, paint, clean, request, api, dlFile, signout, humanize, ago, isOwner, isManager, projectList, title, touched, byRecent,
  closedProject, cardReasons, boardGroups, projectProgress, projectCard, progressSummary, boardHtml, heroHtml, alertHtml, renderHome, matches, renderProjects, renderActivity, renderShell, render, showMenu,
  showManage, clearOpenStatus, startOpenStatus, go, addProject, slugFrom, load, showSignin, login, onClick, tryExample, onKey, submitProject, scanFolder, toggleBrowse, browseNav, wireFeedback, boot, checkVersion, installUpdate, restartUpdate,
].map(String).join('\n');
