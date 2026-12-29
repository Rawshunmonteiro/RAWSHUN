const motion = document.querySelector('.motion');
const systemMotion = matchMedia('(prefers-reduced-motion: reduce)');
const hero = document.querySelector('.hero');
const topbar = document.querySelector('.top');
const silver = document.querySelector('.silver');
const crossings = [...document.querySelectorAll('[data-crossing]')];
const reels = [...document.querySelectorAll('.reel')].map(section => ({
  section,
  stage: section.querySelector('.reel-stage'),
  window: section.querySelector('.reel-window'),
  images: [...section.querySelectorAll('.reel-track img')],
  distance: 0,
  width: 0
}));
const progress = document.querySelector('.progress');
const reveals = [...document.querySelectorAll('.reveal:not(.reel .reveal)')];
let motionOn = !systemMotion.matches;
let framePending = false;
let observer;
const clamp = (n, low, high) => Math.min(high, Math.max(low, n));

function paint() {
  framePending = false;
  const maxScroll = document.documentElement.scrollHeight - innerHeight;
  progress.style.transform = 'scaleX(' + clamp(scrollY / Math.max(1, maxScroll), 0, 1) + ')';
  const heroOffset = motionOn ? Math.min(scrollY, hero.offsetHeight) : 0;
  hero.style.setProperty('--hero-art', heroOffset * .42 + 'px');
  hero.style.setProperty('--hero-x', heroOffset * -.15 + 'px');
  hero.style.setProperty('--hero-rotate', heroOffset * -.016 + 'deg');
  hero.style.setProperty('--hero-title', -heroOffset * .17 + 'px');
  if (!motionOn) return;

  const viewport = document.documentElement.clientWidth;
  crossings.forEach(fragment => {
    const boundary = fragment.parentElement.getBoundingClientRect().top;
    const phase = clamp((innerHeight - boundary) / innerHeight, 0, 1.24);
    const direction = Number(fragment.dataset.crossing);
    fragment.style.setProperty('--travel', direction * (phase - .16) * viewport * .66 + 'px');
    fragment.style.setProperty('--cross', -54 + phase * 146 + 'px');
    fragment.style.setProperty('--turn', direction * (-16 + phase * 84) + 'deg');
  });

  const silverOffset = clamp((innerHeight * .42 - silver.getBoundingClientRect().top) / innerHeight, -.6, .6);
  silver.style.setProperty('--silver-x', silverOffset * viewport * .24 + 'px');
  silver.style.setProperty('--silver-y', silverOffset * 145 + 'px');
  silver.style.setProperty('--silver-rotate', -silverOffset * 12 + 'deg');

  const stickyTop = topbar.offsetHeight;
  reels.forEach(reel => {
    const phase = clamp((stickyTop - reel.section.getBoundingClientRect().top) / Math.max(1, reel.distance), 0, 1);
    reel.window.scrollLeft = reel.width * phase;
    reel.section.style.setProperty('--reel-progress', phase);
    if (reel.section.getBoundingClientRect().bottom < 0 || reel.section.getBoundingClientRect().top > innerHeight) return;
    reel.images.forEach((image, index) => {
      const sign = index % 2 === 0 ? 1 : -1;
      const wave = Math.sin(phase * Math.PI * 2 + index * .85);
      image.style.setProperty('--drift', sign * wave * 14 + 'px');
      image.style.setProperty('--tilt', sign * (1.4 + wave * 2) + 'deg');
    });
  });
}

function measureReels() {
  reels.forEach(reel => {
    reel.width = reel.window.scrollWidth - reel.window.clientWidth;
    reel.distance = Math.round(reel.width * .92);
    reel.section.style.setProperty('--stage-height', reel.stage.offsetHeight + 'px');
    reel.section.style.setProperty('--scroll-distance', reel.distance + 'px');
  });
  requestPaint();
}

function requestPaint() {
  if (framePending) return;
  framePending = true;
  requestAnimationFrame(paint);
}

function setMotion(value) {
  motionOn = value;
  document.documentElement.dataset.motion = value ? 'on' : 'off';
  motion.setAttribute('aria-pressed', String(value));
  motion.lastChild.textContent = value ? 'Motion On' : 'Motion Off';
  observer?.disconnect();
  if (value && 'IntersectionObserver' in window) {
    observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('visible');
        observer.unobserve(entry.target);
      });
    }, {threshold: .04});
    reveals.forEach(item => {
      item.classList.add('motion-ready');
      if (!item.classList.contains('visible')) observer.observe(item);
    });
  } else {
    reveals.forEach(item => item.classList.remove('motion-ready'));
  }
  measureReels();
}

motion.addEventListener('click', () => setMotion(!motionOn));
systemMotion.addEventListener('change', event => setMotion(!event.matches));
addEventListener('scroll', requestPaint, {passive:true});
addEventListener('resize', measureReels);
if ('ResizeObserver' in window) {
  const sizeObserver = new ResizeObserver(measureReels);
  reels.forEach(reel => {
    sizeObserver.observe(reel.stage);
    sizeObserver.observe(reel.window.firstElementChild);
  });
}
reels.forEach(reel => {
  reel.window.addEventListener('focusin', event => {
    if (!motionOn || !event.target.matches('button:focus-visible')) return;
    const item = event.target.closest('figure');
    const strip = reel.window.firstElementChild;
    const bounds = item.getBoundingClientRect();
    const windowBounds = reel.window.getBoundingClientRect();
    const sectionBounds = reel.section.getBoundingClientRect();
    const sticky = sectionBounds.top <= topbar.offsetHeight &&
      sectionBounds.bottom >= topbar.offsetHeight + reel.stage.offsetHeight;
    if (sticky && bounds.left >= windowBounds.left && bounds.right <= windowBounds.right) return;
    const itemCenter = bounds.left - strip.getBoundingClientRect().left + bounds.width / 2;
    const destination = clamp(itemCenter - windowBounds.width / 2, 0, reel.width);
    const fraction = destination / Math.max(1, reel.width);
    window.scrollTo({top: scrollY + sectionBounds.top - topbar.offsetHeight + reel.distance * fraction, behavior:'instant'});
    requestPaint();
  });
});
setMotion(motionOn);

const dialog = document.querySelector('dialog');
const works = [...document.querySelectorAll('.index-grid img')];
const fullSize = new Map([...document.querySelectorAll('.hero-art, figure .art')].map(button => [Number(button.dataset.art), button.querySelector('img')]));
const enlarged = dialog.querySelector('img');
const caption = dialog.querySelector('.viewer-foot span');
let current = 0;
let trigger;

function showArtwork(index) {
  current = (index + works.length) % works.length;
  const image = works[current];
  enlarged.src = fullSize.get(current).src;
  enlarged.alt = image.alt;
  caption.textContent = image.dataset.label + ' · ' + (current + 1) + ' / ' + works.length;
}
document.querySelectorAll('[data-art]').forEach(button => button.addEventListener('click', () => {
  trigger = button;
  showArtwork(Number(button.dataset.art));
  dialog.showModal();
}));
dialog.querySelector('.close').addEventListener('click', () => dialog.close());
dialog.querySelector('.previous').addEventListener('click', () => showArtwork(current - 1));
dialog.querySelector('.next').addEventListener('click', () => showArtwork(current + 1));
dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
dialog.addEventListener('close', () => trigger?.focus({preventScroll:true}));
dialog.addEventListener('keydown', event => {
  if (event.key === 'ArrowLeft') showArtwork(current - 1);
  if (event.key === 'ArrowRight') showArtwork(current + 1);
});
