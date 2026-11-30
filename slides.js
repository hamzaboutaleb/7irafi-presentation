document.addEventListener('keydown', async event => {
  if (event.key.toLowerCase() !== 'f' || event.repeat ||
      event.altKey || event.ctrlKey || event.metaKey || event.shiftKey ||
      !document.fullscreenEnabled) return;

  try {
    if (document.fullscreenElement) {
      await document.exitFullscreen();
    } else {
      await document.documentElement.requestFullscreen();
    }
  } catch (error) {
    console.warn('The browser could not switch fullscreen mode.', error);
  }
});

const stage = document.querySelector('.deck-stage');
const viewport = document.querySelector('.deck-viewport');

function fitStage() {
  const width = viewport.clientWidth;
  const height = viewport.clientHeight;
  const scale = Math.min(width / 1920, height / 1080);
  const x = (width - 1920 * scale) / 2;
  const y = (height - 1080 * scale) / 2;
  stage.style.transform = `translate(${x}px, ${y}px) scale(${scale})`;
}

window.addEventListener('resize', fitStage);
fitStage();

const slides = [...document.querySelectorAll('.slide')];
const previous = document.querySelector('#previous-slide');
const next = document.querySelector('#next-slide');
const slideNumber = document.querySelector('#slide-number');
const i18nPage = document.querySelector('.i18n-browser__page');
const i18nSlide = i18nPage.closest('.slide');
const teamSlide = document.querySelector('.team');
const teamMembers = teamSlide.querySelectorAll('.team__member');
teamSlide.dataset.revealCount = String(1 + 2 * teamMembers.length);
const technologySlide = document.querySelector('.technology');
const technologyChapters = [...technologySlide.querySelectorAll('.technology__chapter')].map(chapter => ({
  chapter,
  features: [...chapter.querySelectorAll('.technology__features li')],
}));
const technologySteps = [
  { chapterIndex: -1, state: 'intro', featureCount: 0 },
  ...technologyChapters.flatMap(({ features }, chapterIndex) => [
    { chapterIndex, state: 'logo', featureCount: 0 },
    ...features.map((_, index) => ({ chapterIndex, state: 'features', featureCount: index + 1 })),
    { chapterIndex, state: 'tile', featureCount: 0 },
  ]),
];
technologySlide.dataset.revealCount = String(technologySteps.length);
const architectureSlide = document.querySelector('.architecture');
const architectureParts = [...architectureSlide.querySelectorAll('[data-architecture-reveal]')].map(element => ({
  element,
  firstStep: Number(element.dataset.architectureReveal),
  lastStep: Number(element.dataset.architectureUntil ?? Infinity),
}));
architectureSlide.dataset.revealCount = String(1 + Math.max(...architectureParts.map(part => part.firstStep)));
const jwtSlide = document.querySelector('.jwt-slide');
const jwtParts = [...jwtSlide.querySelectorAll('[data-jwt-step]')];
jwtSlide.dataset.revealCount = String(1 + Math.max(...jwtParts.map(part => Number(part.dataset.jwtStep))));
let i18nLayoutTimer;
let currentSlide = 0;

function currentReveal(slide) {
  return Number(slide.dataset.revealStep ?? 0);
}

function lastReveal(slide) {
  return Number(slide.dataset.revealCount ?? 1) - 1;
}

function updateLanguageIllustration(slide, step) {
  clearTimeout(i18nLayoutTimer);
  if (slide !== i18nSlide) return;

  i18nPage.lang = ['en', 'en', 'fr', 'ar', 'ar'][step];
  if (step === 3 && i18nPage.dir !== 'rtl' && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    // Let the audience see the Arabic labels before the layout changes direction.
    i18nLayoutTimer = setTimeout(() => { i18nPage.dir = 'rtl'; }, 240);
    return;
  }
  i18nPage.dir = step >= 3 ? 'rtl' : 'ltr';
}

function updateTeam(slide, step, animateReveal) {
  if (slide !== teamSlide) return;

  const memberIndex = Math.floor((step - 1) / 2);
  const showGrid = step > 0 && step % 2 === 0;
  const mode = showGrid ? 'grid' : 'spotlight';
  slide.dataset.teamMode = step === 0 ? 'intro' : mode;
  slide.toggleAttribute('data-team-motion', animateReveal);

  teamMembers.forEach((member, index) => {
    let state = index < memberIndex ? 'saved' : 'upcoming';
    if (showGrid && index <= memberIndex) state = 'tile';
    else if (index === memberIndex) state = 'spotlight';

    member.toggleAttribute('data-team-landing', member.dataset.teamState === 'spotlight' && state === 'tile');
    member.dataset.teamState = state;
  });
}

function updateTechnologyStack(slide, step, animateReveal) {
  if (slide !== technologySlide) return;

  const { chapterIndex, state, featureCount } = technologySteps[step];
  const showGrid = state === 'tile';
  slide.dataset.stackMode = showGrid ? 'grid' : state;
  slide.toggleAttribute('data-stack-motion', animateReveal);

  technologyChapters.forEach(({ chapter, features }, index) => {
    let chapterState = index < chapterIndex ? 'saved' : 'upcoming';
    if (showGrid && index <= chapterIndex) chapterState = 'tile';
    else if (index === chapterIndex) chapterState = state;

    chapter.toggleAttribute('data-stack-landing', chapter.dataset.stackState === 'features' && chapterState === 'tile');
    chapter.dataset.stackState = chapterState;
    features.forEach((feature, featureIndex) => {
      feature.toggleAttribute('data-revealed', chapterState === 'features' && featureIndex < featureCount);
    });
  });
}

function updateArchitecture(slide, step, animateReveal) {
  if (slide !== architectureSlide) return;

  slide.toggleAttribute('data-architecture-motion', animateReveal);
  for (const { element, firstStep, lastStep } of architectureParts) {
    element.toggleAttribute('data-architecture-visible', step >= firstStep && step <= lastStep);
  }
}

function updateJwt(slide, step) {
  if (slide !== jwtSlide) return;

  for (const part of jwtParts) {
    const first = Number(part.dataset.jwtStep);
    // A card also hides when its whole state (why / what / refresh) is gone.
    const last = Number(part.closest('[data-jwt-until]').dataset.jwtUntil);
    part.toggleAttribute('data-jwt-visible', step >= first && step <= last);
  }
}

function updateNavigation(animateReveal = false) {
  const slide = slides[currentSlide];
  const step = currentReveal(slide);
  updateLanguageIllustration(slide, step);
  updateTeam(slide, step, animateReveal);
  updateTechnologyStack(slide, step, animateReveal);
  updateArchitecture(slide, step, animateReveal);
  updateJwt(slide, step);
  const canReveal = step < lastReveal(slide);
  const canUndoReveal = step > 0;
  previous.disabled = currentSlide === 0 && !canUndoReveal;
  next.disabled = currentSlide === slides.length - 1 && !canReveal;
  previous.setAttribute('aria-label', canUndoReveal ? 'Previous reveal' : 'Previous slide');
  next.setAttribute('aria-label', canReveal ? 'Next reveal' : 'Next slide');

  if (document.activeElement === next && next.disabled) previous.focus();
  if (document.activeElement === previous && previous.disabled) next.focus();
}

function moveSlide(direction) {
  const outgoing = slides[currentSlide];
  const reveal = currentReveal(outgoing) + direction;
  if (reveal >= 0 && reveal <= lastReveal(outgoing)) {
    outgoing.dataset.revealStep = String(reveal);
    updateNavigation(true);
    return;
  }

  const destination = currentSlide + direction;
  if (destination < 0 || destination >= slides.length) return;

  if (outgoing.contains(document.activeElement)) {
    (destination === slides.length - 1 ? previous : next).focus();
  }
  outgoing.classList.remove('active');
  outgoing.inert = true;
  outgoing.setAttribute('aria-hidden', 'true');
  currentSlide = destination;
  const incoming = slides[currentSlide];
  if (lastReveal(incoming) > 0) {
    incoming.dataset.revealStep = String(direction > 0 ? 0 : lastReveal(incoming));
  }
  incoming.classList.add('active');
  incoming.inert = false;
  incoming.removeAttribute('aria-hidden');
  slideNumber.textContent = `${currentSlide + 1} / ${slides.length}`;
  updateNavigation();
}

previous.addEventListener('click', () => moveSlide(-1));
next.addEventListener('click', () => moveSlide(1));

document.addEventListener('keydown', event => {
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;

  if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
    event.preventDefault();
    moveSlide(event.key === 'ArrowRight' ? 1 : -1);
  }
});
