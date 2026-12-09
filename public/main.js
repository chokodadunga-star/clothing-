// ★ MAIN.JS — shared across all pages
// 3D hero (Three.js), smooth scroll camera, reveals, nav, scroll progress,
// cart badge — everything the reference site had, in neutral-brand colors.

/* =====================================================
   ★ BRAND CONFIG — edit these to rebrand everything
   ===================================================== */
const BRAND = {
  name: 'YOURBRAND',          // ★ REPLACE with your brand name
  tagline: 'Neutral Is The New Luxury',
  whatsapp: '+91 00000 00000' // ★ REPLACE with your number
};

const money = (n) => '₹' + Number(n).toLocaleString('en-IN');

// =====================================================
// Smoothed scroll value, shared by 3D cameras
// =====================================================
let currentScroll = 0;
let targetScroll = 0;
window.addEventListener('scroll', () => {
  targetScroll = window.scrollY;
}, { passive: true });

document.addEventListener('DOMContentLoaded', () => {

  // =====================================================
  // ★ SCROLL PROGRESS BAR
  // =====================================================
  const progressBar = document.getElementById('scrollProgress');
  function updateProgressBar() {
    if (!progressBar) return;
    const max = document.documentElement.scrollHeight - window.innerHeight;
    const pct = max > 0 ? (window.scrollY / max) * 100 : 0;
    progressBar.style.width = pct + '%';
  }
  window.addEventListener('scroll', updateProgressBar, { passive: true });
  window.addEventListener('resize', updateProgressBar);
  updateProgressBar();

  // =====================================================
  // ★ CART BADGE (count in nav)
  // =====================================================
  async function updateCartBadge() {
    const badge = document.getElementById('cartCount');
    if (!badge) return;
    try {
      const res = await fetch('/api/cart');
      const data = await res.json();
      const items = data.items || [];
      badge.textContent = items.reduce((s, i) => s + i.quantity, 0);
      badge.style.display = items.length ? 'flex' : 'none';
    } catch (e) { /* badge stays hidden if API down */ }
  }
  updateCartBadge();
  window.updateCartBadge = updateCartBadge;

  // =====================================================
  // ★ SCROLL REVEAL — 3D rise-in for cards & sections
  // =====================================================
  const revealObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add('visible');
        revealObserver.unobserve(entry.target);
      }
    });
  }, { threshold: 0.1, rootMargin: '0px 0px -80px 0px' });

  document.querySelectorAll('.reveal-card').forEach((el) => revealObserver.observe(el));

  const textObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add('in-view');
        textObserver.unobserve(entry.target);
      }
    });
  }, { threshold: 0.3 });

  document.querySelectorAll('.section-content').forEach((el) => textObserver.observe(el));

  // =====================================================
  // ★ STATS COUNTERS — count up on scroll-in
  // =====================================================
  const statObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      statObserver.unobserve(entry.target);
      const stat = entry.target;
      const target = parseInt(stat.getAttribute('data-count'), 10);
      if (isNaN(target)) return;
      const suffix = stat.getAttribute('data-suffix') || '+';
      const step = target / 120;
      let current = 0;
      const timer = setInterval(() => {
        current += step;
        if (current >= target) {
          stat.textContent = target + suffix;
          clearInterval(timer);
        } else {
          stat.textContent = Math.floor(current);
        }
      }, 16);
    });
  }, { threshold: 0.4 });

  document.querySelectorAll('.stat-value').forEach((s) => statObserver.observe(s));

  // =====================================================
  // ★ MOBILE NAV TOGGLE
  // =====================================================
  const navToggle = document.getElementById('navToggle');
  const navLinks = document.querySelector('.nav-links');
  if (navToggle && navLinks) {
    navToggle.addEventListener('click', () => navLinks.classList.toggle('active'));
    navLinks.querySelectorAll('a').forEach((a) =>
      a.addEventListener('click', () => navLinks.classList.remove('active'))
    );
  }

  // =====================================================
  // ★ NAV DARKENS / TINTS AFTER SCROLLING
  // =====================================================
  const nav = document.querySelector('nav');
  window.addEventListener('scroll', () => {
    if (!nav) return;
    if (window.scrollY > 50) {
      nav.classList.add('scrolled');
      nav.style.background = 'rgba(250, 249, 246, 0.97)';
      nav.style.boxShadow = '0 4px 30px rgba(0, 0, 0, 0.08)';
    } else {
      nav.classList.remove('scrolled');
      nav.style.background = 'rgba(250, 249, 246, 0.9)';
      nav.style.boxShadow = 'none';
    }
  }, { passive: true });

  // =====================================================
  // ★ HERO 3D NETWORK (Three.js) — neutral-tone particles
  //    Same connected-particle network as the reference,
  //    tinted warm. Only runs if a #hero-canvas exists.
  // =====================================================
  const heroCanvas = document.getElementById('hero-canvas');
  if (heroCanvas && typeof THREE !== 'undefined') {
    const heroScene = new THREE.Scene();
    heroScene.fog = new THREE.FogExp2(0xfaf9f6, 0.002);

    const heroCamera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
    heroCamera.position.z = 15;

    const heroRenderer = new THREE.WebGLRenderer({ canvas: heroCanvas, alpha: true, antialias: true });
    heroRenderer.setSize(window.innerWidth, window.innerHeight);
    heroRenderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

    const particleCount = 100;
    const posArray = new Float32Array(particleCount * 3);
    const driftPhase = new Float32Array(particleCount);
    for (let i = 0; i < particleCount; i++) {
      posArray[i * 3] = (Math.random() - 0.5) * 30;
      posArray[i * 3 + 1] = (Math.random() - 0.5) * 18;
      posArray[i * 3 + 2] = (Math.random() - 0.5) * 30;
      driftPhase[i] = Math.random() * Math.PI * 2;
    }
    const particlesGeometry = new THREE.BufferGeometry();
    particlesGeometry.setAttribute('position', new THREE.BufferAttribute(posArray, 3));

    const particleMaterial = new THREE.PointsMaterial({
      size: 0.15,
      color: 0xb8957e,
      transparent: true,
      opacity: 0.8
    });
    heroScene.add(new THREE.Points(particlesGeometry, particleMaterial));

    const MAX_PAIRS = (particleCount * (particleCount - 1)) / 2;
    const linePositions = new Float32Array(MAX_PAIRS * 6);
    const linesGeometry = new THREE.BufferGeometry();
    linesGeometry.setAttribute('position', new THREE.BufferAttribute(linePositions, 3));
    linesGeometry.setDrawRange(0, 0);
    const linesMesh = new THREE.LineSegments(
      linesGeometry,
      new THREE.LineBasicMaterial({ color: 0xb8957e, transparent: true, opacity: 0.15 })
    );
    heroScene.add(linesMesh);

    function updateHeroLines() {
      const positions = particlesGeometry.attributes.position.array;
      let ptr = 0;
      for (let i = 0; i < particleCount; i++) {
        for (let j = i + 1; j < particleCount; j++) {
          const dx = positions[i * 3] - positions[j * 3];
          const dy = positions[i * 3 + 1] - positions[j * 3 + 1];
          const dz = positions[i * 3 + 2] - positions[j * 3 + 2];
          if (dx * dx + dy * dy + dz * dz < 36) {
            linePositions[ptr++] = positions[i * 3];
            linePositions[ptr++] = positions[i * 3 + 1];
            linePositions[ptr++] = positions[i * 3 + 2];
            linePositions[ptr++] = positions[j * 3];
            linePositions[ptr++] = positions[j * 3 + 1];
            linePositions[ptr++] = positions[j * 3 + 2];
          }
        }
      }
      linesGeometry.setDrawRange(0, ptr / 3);
      linesGeometry.attributes.position.needsUpdate = true;
    }

    let mouseX = 0, mouseY = 0;
    document.addEventListener('mousemove', (e) => {
      mouseX = (e.clientX - window.innerWidth / 2) * 0.01;
      mouseY = (e.clientY - window.innerHeight / 2) * 0.01;
    });

    const heroClock = new THREE.Clock();

    function animateHero() {
      const t = heroClock.getElapsedTime();

      heroCamera.position.x += (mouseX * 0.5 - heroCamera.position.x) * 0.05;
      heroCamera.position.y += (-mouseY * 0.5 - heroCamera.position.y) * 0.05;

      const positions = particlesGeometry.attributes.position.array;
      for (let i = 0; i < particleCount; i++) {
        positions[i * 3 + 1] += Math.sin(t + driftPhase[i]) * 0.005;
      }
      particlesGeometry.attributes.position.needsUpdate = true;

      heroCamera.position.z = 15 - currentScroll * 0.003;
      heroCamera.lookAt(heroScene.position);

      updateHeroLines();
      heroRenderer.render(heroScene, heroCamera);
      requestAnimationFrame(animateHero);
    }
    animateHero();

    window.addEventListener('resize', () => {
      heroCamera.aspect = window.innerWidth / window.innerHeight;
      heroCamera.updateProjectionMatrix();
      heroRenderer.setSize(window.innerWidth, window.innerHeight);
    });
  }

  // =====================================================
  // ★ ETHOS CONSTELLATION (Three.js) — warm drifting stars
  // =====================================================
  const ethosCanvas = document.getElementById('ethos-canvas');
  if (ethosCanvas && typeof THREE !== 'undefined') {
    const ethosScene = new THREE.Scene();
    ethosScene.fog = new THREE.FogExp2(0xf0ede8, 0.008);

    const ethosCamera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
    ethosCamera.position.z = 20;

    const ethosRenderer = new THREE.WebGLRenderer({ canvas: ethosCanvas, alpha: true, antialias: true });
    ethosRenderer.setSize(window.innerWidth, window.innerHeight);
    ethosRenderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

    const ethosCount = 60;
    const ethosPosArray = new Float32Array(ethosCount * 3);
    for (let i = 0; i < ethosCount * 3; i++) {
      ethosPosArray[i] = (Math.random() - 0.5) * 35;
    }
    const ethosGeometry = new THREE.BufferGeometry();
    ethosGeometry.setAttribute('position', new THREE.BufferAttribute(ethosPosArray, 3));
    ethosScene.add(new THREE.Points(ethosGeometry, new THREE.PointsMaterial({
      size: 0.12, color: 0xd8b4a0, transparent: true, opacity: 0.7
    })));

    const ethosLinePositions = [];
    for (let i = 0; i < ethosCount; i++) {
      for (let j = i + 1; j < ethosCount; j++) {
        const dx = ethosPosArray[i * 3] - ethosPosArray[j * 3];
        const dy = ethosPosArray[i * 3 + 1] - ethosPosArray[j * 3 + 1];
        const dz = ethosPosArray[i * 3 + 2] - ethosPosArray[j * 3 + 2];
        if (dx * dx + dy * dy + dz * dz < 25) {
          ethosLinePositions.push(
            ethosPosArray[i * 3], ethosPosArray[i * 3 + 1], ethosPosArray[i * 3 + 2],
            ethosPosArray[j * 3], ethosPosArray[j * 3 + 1], ethosPosArray[j * 3 + 2]
          );
        }
      }
    }
    const ethosLineGeometry = new THREE.BufferGeometry();
    ethosLineGeometry.setAttribute('position', new THREE.Float32BufferAttribute(ethosLinePositions, 3));
    ethosScene.add(new THREE.LineSegments(
      ethosLineGeometry,
      new THREE.LineBasicMaterial({ color: 0xd8b4a0, transparent: true, opacity: 0.08 })
    ));

    function animateEthos() {
      ethosScene.rotation.y += 0.001;
      ethosScene.rotation.x += 0.0005;
      ethosCamera.position.y = currentScroll * 0.008;
      ethosCamera.position.z = 20 - currentScroll * 0.002;
      ethosRenderer.render(ethosScene, ethosCamera);
      requestAnimationFrame(animateEthos);
    }
    animateEthos();

    window.addEventListener('resize', () => {
      ethosCamera.aspect = window.innerWidth / window.innerHeight;
      ethosCamera.updateProjectionMatrix();
      ethosRenderer.setSize(window.innerWidth, window.innerHeight);
    });
  }

  // =====================================================
  // ★ SHARED SMOOTH SCROLL LOOP
  // =====================================================
  (function smoothScrollPhase() {
    currentScroll += (targetScroll - currentScroll) * 0.08;
    requestAnimationFrame(smoothScrollPhase);
  })();

  // Keep section content above the constellation canvas
  const canvasContainer = document.querySelector('.constellation-canvas-container');
  if (canvasContainer) {
    canvasContainer.style.zIndex = '1';
    const contentDiv = canvasContainer.nextElementSibling;
    if (contentDiv) {
      contentDiv.style.zIndex = '2';
      contentDiv.style.transform = 'translateZ(0)';
    }
  }
});
