/* =========================================================================
   模块页内页面列表渲染
   由 catalog.js 在模块页按需加载，无需在页面中单独引入。
   ========================================================================= */
(function (global) {
  "use strict";

  const PAGE_STYLES =
    ".td-pages{max-width:1180px;margin:0 auto;padding:0 24px}" +
    ".td-pages-panel{margin:26px 0 6px;padding:20px 24px;border:1px solid rgba(34,211,238,.18);" +
    "border-radius:16px;background:linear-gradient(135deg,rgba(15,23,42,.72),rgba(5,6,15,.6));" +
    "box-shadow:0 0 30px rgba(34,211,238,.06);backdrop-filter:blur(8px);" +
    "font-family:-apple-system,BlinkMacSystemFont,\"Segoe UI\",\"Microsoft YaHei\",sans-serif}" +
    ".td-pages-head{display:flex;align-items:flex-end;justify-content:space-between;gap:16px;flex-wrap:wrap;margin-bottom:14px}" +
    ".td-pages-kicker{font-family:Consolas,Monaco,monospace;font-size:11px;letter-spacing:.18em;color:var(--cyan,#22d3ee);opacity:.85}" +
    ".td-pages-title{margin:4px 0 0;font-size:19px;font-weight:800;color:var(--text,#e2e8f0);letter-spacing:-.01em}" +
    ".td-pages-title small{font-size:12px;font-weight:600;color:var(--muted,#94a3b8);margin-left:8px}" +
    ".td-pages-home{font-size:13px;color:var(--muted,#94a3b8);text-decoration:none;padding:6px 12px;" +
    "border:1px solid rgba(148,163,184,.25);border-radius:999px;transition:.25s;white-space:nowrap}" +
    ".td-pages-home:hover{color:#fff;border-color:rgba(34,211,238,.5);background:rgba(34,211,238,.08)}" +
    ".td-pages-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:10px}" +
    ".td-page-card{position:relative;display:block;padding:12px 38px 12px 14px;border-radius:11px;" +
    "border:1px solid rgba(148,163,184,.16);background:rgba(15,23,42,.5);text-decoration:none;transition:.25s}" +
    ".td-page-card:hover{border-color:rgba(34,211,238,.45);background:rgba(34,211,238,.07);transform:translateY(-1px)}" +
    ".td-page-name{display:block;font-size:14px;font-weight:700;color:var(--text,#e2e8f0);line-height:1.5}" +
    ".td-page-file{display:block;margin-top:2px;font-family:Consolas,Monaco,monospace;font-size:11px;color:var(--muted,#94a3b8);opacity:.75}" +
    ".td-page-arrow{position:absolute;right:14px;top:50%;transform:translateY(-50%);color:var(--cyan,#22d3ee);opacity:.55;transition:.25s}" +
    ".td-page-card:hover .td-page-arrow{opacity:1;transform:translate(2px,-50%)}" +
    ".td-page-badge{display:inline-block;margin-left:6px;padding:1px 6px;border-radius:999px;font-size:10px;" +
    "font-weight:700;color:var(--cyan,#22d3ee);border:1px solid rgba(34,211,238,.35);vertical-align:1px}";

  function escapeHtml(s) {
    return global.TECHDOCS.escapeHtml(s);
  }

  /* 当前页面到模块根目录的相对前缀（支持模块内嵌套页面） */
  function moduleRootPrefix(modDir) {
    const repo = global.TECHDOCS.resolveRepo();
    const base = global.TECHDOCS.siteBase(repo);
    let rel = global.location.pathname;
    rel = rel.indexOf(base) === 0 ? rel.slice(base.length) : rel.replace(/^\/+/, "");
    const parts = rel.split("/").filter(Boolean);
    let index = -1;
    for (let i = 0; i < parts.length; i++) {
      let part = parts[i];
      try { part = decodeURIComponent(part); } catch (e) { /* 保持原样 */ }
      if (part.toLowerCase() === modDir.toLowerCase()) { index = i; break; }
    }
    if (index < 0) return "";
    let below = parts.length - index - 1;
    if (/\.[a-z0-9]+$/i.test(parts[parts.length - 1] || "")) below -= 1;
    return "../".repeat(Math.max(0, below));
  }

  function isCurrentPage(modDir, file, isIndex) {
    let pathname = global.location.pathname;
    try { pathname = decodeURIComponent(pathname); } catch (e) { /* 保持原样 */ }
    if (pathname.endsWith("/" + modDir + "/" + file)) return true;
    return isIndex && pathname.endsWith("/" + modDir + "/");
  }

  function render(data) {
    if (!data || !data.pages || !data.pages.length) return;

    let section = document.querySelector("[data-td-pages]");
    if (!section) {
      section = document.createElement("section");
      section.setAttribute("data-td-pages", "");
      const style = document.createElement("style");
      style.textContent = PAGE_STYLES;
      section.appendChild(style);
      const anchor = document.querySelector("header.hero") ||
        document.querySelector("nav.topnav") || document.body.firstElementChild;
      if (anchor && anchor.parentNode) anchor.parentNode.insertBefore(section, anchor.nextSibling);
      else document.body.insertBefore(section, document.body.firstChild);
    }

    const panel = section.querySelector(".td-pages-panel") || section.appendChild(document.createElement("div"));
    panel.className = "td-pages-panel";

    const prefix = moduleRootPrefix(data.dir);
    const cards = data.pages.map(function (page) {
      const current = isCurrentPage(data.dir, page.file, page.isIndex);
      return '<a class="td-page-card" href="' + escapeHtml(prefix + page.file) + '">' +
        '<span class="td-page-name">' + escapeHtml(page.title) +
        (current ? '<span class="td-page-badge">当前</span>' : '') + '</span>' +
        '<span class="td-page-file">' + escapeHtml(page.file) + '</span>' +
        '<span class="td-page-arrow">→</span></a>';
    }).join("");

    panel.innerHTML =
      '<div class="td-pages-head"><div>' +
      '<div class="td-pages-kicker">MODULE PAGES</div>' +
      '<h2 class="td-pages-title">' + escapeHtml(data.dir) + ' 模块页面<small>' + data.pages.length + ' 个</small></h2>' +
      '</div><a class="td-pages-home" href="' + escapeHtml(data.home) + '">← 全部模块</a></div>' +
      '<div class="td-pages-grid">' + cards + '</div>';
  }

  function start() {
    if (!global.TECHDOCS) return;
    if (document.querySelector("[data-td-pages]")) return;
    global.TECHDOCS.loadModulePages(render).catch(function (err) {
      console.warn("[TECHDOCS] 模块页面列表自动收录失败：", err);
    });
  }

  global.TECHDOCSModulePages = { start: start, render: render };
})(typeof window !== "undefined" ? window : this);
