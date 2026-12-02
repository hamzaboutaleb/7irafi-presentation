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
const slidePicker = document.querySelector('#slide-picker');
const i18nPage = document.querySelector('.i18n-browser__page');
const i18nSlide = i18nPage.closest('.slide');
const teamSlide = document.querySelector('.team');
const teamMembers = teamSlide.querySelectorAll('.team__member');
// one spotlight + one grid step per member, then a last step that focuses on the Product Owner
const teamFocusStep = 1 + 2 * teamMembers.length;
teamSlide.dataset.revealCount = String(teamFocusStep + 1);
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

  // Steps after 4 keep the Arabic page.
  i18nPage.lang = ['en', 'en', 'fr', 'ar', 'ar'][Math.min(step, 4)];
  if (step === 3 && i18nPage.dir !== 'rtl' && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    // Let the audience see the Arabic labels before the layout changes direction.
    i18nLayoutTimer = setTimeout(() => { i18nPage.dir = 'rtl'; }, 240);
    return;
  }
  i18nPage.dir = step >= 3 ? 'rtl' : 'ltr';
}

function updateTeam(slide, step, animateReveal) {
  if (slide !== teamSlide) return;

  // the last step keeps the full grid and fades everyone but the Product Owner
  slide.toggleAttribute('data-team-focus', step === teamFocusStep);
  if (step === teamFocusStep) step -= 1;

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

function updatePreparationStory(slide, step) {
  if (!slide.hasAttribute('data-prep-slide')) return;

  for (const part of slide.querySelectorAll('[data-prep-step]')) {
    const first = Number(part.dataset.prepStep);
    const last = Number(part.dataset.prepUntil ?? Infinity);
    const visible = step >= first && step <= last;
    part.toggleAttribute('data-prep-visible', visible);
    part.setAttribute('aria-hidden', String(!visible));
  }
}

// slides 3-6: show each [data-show] part between its first and last step
function updateShownParts(slide, step) {
  for (const part of slide.querySelectorAll('[data-show]')) {
    const first = Number(part.dataset.show);
    const last = Number(part.dataset.showUntil ?? Infinity);
    part.toggleAttribute('data-show-visible', step >= first && step <= last);
  }
}

// slide 2: show one everyday problem per arrow press
function updateProblem(slide, step) {
  if (!slide.classList.contains('problem')) return;

  for (const part of slide.querySelectorAll('[data-problem-step], [data-problem-until]')) {
    const first = Number(part.dataset.problemStep ?? 0);
    const last = Number(part.dataset.problemUntil ?? Infinity);
    part.toggleAttribute('data-problem-visible', step >= first && step <= last);
  }
  // while the cards are still arriving, dim the ones already shown
  for (const need of slide.querySelectorAll('.problem__need')) {
    need.toggleAttribute('data-problem-past', step <= 3 && Number(need.dataset.problemStep) < step);
  }
}

function updateNavigation(animateReveal = false) {
  const slide = slides[currentSlide];
  const step = currentReveal(slide);
  slideNumber.textContent = `${currentSlide + 1} / ${slides.length}`;
  slidePicker.value = String(currentSlide);
  updatePreparationStory(slide, step);
  updateProblem(slide, step);
  updateTeamHandoff(slide, step);
  updateShownParts(slide, step);
  updateLanguageIllustration(slide, step);
  updateTeam(slide, step, animateReveal);
  updateTechnologyStack(slide, step, animateReveal);
  updateArchitecture(slide, step, animateReveal);
  const canReveal = step < lastReveal(slide);
  const canUndoReveal = step > 0;
  previous.disabled = currentSlide === 0 && !canUndoReveal;
  next.disabled = currentSlide === slides.length - 1 && !canReveal;
  previous.setAttribute('aria-label', canUndoReveal ? 'Previous reveal' : 'Previous slide');
  next.setAttribute('aria-label', canReveal ? 'Next reveal' : 'Next slide');

  if (document.activeElement === next && next.disabled) previous.focus();
  if (document.activeElement === previous && previous.disabled) next.focus();
}

function moveSlide(direction, skipReveals = false) {
  const outgoing = slides[currentSlide];
  const reveal = currentReveal(outgoing) + direction;
  if (!skipReveals && reveal >= 0 && reveal <= lastReveal(outgoing)) {
    outgoing.dataset.revealStep = String(reveal);
    updateNavigation(true);
    return;
  }

  // Up/Down skip the reveals, so the next slide opens at its first step
  showSlide(currentSlide + direction, direction > 0 || skipReveals ? 'first' : 'last');
}

const teamHandoff = document.querySelector('.team-handoff');
const teamDev = document.querySelector('.team-dev');
const teamManager = document.querySelector('.team-manager');
const ownershipSlide = document.querySelector('[aria-labelledby="ownership-title"]');
const teamAyman = document.querySelector('.team-ayman');
const migrationSlide = document.querySelector('.migration-slide');
const gatewaySlide = document.querySelector('.gateway-slide');
const technologyLead = technologySlide.querySelector('.technology__lead');

// Role labels that fly from a team card into the next slide when you press → on the focus step.
// slide 8 → 9 runs the other way: the PO title flies back down onto my card in the team grid.
const roleFlights = [
  { from: teamSlide, label: teamSlide.querySelector('.team__po'),
    to: document.querySelector('.po-role'), target: document.querySelector('.po-role__title'), arriving: 'po-arriving',
    ready: slide => slide.hasAttribute('data-team-focus') },
  { from: document.querySelector('.po-role'), label: document.querySelector('.po-role__title'),
    to: teamHandoff, target: teamHandoff.querySelector('.team__po-back'), arriving: 'po-returning',
    ready: () => true },
  { from: teamHandoff, label: teamHandoff.querySelector('.team__tl'),
    to: technologySlide, target: technologyLead, arriving: 'tl-arriving',
    ready: slide => slide.hasAttribute('data-team-focus') },
  { from: teamManager, label: teamManager.querySelector('.team__manager'),
    to: ownershipSlide, target: ownershipSlide.querySelector('.dev-tag'), arriving: 'dev-arriving',
    ready: slide => Boolean(slide.querySelector('[data-focus] .team__manager')) },
  { from: teamDev, label: teamDev.querySelector('.team__dev'),
    to: gatewaySlide, target: gatewaySlide.querySelector('.dev-tag'), arriving: 'dev-arriving',
    ready: slide => slide.hasAttribute('data-team-focus') },
  ...[['.team-hamza', '.team__hamza', '.chat-slide'],
      ['.team-yasser', '.team__yasser', '.analytics-slide'],
      ['.team-ismail', '.team__ismail', '.devops-role-slide']].map(([team, label, next]) => {
    const from = document.querySelector(team);
    const to = document.querySelector(next);
    return { from, label: from.querySelector(label), to, target: to.querySelector('.dev-tag'),
      arriving: 'dev-arriving', ready: slide => slide.hasAttribute('data-team-focus') };
  }),
  { from: teamAyman, label: teamAyman.querySelector('.team__ayman'),
    to: migrationSlide, target: migrationSlide.querySelector('.dev-tag'), arriving: 'dev-arriving',
    ready: slide => slide.hasAttribute('data-team-focus') },
];

// the handoff team slides: the full team, then everyone fades except one person
function updateTeamHandoff(slide, step) {
  if (slide.querySelector('.team__member[data-focus-step]')) {
    // the focus starts on whoever just presented, then moves to the next person
    slide.setAttribute('data-team-focus', '');
    for (const member of slide.querySelectorAll('[data-focus-step]')) {
      member.toggleAttribute('data-focus', Number(member.dataset.focusStep) === step);
    }
    return;
  }
  if (slide === teamHandoff) slide.toggleAttribute('data-team-focus', step === 1);
}

// move the target so it starts exactly on the label, then let it glide to its own place
function flyRoleLabel(flight, from) {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const { label, target, to: slide, arriving } = flight;
  const to = target.getBoundingClientRect();
  const zoom = to.width / target.offsetWidth;
  const scale = from.height / to.height;
  const x = (from.left - to.left) / zoom;
  const y = (from.top - to.top) / zoom;

  slide.classList.add(arriving);
  target.style.transition = 'none';
  target.style.transformOrigin = '0 0';
  target.style.transform = `translate(${x}px, ${y}px) scale(${scale})`;
  target.getBoundingClientRect();
  target.style.transition = 'transform 800ms cubic-bezier(.77, 0, .175, 1)';
  target.style.transform = '';
  setTimeout(() => {
    slide.classList.remove(arriving);
    target.style.transition = '';
    target.style.transformOrigin = '';
  }, 800);
}

// switch to another slide, starting at its first or last step
function showSlide(destination, startAt) {
  const outgoing = slides[currentSlide];
  if (destination < 0 || destination >= slides.length || destination === currentSlide) return;

  // measure the role label before the team slide hides
  const flight = roleFlights.find(f =>
    f.from === outgoing && f.to === slides[destination] && f.ready(outgoing));
  const flightStart = flight?.label.getBoundingClientRect();

  if (outgoing.contains(document.activeElement)) {
    (destination === slides.length - 1 ? previous : next).focus();
  }
  outgoing.classList.remove('active');
  outgoing.inert = true;
  outgoing.setAttribute('aria-hidden', 'true');
  currentSlide = destination;
  const incoming = slides[currentSlide];
  if (lastReveal(incoming) > 0) {
    incoming.dataset.revealStep = String(startAt === 'first' ? 0 : lastReveal(incoming));
  }
  incoming.classList.add('active');
  incoming.inert = false;
  incoming.removeAttribute('aria-hidden');
  updateNavigation();
  if (flight) flyRoleLabel(flight, flightStart);
}

// fill the slide picker with "number · title" for every slide
slides.forEach((slide, index) => {
  const heading = slide.querySelector('h1, h2')?.cloneNode(true);
  // line breaks and the logo would otherwise glue words or vanish
  heading?.querySelectorAll('br').forEach(br => br.replaceWith(' '));
  heading?.querySelectorAll('img[alt]').forEach(img => img.replaceWith(img.alt));
  const title = heading ? heading.textContent.replace(/\s+/g, ' ').trim() : '';
  slidePicker.add(new Option(`${index + 1} / ${slides.length}${title ? ` · ${title}` : ''}`, String(index)));
});

// jump to the picked slide, then give the arrows back to the deck
slidePicker.addEventListener('change', () => {
  showSlide(Number(slidePicker.value), 'first');
  slidePicker.blur();
});

previous.addEventListener('click', () => moveSlide(-1));
next.addEventListener('click', () => moveSlide(1));

document.addEventListener('keydown', event => {
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  // a focused slide picker would also react to the arrows: give them back to the deck
  if (document.activeElement === slidePicker) slidePicker.blur();

  const vertical = event.key === 'ArrowUp' || event.key === 'ArrowDown';
  const horizontal = event.key === 'ArrowLeft' || event.key === 'ArrowRight';
  if (!vertical && !horizontal) return;

  event.preventDefault();
  const direction = event.key === 'ArrowUp' || event.key === 'ArrowLeft' ? -1 : 1;
  moveSlide(direction, vertical);
});

updateNavigation();
