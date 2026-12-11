// Single-page owner panel. Plain HTML/CSS/JS, no build step.
// Visual language: frosted "liquid glass" surfaces over a soft colour mesh, two themes (light / dark).

const LIGHT_VARS = `color-scheme:light;--bg:#eef1f7;--fg:#1d1d1f;--fg-2:#5b5b63;--fg-3:#8e8e93;--line:rgba(60,60,67,.11);--line-2:rgba(60,60,67,.2);
--glass:rgba(255,255,255,.36);--glass-2:rgba(255,255,255,.66);--glass-edge:rgba(255,255,255,.7);
--glass-hl:linear-gradient(145deg,rgba(255,255,255,.98),rgba(255,255,255,.25) 32%,rgba(255,255,255,0) 55%,rgba(255,255,255,.6));
--glass-in:inset 0 1px 0 rgba(255,255,255,.9),inset 0 -1px 0 rgba(255,255,255,.3);
--shadow:0 1px 1px rgba(30,40,80,.03),0 14px 40px -14px rgba(30,45,95,.2);--shadow-lg:0 34px 90px -24px rgba(30,45,95,.38);
--card:rgba(255,255,255,.44);--card-edge:rgba(255,255,255,.75);--card-hover:rgba(255,255,255,.72);--field:rgba(255,255,255,.66);
--fill:rgba(118,118,128,.1);--seg-on:rgba(255,255,255,.95);--btn-bg:rgba(255,255,255,.62);
--add-bg:rgba(52,199,89,.14);--add-fg:#1c7a36;--del-bg:rgba(255,59,48,.1);--del-fg:#b4271d;--warn-bg:rgba(255,204,0,.16);--warn-line:rgba(230,160,0,.32);--warn-fg:#8a5a00;
--term:rgba(24,26,34,.92);--scrim:rgba(20,28,50,.16);
--mesh:radial-gradient(46vw 42vw at 4% 6%,rgba(90,160,255,.55),transparent 70%),radial-gradient(40vw 38vw at 98% 2%,rgba(244,114,182,.4),transparent 70%),radial-gradient(48vw 44vw at 92% 98%,rgba(45,212,191,.4),transparent 70%),radial-gradient(42vw 40vw at 6% 100%,rgba(251,191,36,.34),transparent 70%),radial-gradient(36vw 34vw at 58% 40%,rgba(167,139,250,.38),transparent 70%),radial-gradient(34vw 32vw at 30% 62%,rgba(96,165,250,.32),transparent 70%),radial-gradient(30vw 30vw at 78% 58%,rgba(251,146,160,.26),transparent 70%),linear-gradient(170deg,#e9eff9,#f3edf8)`;

const DARK_VARS = `color-scheme:dark;--bg:#0b0d14;--fg:#f5f5f7;--fg-2:#aeaeb7;--fg-3:#75757e;--line:rgba(255,255,255,.08);--line-2:rgba(255,255,255,.16);
--glass:rgba(34,37,50,.46);--glass-2:rgba(30,32,44,.74);--glass-edge:rgba(255,255,255,.1);
--glass-hl:linear-gradient(145deg,rgba(255,255,255,.3),rgba(255,255,255,.05) 32%,rgba(255,255,255,0) 55%,rgba(255,255,255,.14));
--glass-in:inset 0 1px 0 rgba(255,255,255,.1);
--shadow:0 14px 40px -14px rgba(0,0,0,.6);--shadow-lg:0 34px 90px -24px rgba(0,0,0,.85);
--card:rgba(255,255,255,.05);--card-edge:rgba(255,255,255,.08);--card-hover:rgba(255,255,255,.09);--field:rgba(0,0,0,.24);
--fill:rgba(118,118,128,.22);--seg-on:rgba(255,255,255,.16);--btn-bg:rgba(255,255,255,.08);
--add-bg:rgba(48,209,88,.15);--add-fg:#7ee09a;--del-bg:rgba(255,69,58,.15);--del-fg:#ff9d96;--warn-bg:rgba(255,214,10,.12);--warn-line:rgba(255,214,10,.28);--warn-fg:#ffd866;
--term:rgba(8,9,14,.85);--scrim:rgba(0,0,0,.4);
--mesh:radial-gradient(46vw 42vw at 4% 6%,rgba(59,110,246,.48),transparent 70%),radial-gradient(40vw 38vw at 98% 2%,rgba(217,70,239,.34),transparent 70%),radial-gradient(48vw 44vw at 92% 98%,rgba(20,184,166,.32),transparent 70%),radial-gradient(42vw 40vw at 6% 100%,rgba(249,115,22,.16),transparent 70%),radial-gradient(36vw 34vw at 58% 40%,rgba(99,102,241,.32),transparent 70%),radial-gradient(34vw 32vw at 30% 62%,rgba(14,165,233,.24),transparent 70%),radial-gradient(30vw 30vw at 78% 58%,rgba(236,72,153,.22),transparent 70%),linear-gradient(170deg,#0b0e16,#100c18)`;

/** Frosted surface + gradient rim highlight for every selector in `sel` (comma separated). */
function glass(sel: string, strong = false): string {
  const list = sel.split(",").map((s) => s.trim());
  return `${list.join(",")}{position:relative;background:var(${strong ? "--glass-2" : "--glass"});-webkit-backdrop-filter:blur(30px) saturate(190%);backdrop-filter:blur(30px) saturate(190%);border:1px solid var(--glass-edge);box-shadow:var(--glass-in),var(${strong ? "--shadow-lg" : "--shadow"})}
${list.map((s) => s + "::before").join(",")}{content:"";position:absolute;inset:-1px;border-radius:inherit;padding:1px;background:var(--glass-hl);-webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask-composite:exclude;pointer-events:none;z-index:1}`;
}

export const BASE_CSS = `
:root,[data-theme=light]{${LIGHT_VARS}}
[data-theme=dark]{${DARK_VARS}}
@media (prefers-color-scheme:dark){:root:not([data-theme]){${DARK_VARS}}}
:root{--accent:#007aff;--blue:#0a84ff;--violet:#af52de;--green:#34c759;--orange:#ff9500;--teal:#30b0c7;--amber:#ffcc00;--red:#ff3b30;--bad:#e5362c;
--r-xl:26px;--r-lg:18px;--r-md:12px;--r-sm:8px;--ease:cubic-bezier(.22,1,.36,1)}
*{box-sizing:border-box}
html{-webkit-text-size-adjust:100%;background:var(--bg)}
body{margin:0;min-height:100vh;color:var(--fg);font:14px/1.6 -apple-system,BlinkMacSystemFont,"SF Pro Text","Segoe UI","PingFang SC","Hiragino Sans GB","Microsoft YaHei",sans-serif;-webkit-font-smoothing:antialiased;letter-spacing:-.003em}
body::before{content:"";position:fixed;inset:0;z-index:-1;background:var(--mesh);pointer-events:none}
input,textarea,select,button{font:inherit;color:inherit}
a{color:inherit}
code,.mono{font-family:ui-monospace,"SF Mono",SFMono-Regular,Menlo,monospace}
.input,input[type=text],input[type=password],input[type=url],input[type=number],textarea,select{width:100%;background:var(--field);border:1px solid var(--line);border-radius:var(--r-md);padding:10px 14px;outline:none;box-shadow:inset 0 1px 2px rgba(0,0,0,.03);transition:border-color .15s,box-shadow .15s,background .15s}
input:focus,textarea:focus,select:focus{border-color:color-mix(in srgb,var(--accent) 60%,transparent);background:var(--card-hover);box-shadow:0 0 0 4px color-mix(in srgb,var(--accent) 18%,transparent)}
textarea{font-family:ui-monospace,"SF Mono",Menlo,monospace;font-size:13px;line-height:1.65;resize:vertical}
::placeholder{color:var(--fg-3)}
.btn,button{display:inline-flex;align-items:center;justify-content:center;gap:6px;height:38px;padding:0 16px;border-radius:999px;border:1px solid var(--card-edge);background:var(--btn-bg);color:var(--fg);font-weight:600;font-size:13px;cursor:pointer;white-space:nowrap;box-shadow:var(--glass-in),0 1px 2px rgba(0,0,0,.05);transition:transform .2s var(--ease),background .15s,box-shadow .15s,filter .15s}
button:hover{background:var(--card-hover)}
button:active{transform:scale(.96)}
button.primary{background:linear-gradient(180deg,#3a9bff,#0a6cff);color:#fff;border-color:transparent;box-shadow:inset 0 1px 0 rgba(255,255,255,.4),inset 0 -1px 0 rgba(0,0,0,.08),0 8px 20px -8px rgba(0,110,255,.65)}
button.primary:hover{filter:brightness(1.06);background:linear-gradient(180deg,#3a9bff,#0a6cff)}
button.danger{color:var(--bad)}
button.danger:hover{background:color-mix(in srgb,var(--red) 10%,var(--card-hover))}
button.ghost{border-color:transparent;background:transparent;box-shadow:none}
button.ghost:hover{background:var(--fill)}
button:disabled{opacity:.5;cursor:default;transform:none}
button .i{width:16px;height:16px}
label{display:block;font-size:12px;font-weight:600;color:var(--fg-2);margin-bottom:6px}
.err{color:var(--bad)}
.i{width:18px;height:18px;flex-shrink:0;display:inline-block;vertical-align:middle}
.logo{display:block;filter:drop-shadow(0 6px 12px rgba(40,60,140,.18))}
${glass(".glass")}
@supports not ((backdrop-filter:blur(1px)) or (-webkit-backdrop-filter:blur(1px))){:root{--glass:var(--glass-2)}}
`;

const PANEL_CSS = `
.wrap{max-width:1120px;margin:0 auto;padding:22px 28px 64px}
.top{display:flex;align-items:center;gap:14px;padding:4px 4px 18px}
.brand{display:flex;align-items:center;gap:11px;text-decoration:none}
.brand b{font-size:17px;font-weight:700;letter-spacing:.02em}
.top .right{margin-left:auto;display:flex;align-items:center;gap:8px}
.icon-btn{width:38px;height:38px;padding:0;color:var(--fg-2)}
.icon-btn:hover{color:var(--fg)}
.ver{font-size:12px;color:var(--fg-3);margin-right:4px}
${glass(".navbar")}
.navbar{display:flex;width:max-content;max-width:100%;margin:0 auto 26px;padding:5px;border-radius:999px;position:sticky;top:14px;z-index:20}
.navbar nav{display:flex;gap:2px}
.navbar nav a{position:relative;z-index:2;display:flex;align-items:center;gap:7px;padding:8px 18px;border-radius:999px;color:var(--fg-2);text-decoration:none;font-weight:600;font-size:14px;transition:background .2s,color .2s,box-shadow .2s;cursor:pointer;white-space:nowrap}
.navbar nav a:hover{color:var(--fg)}
.navbar nav a.on{color:var(--fg);background:var(--seg-on);box-shadow:0 1px 1px rgba(0,0,0,.04),0 4px 14px -4px rgba(30,45,95,.22),inset 0 1px 0 rgba(255,255,255,.7)}
.navbar nav a .i{display:none}
.navbar nav a .short{display:none}
.nbadge{min-width:19px;height:19px;padding:0 6px;border-radius:999px;background:var(--red);color:#fff;font-size:11px;font-weight:700;display:inline-flex;align-items:center;justify-content:center;box-shadow:0 2px 6px -1px rgba(255,59,48,.5)}
main{animation:rise .45s var(--ease)}
@keyframes rise{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}
.stagger>*{animation:rise .45s var(--ease) both}
.stagger>*:nth-child(2){animation-delay:.05s}.stagger>*:nth-child(3){animation-delay:.1s}.stagger>*:nth-child(4){animation-delay:.15s}

/* panels */
${glass(".panel")}
.panel{border-radius:var(--r-xl);margin-bottom:22px}
.panel-h{display:flex;align-items:flex-start;gap:16px;padding:22px 24px 16px}
.panel-h h2{margin:0;font-size:19px;font-weight:700;letter-spacing:-.01em;line-height:1.3;display:flex;align-items:center;gap:10px;flex-wrap:wrap}
.panel-h p{margin:4px 0 0;font-size:13px;color:var(--fg-2)}
.panel-a{margin-left:auto;display:flex;gap:8px;flex-wrap:wrap;justify-content:flex-end}
.panel-b{padding:4px 24px 24px}
.panel-b.flush{padding:0 10px 10px}
.panel-b.scroll{max-height:640px;overflow:auto}
.count{font-size:12px;font-weight:700;padding:1px 9px;border-radius:999px;background:var(--fill);color:var(--fg-2)}
.grid2{display:grid;grid-template-columns:1fr 1fr;gap:22px;align-items:start}
.grid2>.panel{margin-bottom:0}
.muted{color:var(--fg-2)}.dim{color:var(--fg-3)}.small{font-size:12.5px}
.sdot{width:8px;height:8px;border-radius:50%;background:var(--fg-3);flex-shrink:0}
.sdot.on{background:var(--green);box-shadow:0 0 0 3px color-mix(in srgb,var(--green) 22%,transparent)}

/* inner cards: translucent, no blur */
.tile,.prop,.dev,.q-item{background:var(--card);border:1px solid var(--card-edge);box-shadow:var(--glass-in)}

/* timeline */
.tl{position:relative;padding-left:2px}
.tl-item{position:relative;display:flex;gap:14px;padding:0 0 18px}
.tl-item:last-child{padding-bottom:0}
.tl-item::before{content:"";position:absolute;left:15px;top:34px;bottom:2px;width:1.5px;background:var(--line-2);opacity:.6}
.tl-item:last-child::before{display:none}
.tl-dot{--c:var(--blue);width:32px;height:32px;border-radius:10px;flex-shrink:0;display:flex;align-items:center;justify-content:center;background:color-mix(in srgb,var(--c) 15%,transparent);color:var(--c)}
.tl-dot .i{width:16px;height:16px}
.tl-body{min-width:0;flex:1;padding-top:3px}
.tl-line{display:flex;gap:8px;align-items:baseline;flex-wrap:wrap}
.tl-line b{font-weight:650}
.tl-meta{margin-left:auto;font-size:12px;color:var(--fg-3);white-space:nowrap}
.tl-note{font-size:13px;color:var(--fg-2);margin-top:2px}

/* badges & chips */
.badge{display:inline-flex;align-items:center;gap:5px;height:22px;padding:0 9px;border-radius:999px;font-size:11.5px;font-weight:700;white-space:nowrap}
.b-green{background:color-mix(in srgb,var(--green) 16%,transparent);color:color-mix(in srgb,var(--green) 62%,var(--fg))}
.b-blue{background:color-mix(in srgb,var(--blue) 14%,transparent);color:color-mix(in srgb,var(--blue) 78%,var(--fg))}
.b-violet{background:color-mix(in srgb,var(--violet) 14%,transparent);color:color-mix(in srgb,var(--violet) 78%,var(--fg))}
.b-red{background:color-mix(in srgb,var(--red) 13%,transparent);color:color-mix(in srgb,var(--red) 80%,var(--fg))}
.b-orange{background:color-mix(in srgb,var(--orange) 15%,transparent);color:color-mix(in srgb,var(--orange) 70%,var(--fg))}
.b-gray{background:var(--fill);color:var(--fg-2)}
.tag{display:inline-flex;align-items:center;height:22px;padding:0 9px;border-radius:999px;background:var(--fill);color:var(--fg-2);font-size:11.5px;font-weight:600;margin:0 5px 5px 0}
.pills{display:flex;gap:6px;flex-wrap:wrap}
.pill{display:inline-flex;align-items:center;gap:7px;height:34px;padding:0 14px;border-radius:999px;border:1px solid transparent;background:var(--fill);color:var(--fg-2);font-weight:600;font-size:13px;cursor:pointer;transition:all .2s;box-shadow:none}
.pill:hover{color:var(--fg);background:var(--card-hover)}
.pill.on{background:color-mix(in srgb,var(--accent) 14%,transparent);border-color:color-mix(in srgb,var(--accent) 28%,transparent);color:var(--accent)}
.pill .i{width:15px;height:15px}
.pill .n{font-size:11px;font-weight:700;padding:0 7px;border-radius:999px;background:var(--fill);color:var(--fg-2)}
.pill.on .n{background:color-mix(in srgb,var(--accent) 16%,transparent);color:var(--accent)}
.seg{display:inline-flex;padding:3px;border-radius:999px;background:var(--fill);gap:2px}
.seg button{height:30px;padding:0 14px;border:0;background:transparent;box-shadow:none;color:var(--fg-2);font-size:12.5px}
.seg button:hover{background:transparent;color:var(--fg)}
.seg button.on{background:var(--seg-on);color:var(--fg);box-shadow:0 1px 3px rgba(0,0,0,.08),0 3px 10px -4px rgba(30,45,95,.2)}

/* toolbar */
.toolbar{display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-bottom:14px}
.search{position:relative;flex:1;min-width:220px}
.search .i{position:absolute;left:14px;top:50%;transform:translateY(-50%);color:var(--fg-3);width:17px;height:17px}
.search input{padding-left:40px;border-radius:999px;height:42px}

/* card tiles */
.tiles{display:grid;grid-template-columns:repeat(auto-fill,minmax(280px,1fr));gap:14px}
.tile{position:relative;display:flex;flex-direction:column;gap:10px;padding:18px 18px 15px;border-radius:var(--r-lg);cursor:pointer;transition:transform .25s var(--ease),box-shadow .25s,background .2s;min-height:168px}
.tile:hover{transform:translateY(-2px);background:var(--card-hover);box-shadow:var(--glass-in),var(--shadow)}
.tile-h{display:flex;align-items:center;gap:12px}
.cat-ic{--c:var(--blue);width:38px;height:38px;border-radius:11px;display:flex;align-items:center;justify-content:center;background:linear-gradient(160deg,color-mix(in srgb,var(--c) 70%,#fff),var(--c));color:#fff;flex-shrink:0;box-shadow:inset 0 1px 0 rgba(255,255,255,.45),0 6px 14px -6px color-mix(in srgb,var(--c) 70%,transparent)}
.cat-ic .i{width:19px;height:19px}
.tile-t{min-width:0}
.tile-t b{display:block;font-size:15px;font-weight:650;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.slug{font-family:ui-monospace,"SF Mono",Menlo,monospace;font-size:11.5px;color:var(--fg-3)}
.tile-s{font-size:13px;color:var(--fg-2);display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;min-height:2.9em}
.tile-f{margin-top:auto;display:flex;align-items:center;gap:6px;font-size:12px;color:var(--fg-3);padding-top:10px;border-top:1px solid var(--line)}
.tile-f .i{width:14px;height:14px}
.tile-f .ver-b{margin-left:auto;font-weight:700;color:var(--fg-2);background:var(--fill);padding:0 8px;border-radius:999px}

/* proposals */
.prop{border-radius:var(--r-lg);margin-bottom:14px;overflow:hidden}
.prop:last-child{margin-bottom:0}
.prop-h{display:flex;align-items:center;gap:12px;padding:16px 18px;flex-wrap:wrap}
.prop-meta{margin-left:auto;display:flex;align-items:center;gap:6px;font-size:12px;color:var(--fg-3)}
.prop-meta .i{width:15px;height:15px}
.prop-note{padding:0 18px 14px;font-size:13.5px;color:var(--fg)}
.prop-note .i{width:15px;height:15px;color:var(--fg-3);margin-right:6px;vertical-align:-2px}
.prop-b{padding:0 18px}
.prop-f{display:flex;gap:8px;justify-content:flex-end;padding:14px 18px 16px;flex-wrap:wrap}
.prop .edit{padding:4px 0 6px}
.diff{font-family:ui-monospace,"SF Mono",Menlo,monospace;font-size:12.5px;line-height:1.7;white-space:pre-wrap;word-break:break-word;background:var(--field);border:1px solid var(--line);border-radius:var(--r-md);padding:10px 0;max-height:460px;overflow:auto}
.diff div{padding:0 14px 0 34px;position:relative}
.diff .a{background:var(--add-bg);color:var(--add-fg)}
.diff .d{background:var(--del-bg);color:var(--del-fg)}
.diff .a::before,.diff .d::before{position:absolute;left:14px;font-weight:700}
.diff .a::before{content:"+"}.diff .d::before{content:"−"}
.md-box{background:var(--field);border:1px solid var(--line);border-radius:var(--r-md);padding:4px 18px}

/* markdown */
.md{font-size:14px;line-height:1.75}
.md h1{font-size:19px;margin:18px 0 8px}
.md h2{font-size:15px;font-weight:700;margin:20px 0 8px;display:flex;align-items:center;gap:9px}
.md h2::before{content:"";width:4px;height:15px;border-radius:2px;background:var(--c,var(--blue))}
.md h3{font-size:14px;margin:14px 0 6px}
.md p,.md ul,.md ol{margin:8px 0}
.md ul{list-style:none;padding-left:4px}
.md ul li{position:relative;padding-left:18px;margin:4px 0}
.md ul li::before{content:"";position:absolute;left:3px;top:.72em;width:6px;height:6px;border-radius:50%;background:var(--fg-3)}
.md ol{padding-left:22px}
.md code{font-size:12.5px;background:var(--fill);padding:2px 6px;border-radius:6px}
.md pre{background:var(--term);color:#ecebf0;padding:14px 16px;border-radius:var(--r-md);overflow:auto}
.md pre code{background:none;padding:0;color:inherit}
.md table{border-collapse:separate;border-spacing:0;margin:10px 0;font-size:13px;border:1px solid var(--line);border-radius:var(--r-sm);overflow:hidden}
.md td,.md th{border-bottom:1px solid var(--line);padding:7px 12px;text-align:left}
.md th{background:var(--fill);font-weight:650}
.md tr:last-child td{border-bottom:0}
.md a{color:var(--accent)}

/* onboarding checklist */
${glass(".setup")}
.setup{border-radius:var(--r-xl);margin-bottom:22px}
.setup-h{display:flex;align-items:center;gap:16px;padding:20px 22px 20px 24px;cursor:pointer;user-select:none}
.setup-h h2{margin:0;font-size:19px;font-weight:700;letter-spacing:-.01em;display:flex;align-items:center;gap:8px}
.setup-h h2 .i{width:20px;height:20px;color:var(--green)}
.setup-h p{margin:3px 0 0;font-size:13px;color:var(--fg-2)}
.setup-h .grow{flex:1;min-width:0}
.setup-prog{display:flex;align-items:center;gap:12px;flex-shrink:0}
.setup-prog b{font-size:13px;font-weight:700;color:var(--fg-2);font-variant-numeric:tabular-nums}
.pbar{width:150px;height:6px;border-radius:999px;background:var(--fill);overflow:hidden}
.pbar i{display:block;height:100%;border-radius:inherit;background:linear-gradient(90deg,#34c759,#30d158);transition:width .7s var(--ease)}
.setup-h .icon-btn{width:34px;height:34px;flex-shrink:0;transition:transform .3s var(--ease)}
.setup.closed .setup-h .icon-btn{transform:rotate(-90deg)}
.setup.closed .stl{display:none}
.stl{padding:0 24px 22px}
.st{position:relative;display:flex;gap:14px;padding:9px 0}
.st::before{content:"";position:absolute;left:13px;top:41px;bottom:-9px;width:2px;border-radius:2px;background:var(--line-2);opacity:.7}
.st:last-child::before{display:none}
.st.done::before{background:var(--green);opacity:.45}
.st-n{width:28px;height:28px;border-radius:50%;flex-shrink:0;display:flex;align-items:center;justify-content:center;font-size:13px;font-weight:700;background:var(--fill);color:var(--fg-3);transition:all .3s var(--ease)}
.st-n .i{width:15px;height:15px;stroke-width:2.6}
.st.done .st-n{background:var(--green);color:#fff;box-shadow:inset 0 1px 0 rgba(255,255,255,.35),0 4px 10px -3px rgba(52,199,89,.6)}
.st.done.skip .st-n{background:var(--fill);color:var(--fg-3);box-shadow:none}
.st.done.skip .st-d{color:var(--fg-3)}
.st.cur .st-n{background:var(--accent);color:#fff;box-shadow:0 0 0 5px color-mix(in srgb,var(--accent) 18%,transparent)}
.st-b{flex:1;min-width:0;padding-top:3px}
.st-t{display:flex;align-items:baseline;gap:10px;flex-wrap:wrap}
.st-t b{font-size:14.5px;font-weight:650}
.st.todo .st-t b{color:var(--fg-2);font-weight:600}
.st-d{font-size:12.5px;color:var(--fg-3)}
.st.done .st-d{color:color-mix(in srgb,var(--green) 65%,var(--fg))}
.st-d a{color:var(--accent);cursor:pointer;text-decoration:none;margin-left:6px}
.st-x{margin-top:12px;padding:16px 18px;border-radius:var(--r-lg);background:var(--card);border:1px solid var(--card-edge);box-shadow:var(--glass-in);font-size:13.5px;animation:rise .4s var(--ease)}
.st-x>p{margin:0 0 12px;color:var(--fg)}
.st-x .acts{display:flex;gap:8px;flex-wrap:wrap;margin-top:14px}
.st-x .urlbox{margin:4px 0 12px}
.st-x .term{margin-top:14px}
.tips{list-style:none;margin:14px 0 0;padding:0;display:flex;flex-direction:column;gap:8px}
.tips li{display:flex;gap:9px;font-size:12.5px;color:var(--fg-2);line-height:1.6}
.tips li .i{width:15px;height:15px;margin-top:3px;color:var(--fg-3)}
.tips code{font-size:12px;background:var(--fill);padding:1px 5px;border-radius:5px}
.wait{display:flex;align-items:center;gap:10px;margin-top:14px;font-size:13px;color:var(--fg-2)}
.spin{width:16px;height:16px;border-radius:50%;border:2px solid color-mix(in srgb,var(--accent) 22%,transparent);border-top-color:var(--accent);animation:spin .8s linear infinite;flex-shrink:0}
@keyframes spin{to{transform:rotate(360deg)}}

.panel.flash{animation:flash 1.8s var(--ease)}
@keyframes flash{0%,60%{box-shadow:var(--glass-in),0 0 0 3px color-mix(in srgb,var(--accent) 45%,transparent),var(--shadow)}100%{box-shadow:var(--glass-in),var(--shadow)}}
.panel{scroll-margin-top:84px}

/* drawer & modal */
.scrim{position:fixed;inset:0;background:var(--scrim);z-index:50;animation:fade .25s}
@keyframes fade{from{opacity:0}}
${glass(".drawer,.modal", true)}
.drawer{position:fixed;top:12px;right:12px;bottom:12px;width:min(680px,calc(100vw - 24px));border-radius:var(--r-xl);z-index:51;display:flex;flex-direction:column;animation:slide .4s var(--ease)}
@keyframes slide{from{transform:translateX(40px);opacity:0}}
.drawer-h{display:flex;align-items:center;gap:14px;padding:20px 22px 14px}
.drawer-h h3{margin:0;font-size:18px;font-weight:700}
.drawer-h .icon-btn{margin-left:auto;flex-shrink:0}
.drawer-tabs{padding:2px 22px 0}
.drawer-b{flex:1;overflow:auto;padding:14px 22px 22px}
.drawer-f{display:flex;gap:8px;padding:14px 22px;border-top:1px solid var(--line);flex-wrap:wrap}
.drawer-f .sp{flex:1}
.modal{position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);width:min(440px,calc(100vw - 32px));border-radius:var(--r-xl);z-index:61;padding:24px;animation:pop .3s var(--ease)}
.modal.wide{width:min(620px,calc(100vw - 32px))}
@keyframes pop{from{opacity:0;transform:translate(-50%,-46%) scale(.96)}}
.modal h3{margin:0 0 8px;font-size:17px}
.modal p{margin:0 0 6px;color:var(--fg-2);font-size:13.5px}
.modal .acts{display:flex;justify-content:flex-end;gap:8px;margin-top:20px}
.modal-scrim{z-index:60}
.rev{display:flex;align-items:center;gap:12px;padding:12px 0;border-bottom:1px solid var(--line);flex-wrap:wrap}
.rev:last-child{border-bottom:0}
.rev-v{width:46px;height:28px;border-radius:999px;background:var(--fill);display:flex;align-items:center;justify-content:center;font-weight:700;font-size:12px;flex-shrink:0}
.rev-v.cur{background:var(--accent);color:#fff}
.rev .grow{flex:1;min-width:160px}
.rev .rv{flex-basis:100%}
.rev button{height:32px;padding:0 12px;font-size:12px}

/* forms */
.field{margin-bottom:16px}
.fgrid{display:grid;grid-template-columns:1fr 1fr;gap:0 16px}
.hint{font-size:12px;color:var(--fg-3);margin-top:6px}
.switch-row{display:flex;align-items:center;gap:16px;padding:14px 0;border-bottom:1px solid var(--line);cursor:pointer;margin:0;font-size:inherit;color:inherit;font-weight:400}
.switch-row:first-child{padding-top:0}
.switch-row b{display:block;font-size:14px;font-weight:650;color:var(--fg)}
.switch-row span{display:block;font-size:12.5px;color:var(--fg-2);margin-top:2px}
.switch{appearance:none;-webkit-appearance:none;margin-left:auto;flex-shrink:0;width:51px;height:31px;border-radius:999px;background:var(--fill);border:0;position:relative;cursor:pointer;transition:background .25s;box-shadow:inset 0 0 0 1px var(--line)}
.switch::after{content:"";position:absolute;top:2px;left:2px;width:27px;height:27px;border-radius:50%;background:#fff;box-shadow:0 3px 8px rgba(0,0,0,.15),0 1px 1px rgba(0,0,0,.1);transition:transform .3s var(--ease)}
.switch:checked{background:var(--green);box-shadow:none}
.switch:checked::after{transform:translateX(20px)}
.keystate{display:inline-flex;margin-left:8px}
${glass(".savebar")}
.savebar{position:sticky;bottom:16px;display:flex;align-items:center;gap:10px;padding:8px 8px 8px 20px;border-radius:999px;z-index:5}
.savebar .msg{flex:1;font-size:13px;color:var(--fg-2)}

/* devices */
.steps{display:flex;flex-direction:column;gap:12px;margin:0;padding:0;list-style:none;counter-reset:s}
.steps li{display:flex;gap:12px;align-items:flex-start;font-size:13.5px;counter-increment:s}
.steps li::before{content:counter(s);width:24px;height:24px;border-radius:50%;background:var(--fill);font-size:12px;font-weight:700;display:flex;align-items:center;justify-content:center;flex-shrink:0;margin-top:-1px}
.addrow{display:flex;gap:10px}
.addrow input{border-radius:999px;height:42px}
.addrow button{height:42px}
.term{background:var(--term);color:#ecebf0;border-radius:var(--r-lg);overflow:hidden;margin-top:16px;box-shadow:var(--shadow)}
.term-h{display:flex;align-items:center;gap:7px;padding:10px 14px;border-bottom:1px solid rgba(255,255,255,.07)}
.term-h i{width:11px;height:11px;border-radius:50%;display:block}
.term-h span{margin-left:8px;font-size:12px;color:#9a9aa3}
.term-h button{margin-left:auto;height:28px;padding:0 12px;font-size:12px;background:rgba(255,255,255,.1);border-color:rgba(255,255,255,.12);color:#ecebf0;box-shadow:none}
.term pre{margin:0;padding:14px 16px 16px;font-family:ui-monospace,"SF Mono",Menlo,monospace;font-size:12.5px;line-height:1.7;white-space:pre-wrap;word-break:break-all}
.term pre .p{color:#7ee09a;user-select:none}
.urlbox{display:flex;align-items:center;gap:8px;background:var(--field);border:1px solid var(--line);border-radius:999px;padding:5px 5px 5px 16px;margin:12px 0}
.urlbox code{flex:1;font-size:13px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.urlbox button{height:32px;padding:0 12px;font-size:12px}
.devs{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:14px}
.dev{border-radius:var(--r-lg);padding:16px;display:flex;flex-direction:column;gap:12px}
.dev.revoked{opacity:.6}
.dev-h{display:flex;align-items:center;gap:12px}
.dev-h .badge{margin-left:auto}
.dev-f{display:flex;align-items:center;gap:6px;font-size:12px;color:var(--fg-3)}
.dev-f .i{width:14px;height:14px}
.dev-f button{margin-left:auto;height:30px;padding:0 12px;font-size:12px}

/* notices, empty, queue */
.notice{display:flex;gap:12px;align-items:flex-start;padding:14px 18px;border-radius:var(--r-lg);background:var(--warn-bg);border:1px solid var(--warn-line);color:var(--warn-fg);font-size:13.5px;margin-bottom:22px;-webkit-backdrop-filter:blur(20px);backdrop-filter:blur(20px)}
.notice .i{margin-top:2px}
.notice div{flex:1}
.notice button{height:32px;font-size:12px}
.notice code{background:color-mix(in srgb,currentColor 12%,transparent);padding:1px 6px;border-radius:5px}
.empty{text-align:center;padding:44px 20px 48px;color:var(--fg-2)}
.empty .ring{width:64px;height:64px;border-radius:20px;margin:0 auto 16px;display:flex;align-items:center;justify-content:center;background:var(--card);border:1px solid var(--card-edge);box-shadow:var(--glass-in);color:var(--fg-3)}
.empty .ring .i{width:28px;height:28px}
.empty b{display:block;color:var(--fg);font-size:15px;margin-bottom:4px}
.empty p{margin:0 auto;max-width:420px;font-size:13px}
.q-item{display:flex;gap:14px;align-items:flex-start;padding:13px 14px;border-radius:var(--r-md);margin-bottom:8px}
.q-item:last-child{margin-bottom:0}
.q-item .grow{flex:1;min-width:0}
.q-item .q-t{display:flex;gap:8px;align-items:center;flex-wrap:wrap;font-size:13px}
.q-item .q-s{font-size:12.5px;color:var(--fg-2);margin-top:3px;overflow:hidden;text-overflow:ellipsis;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}
.q-item .q-m{font-size:12px;color:var(--fg-3);white-space:nowrap}

/* toast: dark frosted capsule */
.toast{position:fixed;bottom:28px;left:50%;transform:translateX(-50%);display:flex;align-items:center;gap:8px;background:rgba(28,28,32,.72);-webkit-backdrop-filter:blur(24px) saturate(180%);backdrop-filter:blur(24px) saturate(180%);color:#fff;padding:11px 18px;border-radius:999px;border:1px solid rgba(255,255,255,.12);font-size:13.5px;font-weight:600;box-shadow:inset 0 1px 0 rgba(255,255,255,.12),var(--shadow-lg);z-index:90;animation:toast .4s var(--ease)}
.toast .i{width:16px;height:16px}
@keyframes toast{from{opacity:0;transform:translate(-50%,12px) scale(.96)}}

/* login */
.login-bg{min-height:100vh;display:flex;align-items:center;justify-content:center;padding:24px}
${glass(".login", true)}
.login{width:100%;max-width:390px;border-radius:30px;padding:38px 32px 30px;animation:rise .5s var(--ease)}
.login .logo{margin:0 auto 18px}
.login h1{text-align:center;font-size:22px;font-weight:700;letter-spacing:.01em;margin:0}
.login .lead{text-align:center;color:var(--fg-2);font-size:13px;margin:6px 0 26px}
.login input{height:46px;border-radius:999px;padding:0 18px;margin-bottom:14px}
.login button{width:100%;height:46px;font-size:14px}
.login .err{display:block;text-align:center;font-size:13px;margin-top:12px;min-height:1em}

@media (max-width:860px){.grid2{grid-template-columns:1fr}}
@media (max-width:720px){
  .wrap{padding:14px 14px 108px}
  .top{padding:2px 2px 16px}
  .brand b{font-size:16px}
  .ver{display:none}
  .navbar{position:fixed;left:12px;right:12px;bottom:max(12px,env(safe-area-inset-bottom));top:auto;width:auto;margin:0;padding:6px;border-radius:28px;box-shadow:var(--glass-in),var(--shadow-lg)}
  .navbar nav{flex:1;justify-content:space-between}
  .navbar nav a{flex:1;flex-direction:column;gap:2px;padding:7px 2px 6px;font-size:10.5px;border-radius:22px}
  .navbar nav a .i{display:block;width:22px;height:22px}
  .navbar nav a .full{display:none}
  .navbar nav a .short{display:inline}
  .navbar nav a .nbadge{position:absolute;top:2px;right:calc(50% - 24px);min-width:17px;height:17px;font-size:10px;padding:0 5px}
  .panel{border-radius:22px;margin-bottom:14px}
  .panel-h{padding:18px 18px 12px;flex-wrap:wrap;gap:12px}
  .panel-h>div:first-child{flex:1 1 180px}
  .prop-f{gap:6px}.prop-f button{flex:1;padding:0 8px}.prop-f button .i{display:none}
  .panel-b{padding:4px 14px 16px}
  .panel-b.flush{padding:0 8px 8px}
  .grid2{gap:14px}
  .fgrid{grid-template-columns:1fr}
  .tiles{grid-template-columns:1fr;gap:10px}
  .tile{min-height:0}
  .addrow{flex-direction:column}
  .drawer{top:auto;left:0;right:0;bottom:0;width:100%;height:92vh;border-radius:28px 28px 0 0;animation:sheet .4s var(--ease)}
  @keyframes sheet{from{transform:translateY(40px);opacity:0}}
  .savebar{bottom:100px}
  .prop-meta{margin-left:0;width:100%}
  .toast{bottom:104px}
  .setup{border-radius:22px;margin-bottom:14px}
  .setup-h{padding:16px 14px 16px 18px;gap:10px}
  .setup-h h2{font-size:17px}
  .setup-h p{font-size:12.5px}
  .pbar{width:56px}
  .stl{padding:0 14px 16px}
  .st-x{padding:14px}
}
@media (prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}
@media (prefers-reduced-transparency:reduce){:root{--glass:var(--glass-2)}}
`;

/** Brand mark: three stacked cards. `id` keeps gradient ids unique when the mark appears more than once. */
export function logoSvg(size = 36, id = "lg"): string {
  return `<svg class="logo" width="${size}" height="${size}" viewBox="0 0 48 48" aria-hidden="true"><defs>
<linearGradient id="${id}a" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fdba74"/><stop offset="1" stop-color="#f97316"/></linearGradient>
<linearGradient id="${id}b" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#c4b5fd"/><stop offset="1" stop-color="#7c3aed"/></linearGradient>
<linearGradient id="${id}c" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7dd3fc"/><stop offset="1" stop-color="#2563eb"/></linearGradient></defs>
<rect x="19" y="5" width="21" height="27" rx="6" transform="rotate(16 29.5 18.5)" fill="url(#${id}a)"/>
<rect x="13.5" y="8.5" width="21" height="27" rx="6" transform="rotate(3 24 22)" fill="url(#${id}b)"/>
<g transform="rotate(-11 18 27)"><rect x="7.5" y="13.5" width="21" height="27" rx="6" fill="url(#${id}c)"/>
<rect x="12" y="21" width="10" height="3" rx="1.5" fill="#fff"/><rect x="12" y="27" width="13" height="2.4" rx="1.2" fill="#fff" fill-opacity=".75"/><rect x="12" y="32" width="8" height="2.4" rx="1.2" fill="#fff" fill-opacity=".75"/></g></svg>`;
}

export const FAVICON = "data:image/svg+xml," + encodeURIComponent(logoSvg(48, "fv").replace(' class="logo"', ' xmlns="http://www.w3.org/2000/svg"'));

const THEME_BOOT = `try{var t=localStorage.getItem("cc-theme");if(t!=="dark"&&t!=="light")t=t?"light":(matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light");document.documentElement.dataset.theme=t}catch(e){}`;

export function panelHtml(nonce: string): string {
  return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="robots" content="noindex"><meta name="theme-color" content="#eef1f7"><title>ContextCards</title><link rel="icon" href="${FAVICON}">
<script nonce="${nonce}">${THEME_BOOT}</script><style>${BASE_CSS}${PANEL_CSS}</style></head>
<body><div id="app"></div><template id="logo-tpl">${logoSvg(34, "hd")}</template><template id="logo-big">${logoSvg(56, "lb")}</template><script nonce="${nonce}">${PANEL_JS}</script></body></html>`;
}

const PANEL_JS = String.raw`
const $ = (s, el=document) => el.querySelector(s);
const $$ = (s, el=document) => Array.from(el.querySelectorAll(s));
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, c => "&#" + c.charCodeAt(0) + ";");

const P = {
  inbox: '<path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/>',
  layers: '<path d="m12 2 9 5-9 5-9-5 9-5Z"/><path d="m3 12 9 5 9-5"/><path d="m3 17 9 5 9-5"/>',
  activity: '<path d="M22 12h-4l-3 9L9 3l-3 9H2"/>',
  laptop: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M2 20h20"/>',
  sliders: '<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m17 8-5-5-5 5"/><path d="M12 3v12"/>',
  refresh: '<path d="M21 12a9 9 0 1 1-2.64-6.36"/><path d="M21 3v6h-6"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41"/>',
  moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>',
  paper: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/>',
  logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5"/><path d="M21 12H9"/>',
  copy: '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
  pencil: '<path d="M17 3a2.85 2.85 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/>',
  trash: '<path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/>',
  history: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l4 2"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  server: '<rect x="2" y="3" width="20" height="8" rx="2"/><rect x="2" y="13" width="20" height="8" rx="2"/><path d="M6 7h.01M6 17h.01"/>',
  folder: '<path d="M4 20h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"/>',
  spark: '<path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z"/><path d="M19 15l.9 2.1L22 18l-2.1.9L19 21l-.9-2.1L16 18l2.1-.9z"/>',
  phone: '<rect x="5" y="2" width="14" height="20" rx="2.5"/><path d="M12 18h.01"/>',
  terminal: '<path d="m4 17 6-6-6-6"/><path d="M12 19h8"/>',
  alert: '<path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z"/><path d="M12 9v4M12 17h.01"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  bot: '<rect x="3" y="8" width="18" height="12" rx="3"/><path d="M12 8V4M9 4h6M9 14h.01M15 14h.01"/>',
  chat: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
  zap: '<path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z"/>',
  file: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M16 13H8M16 17H8"/>',
  undo: '<path d="M9 14 4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-4"/>',
  key: '<circle cx="7.5" cy="15.5" r="5.5"/><path d="m21 2-9.6 9.6M15.5 7.5l3 3L22 7l-3-3"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  chev: '<path d="m6 9 6 6 6-6"/>',
  minus: '<path d="M6 12h12"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
  link: '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
};
const ic = (n) => '<svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + (P[n] || "") + "</svg>";

const CAT = { infra: { name: "设备与服务器", icon: "server", c: "var(--blue)" }, projects: { name: "项目", icon: "folder", c: "var(--violet)" }, prefs: { name: "偏好与习惯", icon: "spark", c: "var(--orange)" } };
const catOf = (slug) => CAT[String(slug).split("/")[0]] || CAT.infra;
const SRC = { note: ["AI 提交", "bot", "var(--blue)"], session: ["会话记录", "chat", "var(--violet)"], import: ["导入", "upload", "var(--teal)"], manual: ["手动编辑", "pencil", "var(--fg-2)"], revert: ["回滚", "undo", "var(--orange)"], proposal: ["确认建议", "check", "var(--green)"], delete: ["删除", "trash", "var(--red)"] };
const srcName = (s) => (SRC[s] || [s])[0];
const ACTION = { create: ["新建", "b-green"], update: ["修改", "b-blue"], delete: ["删除", "b-red"] };
const TABS = [["proposals", "待确认", "待确认", "inbox"], ["cards", "档案", "档案", "layers"], ["activity", "最近变更", "变更", "activity"], ["devices", "设备与连接", "设备", "laptop"], ["settings", "设置", "设置", "sliders"]];
let state = { tab: tabFromHash(), cat: "", query: "", overview: null };
function tabFromHash() { const h = location.hash.slice(1); return TABS.some(t => t[0] === h) ? h : "proposals"; }

async function api(path, opts = {}) {
  const res = await fetch("/api/" + path, { method: opts.method || "GET", headers: opts.body ? { "content-type": "application/json" } : {}, body: opts.body ? JSON.stringify(opts.body) : undefined, credentials: "same-origin" });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && path !== "login") { renderLogin(); throw new Error("请先登录"); }
  if (!res.ok) throw new Error(data.error || ("请求失败 " + res.status));
  return data;
}
function toast(msg, icon) { $$(".toast").forEach(t => t.remove()); const t = document.createElement("div"); t.className = "toast"; t.innerHTML = ic(icon || "check") + "<span>" + esc(msg) + "</span>"; document.body.appendChild(t); setTimeout(() => t.remove(), 2600); }
const fmt = (iso) => iso ? new Date(iso).toLocaleString("zh-CN", { hour12: false, month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" }) : "";
function rel(iso) { if (!iso) return ""; const s = (Date.now() - new Date(iso).getTime()) / 1000; if (s < 60) return "刚刚"; if (s < 3600) return Math.floor(s / 60) + " 分钟前"; if (s < 86400) return Math.floor(s / 3600) + " 小时前"; if (s < 86400 * 7) return Math.floor(s / 86400) + " 天前"; return fmt(iso); }

/* ---------- theme ---------- */
const THEMES = [["light", "浅色", "sun"], ["dark", "深色", "moon"]];
function theme() { return document.documentElement.dataset.theme === "dark" ? "dark" : "light"; }
function setTheme(t) { document.documentElement.dataset.theme = t; try { localStorage.setItem("cc-theme", t); } catch (e) {} const b = $("#theme"); if (b) { const th = THEMES.find(x => x[0] === t); b.innerHTML = ic(th[2]); b.title = "主题：" + th[1]; } }

/* ---------- markdown & diff ---------- */
function md(src) {
  const lines = String(src || "").split("\n"); let out = [], i = 0;
  const inline = (s) => esc(s).replace(/\x60([^\x60]+)\x60/g, "<code>$1</code>").replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>").replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noreferrer">$1</a>');
  while (i < lines.length) {
    const l = lines[i];
    if (/^\x60\x60\x60/.test(l)) { const buf = []; i++; while (i < lines.length && !/^\x60\x60\x60/.test(lines[i])) buf.push(lines[i++]); i++; out.push("<pre><code>" + esc(buf.join("\n")) + "</code></pre>"); continue; }
    let m = l.match(/^(#{1,4})\s+(.*)/); if (m) { out.push("<h" + m[1].length + ">" + inline(m[2]) + "</h" + m[1].length + ">"); i++; continue; }
    if (/^\s*\|/.test(l)) { const rows = []; while (i < lines.length && /^\s*\|/.test(lines[i])) rows.push(lines[i++]); const cells = r => r.trim().replace(/^\||\|$/g, "").split("|").map(c => c.trim());
      let h = "<table>"; rows.forEach((r, k) => { if (/^\s*\|?\s*:?-{2,}/.test(r)) return; const tag = k === 0 ? "th" : "td"; h += "<tr>" + cells(r).map(c => "<" + tag + ">" + inline(c) + "</" + tag + ">").join("") + "</tr>"; }); out.push(h + "</table>"); continue; }
    if (/^\s*([-*]|\d+\.)\s+/.test(l)) { const ordered = /^\s*\d+\./.test(l); const buf = []; while (i < lines.length && /^\s*([-*]|\d+\.)\s+/.test(lines[i])) { const ind = lines[i].match(/^\s*/)[0].length; buf.push('<li style="margin-left:' + (ind * 6) + 'px">' + inline(lines[i].replace(/^\s*([-*]|\d+\.)\s+/, "")) + "</li>"); i++; } out.push((ordered ? "<ol>" : "<ul>") + buf.join("") + (ordered ? "</ol>" : "</ul>")); continue; }
    if (!l.trim()) { i++; continue; }
    const buf = []; while (i < lines.length && lines[i].trim() && !/^(#{1,4}\s|\s*[-*]\s|\s*\d+\.\s|\s*\||\x60\x60\x60)/.test(lines[i])) buf.push(inline(lines[i++])); out.push("<p>" + buf.join("<br>") + "</p>");
  }
  return '<div class="md">' + out.join("") + "</div>";
}
function diff(a, b) {
  const x = String(a || "").split("\n"), y = String(b || "").split("\n");
  if (x.length * y.length > 400000) return '<div class="diff">' + esc(b) + "</div>";
  const n = x.length, m = y.length, dp = Array.from({ length: n + 1 }, () => new Int32Array(m + 1));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) dp[i][j] = x[i] === y[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
  let i = 0, j = 0, out = [];
  while (i < n && j < m) { if (x[i] === y[j]) { out.push("<div>" + esc(x[i]) + "&nbsp;</div>"); i++; j++; } else if (dp[i + 1][j] >= dp[i][j + 1]) out.push('<div class="d">' + esc(x[i++]) + "&nbsp;</div>"); else out.push('<div class="a">' + esc(y[j++]) + "&nbsp;</div>"); }
  while (i < n) out.push('<div class="d">' + esc(x[i++]) + "&nbsp;</div>"); while (j < m) out.push('<div class="a">' + esc(y[j++]) + "&nbsp;</div>");
  return '<div class="diff">' + out.join("") + "</div>";
}

/* ---------- building blocks ---------- */
function panel(title, sub, body, opts = {}) {
  return '<section class="panel"' + (opts.id ? ' id="' + opts.id + '"' : "") + '><div class="panel-h"><div><h2>' + title + (opts.count != null ? '<span class="count">' + opts.count + "</span>" : "") + "</h2>" + (sub ? "<p>" + sub + "</p>" : "") + '</div><div class="panel-a">' + (opts.actions || "") + '</div></div><div class="panel-b' + (opts.flush ? " flush" : "") + (opts.scroll ? " scroll" : "") + '">' + body + "</div></section>";
}
function empty(icon, title, text) { return '<div class="empty"><div class="ring">' + ic(icon) + "</div><b>" + title + "</b><p>" + (text || "") + "</p></div>"; }
function catIcon(slug) { const c = catOf(slug); return '<span class="cat-ic" style="--c:' + c.c + '">' + ic(c.icon) + "</span>"; }
function openLayer(html, cls) {
  closeLayer(cls);
  const scrim = document.createElement("div"); scrim.className = "scrim" + (cls === "modal" ? " modal-scrim" : ""); scrim.dataset.layer = cls;
  const box = document.createElement(cls === "drawer" ? "aside" : "div"); box.className = cls; box.dataset.layer = cls; box.innerHTML = html;
  document.body.append(scrim, box); scrim.onclick = () => closeLayer(cls);
  $$("[data-close]", box).forEach(b => b.onclick = () => closeLayer(cls));
  return box;
}
function closeLayer(cls) { $$('[data-layer="' + cls + '"]').forEach(e => e.remove()); }
document.addEventListener("keydown", (e) => { if (e.key === "Escape") { if ($(".modal")) closeLayer("modal"); else closeLayer("drawer"); } });
function ask(title, text, okLabel, danger) {
  return new Promise((resolve) => {
    const m = openLayer("<h3>" + esc(title) + "</h3><p>" + esc(text || "") + '</p><div class="acts"><button data-close>取消</button><button class="' + (danger ? "danger" : "primary") + '" id="m-ok">' + esc(okLabel || "确定") + "</button></div>", "modal");
    $("#m-ok", m).onclick = () => { closeLayer("modal"); resolve(true); };
    $$("[data-close]", m).forEach(b => b.addEventListener("click", () => resolve(false)));
    $$(".modal-scrim").forEach(s => s.addEventListener("click", () => resolve(false)));
  });
}
async function copy(text, msg) { try { await navigator.clipboard.writeText(text); toast(msg || "已复制", "copy"); } catch (e) { toast("复制失败，请手动选择复制", "alert"); } }

/* ---------- login & shell ---------- */
function renderLogin(msg) {
  closeLayer("drawer"); closeLayer("modal");
  $("#app").innerHTML = '<div class="login-bg"><div class="login">' + $("#logo-big").innerHTML + '<h1>CONTEXTCARDS</h1><p class="lead">给 AI 用的个人档案库</p><form id="lf"><input type="password" id="pc" placeholder="管理口令" autocomplete="current-password" autofocus required><button class="primary" type="submit">登录 ' + ic("arrow") + '</button><span class="err" id="le">' + esc(msg || "") + "</span></form></div></div>";
  $("#lf").onsubmit = async (e) => { e.preventDefault(); const b = $("#lf button"); b.disabled = true; try { await api("login", { method: "POST", body: { passcode: $("#pc").value } }); start(); } catch (err) { $("#le").textContent = err.message; b.disabled = false; } };
}

function shell() {
  const o = state.overview || {};
  $("#app").innerHTML = '<div class="wrap"><div class="top"><a class="brand" href="#proposals">' + $("#logo-tpl").innerHTML + '<b>CONTEXTCARDS</b></a><div class="right"><span class="ver" id="ver"></span><button class="icon-btn" id="reload" title="刷新">' + ic("refresh") + '</button><button class="icon-btn" id="theme"></button><button class="icon-btn" id="logout" title="退出登录">' + ic("logout") + '</button></div></div>' +
    '<div class="navbar"><nav>' + TABS.map(([k, n, sh, icon]) => '<a href="#' + k + '" data-tab="' + k + '" class="' + (state.tab === k ? "on" : "") + '"' + (state.tab === k ? ' aria-current="page"' : "") + ">" + ic(icon) + '<span class="full">' + n + '</span><span class="short">' + sh + "</span>" + (k === "proposals" && o.proposals ? '<span class="nbadge">' + o.proposals + "</span>" : "") + "</a>").join("") +
    '</nav></div><main id="main"></main></div>';
  setTheme(theme());
  $("#theme").onclick = () => { const k = THEMES.findIndex(x => x[0] === theme()); const next = THEMES[(k + 1) % THEMES.length]; setTheme(next[0]); toast("主题：" + next[1], next[2]); };
  $("#logout").onclick = async () => { await api("logout", { method: "POST" }); renderLogin(); };
  $("#reload").onclick = () => route();
  if (state.version) $("#ver").textContent = "v" + state.version;
}
window.addEventListener("hashchange", () => { const t = tabFromHash(); if (t !== state.tab) { state.tab = t; route(); } });

async function refreshOverview() { try { state.overview = await api("overview"); } catch (e) {} }
async function route() {
  closeLayer("drawer");
  await refreshOverview(); shell(); const main = $("#main");
  const ov = state.overview;
  clearInterval(setupTimer);
  if (ov && ov.llm_broken) main.innerHTML = '<div class="notice">' + ic("alert") + '<div>API Key 无法解密（管理口令可能改过），请到「设置」重新填写。</div><button data-go="settings">去设置</button></div>';
  if (ov && ov.setup && !(ov.setup.complete && ov.setup.dismissed)) { const box = document.createElement("div"); main.appendChild(box); renderSetup(box, ov.setup); }
  $$("[data-go]", main).forEach(x => x.onclick = () => { location.hash = x.dataset.go; });
  const div = document.createElement("div"); div.className = "stagger"; main.appendChild(div);
  try { await ({ proposals: viewProposals, cards: viewCards, activity: viewActivity, devices: viewDevices, settings: viewSettings })[state.tab](div); } catch (e) { div.innerHTML = '<div class="notice">' + ic("alert") + "<div>" + esc(e.message) + "</div></div>"; }
}

/* ---------- onboarding checklist ---------- */
const STEPS = [["deploy", "部署到 Cloudflare"], ["login", "登录面板"], ["model", "填写整理档案用的模型"], ["computer", "连接第一台电脑"], ["phone", "连接手机上的 AI（可选）"]];
let setupTimer = null;
const isPhone = () => matchMedia("(max-width:720px)").matches;
function setupOpen() { const v = sessionStorage.getItem("cc-setup-open"); return v ? v === "1" : !isPhone(); }
const stepDone = (su) => ({ deploy: true, login: true, model: su.model.done, computer: su.computer.done, phone: su.phone.done || su.phone.skipped });
const onWorkersDev = () => location.hostname.endsWith(".workers.dev");
async function newDeviceCommand(name) { const r = await api("devices", { method: "POST", body: { name } }); return "curl -fsSL " + location.origin + "/install | sh -s -- --token " + r.token; }
function termHtml(cmd, btnId) { return '<div class="term"><div class="term-h"><i style="background:#ff5f57"></i><i style="background:#febc2e"></i><i style="background:#28c840"></i><span>令牌只显示这一次</span><button id="' + btnId + '">' + ic("copy") + '复制命令</button></div><pre><span class="p">$ </span>' + esc(cmd) + "</pre></div>"; }

function renderSetup(box, su) {
  const done = stepDone(su); const n = STEPS.filter(s => done[s[0]]).length; const cur = (STEPS.find(s => !done[s[0]]) || [null])[0];
  const open = setupOpen();
  const detail = (k) => k === "deploy" ? esc(location.host) : k === "login" ? "已完成" : k === "model" ? esc(su.model.model) + " · 测试通过" : k === "computer" ? esc(su.computer.name) + " · 已连上" : su.phone.done ? "已授权" : '已跳过<a id="su-unskip">现在连接</a>';
  const next = cur ? "下一步：" + STEPS.find(s => s[0] === cur)[1] : "";
  const title = su.complete ? ic("check") + "全部设置好了" : "开始使用";
  const sub = su.complete ? "以后 AI 会自己查阅和提交档案，你偶尔来「待确认」看看就行。" : open ? "跟着做完这几步就能用了，完成的步骤会自动打勾。" : next;
  box.innerHTML = '<section class="setup' + (open ? "" : " closed") + '"><div class="setup-h"><div class="grow"><h2>' + title + "</h2><p>" + sub + '</p></div><div class="setup-prog"><div class="pbar"><i style="width:' + (n * 100 / STEPS.length) + '%"></i></div><b>' + n + " / " + STEPS.length + "</b></div>" + (su.complete ? '<button id="su-hide">知道了，收起</button>' : "") + '<button class="icon-btn" title="展开或收起">' + ic("chev") + '</button></div><div class="stl">' +
    STEPS.map(([k, name], i) => { const skip = k === "phone" && su.phone.skipped && !su.phone.done; const cls = skip ? "done skip" : done[k] ? "done" : k === cur ? "cur" : "todo";
      return '<div class="st ' + cls + '"><span class="st-n">' + (skip ? ic("minus") : done[k] ? ic("check") : i + 1) + '</span><div class="st-b"><div class="st-t"><b>' + name + "</b>" + (done[k] ? '<span class="st-d">' + detail(k) + "</span>" : "") + "</div>" + (k === cur ? '<div class="st-x" id="su-x"></div>' : "") + "</div></div>"; }).join("") + "</div></section>";
  $(".setup-h", box).onclick = (e) => { if (e.target.closest("#su-hide")) return; const o = !$(".setup", box).classList.toggle("closed"); sessionStorage.setItem("cc-setup-open", o ? "1" : "0"); $(".setup-h p", box).textContent = su.complete ? "以后 AI 会自己查阅和提交档案，你偶尔来「待确认」看看就行。" : o ? "跟着做完这几步就能用了，完成的步骤会自动打勾。" : next; };
  const hide = $("#su-hide", box); if (hide) hide.onclick = async () => { await api("setup", { method: "POST", body: { dismissed: true } }); box.remove(); toast("已收起，可以在「设置」里重新打开"); };
  const un = $("#su-unskip", box); if (un) un.onclick = async (e) => { e.stopPropagation(); await api("setup", { method: "POST", body: { phone_skipped: false, dismissed: false } }); sessionStorage.setItem("cc-setup-open", "1"); route(); };
  const x = $("#su-x", box); if (!x) return;
  const tip = (t) => "<li>" + ic("info") + "<span>" + t + "</span></li>";
  if (cur === "model") {
    x.innerHTML = state.tab === "settings"
      ? "<p>在下方「整理档案用的模型」里填好接口地址、模型名称和 API Key，然后点底部的「测试模型连接」。测试通过后，这一步会自动打勾。</p>" + '<div class="acts"><button id="su-jump">' + ic("chev") + "跳到填写位置</button></div>"
      : "<p>AI 交上来的内容、电脑上采集的对话，都由这个模型在云端整理成档案。DeepSeek、Gemini 这类便宜的模型就够用，API Key 只需要在这里填一次，换电脑也不用重填。</p>" + (su.model.key_set ? '<ul class="tips">' + tip("已经填过 Key，还差在「设置」里点一下「测试模型连接」。") + "</ul>" : "") + '<div class="acts"><button class="primary" data-go="settings">' + ic("sliders") + "去填写模型</button></div>";
    $$("[data-go]", x).forEach(b => b.onclick = () => { state.focusModel = true; location.hash = b.dataset.go; });
    const j = $("#su-jump", x); if (j) j.onclick = (e) => { e.stopPropagation(); focusModelPanel(); };
  } else if (cur === "computer") {
    x.innerHTML = "<p>在你要用 AI 的电脑上运行一行命令，它会把这台电脑上的 Codex、Claude Code 等工具接到你的档案柜。</p>" +
      '<div class="addrow"><input type="text" id="su-name" placeholder="给这台电脑起个名字，例如 家里 Mac"><button class="primary" id="su-gen">' + ic("terminal") + '生成连接命令</button></div><div id="su-out"></div><ul class="tips">' +
      tip("电脑上需要先装 Node.js 22.13 或更新版本（nodejs.org）。支持 macOS、Linux，Windows 请在 WSL 里运行。") +
      tip("安装时会问要不要采集会话记录。选「是」会在后台常驻一个小程序：每分钟看一次有没有新对话，去掉密码等内容后上传，用来补上 AI 忘记汇报的修改。选「否」也能正常使用档案。") +
      tip("装完后重启已经打开的 AI 工具。") + (onWorkersDev() ? tip("在中国大陆，电脑连 workers.dev 地址通常要开代理（TUN 或全局模式）。") : "") + "</ul>";
    $("#su-gen", x).onclick = async () => { const name = $("#su-name", x).value.trim(); if (!name) { $("#su-name", x).focus(); return toast("先给电脑起个名字", "alert"); }
      try { const cmd = await newDeviceCommand(name); $(".addrow", x).remove();
        $("#su-out", x).innerHTML = termHtml(cmd, "su-copy") + '<div class="wait"><span class="spin"></span>到那台电脑的终端里粘贴运行。连上后，这里会自动打勾。</div>';
        $("#su-copy", x).onclick = () => copy(cmd, "已复制命令"); pollSetup("computer"); } catch (e) { toast(e.message, "alert"); } };
  } else if (cur === "phone") {
    x.innerHTML = "<p>手机或网页上的 ChatGPT、Claude 也能查档案。在它们的「连接器 / Connectors」里添加自定义连接器，地址填：</p>" +
      '<div class="urlbox"><code>' + esc(location.origin) + '/mcp</code><button id="su-url">' + ic("copy") + '复制</button></div><p class="muted" style="margin:0">跳到授权页后输入管理口令，点「允许」。授权成功后这里会自动打勾。</p>' +
      '<div class="wait"><span class="spin"></span>等待授权…</div><div class="acts"><button class="ghost" id="su-skip">暂时不用，跳过</button></div>';
    $("#su-url", x).onclick = () => copy(location.origin + "/mcp");
    $("#su-skip", x).onclick = async () => { await api("setup", { method: "POST", body: { phone_skipped: true } }); route(); };
    pollSetup("phone");
  }
}
function focusModelPanel() {
  const p = $("#s-url") && $("#s-url").closest(".panel"); if (!p) return;
  p.scrollIntoView({ behavior: "smooth", block: "start" });
  p.classList.remove("flash"); void p.offsetWidth; p.classList.add("flash");
  const f = [$("#s-url"), $("#s-model"), $("#s-key")].find(i => !i.value) || $("#s-key"); setTimeout(() => f.focus({ preventScroll: true }), 500);
}
function pollSetup(step) {
  clearInterval(setupTimer);
  setupTimer = setInterval(async () => {
    if (document.hidden) return;
    try { const su = await api("setup"); if (stepDone(su)[step] && !(step === "phone" && !su.phone.done)) { clearInterval(setupTimer); toast(step === "computer" ? "电脑已连上：" + su.computer.name : "手机已授权"); route(); } } catch (e) {}
  }, 4000);
}

/* ---------- proposals ---------- */
async function viewProposals(el) {
  const { proposals } = await api("proposals");
  if (!proposals.length) { el.innerHTML = panel("待确认的修改", "从会话记录和导入资料里整理出的修改建议，确认后才会写入档案。", empty("check", "都处理完了", "没有待确认的修改。"), { count: 0 }); return; }
  el.innerHTML = panel("待确认的修改", "从会话记录和导入资料里整理出的修改建议，确认后才会写入档案。", proposals.map(p => {
    const a = ACTION[p.action] || [p.action, "b-gray"];
    return '<div class="prop" data-id="' + p.id + '"><div class="prop-h">' + catIcon(p.slug) + '<div class="tile-t"><b>' + esc(p.title || p.slug) + '</b><span class="slug">' + esc(p.slug) + '</span></div><span class="badge ' + a[1] + '">' + a[0] + '</span><div class="prop-meta">' + ic((SRC[p.source] || [0, "file"])[1]) + srcName(p.source) + " · " + rel(p.created_at) + "</div></div>" +
      (p.change_note ? '<div class="prop-note">' + ic("chat") + esc(p.change_note) + "</div>" : "") +
      '<div class="prop-b">' + (p.action === "delete" ? '<div class="md-box"><p>删除这份档案。</p></div>' : (p.current ? diff(p.current.body_md, p.body_md) : '<div class="md-box" style="--c:' + catOf(p.slug).c + '">' + md(p.body_md) + "</div>")) +
      '<div class="edit" hidden><div class="fgrid"><div class="field"><label>标题</label><input type="text" class="e-title" value="' + esc(p.title) + '"></div><div class="field"><label>简介</label><input type="text" class="e-sum" value="' + esc(p.summary) + '"></div></div><textarea class="e-body" rows="16">' + esc(p.body_md) + "</textarea></div></div>" +
      '<div class="prop-f"><button class="danger act-reject">' + ic("x") + "不要</button>" + (p.action !== "delete" ? '<button class="act-edit">' + ic("pencil") + "改一下再确认</button>" : "") + '<button class="primary act-accept">' + ic("check") + "确认</button></div></div>";
  }).join(""), { count: proposals.length });
  $$(".prop", el).forEach(it => { const id = it.dataset.id;
    $(".act-accept", it).onclick = async () => { const ed = $(".edit", it); const body = ed && !ed.hidden ? { title: $(".e-title", it).value, summary: $(".e-sum", it).value, body_md: $(".e-body", it).value } : {};
      try { const r = await api("proposals/" + id + "/accept", { method: "POST", body }); toast(r.message || "已确认"); route(); } catch (e) { toast(e.message, "alert"); } };
    $(".act-reject", it).onclick = async () => { await api("proposals/" + id + "/reject", { method: "POST" }); toast("已忽略", "x"); route(); };
    const eb = $(".act-edit", it); if (eb) eb.onclick = () => { $(".edit", it).hidden = false; eb.remove(); $(".e-body", it).focus(); };
  });
}

/* ---------- cards ---------- */
async function viewCards(el) {
  const { cards: everything } = await api("cards"); const cats = {}; everything.forEach(c => { const k = String(c.slug).split("/")[0]; cats[k] = (cats[k] || 0) + 1; }); const all = everything.length;
  el.innerHTML = panel("档案", "每份档案只记录当前状态，修改时保留历史版本。", '<div class="toolbar"><div class="search">' + ic("search") + '<input type="text" id="q" placeholder="搜索标题、内容或标签" value="' + esc(state.query) + '"></div></div><div class="pills" id="chips" style="margin-bottom:18px">' +
    [["", "全部", all]].concat(Object.keys(CAT).map(k => [k, CAT[k].name, cats[k] || 0])).map(([k, n, c]) => '<button class="pill' + (state.cat === k ? " on" : "") + '" data-cat="' + k + '">' + (k ? ic(CAT[k].icon) : "") + n + '<span class="n">' + c + "</span></button>").join("") + '</div><div id="cl"></div>',
    { count: all, actions: '<button id="imp">' + ic("upload") + '导入资料</button><button class="primary" id="new">' + ic("plus") + "新建</button>" });
  let timer; $("#q", el).oninput = (e) => { clearTimeout(timer); timer = setTimeout(() => { state.query = e.target.value; loadList(); }, 250); };
  $$("#chips .pill", el).forEach(a => a.onclick = () => { state.cat = a.dataset.cat; $$("#chips .pill", el).forEach(b => b.classList.toggle("on", b === a)); loadList(); });
  $("#new", el).onclick = () => editCard(null);
  $("#imp", el).onclick = () => importForm();
  async function loadList() {
    const { cards } = await api("cards?query=" + encodeURIComponent(state.query) + "&category=" + state.cat);
    const cl = $("#cl", el);
    if (!cards.length) { cl.innerHTML = state.query || state.cat ? empty("search", "没有匹配的档案", "换个关键词试试。") : empty("layers", "还没有档案", "AI 提交变更、采集器上传会话或导入资料后，这里会出现档案。"); return; }
    cl.innerHTML = '<div class="tiles">' + cards.map(c => '<div class="tile" data-slug="' + esc(c.slug) + '"><div class="tile-h">' + catIcon(c.slug) + '<div class="tile-t"><b>' + esc(c.title) + '</b><span class="slug">' + esc(c.slug) + '</span></div></div><div class="tile-s">' + esc(c.summary || "暂无简介") + '</div><div class="tile-f">' + ic("clock") + rel(c.updated_at) + '<span class="ver-b">v' + c.version + "</span></div></div>").join("") + "</div>";
    $$(".tile", cl).forEach(t => t.onclick = () => openCard(t.dataset.slug));
  }
  await loadList();
}

async function openCard(slug, tab) {
  const { card, revisions } = await api("cards/" + slug);
  const c = catOf(card.slug);
  const d = openLayer('<div class="drawer-h">' + catIcon(card.slug) + '<div class="tile-t"><h3>' + esc(card.title) + '</h3><span class="slug">' + esc(card.slug) + ' · v' + card.version + ' · ' + rel(card.updated_at) + '</span></div><button class="icon-btn" data-close title="关闭">' + ic("x") + '</button></div><div class="drawer-tabs"><div class="seg"><button data-t="body" class="on">内容</button><button data-t="hist">历史版本 ' + revisions.length + '</button></div></div><div class="drawer-b" id="db"></div><div class="drawer-f"><button class="danger" id="c-del">' + ic("trash") + '删除</button><span class="sp"></span><button id="c-edit">' + ic("pencil") + '编辑</button><button class="primary" id="c-copy">' + ic("copy") + "复制给 AI</button></div>", "drawer");
  d.style.setProperty("--c", c.c);
  const body = $("#db", d);
  const showBody = () => { body.innerHTML = (card.summary ? '<p class="muted" style="margin-top:0">' + esc(card.summary) + "</p>" : "") + (card.tags.length ? "<div>" + card.tags.map(t => '<span class="tag">' + esc(t) + "</span>").join("") + "</div>" : "") + md(card.body_md); };
  const showHist = () => { body.innerHTML = revisions.map(r => '<div class="rev"><span class="rev-v' + (r.version === card.version ? " cur" : "") + '">v' + r.version + '</span><div class="grow"><div style="font-weight:600">' + esc(r.change_note || "（无说明）") + '</div><div class="small dim">' + srcName(r.source) + " · " + fmt(r.created_at) + "</div></div>" + (r.version !== card.version && r.body_md ? '<button data-v="' + r.version + '" class="r-view">差异</button><button data-v="' + r.version + '" class="r-revert">' + ic("undo") + "回滚</button>" : r.version === card.version ? '<span class="badge b-green">当前</span>' : "") + '<div class="rv"></div></div>').join("");
    $$(".r-view", body).forEach(b => b.onclick = () => { const r = revisions.find(x => x.version == b.dataset.v); const rv = $(".rv", b.parentElement); rv.innerHTML = rv.innerHTML ? "" : diff(card.body_md, r.body_md); });
    $$(".r-revert", body).forEach(b => b.onclick = async () => { if (!await ask("回滚到 v" + b.dataset.v + "？", "会生成一个新版本，当前内容仍保留在历史里。", "回滚")) return; await api("cards/" + card.slug + "/revert", { method: "POST", body: { version: Number(b.dataset.v) } }); toast("已回滚", "undo"); route(); });
  };
  $$(".seg button", d).forEach(b => b.onclick = () => { $$(".seg button", d).forEach(x => x.classList.toggle("on", x === b)); (b.dataset.t === "hist" ? showHist : showBody)(); });
  if (tab === "hist") $$(".seg button", d)[1].click(); else showBody();
  $("#c-copy", d).onclick = async () => { const res = await fetch("/api/cards/" + card.slug + "?format=markdown", { credentials: "same-origin" }); copy("以下是我的「" + card.title + "」当前状态档案，请基于它回答，不需要我再重复交代：\n\n" + await res.text(), "已复制，可以粘贴给 AI"); };
  $("#c-edit", d).onclick = () => editCard(card);
  $("#c-del", d).onclick = async () => { if (!await ask("删除「" + card.title + "」？", "可以在历史版本里找回内容。", "删除", true)) return; await api("cards/" + card.slug, { method: "DELETE" }); toast("已删除", "trash"); route(); };
}

function editCard(card) {
  const isNew = !card;
  const d = openLayer('<div class="drawer-h">' + (isNew ? '<span class="cat-ic">' + ic("plus") + "</span>" : catIcon(card.slug)) + '<div class="tile-t"><h3>' + (isNew ? "新建档案" : "编辑档案") + '</h3><span class="slug">' + (isNew ? "填写后保存" : esc(card.slug)) + '</span></div><button class="icon-btn" data-close title="关闭">' + ic("x") + '</button></div><div class="drawer-b">' +
    (isNew ? '<div class="fgrid"><div class="field"><label>分类</label><select id="e-cat">' + Object.keys(CAT).map(k => '<option value="' + k + '">' + CAT[k].name + "</option>").join("") + '</select></div><div class="field"><label>英文名称</label><input type="text" id="e-name" placeholder="例如 home-router"><div class="hint">小写字母、数字、短横线</div></div></div>' : "") +
    '<div class="fgrid"><div class="field"><label>标题</label><input type="text" id="e-title" value="' + esc(card?.title || "") + '"></div><div class="field"><label>标签</label><input type="text" id="e-tags" placeholder="用逗号分隔" value="' + esc((card?.tags || []).join(", ")) + '"></div></div>' +
    '<div class="field"><label>简介</label><input type="text" id="e-sum" placeholder="一句话说明" value="' + esc(card?.summary || "") + '"></div><div class="field"><label>正文（Markdown）</label><textarea id="e-body" rows="20">' + esc(card?.body_md || "## 现状\n\n## 使用方法\n\n## 注意事项\n\n## 待办\n") + '</textarea></div></div><div class="drawer-f"><span class="sp"></span><button data-close>取消</button><button class="primary" id="e-save">' + ic("check") + "保存</button></div>", "drawer");
  $("#e-save", d).onclick = async () => {
    const slug = isNew ? $("#e-cat", d).value + "/" + $("#e-name", d).value.trim() : card.slug;
    try { await api("cards/" + slug, { method: "PUT", body: { title: $("#e-title", d).value, summary: $("#e-sum", d).value, tags: $("#e-tags", d).value.split(/[,，]/).map(s => s.trim()).filter(Boolean), body_md: $("#e-body", d).value, expected_version: card?.version || 0 } }); toast("已保存"); closeLayer("drawer"); if (state.tab !== "cards") location.hash = "cards"; else route(); } catch (e) { toast(e.message, "alert"); }
  };
}

function importForm() {
  const m = openLayer('<h3>导入已有资料</h3><p>选择 .md / .txt 文件，或直接粘贴内容。云端整理后全部先进「待确认」。</p><p class="small dim">导入前请确认里面没有明文密码；系统会遮盖常见格式的密钥，但无法保证识别所有写法。</p><div class="field" style="margin-top:16px"><label>文件</label><input type="file" id="i-files" multiple accept=".md,.txt,.markdown,text/*" class="input"></div><div class="field"><label>或粘贴内容</label><textarea id="i-text" rows="8"></textarea></div><div class="acts"><button data-close>取消</button><button class="primary" id="i-go">' + ic("upload") + "开始导入</button></div>", "modal");
  m.classList.add("wide");
  $("#i-go", m).onclick = async () => { const files = []; for (const f of $("#i-files", m).files) files.push({ name: f.name, content: await f.text() }); const t = $("#i-text", m).value.trim(); if (t) files.push({ name: "粘贴内容", content: t });
    if (!files.length) return toast("没有内容", "alert"); const r = await api("import", { method: "POST", body: { files } }); closeLayer("modal"); toast("已排队 " + r.queued + " 份，整理完会出现在「待确认」"); };
}

/* ---------- activity ---------- */
async function viewActivity(el) {
  const [{ items }, ov] = [await api("inbox"), state.overview];
  const recent = ov?.recent || [];
  const tl = recent.length ? '<div class="tl">' + recent.map(r => { const s = SRC[r.source] || [r.source, "file", "var(--fg-2)"]; return '<div class="tl-item"><span class="tl-dot" style="--c:' + s[2] + '">' + ic(s[1]) + '</span><div class="tl-body"><div class="tl-line"><b>' + esc(r.title) + '</b><span class="slug">' + esc(r.slug) + " · v" + r.version + '</span><span class="tl-meta">' + fmt(r.created_at) + '</span></div><div class="tl-note">' + esc(s[0]) + (r.change_note ? " · " + esc(r.change_note) : "") + "</div></div></div>"; }).join("") + "</div>" : empty("activity", "暂无变更", "");
  const ST = { pending: ["等待中", "b-gray"], processing: ["处理中", "b-blue"], done: ["已完成", "b-green"], failed: ["失败", "b-red"] };
  const q = items.length ? items.map(i => { const s = ST[i.status] || [i.status, "b-gray"]; const k = SRC[i.kind] || [i.kind, "file", "var(--fg-2)"]; return '<div class="q-item"><span class="tl-dot" style="--c:' + k[2] + '">' + ic(k[1]) + '</span><div class="grow"><div class="q-t"><b>' + esc(k[0]) + '</b><span class="badge ' + s[1] + '">' + s[0] + "</span>" + (i.harness ? '<span class="tag" style="margin:0">' + esc(i.harness) + "</span>" : "") + '<span class="slug">' + esc(i.cwd || "") + '</span></div><div class="q-s">' + esc(i.status === "failed" || (i.status === "pending" && i.error) ? i.error : i.result || i.preview.slice(0, 200)) + '</div></div><span class="q-m">' + rel(i.created_at) + "</span></div>"; }).join("") : empty("zap", "队列是空的", "AI 提交的说明和采集器上传的会话会先进入这里，再由模型整理。");
  el.innerHTML = '<div class="grid2">' + panel("档案变更", "每一次写入档案的记录", tl, { count: recent.length, scroll: true }) +
    panel("整理队列", "后台每 5 分钟自动处理一次", q, { flush: !!items.length, scroll: true, actions: (ov?.failed ? '<button id="retry">' + ic("refresh") + "重试失败的 " + ov.failed + " 条</button>" : "") + '<button class="primary" id="proc">' + ic("zap") + "立即处理</button>" }) + "</div>";
  $("#proc", el).onclick = async (e) => { const b = e.currentTarget; b.disabled = true; b.lastChild.textContent = "处理中…"; try { const r = await api("inbox/process", { method: "POST" }); toast(r.stopped ? "已停止：" + r.stopped : "处理了 " + r.processed + " 条", r.stopped ? "alert" : "check"); } catch (er) { toast(er.message, "alert"); } route(); };
  const rb = $("#retry", el); if (rb) rb.onclick = async () => { await api("inbox/retry-failed", { method: "POST" }); toast("已重新排队", "refresh"); route(); };
}

/* ---------- devices ---------- */
async function viewDevices(el) {
  const { devices } = await api("devices"); const origin = location.origin; const onDev = location.hostname.endsWith(".workers.dev");
  const fresh = (d) => d.last_seen_at && Date.now() - new Date(d.last_seen_at).getTime() < 86400000;
  const notice = onDev ? '<div class="notice">' + ic("alert") + '<div><b>现在用的是 workers.dev 地址。</b>手机和网页上的 ChatGPT、Claude 连接器不受影响；但在中国大陆，电脑直连这个地址经常失败，需要开代理。<br>想不开代理也能用，可以绑定自己的域名（需托管在同一个 Cloudflare 账号）：Cloudflare 后台 →「Workers 和 Pages」→ 点开这个 Worker →「域」→「添加域名」，例如 <code>ctx.你的域名.com</code>。绑定后用新地址打开面板，已连接的电脑运行 <code>ctx set-url https://新地址</code>。</div></div>' : "";
  const add = '<ol class="steps"><li>给这台电脑起个名字，生成一次性连接命令</li><li>在那台电脑的终端里运行命令，按提示选择要配置的 AI 工具</li><li>重启已打开的 AI 工具</li></ol><div class="addrow" style="margin-top:18px"><input type="text" id="d-name" placeholder="设备名称，例如 家里 Mac mini"><button class="primary" id="d-add">' + ic("terminal") + '生成连接命令</button></div><div id="d-out"></div>';
  const phone = '<ol class="steps"><li>打开 ChatGPT 或 Claude 的「连接器 / Connectors」，添加自定义连接器</li><li>地址填下面这个</li></ol><div class="urlbox"><code>' + esc(origin) + '/mcp</code><button id="u-copy">' + ic("copy") + '复制</button></div><ol class="steps" start="3" style="counter-reset:s 2"><li>跳到授权页后输入管理口令，点「允许」</li></ol>';
  const listHtml = (devices) => devices.length ? '<div class="devs">' + devices.map(d => '<div class="dev' + (d.revoked_at ? " revoked" : "") + '"><div class="dev-h"><span class="cat-ic" style="--c:' + (d.revoked_at ? "var(--red)" : "var(--green)") + '">' + ic("laptop") + '</span><div class="tile-t"><b>' + esc(d.name) + '</b><span class="slug">' + esc(d.token_hint) + "</span></div>" + (d.revoked_at ? '<span class="badge b-red">已作废</span>' : fresh(d) ? '<span class="badge b-green"><span class="sdot on" style="width:6px;height:6px;box-shadow:none"></span>活跃</span>' : '<span class="badge b-gray">' + (d.last_seen_at ? "空闲" : "未使用") + "</span>") + '</div><div class="dev-f">' + ic("clock") + (d.revoked_at ? "作废于 " + fmt(d.revoked_at) : d.last_seen_at ? "最近使用 " + rel(d.last_seen_at) : "添加于 " + fmt(d.created_at)) + (d.revoked_at ? '<button data-del="' + d.id + '">从列表移除</button>' : '<button class="danger" data-id="' + d.id + '">作废令牌</button>') + "</div></div>").join("") + "</div>" : empty("laptop", "还没有连接电脑", "在上面生成连接命令，到那台电脑上运行即可。");
  el.innerHTML = notice + '<div class="grid2" style="margin-bottom:22px">' + panel("添加一台电脑", "支持 macOS 和 Linux，Windows 请在 WSL 里运行", add) + panel("连接手机或网页上的 AI", "ChatGPT、Claude 等支持自定义连接器的 App", phone) + "</div>" + '<div id="devlist">' + panel("已连接的设备", "每台设备一个令牌，丢了可以单独作废", listHtml(devices), { count: devices.filter(d => !d.revoked_at).length }) + "</div>";
  const bindList = () => {
    $$("button[data-id]", el).forEach(b => b.onclick = async () => { if (!await ask("作废这个令牌？", "作废后这台设备将无法读写档案。", "作废", true)) return; await api("devices/" + b.dataset.id + "/revoke", { method: "POST" }); toast("已作废"); refreshList(); });
    $$("button[data-del]", el).forEach(b => b.onclick = async () => { await api("devices/" + b.dataset.del, { method: "DELETE" }); toast("已移除", "trash"); refreshList(); });
  };
  const refreshList = async () => { const r = await api("devices"); $("#devlist", el).innerHTML = panel("已连接的设备", "每台设备一个令牌，丢了可以单独作废", listHtml(r.devices), { count: r.devices.filter(d => !d.revoked_at).length }); bindList(); };
  $("#u-copy", el).onclick = () => copy(origin + "/mcp");
  $("#d-add", el).onclick = async () => { const name = $("#d-name", el).value.trim(); if (!name) { $("#d-name", el).focus(); return toast("先填设备名称", "alert"); }
    const cmd = await newDeviceCommand(name);
    $("#d-out", el).innerHTML = termHtml(cmd, "d-copy") + '<p class="hint" style="margin-top:12px">需要先安装 Node.js 22.13 或更新版本（nodejs.org）。命令会把 ctx 装到 ~/.contextcards，配置这台电脑上的 AI 工具；选择采集会话记录时，还会装一个开机自启的后台小程序（选否则不装）。' + (onDev ? "<br>在中国大陆连接 workers.dev 地址需要开代理的 TUN / 全局模式；或用 <code>curl -x http://127.0.0.1:端口</code> 下载，并在命令末尾加 <code>--proxy http://127.0.0.1:端口</code>。" : "") + "<br>只想手动配置 MCP：地址 " + esc(origin) + "/mcp，请求头 Authorization: Bearer &lt;令牌&gt;。</p>";
    $("#d-copy", el).onclick = () => copy(cmd, "已复制命令");
    $("#d-name", el).value = ""; refreshList();
  };
  bindList();
}

/* ---------- settings ---------- */
async function viewSettings(el) {
  const { settings: s } = await api("settings");
  const presets = [["DeepSeek", "https://api.deepseek.com/v1", "deepseek-chat"], ["OpenAI", "https://api.openai.com/v1", "gpt-5-mini"], ["Gemini", "https://generativelanguage.googleapis.com/v1beta/openai", "gemini-2.5-flash"], ["OpenRouter", "https://openrouter.ai/api/v1", ""]];
  const keyState = s.llm_api_key_set ? '<span class="badge b-green keystate">' + ic("key") + "已保存 " + esc(s.llm_api_key_hint) + "</span>" : s.llm_api_key_broken ? '<span class="badge b-red keystate">无法解密，请重新填写</span>' : '<span class="badge b-gray keystate">未填写</span>';
  el.innerHTML = '<div class="grid2" style="margin-bottom:22px">' + panel("整理档案用的模型", "任何兼容 OpenAI Chat Completions 的接口都可以。API Key 加密保存在你自己的 Cloudflare 数据库里。",
      '<div class="field"><label>快速填写</label><div class="pills presets">' + presets.map((p, i) => '<button class="pill" data-p="' + i + '">' + p[0] + "</button>").join("") + "</div></div>" +
      '<div class="field"><label>接口地址</label><input type="url" id="s-url" value="' + esc(s.llm_base_url) + '"></div><div class="field"><label>模型名称</label><input type="text" id="s-model" value="' + esc(s.llm_model) + '"></div>' +
      '<div class="field" style="margin-bottom:0"><label>API Key ' + keyState + '</label><input type="password" id="s-key" autocomplete="off" placeholder="' + (s.llm_api_key_set ? "留空表示不修改" : "粘贴 API Key") + '"></div>') +
    panel("整理规则", "决定哪些变更直接生效",
      '<label class="switch-row"><div><b>AI 主动提交的变更直接生效</b><span>关闭后先进「待确认」</span></div><input type="checkbox" class="switch" id="s-notes"' + (s.auto_apply_notes ? " checked" : "") + '></label>' +
      '<label class="switch-row"><div><b>会话记录中发现的变更直接生效</b><span>不建议开启，模型可能误读聊天内容</span></div><input type="checkbox" class="switch" id="s-sessions"' + (s.auto_apply_sessions ? " checked" : "") + "></label>" +
      '<div class="fgrid" style="margin-top:18px"><div class="field"><label>单份档案字数上限</label><input type="number" id="s-max" min="500" max="20000" value="' + s.card_max_chars + '"></div><div class="field"><label>档案语言</label><input type="text" id="s-lang" value="' + esc(s.card_language) + '"></div></div>') + "</div>" +
    (state.overview?.setup?.dismissed ? panel("使用引导", "部署后的设置步骤清单，已经收起", '<button id="s-guide">' + ic("refresh") + "重新显示使用引导</button>") : "") +
    '<div class="savebar"><span class="msg" id="s-msg">修改后记得保存</span><button id="s-test">' + ic("zap") + '测试模型连接</button><button class="primary" id="s-save">' + ic("check") + "保存</button></div>";
  if (state.focusModel) { state.focusModel = false; setTimeout(focusModelPanel, 80); }
  const g = $("#s-guide", el); if (g) g.onclick = async () => { await api("setup", { method: "POST", body: { dismissed: false } }); sessionStorage.setItem("cc-setup-open", "1"); route(); window.scrollTo({ top: 0, behavior: "smooth" }); };
  $$("button[data-p]", el).forEach(b => b.onclick = () => { const p = presets[b.dataset.p]; $("#s-url", el).value = p[1]; if (p[2]) $("#s-model", el).value = p[2]; $$("button[data-p]", el).forEach(x => x.classList.toggle("on", x === b)); });
  const save = () => api("settings", { method: "PUT", body: { llm_base_url: $("#s-url", el).value, llm_model: $("#s-model", el).value, llm_api_key: $("#s-key", el).value, auto_apply_notes: $("#s-notes", el).checked, auto_apply_sessions: $("#s-sessions", el).checked, card_max_chars: Number($("#s-max", el).value), card_language: $("#s-lang", el).value } });
  $("#s-save", el).onclick = async () => { try { await save(); toast("已保存"); route(); } catch (e) { toast(e.message, "alert"); } };
  $("#s-test", el).onclick = async () => { const msg = $("#s-msg", el); msg.textContent = "测试中…"; msg.className = "msg";
    try { await save(); const r = await api("settings/test", { method: "POST" }); msg.textContent = r.ok ? "连接正常（" + r.ms + " 毫秒）" : "失败：" + (r.error || "返回内容不对"); msg.className = "msg " + (r.ok ? "" : "err"); if (r.ok) { toast("模型连接正常"); const su = state.overview && state.overview.setup; if (su && !su.model.done && !(su.complete && su.dismissed)) setTimeout(route, 900); } } catch (e) { msg.textContent = e.message; msg.className = "msg err"; } };
}

async function start() { try { const w = await api("whoami"); state.version = w.version; } catch (e) { return; } route(); }
start();
`;
