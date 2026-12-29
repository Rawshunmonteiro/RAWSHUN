const root = document.documentElement;
const motion = document.querySelector('.motion');
const systemMotion = matchMedia('(prefers-reduced-motion: reduce)');
const hero = document.querySelector('.hero');
const heroArt = document.querySelector('.hero-art');
const heroTitle = document.querySelector('.hero-title');
const topbar = document.querySelector('.top');
const silver = document.querySelector('.silver');
const silverArt = silver.querySelector('.art');
const progress = document.querySelector('.progress');
const crossings = [...document.querySelectorAll('[data-crossing]')].map(el => ({
  el, parent: el.parentElement, direction: Number(el.dataset.crossing), top: 0, last: null
}));
const reels = [...document.querySelectorAll('.reel')].map(section => ({
  section, stage: section.querySelector('.reel-stage'),
  window: section.querySelector('.reel-window'), track: section.querySelector('.reel-track'),
  images: [...section.querySelectorAll('.reel-track img')],
  distance: 0, width: 0, top: 0, bottom: 0, phase: null,
  stageHeight: 0
}));
const reveals = [...document.querySelectorAll('.reveal')];
const clamp = (n, min, max) => Math.min(max, Math.max(min, n));
const rounded = n => Math.round(n * 100) / 100;
let motionOn = !systemMotion.matches;
let frame = 0, lastTime = 0, smoothedY = scrollY, layoutDirty = true;
let observer, preloadObserver, geometry, snapNext = true;

function setTransform(el, value) {
  if (el.style.transform !== value) el.style.transform = value;
}
function setVar(el, key, value) {
  if (el.style.getPropertyValue(key) !== value) el.style.setProperty(key, value);
}

// Layout is measured only after a resize, content resize, or motion-mode change.
// All scroll-frame work below is based on those cached coordinates.
function measure() {
  const sizes = reels.map(reel => ({
    reel, width: Math.max(0, reel.track.offsetWidth - reel.window.clientWidth),
    height: reel.stage.offsetHeight
  }));
  for (const {reel, width, height} of sizes) {
    reel.width = width;
    reel.distance = Math.round(width * .92);
    reel.stageHeight = height;
    setVar(reel.section, '--stage-height', height + 'px');
    setVar(reel.section, '--scroll-distance', reel.distance + 'px');
    reel.phase = null;
  }
  const y = scrollY;
  const vh = innerHeight;
  geometry = {
    vh, vw: root.clientWidth, nav: topbar.offsetHeight,
    heroHeight: hero.offsetHeight, silverTop: silver.getBoundingClientRect().top + y,
    silverHeight: silver.offsetHeight, maxScroll: Math.max(1, root.scrollHeight - vh)
  };
  for (const fragment of crossings) {
    fragment.top = fragment.parent.getBoundingClientRect().top + y;
    fragment.last = null;
  }
  for (const reel of reels) {
    const bounds = reel.section.getBoundingClientRect();
    reel.top = bounds.top + y;
    reel.bottom = bounds.bottom + y;
  }
  layoutDirty = false;
}
function requestPaint() {
  if (!frame) frame = requestAnimationFrame(paint);
}
function invalidateLayout() {
  layoutDirty = true;
  requestPaint();
}
function paint(now) {
  frame = 0;
  if (layoutDirty || !geometry) measure();
  const {vh, vw, nav, heroHeight, silverTop, silverHeight, maxScroll} = geometry;
  const rawY = scrollY;
  const dt = lastTime ? clamp(now - lastTime, 8, 50) : 16.7;
  lastTime = now;
  // Time-based interpolation is consistent on 60Hz and high-refresh displays.
  // Only decorative parallax eases; progress and the sticky gallery stay scroll-locked.
  const difference = rawY - smoothedY;
  if (snapNext || Math.abs(difference) > vh * 1.7 || !motionOn) {
    smoothedY = rawY;
  } else {
    smoothedY += difference * (1 - Math.exp(-dt / 66));
    if (Math.abs(rawY - smoothedY) < .15) smoothedY = rawY;
  }
  snapNext = false;
  setTransform(progress, 'scaleX(' + rounded(clamp(rawY / maxScroll, 0, 1) * 10000) / 10000 + ')');
  if (!motionOn || dialog.open) return;
  const y = smoothedY;
  const heroOffset = clamp(y, 0, heroHeight);
  if (rawY <= heroHeight + vh) {
    setTransform(heroArt, 'translate3d(' + rounded(heroOffset * -.15) + 'px,calc(-50% + ' + rounded(heroOffset * .42) + 'px),0) rotate(' + rounded(heroOffset * -.016) + 'deg)');
    setTransform(heroTitle, 'translate3d(0,' + rounded(-heroOffset * .17) + 'px,0)');
  }
  for (const fragment of crossings) {
    if (Math.abs(fragment.top - rawY) > vh * 2.5 && fragment.last !== null) continue;
    const phase = clamp((vh - fragment.top + y) / vh, 0, 1.24);
    const angle = rounded(fragment.direction * (-16 + phase * 84));
    const x = rounded(fragment.direction * (phase - .16) * vw * .66);
    const dy = rounded(-54 + phase * 146);
    const value = 'translate3d(' + x + 'px,' + dy + 'px,0) rotate(' + angle + 'deg)';
    if (value !== fragment.last) {
      setTransform(fragment.el, value);
      fragment.last = value;
    }
  }
  if (rawY + vh * 2 >= silverTop && rawY <= silverTop + silverHeight + vh) {
    const offset = clamp((vh * .42 - silverTop + y) / vh, -.6, .6);
    setTransform(silverArt, 'translate3d(' + rounded(offset * vw * .24) + 'px,' + rounded(offset * 145) + 'px,0) rotate(' + rounded(-offset * 12) + 'deg)');
  }
  for (const reel of reels) {
    // The track itself moves at the exact native-scroll position, eliminating sticky-end lag.
    const phase = clamp((rawY + nav - reel.top) / Math.max(1, reel.distance), 0, 1);
    if (phase !== reel.phase) {
      setTransform(reel.track, 'translate3d(' + rounded(-reel.width * phase) + 'px,0,0)');
      setVar(reel.section, '--reel-progress', String(phase));
      reel.phase = phase;
    }
    if (reel.bottom < rawY - vh || reel.top > rawY + vh * 2) continue;
    const driftPhase = clamp((y + nav - reel.top) / Math.max(1, reel.distance), 0, 1);
    reel.images.forEach((image, index) => {
      const sign = index % 2 === 0 ? 1 : -1;
      const wave = Math.sin(driftPhase * Math.PI * 2 + index * .85);
      setVar(image, '--drift', rounded(sign * wave * 14) + 'px');
      setVar(image, '--tilt', rounded(sign * (1.4 + wave * 2)) + 'deg');
    });
  }
  if (Math.abs(rawY - smoothedY) > .15) requestPaint();
}
function setMotion(value) {
  motionOn = value;
  root.dataset.motion = value ? 'on' : 'off';
  motion.setAttribute('aria-pressed', String(value));
  motion.lastChild.textContent = value ? 'Motion On' : 'Motion Off';
  observer?.disconnect();
  // Reset transforms when motion is turned off so the native swipeable gallery works.
  for (const el of [heroArt, heroTitle, silverArt, ...crossings.map(c => c.el)]) el.style.removeProperty('transform');
  for (const reel of reels) {
    reel.track.style.removeProperty('transform');
    reel.window.scrollLeft = 0;
    reel.phase = null;
  }
  if (value && 'IntersectionObserver' in window) {
    observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('visible');
        observer.unobserve(entry.target);
      });
    }, {threshold: .035});
    reveals.forEach(item => {
      item.classList.add('motion-ready');
      if (!item.classList.contains('visible')) observer.observe(item);
    });
  } else {
    reveals.forEach(item => item.classList.remove('motion-ready'));
  }
  snapNext = true;
  invalidateLayout();
}

const dialog = document.querySelector('dialog');
const works = [...document.querySelectorAll('.index-grid img')];
const fullSize = new Map([...document.querySelectorAll('.hero-art, figure .art')].map(button => [Number(button.dataset.art), button.querySelector('img')]));
const enlarged = dialog.querySelector('img');
const caption = dialog.querySelector('.viewer-foot span');
let current = 0, trigger, viewerToken = 0, viewerAnimation;

root.dataset.motionEngine = 'smooth';
motion.addEventListener('click', () => setMotion(!motionOn));
if (systemMotion.addEventListener) systemMotion.addEventListener('change', event => setMotion(!event.matches));
else if (systemMotion.addListener) systemMotion.addListener(event => setMotion(!event.matches));
addEventListener('scroll', requestPaint, {passive:true});
addEventListener('resize', invalidateLayout, {passive:true});
addEventListener('pageshow', () => { snapNext = true; invalidateLayout(); });
if ('ResizeObserver' in window) {
  const sizeObserver = new ResizeObserver(invalidateLayout);
  [document.querySelector('main'), hero, topbar, ...reels.flatMap(reel => [reel.stage, reel.track])].forEach(el => sizeObserver.observe(el));
}
// Warm up upcoming artwork, without eagerly downloading the whole page.
if ('IntersectionObserver' in window) {
  preloadObserver = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      const image = entry.target;
      image.loading = 'eager';
      image.decode?.().catch(() => {});
      preloadObserver.unobserve(image);
    }
  }, {rootMargin:'650px 350px'});
  document.querySelectorAll('main img[loading="lazy"]').forEach(img => preloadObserver.observe(img));
}
reels.forEach(reel => {
  reel.window.addEventListener('focusin', event => {
    if (!motionOn || !event.target.matches('button:focus-visible')) return;
    const item = event.target.closest('figure');
    if (!item) return;
    const bounds = item.getBoundingClientRect();
    const windowBounds = reel.window.getBoundingClientRect();
    const sectionBounds = reel.section.getBoundingClientRect();
    const navHeight = topbar.offsetHeight;
    const sticky = sectionBounds.top <= navHeight && sectionBounds.bottom >= navHeight + reel.stage.offsetHeight;
    if (sticky && bounds.left >= windowBounds.left && bounds.right <= windowBounds.right) return;
    const itemCenter = bounds.left - reel.track.getBoundingClientRect().left + bounds.width / 2;
    const destination = clamp(itemCenter - windowBounds.width / 2, 0, reel.width);
    const fraction = destination / Math.max(1, reel.width);
    // Prevent native focus scrolling from adding to the GPU track offset on older browsers.
    reel.window.scrollLeft = 0;
    snapNext = true;
    window.scrollTo({top: scrollY + sectionBounds.top - navHeight + reel.distance * fraction, behavior:'instant'});
    requestPaint();
  });
});
setMotion(motionOn);

function showArtwork(index) {
  current = (index + works.length) % works.length;
  const image = works[current];
  const full = fullSize.get(current);
  const token = ++viewerToken;
  viewerAnimation?.cancel();
  enlarged.src = image.currentSrc || image.src;
  enlarged.alt = image.alt;
  caption.textContent = image.dataset.label + ' · ' + (current + 1) + ' / ' + works.length;
  const highRes = new Image();
  highRes.src = full.currentSrc || full.src;
  const sharpen = () => {
    if (token !== viewerToken || !dialog.open) return;
    enlarged.src = highRes.src;
    if (motionOn && enlarged.animate) {
      viewerAnimation = enlarged.animate([
        {opacity:.6, filter:'blur(6px)', transform:'scale(.992)'},
        {opacity:1, filter:'blur(0px)', transform:'scale(1)'}
      ], {duration:420, easing:'cubic-bezier(.18,.8,.3,1)'});
    }
  };
  if (highRes.decode) highRes.decode().then(sharpen).catch(() => {});
  else if (highRes.complete && highRes.naturalWidth) queueMicrotask(sharpen);
  else highRes.addEventListener('load', sharpen, {once:true});
}
document.querySelectorAll('[data-art]').forEach(button => button.addEventListener('click', () => {
  trigger = button;
  dialog.showModal();
  showArtwork(Number(button.dataset.art));
}));
dialog.querySelector('.close').addEventListener('click', () => dialog.close());
dialog.querySelector('.previous').addEventListener('click', () => showArtwork(current - 1));
dialog.querySelector('.next').addEventListener('click', () => showArtwork(current + 1));
dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
dialog.addEventListener('close', () => {
  viewerToken++;
  viewerAnimation?.cancel();
  trigger?.focus({preventScroll:true});
  snapNext = true;
  invalidateLayout();
});
dialog.addEventListener('keydown', event => {
  if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
    event.preventDefault();
    showArtwork(current + (event.key === 'ArrowRight' ? 1 : -1));
  }
});
