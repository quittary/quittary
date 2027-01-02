// qtr-dash-style.mjs - the dashboard stylesheet. Local system fonts only.

export const DASH_STYLE = String.raw`
:root{--input-bg:#fff;--bg:#f7f6f1;--paper:#fffefa;--panel:#fffefa;--fg:#23251f;--dim:#65675f;--edge:#dedfd5;--rail:#15372f;--accent:#f1be56;--gold-ink:#845312;--ok:#266548;--warn:#8a510c;--bad:#a03429;--display:Georgia,'Iowan Old Style',serif;--sans:'Segoe UI Variable Text','Segoe UI','Helvetica Neue',sans-serif;--mono:'Cascadia Mono',Consolas,monospace;--edge-strong:#828575;--bad-tint:#fbeceb;--bad-edge:#e0b1aa;--warn-tint:#fbf2df;--warn-edge:#e3c894;--ok-tint:#eef4ee;--ok-edge:#b6cdbd;--gold-tint:#fdf6e4;--code-bg:#f8f7f0;--mono-bg:#f4f1e4;--hover-bg:#faf8ef;--drop-bg:#fbfaf5;--invite-bg:#f8f5e9;--ring-track:#e2e5da;--ring-dash:#b9bcb0;--btn-dark-hover:#383b32;--dz-edge:#b4553f;--dz-fg:#a33f2d;--dz-tint:rgba(180,69,63,.05)}
*{box-sizing:border-box}
[hidden]{display:none!important}
body{margin:0;background:var(--bg);color:var(--fg);font:15px/1.5 var(--sans)}
h1,h2,h3,h4,p{margin:0}
h2{font:400 22px/1.25 var(--display);letter-spacing:-.01em}
h3{font-size:15px;font-weight:600}
svg.icon{width:20px;height:20px;flex:none;fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}
:focus-visible{outline:2px solid var(--gold-ink);outline-offset:3px}
.rail :focus-visible,.ticket :focus-visible{outline-color:var(--accent)}
.page-title:focus-visible{outline:0;text-decoration:underline;text-decoration-color:var(--gold-ink);text-underline-offset:5px;text-decoration-thickness:2px}

/* controls */
button,input,select,textarea{font:inherit;color:inherit}
.btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:40px;padding:8px 18px;border:1px solid var(--edge-strong);border-radius:10px;background:var(--paper);color:var(--fg);font-weight:600;font-size:14px;cursor:pointer;text-decoration:none;text-align:center}
.btn:hover{border-color:var(--fg)}
.btn:disabled{opacity:.55;cursor:default}
.btn.gold{background:var(--accent);border-color:var(--accent);color:#23251f}
.btn.gold:hover{background:#f6cb74}
.btn.dark{background:var(--fg);border-color:var(--fg);color:var(--paper)}
.btn.dark:hover{background:var(--btn-dark-hover)}
.btn.outline{background:transparent;border-color:var(--edge-strong)}
.btn.small{min-height:32px;padding:4px 12px;font-size:13px;border-radius:9px}
.link{background:none;border:0;padding:6px 0;min-height:32px;color:var(--gold-ink);font-weight:600;cursor:pointer;display:inline-flex;align-items:center;gap:6px}
.link:hover{text-decoration:underline}
label{display:block;font-size:13px;font-weight:600;color:var(--dim);margin:14px 0 6px}
input:not([type=checkbox]):not([type=file]),select,textarea{width:100%;min-height:42px;padding:9px 12px;border:1px solid var(--edge-strong);border-radius:10px;background:var(--input-bg);color:var(--fg)}
textarea{resize:vertical;line-height:1.45}
input:focus,select:focus,textarea:focus{border-color:var(--gold-ink)}
input[type=checkbox]{appearance:none;width:20px;height:20px;flex:none;margin:0;border:1.5px solid var(--edge-strong);border-radius:6px;background:var(--input-bg);cursor:pointer;display:inline-grid;place-content:center}
input[type=checkbox]:checked{background:var(--ok);border-color:var(--ok)}
input[type=checkbox]:checked::after{content:'';width:10px;height:5px;border:2px solid #fff;border-top:0;border-right:0;transform:rotate(-45deg) translate(1px,-1px)}
label.check{display:flex;align-items:center;gap:10px;color:var(--fg);font-weight:400;font-size:14px}
input[type=file]{display:block;width:100%;padding:12px;border:1.5px dashed var(--edge-strong);border-radius:12px;background:var(--drop-bg);color:var(--dim);font-size:13px;cursor:pointer}
input[type=file]::file-selector-button{font:600 13px var(--sans);margin-right:12px;min-height:34px;padding:5px 14px;border:1px solid var(--fg);border-radius:9px;background:var(--fg);color:var(--paper);cursor:pointer}
details>summary{list-style:none;cursor:pointer;display:flex;align-items:center;gap:10px;min-height:44px;font-weight:600}
details>summary::-webkit-details-marker{display:none}
details>summary::before{content:'';width:7px;height:7px;border-right:1.7px solid var(--gold-ink);border-bottom:1.7px solid var(--gold-ink);transform:rotate(-45deg);transition:transform .15s;flex:none}
details[open]>summary::before{transform:rotate(45deg)}
.row{display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-top:12px}
.msg{color:var(--dim);font-size:13px;overflow-wrap:anywhere}
.msg:empty{display:none}
.msg.bad,.bad{color:var(--bad)}
.warn{color:var(--warn)}.ok{color:var(--ok)}
#verified{margin-bottom:14px}
.mono{font-family:var(--mono);font-size:12px;color:var(--dim);overflow-wrap:anywhere}
.eyebrow{font-family:var(--mono);font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:var(--dim)}
.pre{white-space:pre-wrap;overflow-wrap:anywhere}
.chip{display:inline-flex;align-items:center;gap:6px;padding:2px 10px;border:1px solid var(--edge);border-radius:99px;font-size:12px;color:var(--dim);max-width:100%;overflow-wrap:anywhere}
.chip.ok{color:var(--ok);border-color:var(--ok-edge);background:var(--ok-tint)}
.chip.warn{color:var(--warn);border-color:var(--warn-edge);background:var(--warn-tint)}
.chip.bad{color:var(--bad);border-color:var(--bad-edge);background:var(--bad-tint)}
.notice{display:flex;gap:10px;align-items:flex-start;margin:0 0 16px;padding:12px 16px;border-radius:12px;border:1px solid var(--warn-edge);background:var(--warn-tint);color:var(--warn);overflow-wrap:anywhere}
.notice.bad{border-color:var(--bad-edge);background:var(--bad-tint);color:var(--bad)}
.notice.plain{border-color:var(--edge);background:var(--paper);color:var(--dim)}
.notice>div{min-width:0;flex:1}
.empty{padding:22px;color:var(--dim)}

/* surfaces */
.card{background:var(--paper);border:1px solid var(--edge);border-radius:14px;padding:clamp(18px,2.4vw,28px);margin-bottom:18px;min-width:0}
.card>details>summary{margin:-4px 0}
details.card{padding-top:12px;padding-bottom:12px}
details.card[open]{padding-bottom:24px}
.list{background:var(--paper);border:1px solid var(--edge);border-radius:14px;overflow:hidden}
.item{display:flex;align-items:center;gap:12px;flex-wrap:wrap;padding:12px 18px;border-bottom:1px solid var(--edge);min-width:0;overflow-wrap:anywhere}
.item:last-child{border-bottom:0}
.item .grow{flex:1;min-width:160px}
.card .item{padding-inline:0}

/* shell */
.shell{min-height:100vh;display:grid;grid-template-columns:226px minmax(0,1fr)}
.rail{position:sticky;top:0;align-self:start;height:100vh;height:100dvh;overflow-y:auto;color:#eaece6;background:var(--rail);display:flex;flex-direction:column;padding:28px 18px 20px}
.brand{display:flex;align-items:center;gap:11px;padding:0 8px;color:#fff;font:400 21px var(--display);letter-spacing:.005em}
.brand svg{width:28px;height:28px;color:var(--accent)}
#railnav{display:flex;flex-direction:column;flex:1;margin-top:32px}
.navbtn{position:relative;display:flex;align-items:center;gap:12px;width:100%;min-height:42px;padding:8px 14px;margin-bottom:3px;border:0;border-radius:10px;background:none;color:#b9beb5;cursor:pointer;text-align:left;font-size:14px}
.navbtn:hover{color:#fff;background:#262b28}
.navbtn[aria-current=page]{color:#fff;background:#2d332f}
.navbtn[aria-current=page]::before{content:'';position:absolute;left:0;top:13px;bottom:13px;width:3px;border-radius:3px;background:var(--accent)}
.manage{margin-top:22px;border-top:1px solid #343a36;padding-top:12px}
#managebtn{justify-content:space-between;font-family:var(--mono);font-size:11px;letter-spacing:.14em;text-transform:uppercase}
#managebtn svg{transition:transform .15s}
#managebtn[aria-expanded=true] svg{transform:rotate(90deg)}
.who{margin-top:auto;display:flex;align-items:center;gap:10px;padding-top:16px;border-top:1px solid #343a36}
.avatar{width:36px;height:36px;flex:none;border-radius:10px;display:grid;place-content:center;background:#353c37;color:var(--accent);font-weight:700;text-transform:uppercase}
.who div{flex:1;min-width:0;line-height:1.3}
.who b,.who small{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.who small{color:#9da39a}
.iconbtn{display:grid;place-content:center;width:40px;height:40px;flex:none;border:1px solid #454c47;border-radius:10px;background:none;color:#eaece6;cursor:pointer}
.iconbtn:hover{background:#2d332f}
.menu-toggle{display:none}
.workspace{width:100%;max-width:1180px;margin-inline:auto;padding:32px clamp(26px,4vw,62px) 64px;min-width:0}
.view.enter{animation:enter .22s ease-out}
@keyframes enter{from{opacity:0;transform:translateY(5px)}to{opacity:1;transform:none}}
.pagehead{display:flex;justify-content:space-between;align-items:flex-end;gap:16px;flex-wrap:wrap;margin-bottom:26px}
.pagehead>div{min-width:0}
.page-title{font:400 clamp(32px,3.3vw,46px)/1.1 var(--display);letter-spacing:-.035em;overflow-wrap:anywhere}
.actions{display:flex;gap:10px;flex-wrap:wrap}
.section-head{display:flex;justify-content:space-between;align-items:center;gap:12px;margin:30px 0 12px}

/* ticket */
.ticket{position:relative;isolation:isolate;background:linear-gradient(115deg,#1f4a3b,#15372f);color:#fffefa;border-radius:18px;overflow:hidden;padding:0;display:grid;grid-template-columns:minmax(0,1fr) 31%;min-height:290px}
.ticket-main{padding:clamp(24px,3vw,40px);display:flex;flex-direction:column;align-items:flex-start;min-width:0}
.ticket .eyebrow{display:flex;align-items:center;gap:10px;color:var(--accent)}
.ticket .when{color:#aeb6aa;letter-spacing:.06em;text-transform:none}
.ticket h2{margin-top:14px;font-size:34px;line-height:1.15;overflow-wrap:anywhere}
.ticket .label{margin-top:16px;font-size:12px;color:#aeb6aa}
.ticket .next{margin-top:3px;font-size:18px;line-height:1.45;max-width:52ch;overflow-wrap:anywhere;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}
.ticket .actions{margin-top:auto;padding-top:22px}
.ticket .btn.outline{color:#fffefa;border-color:#727c71}
.ticket .btn.outline:hover{border-color:#fffefa}
.ticket .msg{color:#d5dacf;margin-top:8px}
.stub{position:relative;border-left:2px dashed #69736a;display:grid;place-content:center;padding:22px}
.stub::before,.stub::after{content:'';position:absolute;left:-14px;width:26px;height:26px;border-radius:50%;background:var(--bg)}
.stub::before{top:-13px}.stub::after{bottom:-13px}
.stub svg{width:100%;max-width:264px;height:auto}

/* project board */
.project-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,280px),1fr));gap:16px}
.project-card{display:flex;flex-direction:column;align-items:flex-start;gap:10px;min-width:0;padding:20px;border:1px solid var(--edge);border-radius:14px;background:var(--paper);text-align:left;cursor:pointer;overflow-wrap:anywhere}
.project-card>span{max-width:100%}
.project-card.attention{border-top:4px solid var(--accent);background:var(--gold-tint)}
.project-card:hover{border-color:var(--gold-ink);box-shadow:0 4px 14px #23251f14}
.project-card:focus-visible{outline:3px solid var(--gold-ink);outline-offset:2px}
.card-heading{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;align-self:stretch}
.card-name{display:grid;min-width:0;gap:6px}
.completion{position:relative;display:grid;place-items:center;flex:0 0 56px;height:56px;font:600 14px var(--sans);font-variant-numeric:tabular-nums;color:var(--ok)}
.completion svg{position:absolute;inset:0;width:100%;height:100%;fill:none;stroke-width:4}
.ring-track{stroke:var(--ring-track)}
.ring-value{stroke:currentColor}
.completion.untracked{color:var(--dim)}
.untracked .ring-track{stroke:var(--ring-dash);stroke-width:2;stroke-dasharray:3 3}
.project-summary{display:flex;align-items:center;flex-wrap:wrap;gap:14px 28px;padding:14px 18px;margin-bottom:18px;background:var(--paper);border:1px solid var(--edge);border-radius:14px}
.summary-count{display:flex;align-items:center;gap:14px;min-width:0}
.summary-holds{flex:1 1 260px;min-width:0;color:var(--gold-ink);overflow-wrap:anywhere}
.summary-holds ul{margin:3px 0 0;padding-left:18px}
.project-summary.attention{background:var(--gold-tint);border-color:var(--warn-edge)}
.card-label{font-size:12px;font-weight:600;color:var(--gold-ink)}
.card-title{font:400 22px/1.25 var(--display);letter-spacing:-.01em}
.card-title .chip{font:12px var(--sans);letter-spacing:0;vertical-align:middle}
.card-line{display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden;color:var(--dim)}
.card-steps{align-self:stretch;margin-top:auto;padding-top:4px;font-size:13px;color:var(--dim)}
.card-foot{display:flex;justify-content:space-between;align-items:center;align-self:stretch;font-size:13px;color:var(--dim)}
.filebtn:focus-visible{outline-offset:-3px}
.skip{position:absolute;left:-9999px}
.skip:focus{left:12px;top:12px;z-index:20;padding:10px 16px;border:2px solid var(--gold-ink);border-radius:10px;background:var(--paper);color:var(--fg)}
.keyhint{margin:18px 8px 0;font-size:12px;color:#9da39a}
kbd{font:11px var(--mono);padding:1px 6px;border:1px solid #69736a;border-radius:5px}
.history{margin:0 0 12px;padding:0;list-style:none}
.history li{padding:12px 0 12px 14px;border-left:3px solid var(--edge);margin-bottom:10px;overflow-wrap:anywhere}
.codebox{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
.codebox label{margin:0}
.codebox input{width:170px!important}

/* project view */
.crumb{display:flex;align-items:center;gap:10px;color:var(--dim);font-size:13px;margin-bottom:14px;flex-wrap:wrap}
.lead{margin-top:8px;color:var(--dim);max-width:68ch;overflow-wrap:anywhere}
.sheet{border-top:4px solid var(--accent)}
.sheet .nextstep{margin:6px 0 20px;font:400 clamp(21px,2.2vw,27px)/1.35 var(--display);overflow-wrap:anywhere}
.facts{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:20px;padding:18px 0;border-top:1px solid var(--edge)}
.facts p:last-child{overflow-wrap:anywhere;white-space:pre-wrap;margin-top:5px}
.sheet details{border-top:1px solid var(--edge);padding:4px 0}
.sheet details details{border-top:0}
.sheet details.action{border-top:0;padding:0}
.sheet details.action>summary{display:none}
.sheet details.action[open]{border-top:1px solid var(--edge);margin-top:14px;padding-top:16px}
.sheet form{padding-bottom:12px}
.sheet .row{margin-bottom:6px}
.sheet pre,#pvtext{white-space:pre-wrap;overflow-wrap:anywhere;max-height:360px;overflow:auto;padding:14px;margin:0 0 12px;border:1px solid var(--edge);border-radius:10px;background:var(--code-bg);font:12px/1.55 var(--mono)}
textarea#pvtext{width:100%;min-height:300px}
.save{display:inline-flex;align-items:center;min-height:40px;margin:10px 10px 0 0;padding:8px 18px;border:1px solid var(--fg);border-radius:10px;color:var(--fg);font-weight:600;font-size:14px;text-decoration:none;background:var(--paper)}
.step{display:flex;flex-wrap:wrap;gap:12px;align-items:flex-start;padding:12px 0;border-bottom:1px solid var(--edge)}
.step:last-child{border-bottom:0}
.step label{margin:0;flex:1;min-width:0;color:var(--fg);font-size:15px;font-weight:400;overflow-wrap:anywhere;cursor:pointer}
.step small{display:block;color:var(--dim)}
.step-needs,.step-answer{flex-basis:100%;margin-left:26px;font-size:13px;color:var(--dim)}
.step-needs ul{margin:4px 0 6px;padding-left:18px;color:var(--fg)}
.step-needs li{margin:2px 0;overflow-wrap:anywhere}
.step-answer{margin-bottom:6px}
.step-answer summary{cursor:pointer;min-height:32px;display:inline-flex;align-items:center}
.step-answer textarea{width:100%;margin-top:6px}
.step-answer .row{margin-top:6px}
.step-question{margin:8px 0 10px;padding:10px 12px;border:1px solid var(--edge);border-radius:10px;background:var(--paper)}
.q-text{margin:0 0 8px;color:var(--fg);font-size:14px;line-height:1.45;overflow-wrap:anywhere}
.q-picks{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 8px}
.q-picks .btn[aria-pressed="true"]{background:var(--fg);color:var(--paper);border-color:var(--fg)}
.q-note{width:100%;box-sizing:border-box;margin:0 0 8px;font:inherit;font-size:13px}
textarea.q-note{resize:vertical}
.q-grant{width:100%;margin:0 0 8px;border-collapse:collapse;font-size:13px}
.q-grant caption{text-align:left;font-weight:600;color:var(--fg);padding-bottom:4px}
.q-grant th{text-align:left;vertical-align:top;padding:3px 10px 3px 0;color:var(--dim);font-weight:400;white-space:nowrap}
.q-grant td{padding:3px 0;color:var(--fg)}
.q-grant code{font-size:12px;overflow-wrap:anywhere}
.q-perm-note{margin:6px 0 0;font-style:italic}
.q-closed{opacity:.62}
.step-answer-note{flex-basis:100%;margin:2px 0 8px 26px;font-size:12px}
.filebtn{display:flex;align-items:center;gap:12px;width:100%;min-height:40px;padding:6px 4px;border:0;border-bottom:1px solid var(--edge);background:none;text-align:left;cursor:pointer}
.filebtn:hover{background:var(--hover-bg)}
.filebtn span:nth-child(2){flex:1;min-width:0;overflow-wrap:anywhere}
.scroll{max-height:280px;overflow:auto}
.form-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));column-gap:18px}
.form-grid .wide{grid-column:1/-1}
.inline{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-top:8px;min-width:0;max-width:100%}
.inline input:not([type=checkbox]),.inline select{width:auto;flex:1 1 130px;min-width:0}

/* step editor */
#briefbox{margin-top:18px;padding-top:6px;border-top:1px solid var(--edge)}
fieldset{margin:18px 0 12px;padding:0;border:0;min-width:0}
legend{padding:0;font:400 19px var(--display)}
.editstep{padding:10px 0;border-bottom:1px solid var(--edge)}
.editstep .fields{display:grid;grid-template-columns:minmax(0,1.4fr) minmax(0,1fr) auto;gap:12px;align-items:end}
.editstep label{margin:0}
.editstep label span{display:block;margin-bottom:6px}
.editstep .removed{display:flex;gap:12px;align-items:center;flex-wrap:wrap}

/* sign in */
.signin{min-height:100vh;display:grid;place-content:center;padding:24px}
.signin-box{width:min(420px,calc(100vw - 32px));overflow:hidden;border:1px solid var(--edge);border-radius:18px;background:var(--paper);box-shadow:0 18px 50px -30px #23251f66}
.signin-art{position:relative;display:block;padding:0;overflow:hidden;background:#15372f;color:#fff;border-bottom:2px dashed #2f5a4a}
.signin-art svg.landscape{display:block;width:100%;height:auto}.signin-art .brand{position:absolute;top:10%;left:50%;transform:translateX(-50%);color:#13382f;font-size:clamp(20px,5vw,26px)}.signin-art .brand svg{color:#13382f}
.signin form{padding:14px 30px 30px}
.signin h1{margin:8px 0;font:400 26px/1.2 var(--display);overflow-wrap:anywhere}
.security-card p{margin:10px 0;max-width:66ch}.security-card input,.security-card textarea{max-width:32rem;display:block}.security-card svg{display:block;margin-top:16px}.security-card button{margin-top:10px}
.signin .msg:empty{margin:0}
.signin label.check{min-height:32px}
@media(max-width:420px){.signin{padding:12px}.signin-art,.signin form{padding:16px}.signin-art svg.landscape{display:none}.signin-art{min-height:64px}.signin-art .brand{position:static;display:flex;padding:14px 16px;transform:none;color:#fffdf2}.signin-art .brand svg{color:var(--accent)}.signin-box{width:calc(100vw - 24px)}}
.scan-head{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:baseline;gap:4px 12px;color:var(--fg)}
.scan-head span{font:13px var(--mono);color:var(--dim)}
.scan progress,#openstatus progress{display:block;accent-color:var(--ok);width:100%;height:12px;margin-top:8px}
#openstatus{width:min(340px,calc(100vw - 32px))}
.scan-result details{margin-top:6px;font-size:14px}
.scan-result summary{cursor:pointer;font-weight:600}
.scan-result .mono{font-size:12px;overflow-wrap:anywhere;padding:6px 0}
.release-info{display:grid;gap:4px;margin:18px 8px 0;color:#c0c7bf;font-size:13px;min-width:0;overflow-wrap:anywhere;grid-template-columns:minmax(0,1fr)}
.release-info summary{cursor:pointer;color:var(--accent)}
.release-info p,.release-info code{display:block;margin:6px 0}
.release-info code{color:var(--paper);font-size:12px;user-select:all}
.release-info button,.release-info a{background:none;border:none;padding:0;color:var(--accent);text-decoration:underline;text-underline-offset:3px;text-align:left;cursor:pointer}
.release-info #installupdate{background:var(--accent);color:var(--rail);padding:9px 12px;border-radius:8px;text-align:center;text-decoration:none;font-weight:700}
@media(forced-colors:active){:focus-visible{outline:3px solid Highlight!important}.btn{border:1px solid ButtonText}}
.signin .btn{width:100%;margin-top:22px}
.signin-help{margin-top:18px;font-size:13px;color:var(--dim)}.signin-help summary{min-height:34px;font-size:13px;color:var(--gold-ink)}.signin-help p{margin:6px 0;line-height:1.5}
.signin code{display:block;margin-top:10px;padding:12px;border-radius:10px;background:var(--mono-bg);font:12px/1.6 var(--mono);overflow-wrap:anywhere}
.feedback-invite{padding:16px clamp(16px,6vw,30px);border-top:1px dashed var(--edge);background:var(--invite-bg);font-size:14px}
.feedback-invite .link{margin-top:4px}
#loginform[hidden]~.feedback-invite{display:none}
.signin-register{margin-top:14px;text-align:center}
.feedback-box{width:min(520px,calc(100vw - 28px));max-height:90dvh;overflow:auto;padding:clamp(16px,4vw,28px);border:1px solid var(--edge);border-radius:16px;background:var(--paper);color:var(--fg);overflow-wrap:anywhere}
.feedback-box::backdrop{background:#12181299}
.feedback-box h2{margin-top:6px;font-size:26px}
.feedback-box p:not(.eyebrow){margin-top:10px}
.feedback-box textarea{display:block}
.feedback-box .link{min-height:40px}
@media(max-width:420px){.feedback-box .row>*{width:100%;justify-content:center}}
.boot{padding:60px 24px;text-align:center;color:var(--dim)}

@media(max-width:800px){
  .shell{display:block}
  .rail{position:sticky;z-index:5;height:auto;max-height:100dvh;padding:10px 16px}
  .brand{padding:0;min-height:42px}
  .menu-toggle{display:grid;position:absolute;right:16px;top:11px}
  #railnav{display:none;margin-top:12px}
  .rail.open #railnav{display:flex}
  .who{margin-top:18px}
  .keyhint{display:none}
  .workspace{padding:22px 16px 48px}
  .ticket{grid-template-columns:minmax(0,1fr);min-height:0}
  .stub{display:none}
  .ticket h2{font-size:28px}
  .facts,.form-grid{grid-template-columns:minmax(0,1fr);gap:14px}
  .form-grid{gap:0}
  .editstep .fields{grid-template-columns:minmax(0,1fr);gap:8px}
  .editstep .fields .link{justify-self:start}
}
.picker{border:1px solid var(--edge);border-radius:12px;margin-top:8px;padding:10px 12px;background:var(--paper)}
.picker .pickbar{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:8px}
.picker .pickpath{font-family:var(--mono);font-size:13px;word-break:break-all}
.pick-list{max-height:220px;overflow-y:auto;display:flex;flex-direction:column;gap:2px}
.pick-dir{display:flex;align-items:center;gap:8px;color:inherit;text-align:left;background:none;border:1px solid transparent;border-radius:8px;padding:6px 10px;font:14px var(--sans);cursor:pointer;min-height:34px}
.pick-dir:hover,.pick-dir:focus-visible{background:var(--bg);border-color:var(--edge)}
.picker .pickact{display:flex;gap:10px;align-items:center;margin-top:8px}
.inceptrack{display:flex;gap:6px;list-style:none;padding:0;margin:0 0 18px;flex-wrap:wrap}
.inceptrack button{display:flex;align-items:center;gap:8px;padding:8px 14px;border:1px solid var(--edge);border-radius:999px;background:var(--paper);font:13px var(--sans);cursor:pointer;min-height:38px;color:inherit}
.inceptrack button b{display:inline-flex;align-items:center;justify-content:center;width:20px;height:20px;border-radius:50%;background:var(--bg);font-size:12px}
.inceptrack button[aria-current=step]{border-color:var(--accent);background:var(--bg)}
.inceptrack button[aria-current=step] b{background:var(--accent);color:#221a08}
.card.flat{border-style:dashed;box-shadow:none;margin-top:12px}
.assistcard{border-color:var(--accent);border-style:solid;background:color-mix(in srgb,var(--accent) 6%,var(--paper))}
.assistcard h3{margin-top:0}
.assistcard label{display:block;margin-top:10px}
.assistdetail{margin-top:8px}
.assistdetail textarea{width:100%;box-sizing:border-box;font-size:12px;background:var(--bg)}
.ipane textarea{width:100%;box-sizing:border-box}
.fieldhelp{font-size:13px;color:var(--dim);margin:2px 0 4px}
.stepcard h4{margin:0;font-size:15px}
.stepcard label{display:block;margin-top:12px}
.stepcard input:not([type=checkbox]),.stepcard select{width:100%;box-sizing:border-box}
.stepcard .form-grid input,.stepcard .form-grid select{width:100%}
.depset{border:1px solid var(--edge);border-radius:10px;margin-top:12px;padding:8px 12px}
.depset legend{font-size:13px;padding:0 6px}
.dep-row{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-top:6px}
.dep-row select{width:auto;min-width:170px}
.checkrow{display:flex;align-items:center;gap:8px;margin-top:12px}
.mapsummary{font-size:14px;margin:4px 0 14px;color:var(--dim)}
.maplayer{margin-top:14px}
.maplayer h3{font-size:13px;text-transform:uppercase;letter-spacing:.06em;color:var(--dim);margin:0 0 6px}
.maplane{display:flex;gap:10px;flex-wrap:wrap;border-left:3px solid var(--accent);padding-left:12px}
.mapstep{border:1px solid var(--edge);border-radius:10px;padding:8px 12px;background:var(--paper);min-width:180px;max-width:320px}
.mapstep.unproven{border-style:dashed}
.depnote{display:block;font-size:12px;margin-top:4px}
.depnote.hard{color:var(--fg);font-weight:600}
.depnote.hard::before{content:"\25A0  ";color:var(--accent)}
.depnote.soft{color:var(--dim)}
.depnote.soft::before{content:"\25A1  ";color:var(--dim)}
@media(forced-colors:active){input[type=checkbox]{appearance:auto}input[type=checkbox]::after{display:none}.navbtn[aria-current=page]{border:1px solid}}

/* dark theme - explicit choice wins; absent a choice, the system decides.
   The media-query block mirrors the attribute block deliberately: media
   queries cannot join a selector list, so the pair stays side by side. */
html[data-theme="dark"]{--input-bg:#1e2721;--bg:#0e1310;--paper:#161d18;--panel:#161d18;--fg:#e4e8de;--dim:#a2ab9f;--edge:#2b352d;--edge-strong:#5b675d;--gold-ink:#e8ba5d;--ok:#67c491;--warn:#e2ab55;--bad:#ec7d63;--bad-tint:#2a1a16;--bad-edge:#6b3a2f;--warn-tint:#2a2113;--warn-edge:#6b5326;--ok-tint:#15251c;--ok-edge:#2d5a40;--gold-tint:#26200f;--code-bg:#121a14;--mono-bg:#1a221c;--hover-bg:#1e2721;--drop-bg:#1a231d;--invite-bg:#18211b;--ring-track:#2c352e;--ring-dash:#4a554c;--btn-dark-hover:#d6dbd1;--dz-edge:#a45442;--dz-fg:#ec7d63;--dz-tint:rgba(236,125,99,.08)}
@media (prefers-color-scheme:dark){
html:not([data-theme]){--input-bg:#1e2721;--bg:#0e1310;--paper:#161d18;--panel:#161d18;--fg:#e4e8de;--dim:#a2ab9f;--edge:#2b352d;--edge-strong:#5b675d;--gold-ink:#e8ba5d;--ok:#67c491;--warn:#e2ab55;--bad:#ec7d63;--bad-tint:#2a1a16;--bad-edge:#6b3a2f;--warn-tint:#2a2113;--warn-edge:#6b5326;--ok-tint:#15251c;--ok-edge:#2d5a40;--gold-tint:#26200f;--code-bg:#121a14;--mono-bg:#1a221c;--hover-bg:#1e2721;--drop-bg:#1a231d;--invite-bg:#18211b;--ring-track:#2c352e;--ring-dash:#4a554c;--btn-dark-hover:#d6dbd1;--dz-edge:#a45442;--dz-fg:#ec7d63;--dz-tint:rgba(236,125,99,.08)}
}
/* the sign-in landscape turns to night: the moon where the sun was, stars
   out, mountains in cool silhouette - and the road home stays warm-lit */
.lq-stars,.lq-craters{opacity:0;transition:opacity .8s}
html[data-theme="dark"] .lq-stars{opacity:1}
html[data-theme="dark"] .lq-craters{opacity:1}
html[data-theme="dark"] #lq-sky stop:nth-child(1){stop-color:#0a1622}
html[data-theme="dark"] #lq-sky stop:nth-child(2){stop-color:#14283c}
html[data-theme="dark"] #lq-sky stop:nth-child(3){stop-color:#1e3a4e}
html[data-theme="dark"] .lq-sunhalo{fill:#3d4f68;opacity:.55}
html[data-theme="dark"] .lq-suncore{fill:#e8eef5}
html[data-theme="dark"] .lq-clouds{fill:#3c5068;opacity:.55}
html[data-theme="dark"] .lq-birds{opacity:0}
html[data-theme="dark"] .lq-m1{fill:#31455a}
html[data-theme="dark"] .lq-m2{fill:#2a3d4e}
html[data-theme="dark"] .lq-snow{fill:#aebfd4}
html[data-theme="dark"] .lq-m3{fill:#233646}
html[data-theme="dark"] .lq-m4{fill:#1c2e3b}
html[data-theme="dark"] .lq-m5{fill:#16262f}
html[data-theme="dark"] .lq-m6{fill:#101e26}
html[data-theme="dark"] #lq-road stop:nth-child(1){stop-color:#e3c47a}
html[data-theme="dark"] #lq-road stop:nth-child(2){stop-color:#c89a36}
html[data-theme="dark"] .signin-art .brand{color:#eaf0f6}
@media (prefers-color-scheme:dark){
html:not([data-theme]) .lq-stars{opacity:1}
html:not([data-theme]) .lq-craters{opacity:1}
html:not([data-theme]) #lq-sky stop:nth-child(1){stop-color:#0a1622}
html:not([data-theme]) #lq-sky stop:nth-child(2){stop-color:#14283c}
html:not([data-theme]) #lq-sky stop:nth-child(3){stop-color:#1e3a4e}
html:not([data-theme]) .lq-sunhalo{fill:#3d4f68;opacity:.55}
html:not([data-theme]) .lq-suncore{fill:#e8eef5}
html:not([data-theme]) .lq-clouds{fill:#3c5068;opacity:.55}
html:not([data-theme]) .lq-birds{opacity:0}
html:not([data-theme]) .lq-m1{fill:#31455a}
html:not([data-theme]) .lq-m2{fill:#2a3d4e}
html:not([data-theme]) .lq-snow{fill:#aebfd4}
html:not([data-theme]) .lq-m3{fill:#233646}
html:not([data-theme]) .lq-m4{fill:#1c2e3b}
html:not([data-theme]) .lq-m5{fill:#16262f}
html:not([data-theme]) .lq-m6{fill:#101e26}
html:not([data-theme]) #lq-road stop:nth-child(1){stop-color:#e3c47a}
html:not([data-theme]) #lq-road stop:nth-child(2){stop-color:#c89a36}
html:not([data-theme]) .signin-art .brand{color:#eaf0f6}
}
/* colorblind-safe mode: Okabe-Ito pairs - blue, amber, vermillion - so
   status never rides on a red-green distinction alone. Chips already carry
   text; this keeps the color channel honest where it adds emphasis. */
html[data-cb]{--ok:#0072b2;--warn:#e69f00;--bad:#d55e00;--ok-tint:#e8f1f7;--ok-edge:#9dc3dd;--warn-tint:#fbf0d9;--warn-edge:#dfc084;--bad-tint:#fbe9dd;--bad-edge:#e5b49a}
html[data-cb][data-theme="dark"]{--ok:#56b4e9;--warn:#e69f00;--bad:#ec7d63;--ok-tint:#12222e;--ok-edge:#2d566e;--warn-tint:#2a2113;--warn-edge:#6b5326;--bad-tint:#2a1a16;--bad-edge:#6b3a2f}
@media (prefers-color-scheme:dark){
html[data-cb]:not([data-theme]){--ok:#56b4e9;--warn:#e69f00;--bad:#ec7d63;--ok-tint:#12222e;--ok-edge:#2d566e;--warn-tint:#2a2113;--warn-edge:#6b5326;--bad-tint:#2a1a16;--bad-edge:#6b3a2f}
}
/* display preferences control in the rail */
.displayprefs{margin-top:10px;border-top:1px solid #343a36;padding:8px 8px 0}
.displayprefs summary{cursor:pointer;font-size:12.5px;color:#9da39a;list-style:none;display:flex;align-items:center;gap:7px}
.displayprefs summary::-webkit-details-marker{display:none}
.displayprefs summary::before{content:'';width:12px;height:12px;border-radius:50%;background:linear-gradient(100deg,#f1be56 50%,#15372f 50%);border:1px solid #454c47;flex:none}
.displayprefs[open] summary{color:#eaece6}
.displayprefs .dp-body{padding:8px 0 2px;display:grid;gap:7px}
.displayprefs label{display:flex;align-items:center;gap:8px;font-size:12.5px;color:#c0c7bf;cursor:pointer}
.displayprefs input[type=radio],.displayprefs input[type=checkbox]{accent-color:#f1be56;width:14px;height:14px;margin:0}
/* danger zone - visually unmistakable, separated from everyday controls */
.dangerzone{border-color:var(--dz-edge);background:linear-gradient(0deg,var(--dz-tint),var(--dz-tint)),var(--paper)}
.dangerzone>h2{color:var(--dz-fg)}
.dangerzone details{margin-top:10px}
.dangerzone summary{cursor:pointer;font-weight:600;color:var(--dz-fg)}
.dangerzone .dz-note{margin-top:12px;padding-top:10px;border-top:1px solid rgba(180,69,63,.25)}
.btn.bad{border-color:var(--dz-edge);color:var(--dz-fg);background:transparent}
.btn.bad:not(:disabled):hover{background:var(--dz-edge);color:#fff}
.btn.bad:disabled{opacity:.45;cursor:not-allowed}
/* connect-agents tool catalog */
.mcptools{display:grid;gap:10px;margin-top:12px}
.mcptool{display:grid;grid-template-columns:minmax(150px,max-content) 1fr;gap:6px 14px;align-items:baseline}
.mcptool code{font-size:13px;color:var(--accent);white-space:nowrap}
.mcptool span{color:var(--dim);font-size:14px}
.plainlist{margin:10px 0 0;padding-left:22px;display:grid;gap:8px}
.plainlist code{font-size:13px}
@media(max-width:640px){.mcptool{grid-template-columns:1fr}}
/* brand badge + linked wordmark + resource links */
.brandmark{width:28px;height:28px;display:block;border-radius:6px}
.brand .wordmark{color:#fff;text-decoration:none;font:inherit;letter-spacing:inherit}
.brand .wordmark:hover{text-decoration:underline;text-underline-offset:4px}
.signin-art .brand .wordmark{text-shadow:0 1px 8px rgba(0,0,0,.35)}
.reslinks{display:flex;flex-wrap:wrap;gap:4px 14px;padding:6px 8px 2px;margin-top:6px;border-top:1px solid rgba(255,255,255,.12)}
.reslinks a{color:var(--dim);font-size:12.5px;text-decoration:none}
.reslinks a:hover{color:var(--fg);text-decoration:underline;text-underline-offset:3px}
.reslinks a:focus-visible{outline-offset:2px}
@media(prefers-reduced-motion:reduce){*,*::before,*::after{animation:none!important;transition:none!important}}
`;
