/* ========== 教学模块数据：以后加新内容只改这里 ========== */
const MODULES = [
  {
    icon: "⚡",
    title: "JMeter 性能测试",
    desc: "从脚本录制、参数化、断言到分布式压测与报告分析，系统掌握性能测试全流程。",
    path: "./jmeter/",
    tags: ["性能测试", "压测", "JMeter"],
    accent: "#00f0ff"          // 青
  },
  {
    icon: "🐍",
    title: "Python 编程语言",
    desc: "从语法基础、数据结构到函数与面向对象，再到虚拟环境、依赖管理与实战项目，系统掌握 Python 开发。",
    path: "./python/",
    tags: ["编程基础", "自动化", "数据分析"],
    accent: "#4f9cf9"          // 蓝
  },
  {
    icon: "☕",
    title: "Java 编程语言",
    desc: "从语法基础、面向对象到集合与泛型，再到多线程、JVM 调优与 Spring 生态实战，系统掌握 Java 开发。",
    path: "./java/",
    tags: ["编程基础", "后端开发", "JVM"],
    accent: "#f89820"          // 橙
  },
  {
    icon: "🐳",
    title: "Docker 容器技术",
    desc: "镜像构建、容器编排、网络与数据卷，从入门到 Compose 实战的容器化指南。",
    path: "./docker/",
    tags: ["容器", "DevOps", "Compose"],
    accent: "#2496ed"          // Docker 蓝
  }
];

/* ========== 规划中的模块 ========== */
const PLANNED = [
  { icon: "☸️", title: "Kubernetes", desc: "集群编排与生产实践" },
  { icon: "🐧", title: "Linux 运维", desc: "命令、权限与服务管理" },
  { icon: "🗄️", title: "MySQL", desc: "索引、事务与性能调优" },
  { icon: "🔁", title: "CI/CD", desc: "流水线设计与自动化发布" }
];

/* ========== 渲染模块卡片 ========== */
/* ========== 渲染模块卡片 ========== */
function renderModules() {
  const grid = document.getElementById("grid");
  if (!grid) return;
  grid.innerHTML = MODULES.map(m => `
    <a class="card" href="${m.path}" style="--accent:${m.accent || "var(--cyan)"}">
      <span class="card-arrow">→</span>
      <div class="card-icon">${m.icon}</div>
      <h3>${m.title}</h3>
      <p>${m.desc}</p>
      <div class="card-tags">${m.tags.map(t => `<span>${t}</span>`).join("")}</div>
    </a>
  `).join("");

  const countEl = document.getElementById("moduleCount");
  if (countEl) countEl.textContent = String(MODULES.length).padStart(2, "0");
}

/* ========== 渲染规划卡片 ========== */
function renderPlanned() {
  const el = document.getElementById("planned");
  if (!el) return;
  el.innerHTML = PLANNED.map(p => `
    <div class="card soon">
      <div class="card-icon">${p.icon}</div>
      <h3>${p.title}</h3>
      <p>${p.desc}</p>
      <div class="card-tags"><span>COMING SOON</span></div>
    </div>
  `).join("");
}

/* ========== HUD 时钟 ========== */
function startClock() {
  const el = document.getElementById("hudClock");
  if (!el) return;
  const tick = () => {
    const d = new Date();
    el.textContent = d.toLocaleTimeString("zh-CN", { hour12: false });
  };
  tick();
  setInterval(tick, 1000);
}

/* ========== 最后同步日期 & 年份 ========== */
function fillMeta() {
  const sync = document.getElementById("lastSync");
  if (sync) {
    const d = new Date();
    sync.textContent = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }
  const year = document.getElementById("year");
  if (year) year.textContent = new Date().getFullYear();
}

/* ========== 鼠标光晕 ========== */
function initCursorGlow() {
  const glow = document.getElementById("cursorGlow");
  if (!glow) return;
  window.addEventListener("mousemove", e => {
    glow.style.left = e.clientX + "px";
    glow.style.top = e.clientY + "px";
  });
  window.addEventListener("mouseleave", () => { glow.style.opacity = "0"; });
  window.addEventListener("mouseenter", () => { glow.style.opacity = "1"; });
}

/* ========== Canvas 星空粒子 ========== */
function initStars() {
  const canvas = document.getElementById("stars");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  let w, h, particles = [];

  const resize = () => {
    w = canvas.width = window.innerWidth;
    h = canvas.height = window.innerHeight;
    const count = Math.min(140, Math.floor((w * h) / 14000));
    particles = Array.from({ length: count }, () => ({
      x: Math.random() * w,
      y: Math.random() * h,
      r: Math.random() * 1.6 + 0.3,
      vx: (Math.random() - 0.5) * 0.18,
      vy: (Math.random() - 0.5) * 0.18,
      a: Math.random() * 0.6 + 0.2
    }));
  };

  const draw = () => {
    ctx.clearRect(0, 0, w, h);
    for (const p of particles) {
      p.x += p.vx;
      p.y += p.vy;
      if (p.x < 0) p.x = w;
      if (p.x > w) p.x = 0;
      if (p.y < 0) p.y = h;
      if (p.y > h) p.y = 0;

      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(0,240,255,${p.a})`;
      ctx.shadowBlur = 8;
      ctx.shadowColor = "rgba(0,240,255,.6)";
      ctx.fill();
    }
    ctx.shadowBlur = 0;
    requestAnimationFrame(draw);
  };

  window.addEventListener("resize", resize);
  resize();
  draw();
}

/* ========== 启动 ========== */
document.addEventListener("DOMContentLoaded", () => {
  renderModules();
  renderPlanned();
  startClock();
  fillMeta();
  initCursorGlow();
  initStars();
});