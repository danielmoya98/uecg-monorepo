// Motor de animaciones (vanilla, sin dependencias). Se inicializa en cada navegación de Astro.
const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const html = document.documentElement;

let io = null;
let raf = 0;
let lastY = 0;
let parallax = [];
let scrubs = [];
let lines = [];
let heroEl = null;
let ring = null;
let bar = null;
const mouse = { x: 0, y: 0, rx: 0, ry: 0, px: 0, py: 0, tx: 0, ty: 0 };

function splitEl(el) {
  let i = 0;
  const walk = (node) => {
    Array.from(node.childNodes).forEach((n) => {
      if (n.nodeType === 3) {
        const frag = document.createDocumentFragment();
        n.textContent.split(/(\s+)/).forEach((t) => {
          if (!t) return;
          if (/^\s+$/.test(t)) { frag.append(' '); return; }
          const w = document.createElement('span');
          w.className = 'w';
          const s = document.createElement('span');
          s.textContent = t;
          s.style.setProperty('--i', String(i++));
          w.append(s);
          frag.append(w);
        });
        n.replaceWith(frag);
      } else if (n.nodeType === 1 && n.tagName !== 'BR') {
        walk(n);
      }
    });
  };
  walk(el);
  el.dataset.splitDone = '1';
}

function runCount(el) {
  const target = parseFloat(el.dataset.count || '0');
  if (reduce) { el.textContent = target.toLocaleString('es-BO'); return; }
  const dur = 2200;
  const t0 = performance.now();
  const step = (now) => {
    const p = clamp((now - t0) / dur);
    const e = p === 1 ? 1 : 1 - Math.pow(2, -10 * p);
    el.textContent = Math.floor(e * target).toLocaleString('es-BO');
    if (p < 1) requestAnimationFrame(step);
    else el.textContent = target.toLocaleString('es-BO');
  };
  requestAnimationFrame(step);
}

function update() {
  const y = window.scrollY;
  const vh = window.innerHeight;
  const max = html.scrollHeight - vh;
  if (bar) bar.style.transform = 'scaleX(' + (max > 0 ? y / max : 0) + ')';
  html.dataset.scrolled = y > 40 ? '1' : '0';
  if (Math.abs(y - lastY) > 6) {
    html.dataset.nav = y > lastY && y > 260 ? 'hide' : 'show';
    lastY = y;
  }
  if (reduce) return;

  parallax.forEach((el) => {
    const r = el.getBoundingClientRect();
    if (r.bottom < -200 || r.top > vh + 200) return;
    const speed = parseFloat(el.dataset.parallax) || 0.1;
    const d = (r.top + r.height / 2 - vh / 2) * -speed;
    el.style.transform = 'translate3d(0,' + d.toFixed(1) + 'px,0)';
  });

  scrubs.forEach(({ el, words }) => {
    const r = el.getBoundingClientRect();
    const p = clamp((vh * 0.82 - r.top) / (r.height + vh * 0.35));
    const n = Math.floor(p * words.length * 1.05);
    words.forEach((w, i) => w.classList.toggle('lit', i < n));
  });

  lines.forEach((el) => {
    const host = el.parentElement;
    const r = host.getBoundingClientRect();
    const p = clamp((vh * 0.6 - r.top) / r.height);
    el.style.transform = 'scaleY(' + p.toFixed(3) + ')';
  });
}

function onScroll() {
  if (raf) return;
  raf = requestAnimationFrame(() => { raf = 0; update(); });
}

function frame() {
  // Suavizado del ratón (hero + cursor)
  mouse.px += (mouse.tx - mouse.px) * 0.07;
  mouse.py += (mouse.ty - mouse.py) * 0.07;
  if (heroEl) {
    heroEl.style.setProperty('--px', mouse.px.toFixed(3));
    heroEl.style.setProperty('--py', mouse.py.toFixed(3));
  }
  if (ring) {
    mouse.rx += (mouse.x - mouse.rx) * 0.2;
    mouse.ry += (mouse.y - mouse.ry) * 0.2;
    ring.style.transform = 'translate3d(' + mouse.rx.toFixed(1) + 'px,' + mouse.ry.toFixed(1) + 'px,0)';
  }
  requestAnimationFrame(frame);
}

function bindInteractions() {
  // Magnético
  document.querySelectorAll('[data-magnetic]').forEach((el) => {
    if (el.dataset.bound) return;
    el.dataset.bound = '1';
    if (!fine || reduce) return;
    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect();
      const x = (e.clientX - (r.left + r.width / 2)) * 0.28;
      const y = (e.clientY - (r.top + r.height / 2)) * 0.4;
      el.style.transform = 'translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px,0)';
    });
    el.addEventListener('pointerleave', () => { el.style.transform = ''; });
  });

  // Inclinación 3D + luz
  document.querySelectorAll('[data-tilt],[data-spot]').forEach((el) => {
    if (el.dataset.bound2) return;
    el.dataset.bound2 = '1';
    if (!fine) return;
    const tilt = el.hasAttribute('data-tilt') && !reduce;
    const max = parseFloat(el.dataset.tilt) || 5;
    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width;
      const py = (e.clientY - r.top) / r.height;
      el.style.setProperty('--mx', (px * 100).toFixed(1) + '%');
      el.style.setProperty('--my', (py * 100).toFixed(1) + '%');
      if (tilt) el.style.transform = 'perspective(1100px) rotateX(' + ((0.5 - py) * max).toFixed(2) + 'deg) rotateY(' + ((px - 0.5) * max).toFixed(2) + 'deg) translateZ(0)';
    });
    el.addEventListener('pointerleave', () => { if (tilt) el.style.transform = ''; });
  });

  // Cursor
  document.querySelectorAll('a, button, [data-cursor]').forEach((el) => {
    if (el.dataset.bound3) return;
    el.dataset.bound3 = '1';
    el.addEventListener('pointerenter', () => ring && ring.classList.add('hot'));
    el.addEventListener('pointerleave', () => ring && ring.classList.remove('hot'));
  });
}

function setup() {
  bar = document.getElementById('scroll-progress');
  ring = fine && !reduce ? document.getElementById('cursor-ring') : null;
  heroEl = document.querySelector('[data-hero]');

  document.querySelectorAll('[data-split]').forEach((el) => { if (!el.dataset.splitDone) splitEl(el); });
  scrubs = [];
  document.querySelectorAll('[data-scrub]').forEach((el) => {
    if (!el.dataset.splitDone) splitEl(el);
    scrubs.push({ el, words: Array.from(el.querySelectorAll('.w > span')) });
  });
  parallax = Array.from(document.querySelectorAll('[data-parallax]'));
  lines = Array.from(document.querySelectorAll('[data-line]'));

  if (io) io.disconnect();
  io = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (!e.isIntersecting) return;
      e.target.classList.add('in');
      if (e.target.hasAttribute('data-tilt')) {
        const el = e.target;
        setTimeout(() => { el.style.transition = 'transform .6s cubic-bezier(.16,1,.3,1)'; el.style.transitionDelay = '0ms'; }, 1500);
      }
      if (e.target.hasAttribute('data-count')) runCount(e.target);
      io.unobserve(e.target);
    });
  }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
  document.querySelectorAll('[data-reveal],[data-split],[data-count]').forEach((el) => {
    if (reduce) { el.classList.add('in'); if (el.hasAttribute('data-count')) runCount(el); }
    else io.observe(el);
  });

  bindInteractions();
  lastY = window.scrollY;
  update();
}

if (!window.__uecgMotion) {
  window.__uecgMotion = true;
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll, { passive: true });
  window.addEventListener('pointermove', (e) => {
    mouse.x = e.clientX; mouse.y = e.clientY;
    mouse.tx = (e.clientX / window.innerWidth - 0.5) * 2;
    mouse.ty = (e.clientY / window.innerHeight - 0.5) * 2;
    if (ring) ring.classList.add('on');
  }, { passive: true });
  document.addEventListener('mouseleave', () => ring && ring.classList.remove('on'));
  document.addEventListener('astro:page-load', setup);
  document.addEventListener('astro:after-swap', () => window.scrollTo({ top: 0, behavior: 'instant' }));
  if (!reduce) requestAnimationFrame(frame);
}
