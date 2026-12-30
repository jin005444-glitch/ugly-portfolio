/* ============================================================
   UGLY — 3D ARCHIVE
   A scroll-driven walk through a corridor of the work.
   Three.js r160 (vendored), no external services, no build step.
   The DOM carries the content; WebGL carries the room.
   ============================================================ */
import * as THREE from '../vendor/three/three.module.js';

(() => {
  'use strict';

  const doc = document.documentElement;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const canvas = document.getElementById('archive-canvas');
  const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
  const smoothstep = (a, b, x) => {
    const t = clamp((x - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  };

  const WORKS = [
    { title: 'Fat', cat: 'Illustration', src: 'Images/tex/fat.jpg', side: 1 },
    { title: 'Think', cat: 'Poster', src: 'Images/tex/think.jpg', side: 1 },
    { title: 'Skate!', cat: 'Poster', src: 'Images/tex/skate.jpg', side: 1 },
    { title: 'Madara / Brutalism', cat: 'Digital art', src: 'Images/tex/madara.jpg', side: 1 },
    { title: 'Bee', cat: 'Illustration', src: 'Images/tex/bee.jpg', side: 1 },
    { title: 'Trust', cat: 'Poster', src: 'Images/tex/trust.jpg', side: 1 }
  ];

  const WORK_Z = WORKS.map((_, i) => -8 - i * 9);

  /* ----------------------------------------------------------
     DOM — clock, menu, labels
     ---------------------------------------------------------- */
  const clockEls = [...document.querySelectorAll('[data-clock]')];
  const clockFormat = (() => {
    try {
      return new Intl.DateTimeFormat('en-GB', {
        hour: '2-digit', minute: '2-digit', hour12: false
      });
    } catch {
      return null;
    }
  })();

  function tickClock() {
    const now = new Date();
    const value = clockFormat
      ? clockFormat.format(now)
      : String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0');
    clockEls.forEach(el => { el.textContent = value; });
  }
  tickClock();
  window.setInterval(tickClock, 30000);

  const menuPanel = document.getElementById('site-menu');
  const menuBtn = document.querySelector('.menu-btn');
  const menuClose = document.querySelector('.menu-close');
  const mainEl = document.getElementById('main');
  const headEl = document.querySelector('.site-head');
  const footEl = document.querySelector('.site-foot');
  let lastFocus = null;

  function menuIsOpen() {
    return menuPanel && menuPanel.classList.contains('is-open');
  }

  function openMenu() {
    if (!menuPanel || menuIsOpen()) return;
    lastFocus = document.activeElement;
    menuPanel.classList.add('is-open');
    menuPanel.setAttribute('aria-hidden', 'false');
    menuBtn.setAttribute('aria-expanded', 'true');
    document.body.classList.add('menu-open');
    [mainEl, headEl, footEl].forEach(el => { if (el) el.inert = true; });
    window.setTimeout(() => menuClose?.focus(), 30);
  }

  function closeMenu() {
    if (!menuPanel || !menuIsOpen()) return;
    menuPanel.classList.remove('is-open');
    menuPanel.setAttribute('aria-hidden', 'true');
    menuBtn.setAttribute('aria-expanded', 'false');
    document.body.classList.remove('menu-open');
    [mainEl, headEl, footEl].forEach(el => { if (el) el.inert = false; });
    const target = lastFocus instanceof HTMLElement ? lastFocus : menuBtn;
    target?.focus();
  }

  menuBtn?.addEventListener('click', openMenu);
  menuClose?.addEventListener('click', closeMenu);

  document.addEventListener('keydown', (event) => {
    if (!menuIsOpen()) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      closeMenu();
      return;
    }
    if (event.key !== 'Tab') return;
    const focusable = [...menuPanel.querySelectorAll('a[href], button:not([disabled])')]
      .filter(el => el.offsetParent !== null);
    if (!focusable.length) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  });

  /* ----------------------------------------------------------
     CHAPTER / CAPTION STATE
     ---------------------------------------------------------- */
  const chapterEls = ['work', 'practice', 'about', 'contact']
    .map(id => document.getElementById(id))
    .filter(Boolean);
  const chapterLabel = document.querySelector('[data-chapter-label]');
  const chapterNames = ['01 — Work', '02 — Practice', '03 — About', '04 — Contact'];
  const workName = document.querySelector('[data-work-name]');
  const workCat = document.querySelector('[data-work-cat]');
  const workIndex = document.querySelector('[data-work-index]');
  const workLinks = [...document.querySelectorAll('[data-work-link]')];
  const serviceEls = [...document.querySelectorAll('[data-service]')];
  const loadMeter = document.querySelector('[data-load-meter]');
  const loadBar = loadMeter?.querySelector('span');

  let activeWork = -1;
  let activeService = -1;
  let activeChapter = '';

  function setWork(index) {
    if (index === activeWork) return;
    activeWork = index;
    const work = WORKS[index];
    if (!work) return;
    if (workName) workName.textContent = work.title;
    if (workCat) workCat.textContent = work.cat;
    if (workIndex) workIndex.textContent = String(index + 1).padStart(2, '0');
    workLinks.forEach((link, i) => {
      link.classList.toggle('is-active', i === index);
    });
  }

  function setService(index) {
    if (index === activeService) return;
    activeService = index;
    serviceEls.forEach((el, i) => {
      el.classList.toggle('is-active', i === index);
    });
  }

  function setChapter(index) {
    const name = index < 0 ? 'Index' : chapterNames[index];
    if (name === activeChapter) return;
    activeChapter = name;
    if (chapterLabel) chapterLabel.textContent = name;
  }

  let chapterTops = [];
  let scrollAnchors = [];
  let viewportH = window.innerHeight;

  function measure() {
    viewportH = window.innerHeight;
    const max = Math.max(0, doc.scrollHeight - viewportH);
    chapterTops = chapterEls.map(el => el.offsetTop);

    const work = chapterEls[0];
    const practice = chapterEls[1];
    const about = chapterEls[2];
    const contact = chapterEls[3];
    if (!work || !practice || !about || !contact) return;

    const sticky = el => Math.max(0, el.offsetHeight - viewportH);
    const contactEnd = Math.min(max, contact.offsetTop + sticky(contact));

    scrollAnchors = [
      { y: 0, z: 14 },
      { y: work.offsetTop, z: 0 },
      { y: work.offsetTop + sticky(work), z: -45 },
      { y: practice.offsetTop, z: -45 },
      { y: practice.offsetTop + sticky(practice), z: -78 },
      { y: about.offsetTop, z: -78 },
      { y: about.offsetTop + sticky(about), z: -100 },
      { y: contact.offsetTop, z: -100 },
      { y: contactEnd, z: -117 },
      { y: max, z: -117 }
    ];

    for (let i = 1; i < scrollAnchors.length; i++) {
      if (scrollAnchors[i].y < scrollAnchors[i - 1].y) {
        scrollAnchors[i].y = scrollAnchors[i - 1].y;
      }
    }
  }

  function cameraZForScroll(y) {
    if (!scrollAnchors.length) return 0;
    if (y <= scrollAnchors[0].y) return scrollAnchors[0].z;
    for (let i = 1; i < scrollAnchors.length; i++) {
      if (y <= scrollAnchors[i].y) {
        const a = scrollAnchors[i - 1];
        const b = scrollAnchors[i];
        const span = Math.max(1, b.y - a.y);
        const t = clamp((y - a.y) / span, 0, 1);
        return a.z + (b.z - a.z) * t;
      }
    }
    return scrollAnchors[scrollAnchors.length - 1].z;
  }

  let uiQueued = false;
  function updateUI() {
    uiQueued = false;
    const mid = window.scrollY + viewportH * 0.45;
    let chapter = -1;
    for (let i = 0; i < chapterTops.length; i++) {
      if (chapterTops[i] <= mid) chapter = i;
    }
    setChapter(chapter);

    if (doc.classList.contains('no-3d')) {
      const workEl = chapterEls[0];
      if (workEl) {
        const span = Math.max(1, workEl.offsetHeight - viewportH);
        const t = clamp((window.scrollY - workEl.offsetTop) / span, 0, 1);
        setWork(clamp(Math.floor(t * WORKS.length), 0, WORKS.length - 1));
      }
      const practiceEl = chapterEls[1];
      if (practiceEl) {
        const span = Math.max(1, practiceEl.offsetHeight - viewportH);
        const t = clamp((window.scrollY - practiceEl.offsetTop) / span, 0, 1);
        setService(clamp(Math.floor(t * 3), 0, 2));
      }
    }
  }

  function queueUI() {
    if (uiQueued) return;
    uiQueued = true;
    window.requestAnimationFrame(updateUI);
  }

  window.addEventListener('scroll', queueUI, { passive: true });
  window.addEventListener('resize', () => {
    measure();
    queueUI();
  }, { passive: true });

  measure();
  updateUI();

  /* ----------------------------------------------------------
     CANVAS HELPERS
     ---------------------------------------------------------- */
  const maxAniso = 8;

  function canvasTexture(width, height, draw) {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    draw(ctx, width, height);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = maxAniso;
    return texture;
  }

  function makeConcreteTexture(base, seamAlpha) {
    return canvasTexture(512, 512, (ctx, w, h) => {
      ctx.fillStyle = base;
      ctx.fillRect(0, 0, w, h);

      const image = ctx.getImageData(0, 0, w, h);
      const data = image.data;
      for (let i = 0; i < data.length; i += 4) {
        const n = (Math.random() - 0.5) * 9;
        data[i] = clamp(data[i] + n, 0, 255);
        data[i + 1] = clamp(data[i + 1] + n, 0, 255);
        data[i + 2] = clamp(data[i + 2] + n, 0, 255);
      }
      ctx.putImageData(image, 0, 0);

      for (let i = 0; i < 7; i++) {
        const x = Math.random() * w;
        const y = Math.random() * h;
        const r = 40 + Math.random() * 150;
        const g = ctx.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, 'rgba(255, 255, 255, .018)');
        g.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.fillStyle = g;
        ctx.fillRect(x - r, y - r, r * 2, r * 2);
      }

      ctx.fillStyle = `rgba(0, 0, 0, ${seamAlpha})`;
      ctx.fillRect(0, 0, 2, h);
      ctx.fillRect(0, 0, w, 2);
    });
  }

  function makeWallTexture() {
    return canvasTexture(512, 512, (ctx, w, h) => {
      const gradient = ctx.createLinearGradient(0, 0, 0, h);
      gradient.addColorStop(0, '#2b2b34');
      gradient.addColorStop(.42, '#1d1d24');
      gradient.addColorStop(1, '#101014');
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, w, h);

      const image = ctx.getImageData(0, 0, w, h);
      const data = image.data;
      for (let i = 0; i < data.length; i += 4) {
        const n = (Math.random() - 0.5) * 8;
        data[i] = clamp(data[i] + n, 0, 255);
        data[i + 1] = clamp(data[i + 1] + n, 0, 255);
        data[i + 2] = clamp(data[i + 2] + n, 0, 255);
      }
      ctx.putImageData(image, 0, 0);

      for (let i = 0; i < 9; i++) {
        const x = Math.random() * w;
        const y = Math.random() * h;
        const r = 40 + Math.random() * 170;
        const stain = ctx.createRadialGradient(x, y, 0, x, y, r);
        stain.addColorStop(0, 'rgba(255, 255, 255, .02)');
        stain.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.fillStyle = stain;
        ctx.fillRect(x - r, y - r, r * 2, r * 2);
      }

      ctx.fillStyle = 'rgba(0, 0, 0, .34)';
      ctx.fillRect(0, 0, 2, h);
      ctx.fillRect(0, 0, w, 2);
    });
  }

  function makePlaqueTexture(index, work) {
    return canvasTexture(640, 200, (ctx, w, h) => {
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = 'rgba(7, 7, 9, .88)';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = 'rgba(242, 239, 232, .36)';
      ctx.lineWidth = 2;
      ctx.strokeRect(1, 1, w - 2, h - 2);

      ctx.fillStyle = '#f2efe8';
      ctx.font = '600 44px Panchang, Arial Black, sans-serif';
      ctx.textBaseline = 'alphabetic';
      ctx.fillText(`${String(index + 1).padStart(2, '0')} — ${work.title.toUpperCase()}`, 30, 86);

      ctx.fillStyle = '#8d8a86';
      ctx.font = '500 22px Satoshi, Helvetica Neue, sans-serif';
      ctx.fillText(work.cat.toUpperCase(), 30, 140);

      ctx.fillStyle = '#a9beff';
      ctx.fillRect(w - 46, 44, 16, 16);
    });
  }

  function makeHaloTexture() {
    return canvasTexture(256, 256, (ctx, w, h) => {
      const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
      g.addColorStop(0, 'rgba(255, 236, 205, .55)');
      g.addColorStop(.45, 'rgba(255, 236, 205, .18)');
      g.addColorStop(1, 'rgba(255, 236, 205, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    });
  }

  function makeServiceTexture(index, lines) {
    return canvasTexture(900, 520, (ctx, w, h) => {
      ctx.fillStyle = '#f2efe8';
      ctx.fillRect(0, 0, w, h);

      ctx.fillStyle = '#2447c9';
      ctx.font = '600 34px Satoshi, Helvetica Neue, sans-serif';
      ctx.fillText(String(index + 1).padStart(2, '0'), 60, 86);

      ctx.fillStyle = '#8d8a86';
      ctx.font = '500 20px Satoshi, Helvetica Neue, sans-serif';
      ctx.letterSpacing = '4px';
      ctx.fillText('PRACTICE / UGLY', 130, 84);
      ctx.letterSpacing = '0px';

      ctx.fillStyle = '#0a0a0b';
      ctx.font = '600 70px Panchang, Arial Black, sans-serif';
      ctx.textBaseline = 'alphabetic';
      lines.forEach((line, i) => {
        ctx.fillText(line, 58, 210 + i * 84);
      });

      ctx.strokeStyle = 'rgba(10, 10, 11, .24)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(60, 414);
      ctx.lineTo(w - 60, 414);
      ctx.stroke();

      ctx.fillStyle = '#0a0a0b';
      ctx.font = '500 20px Satoshi, Helvetica Neue, sans-serif';
      ctx.letterSpacing = '3px';
      ctx.fillText('ILLUSTRATION · POSTERS · 3D', 60, 462);
      ctx.letterSpacing = '0px';

      ctx.fillStyle = '#a9beff';
      ctx.fillRect(w - 92, 430, 32, 32);
    });
  }

  function makePortraitTexture() {
    return canvasTexture(900, 1125, (ctx, w, h) => {
      ctx.fillStyle = '#f2efe8';
      ctx.fillRect(0, 0, w, h);

      ctx.strokeStyle = '#0a0a0b';
      ctx.lineWidth = 2;
      ctx.strokeRect(28, 28, w - 56, h - 56);

      ctx.fillStyle = '#0a0a0b';
      ctx.font = '500 20px Satoshi, Helvetica Neue, sans-serif';
      ctx.letterSpacing = '4px';
      ctx.fillText('FIG. 03 — THE DESIGNER', 62, 92);
      ctx.letterSpacing = '0px';

      ctx.fillStyle = '#0a0a0b';
      ctx.font = '700 360px Panchang, Arial Black, sans-serif';
      ctx.fillText('TK', 52, 540);

      ctx.font = '600 46px Panchang, Arial Black, sans-serif';
      ctx.fillText('THOMAS KADIMA', 62, 650);

      ctx.fillStyle = '#2447c9';
      ctx.font = '500 24px Satoshi, Helvetica Neue, sans-serif';
      ctx.letterSpacing = '4px';
      ctx.fillText('NAIROBI, KE — 2026', 62, 702);
      ctx.letterSpacing = '0px';

      ctx.fillStyle = '#0a0a0b';
      ctx.font = '500 26px Satoshi, Helvetica Neue, sans-serif';
      ctx.fillText('CLEAR BEFORE DECORATIVE.', 62, 820);

      ctx.strokeStyle = 'rgba(10, 10, 11, .22)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(62, 860);
      ctx.lineTo(w - 62, 860);
      ctx.stroke();

      ctx.fillStyle = '#a9beff';
      ctx.fillRect(w - 250, 900, 188, 150);

      ctx.fillStyle = '#0a0a0b';
      ctx.font = '500 20px Satoshi, Helvetica Neue, sans-serif';
      ctx.letterSpacing = '3px';
      ctx.fillText('UGLY', w - 228, 940);
      ctx.fillText('ARCHIVE', w - 228, 972);
      ctx.letterSpacing = '0px';

      ctx.fillStyle = '#0a0a0b';
      ctx.font = '500 20px Satoshi, Helvetica Neue, sans-serif';
      ctx.fillText('MAKE ROOM.', 62, 1030);
    });
  }

  function makeExitTexture() {
    return canvasTexture(1024, 256, (ctx, w, h) => {
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = '#f2efe8';
      ctx.font = '600 96px Panchang, Arial Black, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('SAY HELLO.', w / 2, 112);
      ctx.fillStyle = '#a9beff';
      ctx.beginPath();
      ctx.arc(w / 2, 208, 7, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  function makeFallbackPoster(work) {
    return canvasTexture(600, 848, (ctx, w, h) => {
      ctx.fillStyle = '#15151a';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = 'rgba(242, 239, 232, .3)';
      ctx.lineWidth = 3;
      ctx.strokeRect(30, 30, w - 60, h - 60);
      ctx.fillStyle = '#f2efe8';
      ctx.font = '600 54px Panchang, Arial Black, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(work.title.toUpperCase(), w / 2, h / 2);
      ctx.fillStyle = '#8d8a86';
      ctx.font = '500 20px Satoshi, Helvetica Neue, sans-serif';
      ctx.fillText(work.cat.toUpperCase(), w / 2, h / 2 + 46);
    });
  }

  function makeNumberTexture(index) {
    return canvasTexture(320, 320, (ctx, w, h) => {
      ctx.clearRect(0, 0, w, h);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = 'rgba(242, 239, 232, .24)';
      ctx.font = '600 176px Panchang, Arial Black, sans-serif';
      ctx.fillText(String(index + 1).padStart(2, '0'), w / 2, h / 2 - 12);
      ctx.fillStyle = 'rgba(169, 190, 255, .65)';
      ctx.fillRect(w / 2 - 26, h - 44, 52, 2);
    });
  }

  function averageColorOf(texture) {
    const color = new THREE.Color(0xffe3b8);
    const image = texture.image;
    if (!image || !image.width) return color;
    try {
      const probe = document.createElement('canvas');
      probe.width = 12;
      probe.height = 12;
      const ctx = probe.getContext('2d', { willReadFrequently: true });
      ctx.drawImage(image, 0, 0, 12, 12);
      const data = ctx.getImageData(0, 0, 12, 12).data;
      let r = 0, g = 0, b = 0;
      for (let i = 0; i < data.length; i += 4) {
        r += data[i];
        g += data[i + 1];
        b += data[i + 2];
      }
      const n = data.length / 4;
      color.setRGB(r / n / 255, g / n / 255, b / n / 255, THREE.SRGBColorSpace);
      const hsl = {};
      color.getHSL(hsl);
      color.setHSL(hsl.h, Math.min(1, hsl.s * 1.2), clamp(hsl.l * 1.3, .3, .62));
    } catch {
      /* keep the warm default */
    }
    return color;
  }

  /* ----------------------------------------------------------
     SCENE
     ---------------------------------------------------------- */
  let renderer = null;
  let scene = null;
  let camera = null;
  let smoothScroll = window.scrollY;
  let lookX = 0;
  let sceneReady = false;
  let currentZ = 0;
  let frameHandle = null;
  let lastTime = 0;
  let loadProgress = 0;

  function setLoadProgress(value) {
    loadProgress = clamp(value, 0, 1);
    if (loadBar) loadBar.style.transform = `scaleX(${loadProgress})`;
  }

  function finishLoading() {
    setLoadProgress(1);
    loadMeter?.classList.add('is-done');
  }

  async function loadPosterTexture(loader, work) {
    try {
      const texture = await loader.loadAsync(work.src);
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.anisotropy = Math.min(maxAniso, renderer.capabilities.getMaxAnisotropy());
      texture.minFilter = THREE.LinearMipmapLinearFilter;
      texture.magFilter = THREE.LinearFilter;
      return texture;
    } catch {
      return makeFallbackPoster(work);
    }
  }

  function addBox(parent, width, height, depth, x, y, z, material) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), material);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  }

  function buildRoom(textures) {
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x070708);
    scene.fog = new THREE.FogExp2(0x070708, 0.011);

    camera = new THREE.PerspectiveCamera(58, window.innerWidth / window.innerHeight, 0.1, 240);
    camera.position.set(-1.1, 0.12, 14);

    /* lights — a gallery lit just above eye level */
    scene.add(new THREE.HemisphereLight(0xf2efe8, 0x0b0b0e, 1.05));

    const key = new THREE.DirectionalLight(0xfff1dc, 1.5);
    key.position.set(3, 8, 10);
    scene.add(key);

    const fill = new THREE.DirectionalLight(0xcfcbc2, 0.45);
    fill.position.set(-6, 5, -30);
    scene.add(fill);

    for (let z = -2; z >= -122; z -= 22) {
      const lamp = new THREE.PointLight(0xffe7c9, 6, 16, 2);
      lamp.position.set(0, 2.7, z);
      scene.add(lamp);
    }

    const doorLight = new THREE.PointLight(0xc9b2ff, 16, 16, 2);
    doorLight.position.set(1.2, 0.4, -123);
    scene.add(doorLight);

    /* materials */
    const wallTex = makeWallTexture();
    wallTex.wrapS = wallTex.wrapT = THREE.RepeatWrapping;
    wallTex.repeat.set(9, 1);

    const floorTex = makeConcreteTexture('#111115', .22);
    floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping;
    floorTex.repeat.set(1, 13);

    const wallMat = new THREE.MeshStandardMaterial({
      map: wallTex, color: 0xffffff, roughness: .92, metalness: 0,
      emissive: 0xffffff, emissiveMap: wallTex, emissiveIntensity: .4
    });
    const floorMat = new THREE.MeshStandardMaterial({
      map: floorTex, color: 0xffffff, roughness: .42, metalness: .18
    });
    const ceilingMat = new THREE.MeshStandardMaterial({
      color: 0x0a0a0c, roughness: 1, metalness: 0
    });
    const darkMat = new THREE.MeshStandardMaterial({
      color: 0x0a0a0c, roughness: .86, metalness: .08
    });
    const boneMat = new THREE.MeshStandardMaterial({
      color: 0xe9e4d9, roughness: .9, metalness: 0
    });
    const boneBasic = new THREE.MeshBasicMaterial({
      color: 0xf2efe8, toneMapped: false
    });
    const trimBasic = new THREE.MeshBasicMaterial({
      color: 0x8d8a86, transparent: true, opacity: .5, toneMapped: false
    });
    const accentSoft = new THREE.MeshBasicMaterial({
      color: 0xc9b2ff, transparent: true, opacity: .2, toneMapped: false,
      depthWrite: false
    });

    /* shell: walls, floor, ceiling, end wall — runs from the vestibule in */
    const wallGeo = new THREE.PlaneGeometry(146, 5.4);
    const leftWall = new THREE.Mesh(wallGeo, wallMat);
    leftWall.rotation.y = Math.PI / 2;
    leftWall.position.set(-4, 0.6, -55);
    scene.add(leftWall);

    const rightWall = new THREE.Mesh(wallGeo, wallMat);
    rightWall.rotation.y = -Math.PI / 2;
    rightWall.position.set(4, 0.6, -55);
    scene.add(rightWall);

    const floor = new THREE.Mesh(new THREE.PlaneGeometry(8, 146), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, -2.1, -55);
    scene.add(floor);

    const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(8, 146), ceilingMat);
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.set(0, 3.3, -55);
    scene.add(ceiling);

    const endWall = new THREE.Mesh(new THREE.PlaneGeometry(8, 5.4), darkMat);
    endWall.position.set(0, 0.6, -128);
    scene.add(endWall);

    /* entrance portal */
    addBox(scene, 2.0, 5.4, 0.4, -3.0, 0.6, 8, darkMat);
    addBox(scene, 2.0, 5.4, 0.4, 3.0, 0.6, 8, darkMat);
    addBox(scene, 4.4, 1.4, 0.4, 0, 2.6, 8, darkMat);

    addBox(scene, 0.045, 4.0, 0.045, -2.18, -0.1, 8.02, trimBasic);
    addBox(scene, 0.045, 4.0, 0.045, 2.18, -0.1, 8.02, trimBasic);
    addBox(scene, 4.4, 0.045, 0.045, 0, 1.92, 8.02, trimBasic);

    /* floor guide lines */
    const guideGeo = new THREE.PlaneGeometry(0.035, 144);
    const guideL = new THREE.Mesh(guideGeo, accentSoft);
    guideL.rotation.x = -Math.PI / 2;
    guideL.position.set(-3.55, -2.085, -55);
    scene.add(guideL);

    const guideR = guideL.clone();
    guideR.position.x = 3.55;
    scene.add(guideR);

    /* ceiling strips + floor light pools */
    const stripGeo = new THREE.PlaneGeometry(1.2, 0.12);
    const haloTexture = makeHaloTexture();
    const poolMat = new THREE.MeshBasicMaterial({
      map: haloTexture, color: 0xffe3b8, transparent: true, opacity: .16,
      blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false
    });
    for (let z = 4; z >= -124; z -= 16) {
      const strip = new THREE.Mesh(stripGeo, boneBasic);
      strip.rotation.x = Math.PI / 2;
      strip.position.set(0, 3.28, z);
      scene.add(strip);

      const pool = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 6.4), poolMat);
      pool.rotation.x = -Math.PI / 2;
      pool.position.set(0, -2.095, z - 1);
      scene.add(pool);
    }

    /* posters */
    const posterHeight = 2.9;

    textures.forEach((texture, i) => {
      const work = WORKS[i];
      const aspect = texture.image
        ? texture.image.width / texture.image.height
        : 0.707;
      const posterWidth = posterHeight * aspect;
      const z = WORK_Z[i];
      const tint = averageColorOf(texture);

      const group = new THREE.Group();
      group.position.set(3.9, 0.45, z);
      group.rotation.y = -Math.PI / 2 + 0.17;

      const halo = new THREE.Mesh(
        new THREE.PlaneGeometry(posterWidth + 2.4, posterHeight + 2.4),
        new THREE.MeshBasicMaterial({
          map: haloTexture, color: tint, transparent: true, opacity: .3,
          blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false
        })
      );
      halo.position.z = -0.03;
      group.add(halo);

      const matte = new THREE.Mesh(
        new THREE.PlaneGeometry(posterWidth + 0.26, posterHeight + 0.26),
        boneMat
      );
      group.add(matte);

      const poster = new THREE.Mesh(
        new THREE.PlaneGeometry(posterWidth, posterHeight),
        new THREE.MeshBasicMaterial({ map: texture, toneMapped: false })
      );
      poster.position.z = 0.014;
      group.add(poster);

      const plaque = new THREE.Mesh(
        new THREE.PlaneGeometry(1.72, 0.54),
        new THREE.MeshBasicMaterial({
          map: makePlaqueTexture(i, work), transparent: true, toneMapped: false
        })
      );
      plaque.position.set(0, -(posterHeight / 2) - 0.52, 0.018);
      group.add(plaque);

      const numeral = new THREE.Mesh(
        new THREE.PlaneGeometry(0.95, 0.95),
        new THREE.MeshBasicMaterial({
          map: makeNumberTexture(i), transparent: true, toneMapped: false,
          depthWrite: false
        })
      );
      numeral.position.set(0, posterHeight / 2 + 0.78, 0.01);
      group.add(numeral);

      scene.add(group);

      /* the print spills its own colour onto the floor */
      const pool = new THREE.Mesh(
        new THREE.PlaneGeometry(2.9, 4.8),
        new THREE.MeshBasicMaterial({
          map: haloTexture, color: tint, transparent: true, opacity: .16,
          blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false
        })
      );
      pool.rotation.x = -Math.PI / 2;
      pool.position.set(3.15, -2.075, z + 0.5);
      scene.add(pool);
    });

    /* practice light boxes */
    const serviceLines = [
      ['3D &', 'BLENDER'],
      ['POSTER &', 'EDITORIAL'],
      ['ILLUSTRATION', '& IMAGE-MAKING']
    ];
    const serviceZ = [-58, -64.5, -71];
    serviceZ.forEach((z, i) => {
      const group = new THREE.Group();
      group.position.set(2.35, 0.9, z);
      group.rotation.y = -0.16;

      const frame = new THREE.Mesh(new THREE.BoxGeometry(2.82, 1.68, 0.07), darkMat);
      frame.position.z = -0.06;
      group.add(frame);

      const panel = new THREE.Mesh(
        new THREE.PlaneGeometry(2.7, 1.56),
        new THREE.MeshBasicMaterial({
          map: makeServiceTexture(i, serviceLines[i]), toneMapped: false
        })
      );
      panel.position.z = 0.012;
      group.add(panel);

      const cableMat = new THREE.MeshBasicMaterial({ color: 0x1a1a1f });
      [-1.08, 1.08].forEach(x => {
        const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 1.86, 5), cableMat);
        cable.position.set(x, 1.86, -0.01);
        group.add(cable);
      });

      scene.add(group);
    });

    /* about portrait panel — wall mounted, left */
    const portrait = new THREE.Group();
    portrait.position.set(-3.9, 0.55, -88);
    portrait.rotation.y = Math.PI / 2;

    const portraitFrame = new THREE.Mesh(
      new THREE.PlaneGeometry(3.42, 4.22),
      new THREE.MeshStandardMaterial({ color: 0x0a0a0c, roughness: .9 })
    );
    portraitFrame.position.z = -0.01;
    portrait.add(portraitFrame);

    const portraitPanel = new THREE.Mesh(
      new THREE.PlaneGeometry(3.3, 4.12),
      new THREE.MeshBasicMaterial({ map: makePortraitTexture(), toneMapped: false })
    );
    portrait.add(portraitPanel);
    scene.add(portrait);

    /* exit: door, frame, sign, floor spill */
    const doorX = 1.2;
    const doorZ = -127.85;

    const doorGlow = new THREE.Mesh(
      new THREE.PlaneGeometry(7.5, 6.5),
      new THREE.MeshBasicMaterial({
        map: haloTexture, color: 0xc9b2ff, transparent: true, opacity: .42,
        blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false
      })
    );
    doorGlow.position.set(doorX, 0.1, doorZ - 0.03);
    scene.add(doorGlow);

    const door = new THREE.Mesh(
      new THREE.PlaneGeometry(2.7, 3.5),
      new THREE.MeshBasicMaterial({ color: 0xc9b2ff, toneMapped: false })
    );
    door.position.set(doorX, -0.35, doorZ);
    scene.add(door);

    addBox(scene, 0.12, 3.72, 0.16, doorX - 1.41, -0.24, doorZ + 0.02, boneBasic);
    addBox(scene, 0.12, 3.72, 0.16, doorX + 1.41, -0.24, doorZ + 0.02, boneBasic);
    addBox(scene, 2.94, 0.12, 0.16, doorX, 1.56, doorZ + 0.02, boneBasic);

    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(4.4, 1.1),
      new THREE.MeshBasicMaterial({
        map: makeExitTexture(), transparent: true, toneMapped: false
      })
    );
    sign.position.set(doorX, 2.35, doorZ + 0.05);
    scene.add(sign);

    const spill = new THREE.Mesh(
      new THREE.PlaneGeometry(3.4, 8),
      new THREE.MeshBasicMaterial({
        map: haloTexture, color: 0xc9b2ff, transparent: true, opacity: .3,
        blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false
      })
    );
    spill.rotation.x = -Math.PI / 2;
    spill.position.set(doorX, -2.085, -122);
    scene.add(spill);

    return { scene, camera };
  }

  function createRenderer() {
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance'
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, window.innerWidth < 700 ? 1.5 : 1.85));
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setClearColor(0x070708, 1);
  }

  function updateCamera(z) {
    const entrance = clamp(1 - (14 - z) / 14, 0, 1);
    const sway = Math.sin(z * 0.09) * 0.18 * entrance;
    const x = -0.9 * (1 - entrance) + sway;
    const y = 0.12 + Math.sin(z * 0.06) * 0.035;

    camera.position.set(x, y, z);

    let desiredX = 0;
    if (z < 2 && z > -56) {
      let nearest = 0;
      let best = Infinity;
      for (let i = 0; i < WORK_Z.length; i++) {
        const d = Math.abs(z - WORK_Z[i]);
        if (d < best) { best = d; nearest = i; }
      }
      desiredX += WORKS[nearest].side * 1.55 * smoothstep(10, 0, best);
    } else if (z <= -55 && z > -79) {
      desiredX += 1.15 * smoothstep(-55, -62, z) * smoothstep(-79, -72, z);
    } else if (z <= -78 && z > -101) {
      desiredX += -1.25 * smoothstep(-78, -85, z) * smoothstep(-101, -94, z);
    } else if (z <= -100) {
      desiredX += 0.95 * smoothstep(-100, -113, z);
    }

    lookX = THREE.MathUtils.damp(lookX, desiredX, 5, 1 / 60);
    const targetY = z < -101 ? -0.35 : 0.18 + Math.sin(z * 0.07) * 0.05;
    camera.lookAt(lookX, targetY, z - 11.5);
  }

  function renderStatic() {
    if (!renderer || !scene || !camera) return;
    camera.position.set(0, 0.15, 2);
    camera.lookAt(0, 0.4, -22);
    renderer.render(scene, camera);
  }

  function loop(now) {
    if (!renderer || !scene || !camera) return;
    const dt = Math.min(0.05, (now - lastTime) / 1000 || 0.016);
    lastTime = now;

    const max = Math.max(0, doc.scrollHeight - window.innerHeight);
    const target = clamp(window.scrollY, 0, max);
    smoothScroll = THREE.MathUtils.damp(smoothScroll, target, 7, dt);

    const z = cameraZForScroll(smoothScroll);
    currentZ = z;
    updateCamera(z);

    const active = workIndexAt(z);
    if (active !== activeWork) setWork(active);

    const service = serviceIndexAt(z);
    if (service !== activeService) setService(service);

    renderer.render(scene, camera);
  }

  function workIndexAt(z) {
    for (let i = 0; i < WORK_Z.length; i++) {
      if (WORK_Z[i] < z) return i;
    }
    return WORKS.length - 1;
  }

  function serviceIndexAt(z) {
    if (z > -61.5) return 0;
    if (z > -68) return 1;
    return 2;
  }

  function startLoop() {
    if (frameHandle) return;
    lastTime = performance.now();
    const tick = (now) => {
      frameHandle = window.requestAnimationFrame(tick);
      loop(now);
    };
    frameHandle = window.requestAnimationFrame(tick);
  }

  function stopLoop() {
    if (!frameHandle) return;
    window.cancelAnimationFrame(frameHandle);
    frameHandle = null;
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stopLoop();
    else if (sceneReady && !reduceMotion) startLoop();
  });

  window.addEventListener('resize', () => {
    if (!renderer || !camera) return;
    const w = window.innerWidth;
    const h = window.innerHeight;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, w < 700 ? 1.5 : 1.85));
    renderer.setSize(w, h, false);
    if (reduceMotion) renderStatic();
  }, { passive: true });

  async function init() {
    if (!canvas) return;
    try {
      createRenderer();

      /* fonts are needed by the painted plaques and signs */
      try { await document.fonts.ready; } catch {}
      try {
        await Promise.all([
          document.fonts.load('600 100px Panchang'),
          document.fonts.load('500 100px Satoshi'),
          document.fonts.load('400 100px Flavors')
        ]);
      } catch {}
      setLoadProgress(0.08);

      const loader = new THREE.TextureLoader();
      let loaded = 0;
      const textures = await Promise.all(WORKS.map(async (work) => {
        const texture = await loadPosterTexture(loader, work);
        loaded += 1;
        setLoadProgress(0.1 + (loaded / WORKS.length) * 0.86);
        return texture;
      }));

      buildRoom(textures);
      sceneReady = true;
      renderer.render(scene, camera);
      canvas.classList.add('is-ready');
      finishLoading();

      measure();
      smoothScroll = window.scrollY;

      if (reduceMotion) {
        renderStatic();
        setWork(0);
        setService(0);
      } else {
        startLoop();
      }
    } catch (error) {
      doc.classList.add('no-3d');
      canvas.style.display = 'none';
      finishLoading();
      setWork(0);
      setService(0);
      console.warn('The 3D archive could not start:', error);
    }
  }

  init();
})();


/* Custom pointer for the 3D archive. */
(() => {
  const cursor = document.querySelector('.cursor');
  const dot = document.querySelector('.cursor-dot');
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = window.matchMedia('(pointer: fine)').matches;
  if (!cursor || !dot || !fine || reduce) return;

  let mouseX = window.innerWidth / 2;
  let mouseY = window.innerHeight / 2;
  let ringX = mouseX;
  let ringY = mouseY;
  let started = false;

  function placeDot() {
    dot.style.transform = 'translate3d(' + mouseX + 'px, ' + mouseY + 'px, 0) translate(-50%, -50%)';
  }

  function render() {
    ringX += (mouseX - ringX) * 0.18;
    ringY += (mouseY - ringY) * 0.18;
    cursor.style.transform = 'translate3d(' + ringX + 'px, ' + ringY + 'px, 0) translate(-50%, -50%)';
    window.requestAnimationFrame(render);
  }

  window.addEventListener('mousemove', event => {
    mouseX = event.clientX;
    mouseY = event.clientY;
    placeDot();
    if (!started) {
      started = true;
      ringX = mouseX;
      ringY = mouseY;
      document.documentElement.classList.add('has-cursor');
      window.requestAnimationFrame(render);
    }
  }, { passive: true });

  document.addEventListener('mouseover', event => {
    const target = event.target;
    const interactive = target instanceof Element &&
      target.closest('a, button, canvas, [data-work-link], [data-cursor]');
    cursor.classList.toggle('is-active', Boolean(interactive));
  });
})();
