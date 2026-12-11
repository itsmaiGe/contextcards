// Single-page owner panel. Plain HTML/CSS/JS, no build step.
// Visual language: warm paper palette, large rounded cards, pill navigation, three themes (warm / white / dark).

const DARK_VARS = `color-scheme:dark;--page:#151412;--surface:#1d1b18;--surface-2:#262320;--surface-3:#2e2a26;--line:#34302b;--line-2:#4a453f;
--fg:#f6f4f1;--fg-2:#c9c3bb;--fg-3:#8f887f;--btn:#f3f0eb;--btn-fg:#1d1b18;--chip:#2e2a26;
--shadow-sm:0 1px 2px rgba(0,0,0,.35);--shadow:0 1px 2px rgba(0,0,0,.3),0 12px 32px -16px rgba(0,0,0,.7);--shadow-lg:0 24px 48px -18px rgba(0,0,0,.75);
--add-bg:rgba(16,185,129,.15);--add-fg:#6ee7b7;--del-bg:rgba(229,122,107,.15);--del-fg:#f1b0a6;--warn-bg:rgba(232,179,76,.14);--warn-line:rgba(232,179,76,.36);--warn-fg:#f3cd7a;
--term:#0f0e0c;--cell:#2a2723`;

export const BASE_CSS = `
:root,[data-theme=warm]{color-scheme:light;--page:#f7f5f0;--surface:#fffdf9;--surface-2:#f3f0ea;--surface-3:#ebe7df;--line:#e7e2d9;--line-2:#d8d2c7;
--fg:#2d2a26;--fg-2:#6d6760;--fg-3:#a29c95;--btn:#2d2a26;--btn-fg:#fffdf9;--chip:#f3f0ea;
--shadow-sm:0 1px 2px rgba(45,42,38,.06);--shadow:0 1px 2px rgba(45,42,38,.05),0 10px 28px -14px rgba(45,42,38,.16);--shadow-lg:0 22px 44px -18px rgba(45,42,38,.3);
--add-bg:rgba(16,185,129,.11);--add-fg:#047857;--del-bg:rgba(198,87,70,.09);--del-fg:#a3402f;--warn-bg:rgba(180,122,24,.09);--warn-line:rgba(180,122,24,.3);--warn-fg:#8c5a10;
--term:#24211d;--cell:#ece8e0}
[data-theme=white]{--page:#ffffff;--surface:#ffffff;--surface-2:#f6f6f6;--surface-3:#eeeeee;--line:#ebebeb;--line-2:#dcdcdc;--chip:#f4f4f4;--cell:#efefef}
[data-theme=dark]{${DARK_VARS}}
@media (prefers-color-scheme:dark){:root:not([data-theme]){${DARK_VARS}}}
:root{--blue:#3b82f6;--violet:#8b5cf6;--green:#10b981;--orange:#f97316;--teal:#14b8a6;--amber:#f59e0b;--red:#e5484d;--bad:#d4573f;
--r-xl:24px;--r-lg:16px;--r-md:12px;--r-sm:8px;--ease:cubic-bezier(.22,1,.36,1)}
*{box-sizing:border-box}
html{-webkit-text-size-adjust:100%}
body{margin:0;background:var(--page);color:var(--fg);font:14px/1.6 -apple-system,BlinkMacSystemFont,"SF Pro Text","Segoe UI","PingFang SC","Hiragino Sans GB","Microsoft YaHei",sans-serif;-webkit-font-smoothing:antialiased;transition:background .3s}
input,textarea,select,button{font:inherit;color:inherit}
a{color:inherit}
code,.mono{font-family:ui-monospace,"SF Mono",SFMono-Regular,Menlo,monospace}
.input,input[type=text],input[type=password],input[type=url],input[type=number],textarea,select{width:100%;background:var(--surface);border:1px solid var(--line-2);border-radius:var(--r-md);padding:10px 14px;outline:none;transition:border-color .15s,box-shadow .15s}
input:focus,textarea:focus,select:focus{border-color:var(--fg-3);box-shadow:0 0 0 4px color-mix(in srgb,var(--fg-3) 18%,transparent)}
textarea{font-family:ui-monospace,"SF Mono",Menlo,monospace;font-size:13px;line-height:1.65;resize:vertical}
::placeholder{color:var(--fg-3)}
.btn,button{display:inline-flex;align-items:center;justify-content:center;gap:6px;height:38px;padding:0 16px;border-radius:999px;border:1px solid var(--line-2);background:var(--surface);color:var(--fg);font-weight:600;font-size:13px;cursor:pointer;white-space:nowrap;box-shadow:var(--shadow-sm);transition:transform .15s var(--ease),background .15s,border-color .15s,box-shadow .15s}
button:hover{border-color:var(--fg-3);box-shadow:var(--shadow)}
button:active{transform:scale(.97)}
button.primary{background:var(--btn);color:var(--btn-fg);border-color:var(--btn)}
button.primary:hover{opacity:.92}
button.danger{color:var(--bad)}
button.danger:hover{border-color:color-mix(in srgb,var(--bad) 50%,transparent);background:color-mix(in srgb,var(--bad) 7%,var(--surface))}
button.ghost{border-color:transparent;background:transparent;box-shadow:none}
button.ghost:hover{background:var(--surface-2)}
button:disabled{opacity:.5;cursor:default;transform:none}
button .i{width:16px;height:16px}
label{display:block;font-size:12px;font-weight:600;color:var(--fg-2);margin-bottom:6px}
.err{color:var(--bad)}
.i{width:18px;height:18px;flex-shrink:0;display:inline-block;vertical-align:middle}
.logo{display:block}
`;

const PANEL_CSS = `
.wrap{max-width:1240px;margin:0 auto;padding:26px 32px 64px}
.top{display:flex;align-items:center;gap:14px;padding:4px 6px 22px}
.brand{display:flex;align-items:center;gap:12px;text-decoration:none}
.brand b{font-size:19px;font-weight:800;letter-spacing:.14em}
.top .right{margin-left:auto;display:flex;align-items:center;gap:6px}
.icon-btn{width:38px;height:38px;padding:0;border-color:transparent;background:transparent;box-shadow:none;color:var(--fg-2)}
.icon-btn:hover{background:var(--surface-2);color:var(--fg);border-color:transparent;box-shadow:none}
.ver{font-size:12px;color:var(--fg-3);margin-right:6px}
.navbar{display:flex;align-items:center;gap:6px;padding:7px;background:var(--surface);border:1px solid var(--line);border-radius:999px;box-shadow:var(--shadow);margin-bottom:26px;position:sticky;top:12px;z-index:20}
.navbar nav{display:flex;gap:2px;flex:1;min-width:0}
.navbar nav a{display:flex;align-items:center;gap:7px;padding:8px 16px;border-radius:999px;color:var(--fg-2);text-decoration:none;font-weight:600;font-size:14px;border:1px solid transparent;transition:background .15s,color .15s;cursor:pointer;white-space:nowrap}
.navbar nav a:hover{color:var(--fg);background:var(--surface-2)}
.navbar nav a.on{color:var(--fg);background:var(--chip);border-color:var(--line);box-shadow:var(--shadow-sm)}
.navbar nav a .i{display:none}
.navbar nav a .short{display:none}
.nbadge{min-width:19px;height:19px;padding:0 6px;border-radius:999px;background:var(--violet);color:#fff;font-size:11px;font-weight:700;display:inline-flex;align-items:center;justify-content:center}
.navbar .nav-r{display:flex;align-items:center;gap:8px;padding-right:4px;color:var(--fg-3);font-size:12px}
main{animation:rise .42s var(--ease)}
@keyframes rise{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}
.stagger>*{animation:rise .45s var(--ease) both}
.stagger>*:nth-child(2){animation-delay:.04s}.stagger>*:nth-child(3){animation-delay:.08s}.stagger>*:nth-child(4){animation-delay:.12s}.stagger>*:nth-child(5){animation-delay:.16s}.stagger>*:nth-child(6){animation-delay:.2s}

/* panels */
.panel{background:var(--surface);border:1px solid var(--line);border-radius:var(--r-xl);box-shadow:var(--shadow);margin-bottom:22px;overflow:hidden}
.panel-h{display:flex;align-items:flex-start;gap:16px;padding:22px 24px 18px;border-bottom:1px solid var(--line)}
.panel-h h2{margin:0;font-size:18px;font-weight:700;line-height:1.3;display:flex;align-items:center;gap:10px;flex-wrap:wrap}
.panel-h p{margin:5px 0 0;font-size:12.5px;color:var(--fg-2)}
.panel-a{margin-left:auto;display:flex;gap:8px;flex-wrap:wrap;justify-content:flex-end}
.panel-b{padding:20px 24px 24px}
.panel-b.flush{padding:0}
.panel-b.scroll{max-height:640px;overflow:auto}
.count{font-size:12px;font-weight:700;padding:2px 10px;border-radius:999px;background:var(--surface-2);border:1px solid var(--line);color:var(--fg-2)}
.grid2{display:grid;grid-template-columns:1fr 1fr;gap:22px}
.grid2>.panel{margin-bottom:0}
.sec-title{display:flex;align-items:center;justify-content:space-between;margin:34px 4px 14px}
.sec-title h3{margin:0;font-size:19px;font-weight:700}
.muted{color:var(--fg-2)}.dim{color:var(--fg-3)}.small{font-size:12.5px}

/* metrics */
.metrics{display:grid;grid-template-columns:repeat(4,1fr);gap:18px}
.metric{--c:var(--blue);position:relative;background:linear-gradient(150deg,color-mix(in srgb,var(--c) 10%,var(--surface)) 0%,var(--surface) 58%);border:1px solid var(--line);border-radius:var(--r-xl);padding:20px 22px 18px;box-shadow:var(--shadow);overflow:hidden;display:flex;flex-direction:column;min-height:218px;cursor:default;transition:transform .2s var(--ease),box-shadow .2s}
.metric::before{content:"";position:absolute;left:18px;right:18px;top:0;height:3px;border-radius:0 0 3px 3px;background:linear-gradient(90deg,var(--c),color-mix(in srgb,var(--c) 0%,transparent))}
.metric.link{cursor:pointer}.metric.link:hover{transform:translateY(-2px);box-shadow:var(--shadow-lg)}
.metric-top{display:flex;align-items:flex-start;justify-content:space-between}
.metric-label{font-size:13px;font-weight:600;color:var(--fg-2)}
.metric-icon{width:42px;height:42px;border-radius:13px;background:var(--c);color:#fff;display:flex;align-items:center;justify-content:center;box-shadow:0 8px 18px -6px color-mix(in srgb,var(--c) 70%,transparent)}
.metric-icon .i{width:20px;height:20px}
.metric-value{font-size:38px;font-weight:800;letter-spacing:-.02em;line-height:1.1;margin-top:6px;font-variant-numeric:tabular-nums}
.metric-sub{font-size:12.5px;color:var(--fg-2);margin-top:6px;display:flex;gap:12px;flex-wrap:wrap}
.metric-sub .dot{display:inline-block;width:7px;height:7px;border-radius:50%;margin-right:5px;vertical-align:1px}
.spark{margin-top:auto;padding-top:14px}
.spark-box{border:1px solid var(--line);border-radius:var(--r-md);background:color-mix(in srgb,var(--surface) 70%,transparent);padding:8px 8px 2px;height:66px}
.spark svg{width:100%;height:100%;display:block;overflow:visible}
.dev-mini{margin-top:auto;padding-top:12px;display:flex;flex-direction:column;gap:6px}
.dev-mini div{display:flex;align-items:center;gap:8px;font-size:12.5px;padding:7px 10px;border-radius:10px;background:color-mix(in srgb,var(--surface-2) 70%,transparent)}
.dev-mini span:last-child{margin-left:auto;color:var(--fg-3);font-size:11.5px}
.sdot{width:8px;height:8px;border-radius:50%;background:var(--fg-3);flex-shrink:0}
.sdot.on{background:var(--green);box-shadow:0 0 0 3px color-mix(in srgb,var(--green) 22%,transparent)}
.sdot.off{background:var(--red)}

/* heatmap */
.heat-wrap{display:flex;flex-direction:column;gap:12px}
.heat-head{display:flex;justify-content:space-between;align-items:flex-end}
.heat-big{font-size:30px;font-weight:800;color:var(--violet);line-height:1;font-variant-numeric:tabular-nums}
.heat{display:grid;grid-auto-flow:column;grid-template-rows:repeat(7,auto);grid-auto-columns:minmax(0,1fr);gap:4px}
.heat i{display:block;aspect-ratio:1;border-radius:3px;background:var(--cell)}
.heat i.l1{background:color-mix(in srgb,var(--violet) 30%,var(--cell))}.heat i.l2{background:color-mix(in srgb,var(--violet) 55%,var(--cell))}.heat i.l3{background:color-mix(in srgb,var(--violet) 78%,var(--cell))}.heat i.l4{background:var(--violet)}
.comp{margin-top:22px;padding-top:20px;border-top:1px solid var(--line)}
.comp-h{display:flex;justify-content:space-between;align-items:baseline;margin-bottom:12px}
.bar{display:flex;gap:3px;height:10px;border-radius:999px;overflow:hidden;margin-bottom:14px}
.bar span{display:block;min-width:0}
.comp-row{display:flex;align-items:center;gap:12px;padding:7px 0;font-size:13.5px}
.comp-row .cat-ic{width:30px;height:30px;border-radius:10px}.comp-row .cat-ic .i{width:15px;height:15px}
.comp-row b{margin-left:auto;font-variant-numeric:tabular-nums}
.comp-row .dim{width:42px;text-align:right}
.legend{display:flex;align-items:center;justify-content:center;gap:4px;font-size:11.5px;color:var(--fg-3)}
.legend i{width:11px;height:11px;border-radius:3px;display:inline-block}

/* timeline */
.tl{position:relative;padding-left:4px}
.tl-item{position:relative;display:flex;gap:14px;padding:0 0 18px}
.tl-item:last-child{padding-bottom:0}
.tl-item::before{content:"";position:absolute;left:15px;top:32px;bottom:2px;width:1.5px;background:var(--line)}
.tl-item:last-child::before{display:none}
.tl-dot{--c:var(--blue);width:32px;height:32px;border-radius:11px;flex-shrink:0;display:flex;align-items:center;justify-content:center;background:color-mix(in srgb,var(--c) 14%,var(--surface));color:var(--c)}
.tl-dot .i{width:16px;height:16px}
.tl-body{min-width:0;flex:1;padding-top:2px}
.tl-line{display:flex;gap:8px;align-items:baseline;flex-wrap:wrap}
.tl-line b{font-weight:650}
.tl-meta{margin-left:auto;font-size:12px;color:var(--fg-3);white-space:nowrap}
.tl-note{font-size:13px;color:var(--fg-2);margin-top:2px}

/* badges & chips */
.badge{display:inline-flex;align-items:center;gap:5px;height:22px;padding:0 9px;border-radius:999px;font-size:11.5px;font-weight:700;border:1px solid;white-space:nowrap}
.b-green{background:color-mix(in srgb,var(--green) 12%,transparent);color:color-mix(in srgb,var(--green) 80%,var(--fg));border-color:color-mix(in srgb,var(--green) 35%,transparent)}
.b-blue{background:color-mix(in srgb,var(--blue) 11%,transparent);color:color-mix(in srgb,var(--blue) 85%,var(--fg));border-color:color-mix(in srgb,var(--blue) 32%,transparent)}
.b-violet{background:color-mix(in srgb,var(--violet) 11%,transparent);color:color-mix(in srgb,var(--violet) 85%,var(--fg));border-color:color-mix(in srgb,var(--violet) 32%,transparent)}
.b-red{background:color-mix(in srgb,var(--red) 10%,transparent);color:color-mix(in srgb,var(--red) 85%,var(--fg));border-color:color-mix(in srgb,var(--red) 30%,transparent)}
.b-orange{background:color-mix(in srgb,var(--orange) 11%,transparent);color:color-mix(in srgb,var(--orange) 85%,var(--fg));border-color:color-mix(in srgb,var(--orange) 32%,transparent)}
.b-gray{background:var(--surface-2);color:var(--fg-2);border-color:var(--line)}
.tag{display:inline-flex;align-items:center;height:22px;padding:0 9px;border-radius:999px;background:var(--surface-2);color:var(--fg-2);font-size:11.5px;font-weight:600;margin:0 5px 5px 0}
.pills{display:flex;gap:6px;flex-wrap:wrap}
.pill{display:inline-flex;align-items:center;gap:7px;height:36px;padding:0 14px;border-radius:999px;border:1px solid var(--line);background:var(--surface);color:var(--fg-2);font-weight:600;font-size:13px;cursor:pointer;transition:all .15s;box-shadow:none}
.pill:hover{color:var(--fg);border-color:var(--line-2);box-shadow:none}
.pill.on{background:var(--btn);border-color:var(--btn);color:var(--btn-fg)}
.pill .n{font-size:11px;font-weight:700;padding:1px 7px;border-radius:999px;background:var(--surface-2);color:var(--fg-2)}
.pill.on .n{background:color-mix(in srgb,var(--btn-fg) 20%,transparent);color:var(--btn-fg)}
.seg{display:inline-flex;padding:4px;border-radius:999px;background:var(--surface-2);border:1px solid var(--line);gap:2px}
.seg button{height:30px;padding:0 14px;border:0;background:transparent;box-shadow:none;color:var(--fg-2);font-size:12.5px}
.seg button:hover{box-shadow:none;color:var(--fg)}
.seg button.on{background:var(--surface);color:var(--fg);box-shadow:var(--shadow-sm)}

/* toolbar */
.toolbar{display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-bottom:18px}
.search{position:relative;flex:1;min-width:220px}
.search .i{position:absolute;left:14px;top:50%;transform:translateY(-50%);color:var(--fg-3);width:17px;height:17px}
.search input{padding-left:40px;border-radius:999px;height:42px}

/* card tiles */
.tiles{display:grid;grid-template-columns:repeat(auto-fill,minmax(290px,1fr));gap:16px}
.tile{--c:var(--blue);position:relative;display:flex;flex-direction:column;gap:10px;padding:18px 18px 16px;border:1px solid var(--line);border-radius:var(--r-lg);background:var(--surface);cursor:pointer;transition:transform .2s var(--ease),box-shadow .2s,border-color .2s;min-height:178px}
.tile:hover{transform:translateY(-2px);box-shadow:var(--shadow-lg);border-color:var(--line-2)}
.tile-h{display:flex;align-items:center;gap:12px}
.cat-ic{--c:var(--blue);width:38px;height:38px;border-radius:12px;display:flex;align-items:center;justify-content:center;background:color-mix(in srgb,var(--c) 13%,var(--surface));color:var(--c);flex-shrink:0}
.cat-ic .i{width:19px;height:19px}
.tile-t{min-width:0}
.tile-t b{display:block;font-size:15px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.slug{font-family:ui-monospace,"SF Mono",Menlo,monospace;font-size:11.5px;color:var(--fg-3)}
.tile-s{font-size:13px;color:var(--fg-2);display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;min-height:2.9em}
.tile-f{margin-top:auto;display:flex;align-items:center;gap:8px;font-size:12px;color:var(--fg-3);padding-top:10px;border-top:1px dashed var(--line)}
.tile-f .ver-b{margin-left:auto;font-weight:700;color:var(--fg-2);background:var(--surface-2);padding:1px 8px;border-radius:999px}

/* proposals */
.prop{border:1px solid var(--line);border-radius:var(--r-lg);background:var(--surface);margin-bottom:16px;overflow:hidden}
.prop:last-child{margin-bottom:0}
.prop-h{display:flex;align-items:center;gap:12px;padding:16px 18px;flex-wrap:wrap}
.prop-h .tile-t b{font-size:15px}
.prop-meta{margin-left:auto;display:flex;align-items:center;gap:8px;font-size:12px;color:var(--fg-3)}
.prop-note{padding:0 18px 14px;font-size:13.5px;color:var(--fg)}
.prop-note .i{width:15px;height:15px;color:var(--fg-3);margin-right:6px;vertical-align:-2px}
.prop-b{padding:0 18px}
.prop-f{display:flex;gap:8px;justify-content:flex-end;padding:14px 18px 16px;flex-wrap:wrap}
.prop .edit{padding:4px 0 6px}
.diff{font-family:ui-monospace,"SF Mono",Menlo,monospace;font-size:12.5px;line-height:1.7;white-space:pre-wrap;word-break:break-word;background:var(--surface-2);border:1px solid var(--line);border-radius:var(--r-md);padding:10px 0;max-height:460px;overflow:auto}
.diff div{padding:0 14px 0 34px;position:relative}
.diff .a{background:var(--add-bg);color:var(--add-fg)}
.diff .d{background:var(--del-bg);color:var(--del-fg)}
.diff .a::before,.diff .d::before{position:absolute;left:14px;font-weight:700}
.diff .a::before{content:"+"}.diff .d::before{content:"−"}
.md-box{background:var(--surface-2);border:1px solid var(--line);border-radius:var(--r-md);padding:4px 18px}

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
.md code{font-size:12.5px;background:color-mix(in srgb,var(--fg) 7%,transparent);padding:2px 6px;border-radius:6px}
.md pre{background:var(--term);color:#ece8e1;padding:14px 16px;border-radius:var(--r-md);overflow:auto}
.md pre code{background:none;padding:0;color:inherit}
.md table{border-collapse:separate;border-spacing:0;margin:10px 0;font-size:13px;border:1px solid var(--line);border-radius:var(--r-sm);overflow:hidden}
.md td,.md th{border-bottom:1px solid var(--line);padding:7px 12px;text-align:left}
.md th{background:var(--surface-2);font-weight:650}
.md tr:last-child td{border-bottom:0}
.md a{color:var(--blue)}

/* drawer & modal */
.scrim{position:fixed;inset:0;background:rgba(20,18,15,.38);backdrop-filter:blur(3px);-webkit-backdrop-filter:blur(3px);z-index:50;animation:fade .2s}
@keyframes fade{from{opacity:0}}
.drawer{position:fixed;top:12px;right:12px;bottom:12px;width:min(680px,calc(100vw - 24px));background:var(--surface);border:1px solid var(--line);border-radius:var(--r-xl);box-shadow:var(--shadow-lg);z-index:51;display:flex;flex-direction:column;animation:slide .35s var(--ease)}
@keyframes slide{from{transform:translateX(40px);opacity:0}}
.drawer-h{display:flex;align-items:center;gap:14px;padding:20px 22px 16px;border-bottom:1px solid var(--line)}
.drawer-h h3{margin:0;font-size:18px;font-weight:700}
.drawer-h .icon-btn{margin-left:auto}
.drawer-tabs{padding:14px 22px 0}
.drawer-b{flex:1;overflow:auto;padding:16px 22px 22px}
.drawer-f{display:flex;gap:8px;padding:14px 22px;border-top:1px solid var(--line);flex-wrap:wrap}
.drawer-f .sp{flex:1}
.modal{position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);width:min(440px,calc(100vw - 32px));background:var(--surface);border:1px solid var(--line);border-radius:var(--r-xl);box-shadow:var(--shadow-lg);z-index:61;padding:24px;animation:pop .25s var(--ease)}
.modal.wide{width:min(620px,calc(100vw - 32px))}
@keyframes pop{from{opacity:0;transform:translate(-50%,-46%) scale(.97)}}
.modal h3{margin:0 0 8px;font-size:17px}
.modal p{margin:0 0 6px;color:var(--fg-2);font-size:13.5px}
.modal .acts{display:flex;justify-content:flex-end;gap:8px;margin-top:20px}
.modal-scrim{z-index:60}
.rev{display:flex;align-items:center;gap:12px;padding:12px 0;border-bottom:1px solid var(--line);flex-wrap:wrap}
.rev:last-child{border-bottom:0}
.rev-v{width:46px;height:28px;border-radius:999px;background:var(--surface-2);display:flex;align-items:center;justify-content:center;font-weight:700;font-size:12px;flex-shrink:0}
.rev-v.cur{background:var(--btn);color:var(--btn-fg)}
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
.switch{appearance:none;-webkit-appearance:none;margin-left:auto;flex-shrink:0;width:44px;height:26px;border-radius:999px;background:var(--surface-3);border:1px solid var(--line-2);position:relative;cursor:pointer;transition:background .2s}
.switch::after{content:"";position:absolute;top:2px;left:2px;width:20px;height:20px;border-radius:50%;background:#fff;box-shadow:0 1px 3px rgba(0,0,0,.25);transition:transform .25s var(--ease)}
.switch:checked{background:var(--blue);border-color:var(--blue)}
.switch:checked::after{transform:translateX(18px)}
.keystate{display:inline-flex;margin-left:8px}
.savebar{position:sticky;bottom:16px;display:flex;align-items:center;gap:10px;padding:10px 10px 10px 18px;background:color-mix(in srgb,var(--surface) 88%,transparent);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);border:1px solid var(--line);border-radius:999px;box-shadow:var(--shadow-lg);z-index:5}
.savebar .msg{flex:1;font-size:13px;color:var(--fg-2)}
.presets .pill{height:34px}

/* devices */
.steps{display:flex;flex-direction:column;gap:14px;margin:0;padding:0;list-style:none;counter-reset:s}
.steps li{display:flex;gap:12px;align-items:flex-start;font-size:13.5px;counter-increment:s}
.steps li::before{content:counter(s);width:24px;height:24px;border-radius:50%;background:var(--surface-2);border:1px solid var(--line);font-size:12px;font-weight:700;display:flex;align-items:center;justify-content:center;flex-shrink:0;margin-top:-1px}
.addrow{display:flex;gap:10px}
.addrow input{border-radius:999px;height:42px}
.addrow button{height:42px}
.term{background:var(--term);color:#ece8e1;border-radius:var(--r-lg);overflow:hidden;margin-top:16px;box-shadow:var(--shadow)}
.term-h{display:flex;align-items:center;gap:7px;padding:10px 14px;border-bottom:1px solid rgba(255,255,255,.07)}
.term-h i{width:11px;height:11px;border-radius:50%;display:block}
.term-h span{margin-left:8px;font-size:12px;color:#a29c95}
.term-h button{margin-left:auto;height:28px;padding:0 12px;font-size:12px;background:rgba(255,255,255,.08);border-color:rgba(255,255,255,.12);color:#ece8e1;box-shadow:none}
.term pre{margin:0;padding:14px 16px 16px;font-family:ui-monospace,"SF Mono",Menlo,monospace;font-size:12.5px;line-height:1.7;white-space:pre-wrap;word-break:break-all}
.term pre .p{color:#7dd3a8;user-select:none}
.urlbox{display:flex;align-items:center;gap:8px;background:var(--surface-2);border:1px solid var(--line);border-radius:999px;padding:5px 5px 5px 16px;margin:12px 0}
.urlbox code{flex:1;font-size:13px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.urlbox button{height:32px;padding:0 12px;font-size:12px}
.devs{display:grid;grid-template-columns:repeat(auto-fill,minmax(270px,1fr));gap:14px}
.dev{border:1px solid var(--line);border-radius:var(--r-lg);padding:16px;display:flex;flex-direction:column;gap:12px;background:var(--surface)}
.dev.revoked{opacity:.65}
.dev-h{display:flex;align-items:center;gap:12px}
.dev-h .badge{margin-left:auto}
.dev-f{display:flex;align-items:center;gap:8px;font-size:12px;color:var(--fg-3)}
.dev-f button{margin-left:auto;height:30px;padding:0 12px;font-size:12px}

/* notices, empty, queue */
.notice{display:flex;gap:12px;align-items:flex-start;padding:14px 18px;border-radius:var(--r-lg);background:var(--warn-bg);border:1px solid var(--warn-line);color:var(--warn-fg);font-size:13.5px;margin-bottom:22px}
.notice .i{margin-top:2px}
.notice div{flex:1}
.notice button{height:32px;font-size:12px}
.notice code{background:color-mix(in srgb,currentColor 12%,transparent);padding:1px 6px;border-radius:5px}
.empty{text-align:center;padding:48px 20px 52px;color:var(--fg-2)}
.empty .ring{width:64px;height:64px;border-radius:20px;margin:0 auto 16px;display:flex;align-items:center;justify-content:center;background:var(--surface-2);color:var(--fg-3)}
.empty .ring .i{width:28px;height:28px}
.empty b{display:block;color:var(--fg);font-size:15px;margin-bottom:4px}
.empty p{margin:0 auto;max-width:420px;font-size:13px}
.q-item{display:flex;gap:14px;align-items:flex-start;padding:14px 24px;border-bottom:1px solid var(--line)}
.q-item:last-child{border-bottom:0}
.q-item .grow{flex:1;min-width:0}
.q-item .q-t{display:flex;gap:8px;align-items:center;flex-wrap:wrap;font-size:13px}
.q-item .q-s{font-size:12.5px;color:var(--fg-2);margin-top:3px;overflow:hidden;text-overflow:ellipsis;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}
.q-item .q-m{font-size:12px;color:var(--fg-3);white-space:nowrap}

/* toast */
.toast{position:fixed;bottom:28px;left:50%;transform:translateX(-50%);display:flex;align-items:center;gap:8px;background:var(--btn);color:var(--btn-fg);padding:11px 18px;border-radius:999px;font-size:13.5px;font-weight:600;box-shadow:var(--shadow-lg);z-index:90;animation:toast .35s var(--ease)}
.toast .i{width:16px;height:16px}
@keyframes toast{from{opacity:0;transform:translate(-50%,10px)}}

/* login */
.login-bg{min-height:100vh;display:flex;align-items:center;justify-content:center;padding:24px;background:
radial-gradient(600px 400px at 15% 10%,color-mix(in srgb,var(--blue) 14%,transparent),transparent 70%),
radial-gradient(500px 380px at 88% 18%,color-mix(in srgb,var(--violet) 14%,transparent),transparent 70%),
radial-gradient(600px 420px at 70% 100%,color-mix(in srgb,var(--orange) 12%,transparent),transparent 70%),var(--page)}
.login{width:100%;max-width:400px;background:var(--surface);border:1px solid var(--line);border-radius:28px;box-shadow:var(--shadow-lg);padding:36px 32px 30px;animation:rise .5s var(--ease)}
.login .logo{margin:0 auto 16px}
.login h1{text-align:center;font-size:22px;font-weight:800;letter-spacing:.1em;margin:0}
.login .lead{text-align:center;color:var(--fg-2);font-size:13px;margin:6px 0 26px}
.login input{height:46px;border-radius:999px;padding:0 18px;margin-bottom:14px}
.login button{width:100%;height:46px;font-size:14px}
.login .err{display:block;text-align:center;font-size:13px;margin-top:12px;min-height:1em}

@media (max-width:1080px){.metrics{grid-template-columns:repeat(2,1fr)}}
@media (max-width:860px){.grid2{grid-template-columns:1fr}}
@media (max-width:720px){
  .wrap{padding:14px 14px 104px}
  .top{padding:2px 2px 14px}
  .brand b{font-size:16px}
  .ver{display:none}
  .navbar{position:fixed;left:10px;right:10px;bottom:max(10px,env(safe-area-inset-bottom));top:auto;margin:0;padding:6px;border-radius:24px;background:color-mix(in srgb,var(--surface) 88%,transparent);backdrop-filter:blur(16px);-webkit-backdrop-filter:blur(16px);box-shadow:var(--shadow-lg)}
  .navbar nav{justify-content:space-between}
  .navbar nav a{flex:1;flex-direction:column;gap:2px;padding:7px 2px 6px;font-size:10.5px;border-radius:16px;position:relative}
  .navbar nav a .i{display:block;width:21px;height:21px}
  .navbar nav a .full{display:none}
  .navbar nav a .short{display:inline}
  .navbar nav a .nbadge{position:absolute;top:2px;right:calc(50% - 22px);min-width:17px;height:17px;font-size:10px;padding:0 5px}
  .navbar .nav-r{display:none}
  .metrics{grid-template-columns:1fr 1fr;gap:12px}
  .metric{min-height:0;padding:16px 16px 14px;border-radius:20px}
  .metric-icon{width:34px;height:34px;border-radius:11px}.metric-icon .i{width:17px;height:17px}
  .metric-value{font-size:28px}
  .metric .spark,.metric .dev-mini{display:none}
  .metric-sub{font-size:11.5px;gap:8px}
  .panel{border-radius:20px;margin-bottom:14px}
  .panel-h{padding:18px 18px 14px;flex-wrap:wrap;gap:12px}
  .panel-h>div:first-child{flex:1 1 180px}
  .prop-f{gap:6px}.prop-f button{flex:1;padding:0 8px}.prop-f button .i{display:none}
  .panel-b{padding:16px 18px 18px}
  .q-item{padding:12px 18px}
  .grid2{gap:14px}
  .fgrid{grid-template-columns:1fr}
  .tiles{grid-template-columns:1fr;gap:12px}
  .tile{min-height:0}
  .addrow{flex-direction:column}
  .drawer{top:auto;left:0;right:0;bottom:0;width:100%;height:92vh;border-radius:24px 24px 0 0;animation:sheet .35s var(--ease)}
  @keyframes sheet{from{transform:translateY(40px);opacity:0}}
  .savebar{bottom:96px}
  .prop-meta{margin-left:0;width:100%}
  .sec-title{margin:22px 2px 12px}
  .toast{bottom:100px}
}
@media (prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}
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

const THEME_BOOT = `try{var t=localStorage.getItem("cc-theme");document.documentElement.dataset.theme=t||(matchMedia("(prefers-color-scheme: dark)").matches?"dark":"warm")}catch(e){}`;

export function panelHtml(nonce: string): string {
  return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="robots" content="noindex"><meta name="theme-color" content="#f7f5f0"><title>ContextCards</title><link rel="icon" href="${FAVICON}">
<script nonce="${nonce}">${THEME_BOOT}</script><style>${BASE_CSS}${PANEL_CSS}</style></head>
<body><div id="app"></div><template id="logo-tpl">${logoSvg(34, "hd")}</template><template id="logo-big">${logoSvg(56, "lb")}</template><script nonce="${nonce}">${PANEL_JS}</script></body></html>`;
}

const PANEL_JS = String.raw`
const $ = (s, el=document) => el.querySelector(s);
const $$ = (s, el=document) => Array.from(el.querySelectorAll(s));
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, c => "&#" + c.charCodeAt(0) + ";");

const P = {
  dash: '<rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/>',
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
  link: '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
};
const ic = (n) => '<svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + (P[n] || "") + "</svg>";

const CAT = { infra: { name: "设备与服务器", icon: "server", c: "var(--blue)" }, projects: { name: "项目", icon: "folder", c: "var(--violet)" }, prefs: { name: "偏好与习惯", icon: "spark", c: "var(--orange)" } };
const catOf = (slug) => CAT[String(slug).split("/")[0]] || CAT.infra;
const SRC = { note: ["AI 提交", "bot", "var(--blue)"], session: ["会话记录", "chat", "var(--violet)"], import: ["导入", "upload", "var(--teal)"], manual: ["手动编辑", "pencil", "var(--fg-2)"], revert: ["回滚", "undo", "var(--orange)"], proposal: ["确认建议", "check", "var(--green)"], delete: ["删除", "trash", "var(--red)"] };
const srcName = (s) => (SRC[s] || [s])[0];
const ACTION = { create: ["新建", "b-green"], update: ["修改", "b-blue"], delete: ["删除", "b-red"] };
const TABS = [["home", "总览", "总览", "dash"], ["proposals", "待确认", "待确认", "inbox"], ["cards", "档案", "档案", "layers"], ["activity", "最近变更", "变更", "activity"], ["devices", "设备与连接", "设备", "laptop"], ["settings", "设置", "设置", "sliders"]];
let state = { tab: tabFromHash(), cat: "", query: "", overview: null };
function tabFromHash() { const h = location.hash.slice(1); return TABS.some(t => t[0] === h) ? h : "home"; }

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
const THEMES = [["warm", "暖灰", "sun"], ["white", "纯白", "paper"], ["dark", "深色", "moon"]];
function theme() { return document.documentElement.dataset.theme || "warm"; }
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
function spark(values, color) {
  const w = 300, h = 50, n = values.length, max = Math.max(1, ...values);
  const pts = values.map((v, k) => [k * w / (n - 1), h - 4 - (v / max) * (h - 10)]);
  let d = "M" + pts[0][0] + "," + pts[0][1];
  for (let k = 1; k < n; k++) { const p0 = pts[k - 2] || pts[k - 1], p1 = pts[k - 1], p2 = pts[k], p3 = pts[k + 1] || p2;
    d += " C" + (p1[0] + (p2[0] - p0[0]) / 6).toFixed(1) + "," + (p1[1] + (p2[1] - p0[1]) / 6).toFixed(1) + " " + (p2[0] - (p3[0] - p1[0]) / 6).toFixed(1) + "," + (p2[1] - (p3[1] - p1[1]) / 6).toFixed(1) + " " + p2[0].toFixed(1) + "," + p2[1].toFixed(1); }
  const gid = "g" + Math.random().toString(36).slice(2, 8);
  return '<svg viewBox="0 0 ' + w + " " + h + '" preserveAspectRatio="none"><defs><linearGradient id="' + gid + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:' + color + ';stop-opacity:.32"/><stop offset="1" style="stop-color:' + color + ';stop-opacity:.02"/></linearGradient></defs><path d="' + d + " L" + w + "," + h + " L0," + h + ' Z" fill="url(#' + gid + ')"/><path d="' + d + '" fill="none" style="stroke:' + color + '" stroke-width="2" stroke-linecap="round" vector-effect="non-scaling-stroke"/></svg>';
}
function dayKeys(n) { const out = []; const now = new Date(); for (let k = n - 1; k >= 0; k--) out.push(new Date(now.getTime() - k * 86400000).toISOString().slice(0, 10)); return out; }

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
  $("#app").innerHTML = '<div class="wrap"><div class="top"><a class="brand" href="#home">' + $("#logo-tpl").innerHTML + '<b>CONTEXTCARDS</b></a><div class="right"><span class="ver" id="ver"></span><button class="icon-btn" id="theme"></button><button class="icon-btn" id="logout" title="退出登录">' + ic("logout") + '</button></div></div>' +
    '<div class="navbar"><nav>' + TABS.map(([k, n, sh, icon]) => '<a href="#' + k + '" data-tab="' + k + '" class="' + (state.tab === k ? "on" : "") + '"' + (state.tab === k ? ' aria-current="page"' : "") + ">" + ic(icon) + '<span class="full">' + n + '</span><span class="short">' + sh + "</span>" + (k === "proposals" && o.proposals ? '<span class="nbadge">' + o.proposals + "</span>" : "") + "</a>").join("") +
    '</nav><div class="nav-r"><span id="synced"></span><button class="icon-btn" id="reload" title="刷新">' + ic("refresh") + '</button></div></div><main id="main"></main></div>';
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
  if (ov && !ov.llm_ready && state.tab !== "settings") main.innerHTML = '<div class="notice">' + ic("alert") + "<div>" + (ov.llm_broken ? "API Key 无法解密（管理口令可能改过），请到「设置」重新填写。" : "还没有配置模型。请先到「设置」填写模型接口和 API Key，否则提交的内容不会被整理。") + '</div><button data-go="settings">去设置</button></div>';
  $$("[data-go]", main).forEach(x => x.onclick = () => { location.hash = x.dataset.go; });
  const div = document.createElement("div"); div.className = "stagger"; main.appendChild(div);
  const s = $("#synced"); if (s) s.textContent = "更新于 " + new Date().toLocaleTimeString("zh-CN", { hour12: false, hour: "2-digit", minute: "2-digit" });
  try { await ({ home: viewHome, proposals: viewProposals, cards: viewCards, activity: viewActivity, devices: viewDevices, settings: viewSettings })[state.tab](div); } catch (e) { div.innerHTML = '<div class="notice">' + ic("alert") + "<div>" + esc(e.message) + "</div></div>"; }
}

/* ---------- home ---------- */
async function viewHome(el) {
  const ov = state.overview || {}; const st = await api("stats");
  const days14 = dayKeys(14), series = (obj) => days14.map(d => obj[d] || 0);
  const revs = series(st.daily.revisions), props = series(st.daily.proposals), inbox = series(st.daily.inbox);
  const cats = st.categories || {}; const active = st.devices.filter(d => !d.revoked);
  const fresh = (d) => d.last_seen_at && Date.now() - new Date(d.last_seen_at).getTime() < 86400000;
  const metric = (o) => '<div class="metric' + (o.link ? " link" : "") + '" style="--c:' + o.c + '"' + (o.link ? ' data-go="' + o.link + '"' : "") + '><div class="metric-top"><span class="metric-label">' + o.label + '</span><span class="metric-icon">' + ic(o.icon) + '</span></div><div class="metric-value">' + o.value + '</div><div class="metric-sub">' + o.sub + "</div>" + o.foot + "</div>";
  const sparkBox = (vals, c) => '<div class="spark"><div class="spark-box">' + spark(vals, c) + "</div></div>";
  const devFoot = '<div class="dev-mini">' + (active.slice(0, 3).map(d => '<div><span class="sdot' + (fresh(d) ? " on" : "") + '"></span><span>' + esc(d.name) + "</span><span>" + (d.last_seen_at ? rel(d.last_seen_at) : "尚未使用") + "</span></div>").join("") || '<div><span class="sdot"></span><span>还没有连接电脑</span><span></span></div>') + "</div>";
  el.innerHTML = '<div class="metrics stagger">' +
    metric({ label: "档案", icon: "layers", c: "var(--blue)", value: ov.cards ?? 0, link: "cards", sub: Object.keys(CAT).map(k => '<span><span class="dot" style="background:' + CAT[k].c + '"></span>' + CAT[k].name.slice(0, 2) + " " + (cats[k] || 0) + "</span>").join(""), foot: sparkBox(revs, "var(--blue)") }) +
    metric({ label: "待确认", icon: "inbox", c: "var(--violet)", value: ov.proposals ?? 0, link: "proposals", sub: "<span>近 14 天新增 " + props.reduce((a, b) => a + b, 0) + " 条建议</span>", foot: sparkBox(props, "var(--violet)") }) +
    metric({ label: "已连接设备", icon: "laptop", c: "var(--green)", value: active.length, link: "devices", sub: "<span>" + active.filter(fresh).length + " 台 24 小时内活跃</span>", foot: devFoot }) +
    metric({ label: "整理队列", icon: "zap", c: "var(--orange)", value: ov.pending ?? 0, link: "activity", sub: '<span><span class="dot" style="background:var(--orange)"></span>等待 ' + (ov.pending || 0) + '</span><span><span class="dot" style="background:var(--red)"></span>失败 ' + (ov.failed || 0) + "</span>", foot: sparkBox(inbox, "var(--orange)") }) +
    "</div>";
  // activity heatmap: 30 weeks, columns are weeks (Mon..Sun), last column ends today
  const today = new Date(); const pad = (today.getDay() + 6) % 7; const days = dayKeys(30 * 7 - 6 + pad).concat(Array(6 - pad).fill(null));
  const counts = days.map(d => d ? (st.daily.revisions[d] || 0) : 0); const total = counts.reduce((a, b) => a + b, 0); const mx = Math.max(1, ...counts);
  const lvl = (v) => !v ? "" : v / mx > .75 ? "l4" : v / mx > .5 ? "l3" : v / mx > .25 ? "l2" : "l1";
  const heat = '<div class="heat-wrap"><div class="heat">' + days.map((d, k) => d ? '<i class="' + lvl(counts[k]) + '" title="' + d + "：" + counts[k] + ' 次"></i>' : '<i style="visibility:hidden"></i>').join("") + '</div><div class="legend">少 <i style="background:var(--cell)"></i><i style="background:color-mix(in srgb,var(--violet) 30%,var(--cell))"></i><i style="background:color-mix(in srgb,var(--violet) 55%,var(--cell))"></i><i style="background:color-mix(in srgb,var(--violet) 78%,var(--cell))"></i><i style="background:var(--violet)"></i> 多</div></div>';
  const totalCards = Object.values(cats).reduce((a, b) => a + b, 0) || 0;
  const comp = '<div class="comp"><div class="comp-h"><b>档案构成</b><span class="small dim">共 ' + totalCards + ' 份</span></div><div class="bar">' + Object.keys(CAT).map(k => '<span style="flex:' + (cats[k] || 0) + ';background:' + CAT[k].c + '"></span>').join("") + (totalCards ? "" : '<span style="flex:1;background:var(--cell)"></span>') + '</div>' + Object.keys(CAT).map(k => '<div class="comp-row"><span class="cat-ic" style="--c:' + CAT[k].c + '">' + ic(CAT[k].icon) + "</span><span>" + CAT[k].name + '</span><b>' + (cats[k] || 0) + '</b><span class="dim small">' + (totalCards ? Math.round((cats[k] || 0) * 100 / totalCards) : 0) + "%</span></div>").join("") + "</div>";
  const heatTotal = '<div style="text-align:right"><div class="small dim">近 30 周共修改</div><div class="heat-big">' + total + "</div></div>";
  const recent = (ov.recent || []).slice(0, 7);
  const tl = recent.length ? '<div class="tl">' + recent.map(r => { const s = SRC[r.source] || [r.source, "file", "var(--fg-2)"]; return '<div class="tl-item"><span class="tl-dot" style="--c:' + s[2] + '">' + ic(s[1]) + '</span><div class="tl-body"><div class="tl-line"><b>' + esc(r.title) + '</b><span class="slug">' + esc(r.slug) + '</span><span class="tl-meta">' + rel(r.created_at) + '</span></div><div class="tl-note">' + esc(s[0]) + (r.change_note ? " · " + esc(r.change_note) : "") + "</div></div></div>"; }).join("") + "</div>" : empty("activity", "还没有变更", "AI 提交变更或你确认建议后，会显示在这里。");
  el.insertAdjacentHTML("beforeend", '<div class="sec-title"><h3>最近活动</h3></div><div class="grid2 stagger">' + panel("档案变更", "最近修改过的档案", tl, { actions: '<button class="ghost" data-go="activity">全部 ' + ic("arrow") + "</button>" }) + panel("修改热度", "每天的档案修改次数", heat + comp, { actions: heatTotal }) + "</div>");
  $$("[data-go]", el).forEach(x => x.onclick = () => { location.hash = x.dataset.go; });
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
  const st = await api("stats").catch(() => ({ categories: {} })); const cats = st.categories || {}; const all = Object.values(cats).reduce((a, b) => a + b, 0);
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
    const r = await api("devices", { method: "POST", body: { name } }); const cmd = "curl -fsSL " + origin + "/install | sh -s -- --token " + r.token;
    $("#d-out", el).innerHTML = '<div class="term"><div class="term-h"><i style="background:#ff5f57"></i><i style="background:#febc2e"></i><i style="background:#28c840"></i><span>令牌只显示这一次</span><button id="d-copy">' + ic("copy") + '复制命令</button></div><pre><span class="p">$ </span>' + esc(cmd) + '</pre></div><p class="hint" style="margin-top:12px">需要先安装 Node.js 22.13 或更新版本（nodejs.org）。命令会把 ctx 装到 ~/.contextcards，配置这台电脑上的 AI 工具，并安装后台采集。' + (onDev ? "<br>在中国大陆连接 workers.dev 地址需要开代理的 TUN / 全局模式；或用 <code>curl -x http://127.0.0.1:端口</code> 下载，并在命令末尾加 <code>--proxy http://127.0.0.1:端口</code>。" : "") + "<br>只想手动配置 MCP：地址 " + esc(origin) + "/mcp，请求头 Authorization: Bearer &lt;令牌&gt;。</p>";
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
    '<div class="savebar"><span class="msg" id="s-msg">修改后记得保存</span><button id="s-test">' + ic("zap") + '测试模型连接</button><button class="primary" id="s-save">' + ic("check") + "保存</button></div>";
  $$("button[data-p]", el).forEach(b => b.onclick = () => { const p = presets[b.dataset.p]; $("#s-url", el).value = p[1]; if (p[2]) $("#s-model", el).value = p[2]; $$("button[data-p]", el).forEach(x => x.classList.toggle("on", x === b)); });
  const save = () => api("settings", { method: "PUT", body: { llm_base_url: $("#s-url", el).value, llm_model: $("#s-model", el).value, llm_api_key: $("#s-key", el).value, auto_apply_notes: $("#s-notes", el).checked, auto_apply_sessions: $("#s-sessions", el).checked, card_max_chars: Number($("#s-max", el).value), card_language: $("#s-lang", el).value } });
  $("#s-save", el).onclick = async () => { try { await save(); toast("已保存"); route(); } catch (e) { toast(e.message, "alert"); } };
  $("#s-test", el).onclick = async () => { const msg = $("#s-msg", el); msg.textContent = "测试中…"; msg.className = "msg";
    try { await save(); const r = await api("settings/test", { method: "POST" }); msg.textContent = r.ok ? "连接正常（" + r.ms + " 毫秒）" : "失败：" + (r.error || "返回内容不对"); msg.className = "msg " + (r.ok ? "" : "err"); if (r.ok) toast("模型连接正常"); } catch (e) { msg.textContent = e.message; msg.className = "msg err"; } };
}

async function start() { try { const w = await api("whoami"); state.version = w.version; } catch (e) { return; } route(); }
start();
`;
