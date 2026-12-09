/* =========================================================================
   TECHDOCS 自动收录
   -------------------------------------------------------------------------
   首页模块列表与模块页内的页面列表都由本文件在浏览器端实时读取仓库目录生成，
   不需要改配置、不需要构建脚本。新增模块只需：新建目录 + 放入 index.html + push。

   模块卡片信息读取约定（写在模块 index.html 的 <head> 中，均可省略）：
     <meta name="module:title"  content="MySQL 数据库">
     <meta name="module:icon"   content="🗄️">
     <meta name="module:desc"   content="索引、事务与性能调优">
     <meta name="module:tags"   content="数据库,SQL,调优">
     <meta name="module:accent" content="#00758f">
     <meta name="module:order"  content="5">
   未配置时依次回退到 <title>、目录名大写、默认图标/描述。

   模块页想显示“本模块页面列表”，在页面 </body> 前引入：
     <script src="../assets/catalog.js"></script>
   ========================================================================= */
(function (global) {
  "use strict";

  /* 当前脚本地址，用于在模块页按需加载同目录的 module-pages.js */
  const SELF_SRC = (global.document && global.document.currentScript && global.document.currentScript.src) || "";

  /* GitHub Pages 上的仓库坐标；自定义域名部署时同样使用这里。 */
  const FALLBACK_REPO = { owner: "internationaldx", repo: "tech-tutorials", branch: "main" };

  const TREE_TTL = 5 * 60 * 1000;         // 目录缓存 5 分钟
  const META_TTL = 24 * 60 * 60 * 1000;   // 页面元信息缓存 24 小时
  const TREE_CACHE = "techdocs:tree:";
  const META_CACHE = "techdocs:meta:";
  const SKIP_DIRS = ["assets", "node_modules"];

  /* ---------- 小工具 ---------- */
  function readJSON(key) {
    try { return JSON.parse(global.localStorage.getItem(key) || "null"); }
    catch (e) { return null; }
  }

  function writeJSON(key, value) {
    try { global.localStorage.setItem(key, JSON.stringify(value)); }
    catch (e) { /* 隐私模式或超限时静默失败 */ }
  }

  function normalizePath(p) {
    return String(p || "").replace(/^\/+|\/+$/g, "");
  }

  function escapeHtml(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }

  function resolveRepo() {
    const host = global.location.hostname || "";
    if (/\.github\.io$/i.test(host)) {
      const owner = host.split(".")[0];
      const seg = global.location.pathname.split("/").filter(Boolean)[0] || "";
      const repo = seg && seg !== owner ? seg : owner + ".github.io";
      return { owner: owner, repo: repo, branch: "main" };
    }
    return { owner: FALLBACK_REPO.owner, repo: FALLBACK_REPO.repo, branch: FALLBACK_REPO.branch };
  }

  function repoSlug(repo) {
    return repo.owner + "/" + repo.repo + "@" + repo.branch;
  }

  function siteBase(repo) {
    if (/\.github\.io$/i.test(global.location.hostname || "")) {
      const prefix = "/" + repo.repo + "/";
      if (global.location.pathname === "/" + repo.repo ||
          global.location.pathname.indexOf(prefix) === 0) return prefix;
    }
    return "/";
  }

  function encodePath(path) {
    return String(path).split("/").map(encodeURIComponent).join("/");
  }

  function rawURL(repo, path) {
    return "https://raw.githubusercontent.com/" + repo.owner + "/" + repo.repo + "/" +
      repo.branch + "/" + encodePath(path);
  }

  function cdnURL(repo, path) {
    return "https://cdn.jsdelivr.net/gh/" + repo.owner + "/" + repo.repo + "@" +
      repo.branch + "/" + encodePath(path);
  }

  function fetchWithTimeout(url, headers, ms) {
    const ctrl = global.AbortController ? new global.AbortController() : null;
    const timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, ms || 8000);
    return fetch(url, { headers: headers || {}, signal: ctrl ? ctrl.signal : undefined })
      .finally(function () { clearTimeout(timer); });
  }

  /* ---------- 读取仓库文件树 ---------- */
  async function fetchTreeFromGitHub(repo) {
    const url = "https://api.github.com/repos/" + repo.owner + "/" + repo.repo +
      "/git/trees/" + encodeURIComponent(repo.branch) + "?recursive=1";
    const res = await fetchWithTimeout(url, { Accept: "application/vnd.github+json" }, 8000);
    if (!res.ok) throw new Error("GitHub API " + res.status);
    const json = await res.json();
    if (!json || !Array.isArray(json.tree)) throw new Error("GitHub API 返回格式异常");
    return {
      sha: json.sha || "",
      paths: json.tree.filter(function (i) { return i.type === "blob"; })
        .map(function (i) { return normalizePath(i.path); })
    };
  }

  async function fetchTreeFromJsDelivr(repo) {
    const url = "https://data.jsdelivr.com/v1/packages/gh/" + repo.owner + "/" + repo.repo +
      "@" + encodeURIComponent(repo.branch) + "?structure=flat";
    const res = await fetchWithTimeout(url, null, 8000);
    if (!res.ok) throw new Error("jsDelivr API " + res.status);
    const json = await res.json();
    const out = [];

    function collect(nodes, prefix) {
      (nodes || []).forEach(function (n) {
        if (!n) return;
        const name = normalizePath(n.name);
        if (!name) return;
        const full = n.name.charAt(0) === "/" ? name : (prefix ? prefix + "/" + name : name);
        if (Array.isArray(n.files)) collect(n.files, full);
        else out.push(full);
      });
    }

    collect(json.files || json.tree || [], "");
    return { sha: json.version || "", paths: out };
  }

  let refreshPromise = null;

  async function refreshTree(repo) {
    const key = TREE_CACHE + repoSlug(repo);
    const cached = readJSON(key);
    if (refreshPromise) return refreshPromise;

    refreshPromise = (async function () {
      let tree = null;
      try {
        tree = await fetchTreeFromGitHub(repo);
      } catch (e1) {
        try { tree = await fetchTreeFromJsDelivr(repo); }
        catch (e2) { if (cached) return cached; throw e1; }
      }
      const entry = { sha: tree.sha, paths: tree.paths, ts: Date.now() };
      writeJSON(key, entry);
      return entry;
    })();

    try { return await refreshPromise; }
    finally { refreshPromise = null; }
  }

  async function getTree(repo) {
    const cached = readJSON(TREE_CACHE + repoSlug(repo));
    if (cached && Array.isArray(cached.paths) && Date.now() - (cached.ts || 0) < TREE_TTL) {
      return cached;
    }
    // 缓存过期或不存在：立即刷新；刷新失败时退回旧缓存（如果有）
    return refreshTree(repo);
  }

  /* ---------- 从文件树推导模块与页面 ---------- */
  function deriveStructure(paths) {
    const skip = new Set(SKIP_DIRS);
    const byDir = new Map();

    paths.forEach(function (raw) {
      const p = normalizePath(raw);
      if (!p || p.charAt(0) === ".") return;
      const parts = p.split("/");
      if (parts.length !== 2) return;              // 只收录一级目录下的页面
      const dir = parts[0];
      const file = parts[1];
      if (skip.has(dir) || dir.charAt(0) === ".") return;
      if (!/\.html?$/i.test(file)) return;
      if (!byDir.has(dir)) byDir.set(dir, []);
      byDir.get(dir).push(file);
    });

    const modules = [];
    byDir.forEach(function (files, dir) {
      const hasIndex = files.some(function (f) { return f.toLowerCase() === "index.html"; });
      if (!hasIndex) return;                       // 没有 index.html 的目录不视为模块
      const sorted = files.slice().sort(function (a, b) {
        const ai = a.toLowerCase() === "index.html";
        const bi = b.toLowerCase() === "index.html";
        if (ai !== bi) return ai ? -1 : 1;
        return a.localeCompare(b, "zh-CN");
      });
      modules.push({ dir: dir, files: sorted });
    });

    modules.sort(function (a, b) { return a.dir.localeCompare(b.dir, "en"); });
    return modules;
  }

  /* ---------- 页面元信息 ---------- */
  function cleanTitle(raw) {
    const text = String(raw || "").replace(/\s+/g, " ").trim();
    if (!text) return "";
    return text.split(/\s*[·|｜—]\s*/)[0].trim();
  }

  function parseTags(raw) {
    return String(raw || "").split(/[,，、|]/)
      .map(function (s) { return s.trim(); })
      .filter(Boolean).slice(0, 5);
  }

  function parseHTMLMeta(html) {
    const doc = new DOMParser().parseFromString(html, "text/html");
    const meta = function (name) {
      const el = doc.querySelector('meta[name="' + name + '"]');
      return el ? (el.getAttribute("content") || "").trim() : "";
    };
    const titleEl = doc.querySelector("title");
    const order = parseInt(meta("module:order"), 10);
    return {
      title: titleEl ? titleEl.textContent.trim() : "",
      moduleTitle: meta("module:title"),
      desc: meta("module:desc") || meta("description"),
      icon: meta("module:icon"),
      tags: meta("module:tags"),
      accent: meta("module:accent"),
      order: isNaN(order) ? 0 : order
    };
  }

  async function fetchText(repo, path) {
    const urls = [rawURL(repo, path), cdnURL(repo, path)];
    let lastError = null;
    for (let i = 0; i < urls.length; i++) {
      try {
        const res = await fetchWithTimeout(urls[i], null, 8000);
        if (!res.ok) throw new Error("HTTP " + res.status);
        return await res.text();
      } catch (e) { lastError = e; }
    }
    throw lastError || new Error("读取失败");
  }

  async function getPageMeta(repo, sha, path) {
    const key = META_CACHE + repo.owner + "/" + repo.repo + "@" + (sha || repo.branch) + ":" + path;
    const cached = readJSON(key);
    if (cached && Date.now() - (cached.ts || 0) < META_TTL) return cached;
    const meta = parseHTMLMeta(await fetchText(repo, path));
    const entry = Object.assign({}, meta, { ts: Date.now() });
    writeJSON(key, entry);
    return entry;
  }

  async function mapLimit(items, limit, fn) {
    const results = new Array(items.length);
    let cursor = 0;
    async function worker() {
      while (cursor < items.length) {
        const index = cursor++;
        try { results[index] = await fn(items[index], index); }
        catch (e) { results[index] = null; }
      }
    }
    const size = Math.max(1, Math.min(limit, items.length));
    await Promise.all(Array.from({ length: size }, worker));
    return results;
  }

  function prettyFile(file) {
    let name = file.replace(/\.html?$/i, "");
    try { name = decodeURIComponent(name); } catch (e) { /* 保持原样 */ }
    return name.replace(/[-_]+/g, " ").trim() || file;
  }

  /* ---------- 首页：模块列表 ---------- */
  function toModule(mod, meta) {
    const m = meta || {};
    const fallbackTitle = mod.dir.toUpperCase();
    const tags = parseTags(m.tags);
    return {
      dir: mod.dir,
      icon: m.icon || "📁",
      title: m.moduleTitle || cleanTitle(m.title) || fallbackTitle,
      desc: m.desc || ("该模块包含 " + mod.files.length + " 个页面，点击进入学习。"),
      path: "./" + mod.dir + "/",
      tags: tags.length ? tags : ["教学文档"],
      accent: m.accent || "",
      order: m.order || 0
    };
  }

  async function loadModules(onUpdate) {
    const repo = resolveRepo();
    const tree = await getTree(repo);
    const structure = deriveStructure(tree.paths);
    const base = structure.map(function (m) { return toModule(m, null); });
    if (onUpdate) onUpdate(base);

    const metas = await mapLimit(structure, 4, function (m) {
      return getPageMeta(repo, tree.sha, m.dir + "/index.html");
    });
    const full = structure.map(function (m, i) { return toModule(m, metas[i]); })
      .sort(function (a, b) { return (a.order - b.order) || a.dir.localeCompare(b.dir, "en"); });
    if (onUpdate) onUpdate(full);
    return full;
  }

  /* ---------- 模块页：页面数据（渲染见 module-pages.js） ---------- */
  function moduleDirFromLocation(repo) {
    const base = siteBase(repo);
    let rel = global.location.pathname;
    rel = rel.indexOf(base) === 0 ? rel.slice(base.length) : rel.replace(/^\/+/, "");
    const seg = rel.split("/")[0];
    if (!seg || seg.toLowerCase() === "index.html") return "";   // 首页不渲染模块页列表
    try { return decodeURIComponent(seg); } catch (e) { return seg; }
  }

  async function loadModulePages(onUpdate) {
    const repo = resolveRepo();
    const dir = moduleDirFromLocation(repo);
    if (!dir) return null;
    const tree = await getTree(repo);
    const structure = deriveStructure(tree.paths);
    const mod = structure.find(function (m) { return m.dir.toLowerCase() === dir.toLowerCase(); });
    if (!mod) return null;

    function build(metas) {
      return {
        dir: mod.dir,
        home: siteBase(repo),
        pages: mod.files.map(function (file, i) {
          const meta = metas[i];
          return {
            file: file,
            isIndex: file.toLowerCase() === "index.html",
            title: (meta && (meta.moduleTitle || cleanTitle(meta.title))) || prettyFile(file)
          };
        })
      };
    }

    const base = build([]);
    if (onUpdate) onUpdate(base);

    const metas = await mapLimit(mod.files, 4, function (file) {
      return getPageMeta(repo, tree.sha, mod.dir + "/" + file);
    });
    const full = build(metas);
    if (onUpdate) onUpdate(full);
    return full;
  }

  /* ---------- 自动渲染：模块页按需加载渲染脚本 ---------- */
  function autoRender() {
    const repo = resolveRepo();
    if (!moduleDirFromLocation(repo)) return;
    if (document.querySelector("[data-td-pages]")) return;
    if (global.TECHDOCSModulePages) { global.TECHDOCSModulePages.start(); return; }
    if (!SELF_SRC) return;

    const el = document.createElement("script");
    el.src = SELF_SRC.replace(/catalog\.js(\?.*)?$/, "module-pages.js");
    el.onload = function () {
      if (global.TECHDOCSModulePages) global.TECHDOCSModulePages.start();
    };
    el.onerror = function () { console.warn("[TECHDOCS] 模块页面列表脚本加载失败"); };
    document.head.appendChild(el);
  }

  global.TECHDOCS = {
    resolveRepo: resolveRepo,
    siteBase: siteBase,
    escapeHtml: escapeHtml,
    deriveStructure: deriveStructure,
    loadModules: loadModules,
    loadModulePages: loadModulePages,
    autoRender: autoRender
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", autoRender);
  } else {
    autoRender();
  }
})(typeof window !== "undefined" ? window : this);
