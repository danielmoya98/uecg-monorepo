// Animaciones de la landing con GSAP + ScrollTrigger.
// Reglas: solo transform y opacity (sin layout ni filtros animados), scroll nativo,
// versión liviana en celular y nada de movimiento si el sistema pide reducirlo.
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ScrollToPlugin } from 'gsap/ScrollToPlugin';

gsap.registerPlugin(ScrollTrigger, ScrollToPlugin);

const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

// Desplazamiento suave a una posición: arranca y frena con suavidad, y tarda más
// cuanto más lejos va (sin pasar de ~1,6 s). Sin animación si se pide reducir movimiento.
export function smoothScrollTo(target: number | Element) {
  const y = typeof target === 'number' ? target : target.getBoundingClientRect().top + window.scrollY;
  if (reducedMotion()) return window.scrollTo(0, y);
  const distance = Math.abs(y - window.scrollY);
  gsap.to(window, {
    scrollTo: { y, autoKill: true },
    duration: gsap.utils.clamp(0.7, 1.6, distance / 2600),
    ease: 'power3.inOut',
    overwrite: true,
  });
}

// Todos los enlaces internos (#colegio, #app, …) usan el desplazamiento suave.
function smoothAnchors() {
  document.addEventListener('click', (e) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const link = (e.target as Element).closest<HTMLAnchorElement>('a[href^="#"]');
    if (!link) return;
    const id = decodeURIComponent(link.hash.slice(1));
    const target = id ? document.getElementById(id) : document.body;
    if (!target) return;
    e.preventDefault();
    smoothScrollTo(id === 'top' || !id ? 0 : target);
    history.pushState(null, '', id ? `#${id}` : location.pathname);
    // El foco va a la sección, para quien navega con teclado o lector de pantalla.
    if (target !== document.body) {
      if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');
      target.focus({ preventScroll: true });
    }
  });
}

const $ = <T extends Element = HTMLElement>(sel: string, root: ParentNode = document) => root.querySelector<T>(sel);
const $$ = <T extends Element = HTMLElement>(sel: string, root: ParentNode = document) => Array.from(root.querySelectorAll<T>(sel));

export function initMotion() {
  smoothAnchors();
  const mm = gsap.matchMedia();

  mm.add('(prefers-reduced-motion: reduce)', () => {
    gsap.set('[data-rise]', { opacity: 1 });
  });

  mm.add(
    {
      motion: '(prefers-reduced-motion: no-preference)',
      desktop: '(min-width: 1024px)',
      fine: '(hover: hover) and (pointer: fine)',
    },
    (ctx) => {
      const { motion, desktop, fine } = ctx.conditions as Record<string, boolean>;
      if (!motion) return;

      heroIntro();
      heroScroll();
      if (fine) heroPointer();
      headings();
      rises();
      words();
      parallax();
      frames();
      drawLines();
      uncover();
      if (desktop) {
        appScene();
        horizontal();
        if (fine) tilt();
      } else {
        floatPhones();
      }

      ScrollTrigger.sort();
      ScrollTrigger.refresh();
    },
  );

  // Las fotos cambian alturas al cargar: recalcula posiciones una vez.
  window.addEventListener('load', () => ScrollTrigger.refresh(), { once: true });
}

/* ---------- Portada ---------- */

// Único momento orquestado al abrir: titular, figuras y luego el resto.
function heroIntro() {
  const hero = $('[data-hero]');
  if (!hero) return;
  gsap
    .timeline({ defaults: { ease: 'expo.out' } })
    .from($$('[data-hero-title] .line > span', hero), { yPercent: 110, duration: 1.4, stagger: 0.1 })
    .from($$('[data-depth]', hero), { scale: 0.4, opacity: 0, duration: 1.5, stagger: 0.12, ease: 'back.out(1.5)' }, 0.35)
    .fromTo($$('[data-rise]', hero), { opacity: 0, y: 24 }, { opacity: 1, y: 0, duration: 1.1, stagger: 0.1 }, 0.7);
}

// Al bajar, cada capa se va a su propia velocidad (parallax de profundidad).
function heroScroll() {
  const hero = $('[data-hero]');
  if (!hero) return;
  const tl = gsap.timeline({
    defaults: { ease: 'none' },
    scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: true },
  });
  tl.to($('[data-hero-title]', hero), { y: 120 }, 0);
  $$('[data-depth]', hero).forEach((el) => tl.to(el, { y: -220 * Number(el.dataset.depth) }, 0));
  tl.to($('[data-hero-mark]', hero), { rotation: 8, y: 160 }, 0);
}

// Las figuras siguen al cursor con un giro 3D leve.
function heroPointer() {
  const hero = $('[data-hero]');
  if (!hero) return;
  const layers = $$('[data-depth]', hero).map((el) => {
    const img = el.querySelector('img')!;
    const d = Number(el.dataset.depth);
    gsap.set(img, { transformPerspective: 700 });
    return {
      d,
      x: gsap.quickTo(img, 'x', { duration: 0.9, ease: 'power3' }),
      y: gsap.quickTo(img, 'y', { duration: 0.9, ease: 'power3' }),
      ry: gsap.quickTo(img, 'rotationY', { duration: 1.1, ease: 'power3' }),
      rx: gsap.quickTo(img, 'rotationX', { duration: 1.1, ease: 'power3' }),
    };
  });
  const title = $('[data-hero-title]', hero)!;
  const tx = gsap.quickTo(title, 'x', { duration: 1.2, ease: 'power3' });

  hero.addEventListener('pointermove', (e) => {
    const r = hero.getBoundingClientRect();
    const nx = ((e.clientX - r.left) / r.width) * 2 - 1;
    const ny = ((e.clientY - r.top) / r.height) * 2 - 1;
    layers.forEach((l) => {
      l.x(nx * 22 * l.d);
      l.y(ny * 16 * l.d);
      l.ry(nx * 14);
      l.rx(-ny * 10);
    });
    tx(nx * -10);
  });
  hero.addEventListener('pointerleave', () => {
    layers.forEach((l) => { l.x(0); l.y(0); l.ry(0); l.rx(0); });
    tx(0);
  });
}

/* ---------- Secciones ---------- */

// Revela una vez cuando el elemento entra en pantalla. Usa IntersectionObserver (no
// posiciones calculadas), así funciona aunque la página cargue oculta, cambie de tamaño
// o abra directo en un ancla como #contacto. Lo que ya quedó arriba se muestra sin animar.
function onReveal(els: Element[], show: (el: Element, animate: boolean) => void) {
  const io = new IntersectionObserver(
    (entries) => {
      entries.forEach((e) => {
        if (e.isIntersecting || e.boundingClientRect.bottom < 0) {
          io.unobserve(e.target);
          show(e.target, e.isIntersecting);
        }
      });
    },
    { rootMargin: '0px 0px -8% 0px' },
  );
  els.forEach((el) => io.observe(el));
}


// Titulares de afiche: cada línea sube desde su máscara.
function headings() {
  const groups = new Map<Element, HTMLElement[]>();
  $$('[data-line]').forEach((el) => {
    const h = el.closest('h2, h3')!;
    groups.set(h, [...(groups.get(h) ?? []), el]);
  });
  groups.forEach((lines) => gsap.set(lines, { yPercent: 110 }));
  onReveal([...groups.keys()], (h, animate) => {
    const lines = groups.get(h)!;
    if (animate) gsap.to(lines, { yPercent: 0, duration: 1.2, stagger: 0.08, ease: 'expo.out' });
    else gsap.set(lines, { yPercent: 0 });
  });
}

function rises() {
  const items = $$('[data-rise]').filter((el) => !el.closest('[data-hero]'));
  // Los que entran juntos se escalonan.
  let queue: Element[] = [];
  let pending = 0;
  onReveal(items, (el, animate) => {
    if (!animate) return void gsap.set(el, { opacity: 1 });
    queue.push(el);
    cancelAnimationFrame(pending);
    pending = requestAnimationFrame(() => {
      gsap.fromTo(queue, { opacity: 0, y: 28 }, { opacity: 1, y: 0, duration: 1, stagger: 0.08, ease: 'expo.out' });
      queue = [];
    });
  });
}

// La frase grande se "enciende" palabra por palabra al leerla.
function words() {
  $$('[data-words]').forEach((el) => {
    const text = el.textContent!.trim().replace(/\s+/g, ' ');
    el.setAttribute('aria-label', text);
    el.innerHTML = text
      .split(' ')
      .map((w) => `<span aria-hidden="true" style="display:inline-block">${w}</span>`)
      .join(' ');
    gsap.fromTo(
      el.children,
      { opacity: 0.14 },
      { opacity: 1, stagger: 0.06, ease: 'none', scrollTrigger: { trigger: el, start: 'top 82%', end: 'bottom 50%', scrub: true } },
    );
  });
}

// Fotos que se desplazan dentro de su marco.
function parallax() {
  $$('[data-parallax]').forEach((img) => {
    gsap.fromTo(
      img,
      { yPercent: 0 },
      {
        yPercent: Number(img.dataset.parallax),
        ease: 'none',
        scrollTrigger: { trigger: img.parentElement, start: 'top bottom', end: 'bottom top', scrub: true },
      },
    );
  });
}

function frames() {
  const els = $$('[data-reveal-frame]');
  gsap.set(els, { scale: 0.9, y: 40 });
  onReveal(els, (el, animate) =>
    animate ? gsap.to(el, { scale: 1, y: 0, duration: 1.6, ease: 'expo.out' }) : gsap.set(el, { scale: 1, y: 0 }),
  );
}

// Línea de tiempo: se dibuja con el scroll.
function drawLines() {
  $$('[data-draw]').forEach((box) =>
    gsap.fromTo(
      $('[data-draw-line]', box),
      { scaleY: 0 },
      { scaleY: 1, ease: 'none', scrollTrigger: { trigger: box, start: 'top 70%', end: 'bottom 60%', scrub: 0.4 } },
    ),
  );
}

// Barras que se descubren de izquierda a derecha: una tapa se corre y el marco la recorta.
function uncover() {
  const covers = $$('[data-uncover]');
  gsap.set(covers, { opacity: 1 });
  onReveal(
    covers.map((el) => el.parentElement!),
    (box, animate) => {
      const cover = $('[data-uncover]', box);
      if (animate) gsap.to(cover, { xPercent: 101, duration: 1.6, ease: 'expo.out' });
      else gsap.set(cover, { xPercent: 101 });
    },
  );
}

// Tarjetas de nivel: inclinación 3D leve bajo el cursor.
function tilt() {
  $$('[data-tilt]').forEach((card) => {
    gsap.set(card, { transformPerspective: 1200 });
    const rx = gsap.quickTo(card, 'rotationX', { duration: 0.8, ease: 'power3' });
    const ry = gsap.quickTo(card, 'rotationY', { duration: 0.8, ease: 'power3' });
    card.addEventListener('pointermove', (e) => {
      const r = card.getBoundingClientRect();
      ry((((e.clientX - r.left) / r.width) * 2 - 1) * 4);
      rx(-(((e.clientY - r.top) / r.height) * 2 - 1) * 4);
    });
    card.addEventListener('pointerleave', () => { rx(0); ry(0); });
  });
}

/* ---------- La app: escena fija con el teléfono girando entre roles ---------- */

function appScene() {
  const pin = $('[data-app-pin]');
  if (!pin) return;
  const phone = $('[data-app-phone]', pin)!;
  const web = $('[data-app-web]', pin)!;
  const texts = $$('[data-app-text]', pin);
  const screens = $$('[data-app-screen]', pin);
  const tabs = $$<HTMLButtonElement>('[data-app-tab]', pin);
  const stage = phone.parentElement!;

  gsap.set(phone, { rotationY: -18, rotationX: 6 });

  // Entrada: el escenario sube mientras la sección llega arriba.
  gsap.from(stage, {
    y: 140,
    opacity: 0,
    ease: 'none',
    scrollTrigger: { trigger: pin, start: 'top bottom', end: 'top 20%', scrub: true },
  });

  let active = 0;
  const setTab = (i: number) => {
    if (i === active) return;
    active = i;
    tabs.forEach((t, k) => {
      t.classList.toggle('bg-white', k === i);
      t.classList.toggle('text-royal', k === i);
      t.classList.toggle('bg-white/10', k !== i);
      t.classList.toggle('text-white/70', k !== i);
      t.setAttribute('aria-current', k === i ? 'step' : 'false');
    });
  };

  // Paradas de cada rol (r0..r3) como progreso 0..1 de la escena.
  const stops = () => [0, 1, 2, 3].map((i) => tl.labels[`r${i}`] / tl.duration());
  const nearest = (v: number) => stops().reduce((a, b) => (Math.abs(b - v) < Math.abs(a - v) ? b : a));

  const tl = gsap.timeline({
    defaults: { ease: 'power2.inOut', duration: 1 },
    scrollTrigger: {
      trigger: pin,
      start: 'top top',
      end: '+=320%',
      pin: true,
      scrub: 0.8,
      snap: { snapTo: (v) => nearest(v), duration: { min: 0.25, max: 0.7 }, delay: 0.1, ease: 'power2.inOut' },
      onUpdate: (st) => setTab(stops().indexOf(nearest(st.progress))),
    },
  });

  const swapText = (from: number, to: number, at: string) => {
    tl.to(texts[from], { opacity: 0, y: -36 }, at).fromTo(texts[to], { opacity: 0, y: 36 }, { opacity: 1, y: 0 }, at);
  };
  const swapScreen = (from: number, to: number, at: string) => {
    tl.to(screens[from], { opacity: 0, yPercent: -6, scale: 0.96 }, at).fromTo(
      screens[to],
      { opacity: 0, yPercent: 8, scale: 1.02 },
      { opacity: 1, yPercent: 0, scale: 1 },
      at,
    );
  };

  tl.addLabel('r0').to({}, { duration: 0.35 });
  tl.addLabel('s1');
  swapText(0, 1, 's1');
  swapScreen(0, 1, 's1');
  tl.to(phone, { rotationY: 16, rotationX: 4 }, 's1').addLabel('r1').to({}, { duration: 0.35 });
  tl.addLabel('s2');
  swapText(1, 2, 's2');
  swapScreen(1, 2, 's2');
  tl.to(phone, { rotationY: -12, rotationX: 8 }, 's2').addLabel('r2').to({}, { duration: 0.35 });
  tl.addLabel('s3');
  swapText(2, 3, 's3');
  tl.to(phone, { xPercent: -95, scale: 0.78, rotationY: 28, rotationX: 4 }, 's3')
    .fromTo(web, { opacity: 0, xPercent: 30, rotationY: -28, transformPerspective: 1600 }, { opacity: 1, xPercent: 0, rotationY: -8 }, 's3')
    .addLabel('r3')
    .to({}, { duration: 0.35 });

  tabs.forEach((t, i) =>
    t.addEventListener('click', () => {
      const st = tl.scrollTrigger!;
      smoothScrollTo(st.labelToScroll(`r${i}`));
    }),
  );
}

/* ---------- Filas que avanzan de lado (Un día en el colegio, Vida escolar) ---------- */

function horizontal() {
  $$('[data-hscroll]').forEach((box) => {
    const track = $('[data-hscroll-track]', box);
    if (!track) return;
    const progress = $('[data-hscroll-progress]', box);
    const distance = () => Math.max(0, track.scrollWidth - document.documentElement.clientWidth);
    const tl = gsap.timeline({
      defaults: { ease: 'none' },
      scrollTrigger: {
        trigger: box,
        start: 'top top',
        end: () => `+=${distance()}`,
        pin: true,
        scrub: 0.6,
        invalidateOnRefresh: true,
      },
    });
    tl.to(track, { x: () => -distance() }, 0);
    if (progress) tl.fromTo(progress, { scaleX: 0 }, { scaleX: 1 }, 0);
  });
}

/* ---------- Celular: los teléfonos flotan al pasar ---------- */

function floatPhones() {
  $$('[data-float]').forEach((el) =>
    gsap.fromTo(
      el,
      { y: 50, rotation: -3 },
      { y: -30, rotation: 2, ease: 'none', scrollTrigger: { trigger: el, start: 'top bottom', end: 'bottom top', scrub: true } },
    ),
  );
}
