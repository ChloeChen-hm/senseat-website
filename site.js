const root = document.documentElement;
const nav = document.querySelector('nav');
const header = document.querySelector('header');
const chapters = [...document.querySelectorAll('main > section')];
const links = chapters.map(section => header.querySelector(`:is(nav, .utilities) a[href="#${section.id}"]`));
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const settings = document.querySelector('#settings');

function applyPreferences() {
  for (const input of settings.querySelectorAll('input')) {
    root.classList.toggle(input.id, input.checked);
  }
  root.classList.toggle('reduce', reducedMotion.matches || settings.querySelector('#reduce').checked);
}

for (const input of settings.querySelectorAll('input')) {
  try { input.checked = localStorage.getItem('senseat-' + input.id) === 'true'; } catch {}
  input.addEventListener('change', () => {
    applyPreferences();
    try { localStorage.setItem('senseat-' + input.id, input.checked); } catch {}
  });
}
function syncMotion() {
  const input = settings.querySelector('#reduce');
  input.disabled = reducedMotion.matches;
  if (input.disabled) input.checked = true;
  else {
    try { input.checked = localStorage.getItem('senseat-reduce') === 'true'; } catch {}
  }
  applyPreferences();
}
syncMotion();
if (reducedMotion.addEventListener) reducedMotion.addEventListener('change', syncMotion);
else reducedMotion.addListener(syncMotion);
document.addEventListener('keydown', () => root.classList.add('keyboard'));
// Existing bookmarks and links to test results can land inside closed technical notes.
function revealDestination() {
  const target = document.getElementById(location.hash.slice(1));
  const fold = target?.closest('details.fold');
  if (fold && !fold.open) {
    fold.open = true;
    target.scrollIntoView({ behavior: 'instant' });
  }
}
revealDestination();
window.addEventListener('hashchange', revealDestination);

document.addEventListener('pointerdown', () => {
  root.classList.remove('keyboard');
  root.classList.add('pointer');
});

// Keep each disclosure in the normal tab order and dismiss it on focus exit.
for (const trigger of document.querySelectorAll('[aria-controls][aria-expanded]')) {
  const panel = document.getElementById(trigger.getAttribute('aria-controls'));
  const inside = node => panel.contains(node) || trigger.contains(node);
  function setOpen(open) {
    trigger.setAttribute('aria-expanded', String(open));
    if (panel === nav) nav.classList.toggle('open', open);
    else panel.hidden = !open;
  }
  trigger.addEventListener('click', () => setOpen(trigger.getAttribute('aria-expanded') !== 'true'));
  document.addEventListener('click', event => {
    if (!inside(event.target) || event.target.closest('nav a')) setOpen(false);
  });
  document.addEventListener('focusin', event => {
    if (!inside(event.target)) setOpen(false);
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && trigger.getAttribute('aria-expanded') === 'true') {
      setOpen(false);
      trigger.focus();
    }
  });
}

// Keep the active highlight aligned through font swaps and zoom changes.
const selection = nav.querySelector('.selection');
let current = -1;
function highlight(link) {
  selection.hidden = !nav.contains(link);
  if (selection.hidden || !nav.offsetWidth || !selection.getClientRects().length) return;
  const before = selection.getBoundingClientRect();
  selection.style.width = link.offsetWidth + 'px';
  selection.style.transform = 'translateX(' + link.offsetLeft + 'px)';
  if (!selection.getAnimations || !selection.animate || !before.width || root.matches('.reduce,.keyboard')) return;
  const left = nav.getBoundingClientRect().left;
  selection.getAnimations().forEach(animation => animation.cancel());
  selection.animate([
    { transform: 'translateX(' + (before.left - left) + 'px) scaleX(' + before.width / link.offsetWidth + ')' },
    { transform: selection.style.transform }
  ], { duration: 210, easing: 'cubic-bezier(.23,1,.32,1)' });
}
if (window.ResizeObserver) new ResizeObserver(() => highlight(links[current])).observe(nav);

function updateSection() {
  const marker = header.offsetHeight + innerHeight * .22;
  const atEnd = scrollY + innerHeight >= root.scrollHeight - 2;
  let active = chapters.length - 1;
  while (!atEnd && active > 0 && chapters[active].getBoundingClientRect().top > marker) active--;
  if (current === active) return;
  links[current]?.removeAttribute('aria-current');
  if (!links[active]) return;
  links[active].setAttribute('aria-current', 'location');
  current = active;
  highlight(links[current]);
}
window.addEventListener('scroll', updateSection, { passive: true });
if (window.ResizeObserver) new ResizeObserver(updateSection).observe(document.body);
window.addEventListener('resize', updateSection);
updateSection();

// One entrance per object. Text and controls remain available throughout.
const easeOut = getComputedStyle(root).getPropertyValue('--ease').trim() || 'ease-out';
const canMove = () => !document.hidden && !!root.animate && !root.matches('.keyboard,.reduce');
function reveal(element, from, duration, delay = 0) {
  if (!canMove()) return;
  const end = { opacity: 1 };
  if (from.transform) end.transform = 'none';
  if (from.clipPath) end.clipPath = 'inset(0 0 0 0)';
  try {
    element.animate([{ opacity: 0, ...from }, end],
      { duration, delay, easing: easeOut, fill: 'backwards' });
  } catch { /* Optional entrance effects must never block the model controls. */ }
}
const points = [...document.querySelectorAll('.pin')];
const signals = new Set();
function stopSignals() {
  for (const item of signals) item.cancel();
  signals.clear();
}
function signal(pin, type, x, y, delay) {
  const dot = document.createElement('i');
  dot.className = 'signal ' + type;
  dot.setAttribute('aria-hidden','true');
  dot.style.left = x + '%';
  dot.style.top = y + '%';
  pin.prepend(dot);
  const animation = dot.animate([
    { transform: 'scale(.95)', opacity: 0 },
    { transform: 'scale(1)', opacity: 1, offset: .2 },
    { transform: 'scale(2.3)', opacity: 0 }
  ], {duration: 600, delay, easing: easeOut});
  signals.add(animation);
  animation.onfinish = animation.oncancel = () => {
    dot.remove();
    signals.delete(animation);
  };
}
function ring(pin) {
  stopSignals();
  if (!pin || !canMove()) return;
  if (pin.matches('.speaker')) {
    for (const delay of [0,120,200]) signal(pin,'sound',58,46,delay);
  } else if (pin.matches('.motors-pin')) {
    for (const delay of [0,120]) {
      signal(pin,'motor',47,79,delay);
      signal(pin,'motor',77,63,delay);
    }
  } else {
    const {style} = pin;
    signal(pin,'touch',parseFloat(style.getPropertyValue('--px')),parseFloat(style.getPropertyValue('--py')),0);
  }
}
function clearFocusPoint() {
  stopSignals();
  const active = document.querySelector('.pin [aria-expanded=true]');
  if (active) {
    active.setAttribute('aria-expanded', 'false');
    document.getElementById(active.getAttribute('aria-controls')).hidden = true;
  }
}
for (const pin of points) {
  const tag = pin.querySelector('.tag');
  if (!tag.hasAttribute('aria-expanded')) continue;
  tag.addEventListener('click', () => ring(tag.getAttribute('aria-expanded') === 'true' ? pin : null));
}

if (!location.hash || location.hash === '#home') {
  reveal(document.querySelector('h1'), { transform: 'translateY(12px)' }, 600);
  reveal(document.querySelector('#model img'), { transform: 'scale(.95)' }, 500, 80);
  reveal(document.querySelector('.lead'), { transform: 'translateY(8px)' }, 500, 80);
  reveal(document.querySelector('.actions'), { transform: 'translateY(6px)' }, 500, 140);
}

// Run each illustration once. Static headings, names and prices stay readable throughout.
if (window.IntersectionObserver) {
  const illustrations = new IntersectionObserver((entries, observer) => {
    let order = 0;
    for (const {target, isIntersecting} of entries) {
      if (!isIntersecting) continue;
      observer.unobserve(target);
      if (!canMove()) continue;
      if (target.matches('.countertop')) {
        reveal(target, { transform: 'translateY(8px)' }, 500);
      } else if (target.matches('.story-art')) {
        reveal(target.querySelector('.drawing'), { transform: 'translateY(8px)' }, 500);
        reveal(target.querySelector('.test-print'), { transform: 'translateY(8px) rotate(4deg)' }, 500, 130);
      } else if (target.matches('.role-icon')) {
        reveal(target, { clipPath: 'inset(100% 0 0 0)' }, 500, [0,80,130][order++]);
      } else if (target.matches('.steps')) {
        target.classList.add('in-view');
        [...target.children].forEach((step, i) =>
          reveal(step, { transform: 'translateY(8px)' }, 500, [0,80,130][i]));
      }
    }
  }, { threshold: .12 });
  document.querySelectorAll('.countertop,.steps,.story-art,.role-icon')
    .forEach(element => illustrations.observe(element));

  const photosInView = new IntersectionObserver((entries, observer) => {
    let order = 0;
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      observer.unobserve(entry.target);
      const delay = entry.target.closest('.journey') ? Math.min(order++ * 70, 140) : 0;
      reveal(entry.target, { transform: 'translateY(8px)' }, 500, delay);
    }
  }, { threshold: .12 });
  document.querySelectorAll('.trial-photos figure,.concept figure,.journey li,.hardware .model-stage').forEach(el => photosInView.observe(el));
}

// LED centers in the 1000px spin frames, followed by a foreshortening factor.
// Frames 6–23 show the back of the camera, which hides both lights.
const ledPositions = {
  0: [358,333,643,182,.83], 1: [398,327,634,172,.73],
  2: [439,318,619,164,.60], 3: [481,306,598,158,.46],
  4: [520,292,573,155,.31], 5: [556,276,545,154,.15],
  24: [291,220,325,335,.10], 25: [266,234,364,332,.26],
  26: [245,249,404,325,.41], 27: [229,265,445,316,.56],
  28: [218,280,487,304,.69], 29: [213,293,526,289,.80],
  30: [214,306,560,273,.89], 31: [223,317,590,257,.96],
  32: [237,326,614,241,1], 33: [260,331,631,223,1],
  34: [287,335,642,209,.98], 35: [321,335,646,194,.92]
};
function placeLights(model, frame) {
  const coords = ledPositions[frame];
  model.classList.toggle('leds-visible', !!coords);
  if (!coords) return;
  const [x1, y1, x2, y2, width] = coords;
  model.style.setProperty('--x1', x1 / 10 + '%');
  model.style.setProperty('--y1', y1 / 10 + '%');
  model.style.setProperty('--x2', x2 / 10 + '%');
  model.style.setProperty('--y2', y2 / 10 + '%');
  model.style.setProperty('--led-width', width);
}
const lightControls = document.querySelectorAll('.led-hit, .lights .tag');
function toggleLights() {
  clearFocusPoint();
  const on = root.classList.toggle('lights-on');
  document.querySelector('.led-action').textContent = on ? 'off' : 'on';
  for (const control of lightControls) control.setAttribute('aria-pressed', String(on));
  for (const slider of document.querySelectorAll('.turntable')) updateAngle(slider);
}
function updateAngle(model) {
  const state = root.classList.contains('lights-on') ? 'on' : 'off';
  model.setAttribute('aria-valuetext', model.getAttribute('aria-valuenow') + ' degrees, LEDs ' + state);
}
document.querySelector('.lights .tag').addEventListener('click', toggleLights);

// Both models share image files, while each keeps its own drag and rotation state.
const frameCount = 36;
const wrap = (value, length) => (value % length + length) % length;
let frames;
function preload() {
  if (frames) return;
  frames = Array.from({ length: frameCount }, (_, i) => {
    const image = new Image();
    image.fetchPriority = 'low';
    image.onerror = () => {
      image.onerror = null;
      image.src += '?retry=1';
    };
    image.src = 'images/spin-' + String(i).padStart(2, '0') + '.webp';
    return image;
  });
}

function setupTurntable(stage) {
  const model = stage.querySelector('.turntable');
  const surface = stage.querySelector('.model-stage');
  const annotations = stage.querySelector('.annotations');
  const ticks = stage.querySelector('.ruler i');
  const resetView = stage.querySelector('.reset');
  const dragHint = stage.querySelector('.drag-hint');
  let position = 0;
  let drag = null;
  let flight = 0;
  let moved = false;
  placeLights(surface, 0);
  for (const led of surface.querySelectorAll('.led-hit')) {
    led.addEventListener('click', event => {
      // Keyboard activation has no pointer movement. A drag starting on a lamp still rotates.
      if (!event.detail || !moved) toggleLights();
    });
  }

  const picture = model.querySelector('img');
  let pending = null;
  function rotate(value) {
    preload();
    const previous = Math.round(position);
    position = value;
    ticks.style.transform = 'translateX(' + (position * 8 % 16) + 'px)';
    if (Math.round(position) === previous) return;
    const frame = wrap(Math.round(position), frameCount);
    // Keep the image and its LED targets together while the network catches up.
    if (pending) pending.removeEventListener('load', displayFrame);
    pending = frames[frame];
    if (pending.naturalWidth) displayFrame();
    else pending.addEventListener('load', displayFrame, { once: true });
  }
  function displayFrame() {
    const frame = wrap(Math.round(position), frameCount);
    picture.src = frames[frame].src;
    pending = null;
    if (annotations) {
      annotations.hidden = frame !== 0;
      if (frame) clearFocusPoint();
    }
    dragHint.hidden = frame !== 0;
    resetView.hidden = frame === 0;
    placeLights(surface, frame);
    model.setAttribute('aria-valuenow', frame * 10);
    updateAngle(model);
  }
  function stopTurn() {
    cancelAnimationFrame(flight);
    flight = 0;
  }
  // Analytic spring. Velocity is in frames/second, response is 0.4 s.
  // The zero-bounce and momentum cases use critical and 0.8 damping respectively.
  function settle(target, velocity = 0) {
    stopTurn();
    if (!canMove()) return rotate(target);
    const offset = position - target;
    const frequency = 2 * Math.PI / .4;
    const decay = (velocity ? .8 : 1) * frequency;
    const omega = Math.sqrt(frequency ** 2 - decay ** 2);
    const start = performance.now();
    function step(time) {
      const t = Math.max(0, time - start) / 1000;
      const sine = omega ? Math.sin(omega * t) / omega : t;
      const displacement = Math.exp(-decay * t) *
        (offset * Math.cos(omega * t) + (velocity + decay * offset) * sine);
      if (t >= .6 || !canMove()) {
        rotate(target);
        flight = 0;
        return;
      }
      rotate(target + displacement);
      flight = requestAnimationFrame(step);
    }
    flight = requestAnimationFrame(step);
  }
  resetView.addEventListener('click', () => {
    settle(Math.round(position / frameCount) * frameCount);
    model.focus({ preventScroll: true });
  });
  model.addEventListener('pointerenter', preload);
  model.addEventListener('focus', preload);
  surface.addEventListener('pointerdown', event => {
    if (surface.closest('.magnified')) {
      moved = false;
      return;
    }
    if (!event.target.closest('.turntable, .led-hit')) return;
    if (drag || !event.isPrimary || ![0,2].includes(event.button)) return;
    preload();
    stopTurn();
    moved = false;
    drag = { x: event.clientX, y: event.clientY, id: event.pointerId, position,
      width: model.clientWidth, tracking: false, samples: [event] };
    event.target.closest('.turntable, .led-hit').setPointerCapture(event.pointerId);
  });
  model.addEventListener('contextmenu', event => event.preventDefault());
  surface.addEventListener('pointermove', event => {
    if (drag?.id !== event.pointerId) return;
    const dx = event.clientX - drag.x;
    if (Math.hypot(dx, event.clientY - drag.y) >= 10) moved = true;
    if (!drag.tracking) {
      if (Math.abs(dx) < 10 || Math.abs(dx) < Math.abs(event.clientY - drag.y)) return;
      drag.tracking = true;
    }
    drag.samples.push(event);
    drag.samples = drag.samples.filter(item => event.timeStamp - item.timeStamp <= 100);
    rotate(drag.position + dx / drag.width * frameCount);
  });
  function release(event) {
    if (drag?.id !== event.pointerId) return;
    const { samples, tracking, width } = drag;
    drag = null;
    let velocity = 0;
    const first = samples[0], last = samples[samples.length - 1];
    if (event.type === 'pointerup' && tracking && canMove() && event.timeStamp - last.timeStamp < 80) {
      const ms = event.timeStamp - first.timeStamp;
      if (ms > 0) velocity = (last.clientX - first.clientX) / width * frameCount * 1000 / ms;
    }
    const projected = velocity / 1000 * .99 / (1 - .99);
    settle(Math.round(position + projected), velocity);
  }
  for (const name of ['pointerup','pointercancel','lostpointercapture']) surface.addEventListener(name, release);
  model.addEventListener('keydown', event => {
    if (event.key === ' ' || event.key === 'Enter') {
      event.preventDefault();
      if (!event.repeat) toggleLights();
      return;
    }
    const current = Math.round(position);
    const keys = { ArrowLeft: current - 1, ArrowRight: current + 1, ArrowDown: current - 1,
      ArrowUp: current + 1, Home: 0, End: frameCount - 1 };
    if (Object.prototype.hasOwnProperty.call(keys, event.key)) {
      event.preventDefault();
      stopTurn();
      rotate(keys[event.key]);
    }
  });
  stage.querySelector('.rotation .prev').addEventListener('click', () => settle(Math.round(position) - 3));
  stage.querySelector('.rotation .next').addEventListener('click', () => settle(Math.round(position) + 3));
}
document.querySelectorAll('.showcase').forEach(setupTurntable);
if (!navigator.connection?.saveData) window.addEventListener('load', preload, { once: true });

const cues = [
  [true, false, 'The left motor pulses more strongly. Move your hand to the left.'],
  [false, false, 'Both motors pulse lightly. Keep moving straight ahead.'],
  [false, true, 'The right motor pulses more strongly. Move your hand to the right.'],
  [true, true, 'Both motors pulse strongly. A spoken hazard alert interrupts the search.']
];
const choices = document.querySelectorAll('.choices button');
for (const motor of document.querySelectorAll('.motors i')) {
  motor.append(document.createElement('b'), document.createElement('b'));
}
function showMotors(panel, index) {
  panel.querySelectorAll('.motors i').forEach((motor, side) => {
    const strong = cues[index]?.[side] ?? false;
    motor.classList.toggle('strong', strong);
    [...motor.children].forEach((ring, i) => {
      ring.getAnimations().forEach(animation => animation.cancel());
      if (!canMove() || index < 0) return;
      ring.animate([
        { transform: 'scale(.95)', opacity: strong ? 1 : .55 },
        { transform: strong ? 'scale(1.8)' : 'scale(1.25)', opacity: 0 }
      ], { duration: 500, delay: i * 120, easing: easeOut });
    });
  });
}
// The paper defines complementary drive curves. This example uses gamma = 2.
const motorDemo = document.querySelector('#feedback-demo');
const targetX = document.querySelector('#target-x');
const drives = motorDemo.querySelectorAll('.drive');
const presetCenters = [160, 320, 480];
let hazardOverride = false;
function updateDrive() {
  const x = targetX.valueAsNumber;
  const u = x / Number(targetX.max);
  const direction = hazardOverride ? 3 : u === .5 ? 1 : u < .5 ? 0 : 2;
  const values = [(1 - u) ** 2, u ** 2];
  choices.forEach((button, index) => {
    button.setAttribute('aria-pressed', String(index === direction));
  });
  showMotors(motorDemo, direction);
  drives.forEach((drive, side) => {
    const level = values[side];
    drive.textContent = hazardOverride ? 'Burst' : Number((level * 100).toFixed(2)) + '%';
    drive.parentElement.style.setProperty('--drive', hazardOverride ? 1 : level);
  });
  document.querySelector('#position-value').textContent = x + ' px · u = ' + Number(u.toFixed(4));
  const reading = hazardOverride ? 'Hazard override, both motors pulse strongly'
    : 'Left motor ' + drives[0].textContent + ', right motor ' + drives[1].textContent;
  targetX.setAttribute('aria-valuetext', x + ' pixels. ' + reading);
  const feedback = document.querySelector('#feedback');
  const message = hazardOverride ? 'Both motors pulse strongly at any position. Select Hazard again to resume guidance.' : cues[direction][2];
  if (feedback.textContent !== message) feedback.textContent = message;
}
choices.forEach((button, index) => {
  button.addEventListener('click', () => {
    hazardOverride = index === 3 && !hazardOverride;
    if (index < 3) targetX.value = presetCenters[index];
    updateDrive();
  });
});
targetX.addEventListener('input', updateDrive);
updateDrive();

const film = document.querySelector('#film');
const video = film.querySelector('video');

// Use the project's timed narration as optional subtitles, including when opened from disk.
if (window.VTTCue && video.addTextTrack) {
  const subtitles = video.addTextTrack('subtitles', 'Hardware notes', 'en');
  const narration = [
    [0.52, 4.35, "We chose a spring band to concentrate the device at the wrist"],
    [4.35, 7.86, "and leave the palm and fingers uncovered."],
    [8.0, 11.67, "The hinged camera stands at approximately 90 degrees during operation"],
    [11.67, 14.8, "and folds flat for storage."],
    [15.0, 18.35, "Two LED fill lights beside the lens switch on automatically"],
    [18.35, 23.26, "in dim conditions to improve the visibility of printed text."],
    [23.5, 27.88, "The two capacitive controls sit under round and square recesses,"],
    [27.88, 30.87, "so users can tell them apart by touch."],
    [30.87, 34.74, "A brief audio or vibration cue confirms activation."],
    [35.0, 38.9, "We chose a compact microphone to capture commands"],
    [38.9, 42.78, "while limiting the size and weight of the enclosure."],
    [43.0, 46.25, "The speaker delivers summaries, confirmations, and alerts"],
    [46.25, 48.82, "directly from the device."],
    [49.0, 53.34, "We placed one vibration motor on each side of the wrist"],
    [53.34, 58.81, "so direction can be conveyed through the relative strength of the two motors."],
    [59.0, 62.0, "Inside the enclosure, an Orange Pi board"],
    [62.0, 66.56, "with a neural processing unit accelerates object detection on the wearable."],
    [66.56, 71.69, "This keeps the core recognition and feedback functions available offline."]
  ];
  for (const cue of narration) subtitles.addCue(new VTTCue(...cue));
  subtitles.mode = 'disabled';
}

for (const button of document.querySelectorAll('[data-film]')) {
  button.addEventListener('click', () => {
    stopVoice();
    film.showModal();
    video.currentTime = Number(button.dataset.film);
    video.play().catch(() => video.focus());
  });
}
film.addEventListener('close', () => video.pause());

for (const dialog of document.querySelectorAll('dialog')) {
  dialog.querySelector('.close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right ||
        event.clientY < rect.top || event.clientY > rect.bottom) dialog.close();
  });
}

// A single player keeps the examples, challenge and film from speaking over each other.
const clips = {
  request: ['01-Find-me-a-spoon', 'Cook', 'Find me a spoon.'],
  guide: ['02-Guide-started', 'SENSEAT', 'Guide started. Please find the spoon.'],
  found: ['03-Spoon-in-front', 'SENSEAT', 'The spoon is right in front of you.'],
  knife: ['04-Knife-warning', 'SENSEAT', 'Warning. Knife detected.'],
  scissors: ['04-Scissor-warning', 'SENSEAT', 'Warning. Scissor detected.']
};
const player = new Audio();
let voiceButton;
let playback = 0;
function stopVoice() {
  playback++;
  player.onended = null;
  player.pause();
  if (voiceButton) {
    voiceButton.querySelector('use').setAttribute('href', '#sound');
    voiceButton.removeAttribute('aria-label');
    voiceButton.classList.remove('playing');
    voiceButton.closest('.task').querySelector('.speaking')?.classList.remove('speaking');
    voiceButton = null;
  }
}
function playVoice(name, button) {
  const replay = button && button === voiceButton;
  stopVoice();
  if (replay) return;
  const token = playback;
  const queue = name === 'search' ? ['request', 'guide', 'found'] : [name];
  const transcript = button?.closest('.task').querySelector('.transcript');
  if (button) {
    voiceButton = button;
    button.querySelector('use').setAttribute('href', '#stop');
    button.setAttribute('aria-label', 'Stop ' + button.textContent.replace(/^Hear /, ''));
    button.classList.add('playing');
    transcript.replaceChildren(...queue.map(key => {
      const [,speaker,words] = clips[key];
      const line = document.createElement('div');
      const who = document.createElement('strong');
      who.textContent = speaker;
      line.append(who, ' “' + words + '”');
      return line;
    }));
  }
  let index = 0;
  function next() {
    if (token !== playback) return;
    if (index === queue.length) return stopVoice();
    const [file] = clips[queue[index]];
    if (transcript) {
      transcript.querySelector('.speaking')?.classList.remove('speaking');
      transcript.children[index].classList.add('speaking');
    }
    index++;
    player.src = 'audio/' + file + '.mp3';
    player.onended = next;
    player.play().catch(() => {
      if (token !== playback) return;
      if (transcript) transcript.append(' Audio unavailable.');
      stopVoice();
    });
  }
  next();
}
for (const button of document.querySelectorAll('[data-voice]')) {
  button.addEventListener('click', () => playVoice(button.dataset.voice, button));
}

// The same tray handles pointer drops, taps and keyboard activation.
function setupKitchen(panel) {
  const counter = panel.querySelector('.countertop');
  const items = [...counter.querySelectorAll('[data-item]')];
  const tray = counter.querySelector('.tray');
  const light = panel.querySelector('.kitchen-light');
  const guide = panel.querySelector('.kitchen-guide');
  const goal = panel.querySelector('#kitchen-goal');
  const feedback = panel.querySelector('#kitchen-feedback');
  const firstHint = feedback.textContent;
  const firstGoal = goal.textContent;
  let solved = false;
  let selected = null;
  let drag = null;
  let spokenItem, guidePlayback;
  const slots = [...items];

  function arrange() {
    slots.forEach((item, index) => item.style.setProperty('--slot', index));
  }
  function select(item) {
    selected?.setAttribute('aria-pressed', 'false');
    selected = item;
    selected?.setAttribute('aria-pressed', 'true');
    tray.classList.toggle('ready', !!selected || solved);
  }
  function announce(item) {
    if (solved || guide.getAttribute('aria-pressed') !== 'true') return;
    // A click or focus immediately after hover should not restart the recording.
    if (spokenItem === item && guidePlayback === playback) return;
    playVoice(item.dataset.item === 'spoon' ? 'found' : 'knife');
    spokenItem = item;
    guidePlayback = playback;
  }
  function stopGuide() {
    if (guidePlayback === playback) stopVoice();
  }
  function identify(item) {
    select(item);
    announce(item);
    feedback.textContent = 'Item selected. Place it on the tray or choose another item.';
  }
  function restart() {
    stopGuide();
    solved = false;
    select(null);
    goal.textContent = firstGoal;
    feedback.textContent = firstHint;
    tray.querySelector('span').textContent = 'Place here';
    tray.querySelector('use').setAttribute('href', '#arrow');
    for (const item of items) item.hidden = false;
    if (Math.random() < .5) slots.reverse();
    arrange();
  }
  function place() {
    if (solved) return restart();
    if (!selected) {
      feedback.textContent = 'Choose an item on the counter first.';
      return;
    }
    if (selected.dataset.item !== 'spoon') {
      feedback.textContent = 'Leave that item on the counter. Try again.';
      select(null);
      return;
    }
    selected.hidden = true;
    solved = true;
    select(null);
    goal.textContent = 'You found the spoon!';
    feedback.textContent = 'You placed it on the tray and avoided the knife.';
    tray.querySelector('span').textContent = 'Play again';
    tray.querySelector('use').setAttribute('href', '#rotate');
    if (root.classList.contains('keyboard')) tray.focus({preventScroll: true});
  }
  light.addEventListener('click', () => {
    light.setAttribute('aria-pressed', counter.classList.toggle('lit'));
  });
  guide.addEventListener('click', () => {
    const on = guide.getAttribute('aria-pressed') !== 'true';
    guide.setAttribute('aria-pressed', on);
    if (!on) stopGuide();
    else if (selected) announce(selected);
    if (!solved) feedback.textContent = on
      ? 'Hover over or tap an item to hear the SENSEAT recording.'
      : firstHint;
  });
  restart();
  panel.querySelector('.kitchen-reset').addEventListener('click', restart);
  tray.addEventListener('click', place);

  function overTray(event) {
    const box = tray.getBoundingClientRect();
    return event.clientX >= box.left && event.clientX <= box.right &&
      event.clientY >= box.top && event.clientY <= box.bottom;
  }
  for (const item of items) {
    item.addEventListener('pointerenter', event => {
      if (!drag && event.pointerType !== 'touch') announce(item);
    });
    item.addEventListener('focus', () => {
      if (item.matches(':focus-visible')) announce(item);
    });
    item.addEventListener('click', event => {
      if (!event.detail && !solved) identify(item);
    });
    item.addEventListener('pointerdown', event => {
      if (drag || !event.isPrimary || event.button !== 0 || solved) return;
      item.setPointerCapture(event.pointerId);
      drag = { item, id: event.pointerId, x: event.clientX, y: event.clientY };
      identify(item);
    });
  }
  counter.addEventListener('pointermove', event => {
    if (drag?.id !== event.pointerId) return;
    const dx = event.clientX - drag.x, dy = event.clientY - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) < 6) return;
    drag.moved = true;
    drag.item.classList.add('dragging');
    drag.item.style.setProperty('--dx', dx + 'px');
    drag.item.style.setProperty('--dy', dy + 'px');
    tray.classList.toggle('ready', overTray(event));
  });
  function release(event) {
    if (drag?.id !== event.pointerId) return;
    const { item, moved } = drag;
    drag = null;
    item.classList.remove('dragging');
    tray.classList.toggle('ready', !!selected);
    if (!moved || event.type !== 'pointerup') return;
    if (overTray(event)) return place();
    // Swap positions instead of letting the objects cover each other.
    const box = counter.getBoundingClientRect();
    const from = slots.indexOf(item);
    const to = Math.floor(slots.length * (event.clientX - box.left) / box.width);
    if (slots[to] && to !== from && event.clientY >= box.top && event.clientY <= box.bottom) {
      [slots[from], slots[to]] = [slots[to], slots[from]];
      arrange();
      feedback.textContent = 'Items moved. Choose an item or place your selection on the tray.';
    }
  }
  for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) counter.addEventListener(name, release);
}
setupKitchen(document.querySelector('#impact'));

// Each highlighted region is measured on the annotated test photograph.
const scanner = document.querySelector('#scanner');
const scanFields = [...scanner.querySelectorAll('.scan-tabs button')];
const regions = {
  ingredients: [2, 56, 38, 10],
  method: [42, 10, 45, 38],
  allergen: [13, 55.5, 11, 3.5]
};
function selectField(field) {
  for (const tab of scanFields) {
    const selected = tab === field;
    tab.setAttribute('aria-pressed', String(selected));
    document.getElementById(tab.getAttribute('aria-controls')).setAttribute('aria-hidden', String(!selected));
  }
  const [x,y,w,h] = regions[field.getAttribute('aria-controls')];
  Object.assign(scanner.querySelector('.scan-focus').style, {
    left: x + '%', top: y + '%', width: w + '%', height: h + '%'
  });
}
for (const field of scanFields) field.addEventListener('click', () => selectField(field));
let sweep;
function scanLabel() {
  sweep?.cancel();
  selectField(scanFields[0]);
  const status = scanner.querySelector('.scan-status');
  const finish = () => {
    scanner.classList.remove('scanning');
    status.textContent = 'Sample scanned';
  };
  if (!canMove()) return finish();
  scanner.classList.add('scanning');
  status.textContent = 'Scanning sample…';
  sweep = scanner.querySelector('.scan-line').animate(
    [{ top: '0%' }, { top: '100%' }], {duration: 950, easing: 'ease-in-out'});
  sweep.onfinish = finish;
}
scanner.addEventListener('close', () => sweep?.cancel());
document.querySelector('#rescan').addEventListener('click', scanLabel);

// The cursor follows an eight-column grid on the same counter used in Impact.
const game = document.querySelector('#search-game');
const board = game.querySelector('.game-board');
const moves = game.querySelector('.game-moves');
const statusLine = game.querySelector('#game-status');
const nextRound = game.querySelector('#next-round');
const sound = game.querySelector('#game-audio');
const targets = {
  spoon: { column: 4, row: 3 },
  cup: { column: 6, row: 4 }
};
let target, column, row, steps, complete;
function offerCue() {
  const goal = targets[target];
  const warning = column >= 7;
  const delta = goal.column - column;
  complete = !delta && row === goal.row;
  const cue = complete ? -1 : warning ? 3 : delta < 0 ? 0 : delta > 0 ? 2 : 1;
  board.style.setProperty('--x', (14 + 9 * column) + '%');
  board.style.setProperty('--y', (86 - 17 * row) + '%');
  board.classList.toggle('warning', warning);
  board.classList.toggle('found', complete);
  for (const button of moves.querySelectorAll('button')) {
    button.setAttribute('aria-disabled', String(warning && button.dataset.dx !== '-1'));
  }
  showMotors(game, cue);
  const directions = ['Move left', 'Move ahead', 'Move right', 'Knife detected. Move left.'];
  const message = complete ? (target === 'spoon' ? 'Spoon found!' : 'Cup found!') : directions[cue];
  const count = document.createElement('small');
  count.textContent = steps + (steps === 1 ? ' move' : ' moves');
  statusLine.replaceChildren(message, count);
  if (sound.checked && warning) playVoice('knife');
  if (sound.checked && complete && target === 'spoon') playVoice('found');
  if (complete) {
    moves.hidden = true;
    nextRound.textContent = target === 'spoon' ? 'Find the cup' : 'Find the spoon';
    nextRound.hidden = false;
    nextRound.focus({preventScroll: true});
  }
}
function startRound(item) {
  stopVoice();
  const targetWasCup = target === 'cup';
  target = item;
  column = item === 'cup' ? 2 : targetWasCup ? 6 : 1;
  row = steps = 0;
  game.querySelector('h2').textContent = 'Find the ' + item;
  moves.hidden = false;
  nextRound.hidden = true;
  offerCue();
  moves.querySelector('[data-dx="0"]').focus({preventScroll: true});
}
function moveWrist(dx) {
  if (complete) return;
  if (column >= 7 && dx !== -1) return;
  column = Math.max(0, Math.min(7, column + dx));
  if (!dx) row = Math.min(targets[target].row, row + 1);
  steps++;
  offerCue();
}
for (const button of moves.querySelectorAll('button')) {
  button.addEventListener('click', () => moveWrist(Number(button.dataset.dx)));
}
game.addEventListener('keydown', event => {
  const keys = {ArrowLeft: -1, ArrowUp: 0, ArrowRight: 1};
  if (!Object.prototype.hasOwnProperty.call(keys, event.key) || event.altKey || event.metaKey || event.ctrlKey) return;
  event.preventDefault();
  moveWrist(keys[event.key]);
});
nextRound.addEventListener('click', () => startRound(target === 'spoon' ? 'cup' : 'spoon'));
game.querySelector('#hide-counter').addEventListener('change', event => {
  board.classList.toggle('covered', event.target.checked);
});
sound.addEventListener('change', () => { if (!sound.checked) stopVoice(); });
game.addEventListener('close', stopVoice);
for (const trigger of document.querySelectorAll('[data-open]')) {
  trigger.addEventListener('click', () => {
    stopVoice();
    const dialog = document.getElementById(trigger.dataset.open);
    dialog.showModal();
    dialog.scrollTop = 0;
    if (dialog === scanner) scanLabel();
    if (dialog === game) startRound('spoon');
  });
}

// Move the active turntable into the viewer so its angle and LED controls stay live.
const viewer = document.querySelector('#zoom-view');
const viewport = viewer.querySelector('.zoom-window');
const zoomSteps = [1, 1.25, 1.5, 2, 2.5, 3, 4];
let zoomStep = 0;
let sourceStage, placeholder, pan;
function zoomTo(step, resetCenter = false) {
  const content = viewport.firstElementChild;
  if (!content) return;
  const width = viewport.clientWidth;
  const height = viewport.clientHeight;
  const centerX = resetCenter ? .5 : (viewport.scrollLeft + width / 2) / viewport.scrollWidth;
  const centerY = resetCenter ? .5 : (viewport.scrollTop + height / 2) / viewport.scrollHeight;
  zoomStep = Math.max(0, Math.min(zoomSteps.length - 1, step));
  const factor = zoomSteps[zoomStep];
  const aspect = sourceStage ? 1 : content.width / content.height;
  content.style.width = Math.floor(Math.min(width, height * aspect) * factor) + 'px';
  viewport.scrollLeft = centerX * viewport.scrollWidth - width / 2;
  viewport.scrollTop = centerY * viewport.scrollHeight - height / 2;
  viewport.classList.toggle('magnified', zoomStep > 0);
  viewer.querySelector('.smaller').disabled = zoomStep === 0;
  viewer.querySelector('.bigger').disabled = zoomStep === zoomSteps.length - 1;
  viewer.querySelector('output').textContent = Math.round(factor * 100) + '%';
  viewer.querySelector('#zoom-help').textContent = zoomStep
    ? 'Drag to pan. Select the percentage to fit the view.'
    : sourceStage ? 'Drag to rotate. Tap either LED to toggle the lights.' : 'Use + to zoom in, then drag to pan.';
}
function openViewer(stage) {
  clearFocusPoint();
  stopVoice();
  sourceStage = stage;
  viewer.classList.toggle('model-view', !!stage);
  viewer.querySelector('h2').textContent = stage ? 'SENSEAT prototype' : 'V4 wiring plan';
  if (stage) {
    const surface = stage.querySelector('.model-stage');
    placeholder = document.createElement('div');
    placeholder.className = 'model-stage';
    surface.replaceWith(placeholder);
    viewport.append(surface);
  } else {
    const diagram = document.querySelector('.architecture img').cloneNode();
    diagram.loading = 'eager';
    diagram.draggable = false;
    viewport.append(diagram);
  }
  viewer.showModal();
  zoomTo(0, true);
}
for (const button of document.querySelectorAll('.open-zoom')) {
  button.addEventListener('click', () => openViewer(button.closest('.showcase')));
}
for (const link of document.querySelectorAll('.architecture figure a')) {
  link.addEventListener('click', event => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    openViewer(null);
  });
}
viewer.addEventListener('close', () => {
  pan = null;
  if (sourceStage) {
    const surface = viewport.firstElementChild;
    surface.style.removeProperty('width');
    placeholder.replaceWith(surface);
    sourceStage = placeholder = null;
  }
  viewport.replaceChildren();
});
viewer.querySelector('.bigger').addEventListener('click', () => zoomTo(zoomStep + 1));
viewer.querySelector('.smaller').addEventListener('click', () => zoomTo(zoomStep - 1));
viewer.querySelector('.zoom-fit').addEventListener('click', () => zoomTo(0, true));
for (const side of ['prev','next']) {
  viewer.querySelector('.' + side).addEventListener('click', () => {
    sourceStage?.querySelector('.rotation .' + side).click();
  });
}
viewer.addEventListener('keydown', event => {
  if (event.ctrlKey || event.metaKey || event.altKey) return;
  if (['+', '=', '-', '0'].includes(event.key)) {
    event.preventDefault();
    zoomTo(event.key === '0' ? 0 : zoomStep + (event.key === '-' ? -1 : 1));
  }
});
if (window.ResizeObserver) new ResizeObserver(() => {
  if (viewer.open) zoomTo(zoomStep);
}).observe(viewport);

// Capture only after a drag so a tap on either LED still reaches the button.
viewport.addEventListener('pointerdown', event => {
  if (!zoomStep || !event.isPrimary || event.button !== 0) return;
  pan = { id: event.pointerId, x: event.clientX, y: event.clientY,
    left: viewport.scrollLeft, top: viewport.scrollTop, active: false };
});
viewport.addEventListener('pointermove', event => {
  if (event.pointerId !== pan?.id) return;
  const dx = pan.x - event.clientX, dy = pan.y - event.clientY;
  if (!pan.active) {
    if (Math.hypot(dx, dy) < 5) return;
    viewport.setPointerCapture(event.pointerId);
    pan.active = true;
  }
  viewport.scrollLeft = pan.left + dx;
  viewport.scrollTop = pan.top + dy;
});
for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) {
  viewport.addEventListener(name, event => {
    if (event.pointerId === pan?.id && event.target === viewport) pan = null;
    else if (name !== 'lostpointercapture' && event.pointerId === pan?.id) pan = null;
  });
}

// Store preview. The displayed price and totals share the pricing card's value.
const shop = document.querySelector('#shop');
const unitPrice = Number(document.querySelector('#pricing data').value);
const quantity = shop.querySelector('.quantity output');
const [less, more] = shop.querySelectorAll('.quantity button');
const checkout = shop.querySelector('#checkout');
const editOrder = shop.querySelector('.edit-order');
const orderMessage = shop.querySelector('.order-message');
const money = amount => amount.toLocaleString('en-US', { style: 'currency', currency: 'USD' }) + ' USD';
shop.querySelector('.unit-price').textContent = money(unitPrice) + ' per device';
function updateQuantity(count) {
  quantity.value = String(count);
  less.disabled = count === 1;
  more.disabled = count === 99;
  shop.querySelector('.total output').value = money(unitPrice * count);
}
function showOrderStep(step) {
  shop.dataset.step = step;
  shop.querySelector('#quantity-row').hidden = step !== 'quantity';
  editOrder.hidden = step !== 'review';
  const count = Number(quantity.value);
  const summary = count + (count === 1 ? ' device' : ' devices') + ' at ' + money(unitPrice) + ' each.';
  if (step === 'quantity') {
    checkout.textContent = 'Preview checkout';
    orderMessage.textContent = '';
  } else if (step === 'review') {
    checkout.textContent = 'Complete demo';
    orderMessage.textContent = summary + ' This demo won’t place an order or charge you.';
  } else {
    checkout.textContent = 'Done';
    orderMessage.textContent = 'Demo complete. No order was placed and no payment was taken.';
  }
}
less.addEventListener('click', () => updateQuantity(Number(quantity.value) - 1));
more.addEventListener('click', () => updateQuantity(Number(quantity.value) + 1));
checkout.addEventListener('click', () => {
  if (shop.dataset.step === 'complete') return shop.close();
  showOrderStep(shop.dataset.step === 'quantity' ? 'review' : 'complete');
});
editOrder.addEventListener('click', () => {
  showOrderStep('quantity');
  (more.disabled ? less : more).focus();
});
function resetShop() {
  updateQuantity(1);
  showOrderStep('quantity');
}
resetShop();
shop.addEventListener('close', resetShop);

// A partnership inquiry remains local until the visitor sends it from their own mail app.
const inquiry = document.querySelector('#inquiry');
const orgName = inquiry.querySelector('#org-name');
const topic = inquiry.querySelector('#org-topic');
const message = inquiry.querySelector('#org-message');
const draft = inquiry.querySelector('#email-draft');
const copyStatus = inquiry.querySelector('.copy-status');
const recipient = inquiry.dataset.recipient.trim();
inquiry.querySelector('#draft-note').textContent = recipient
  ? 'Review your draft in your email app before sending it to ' + recipient + '.'
  : 'This preview opens a draft in your email app. Add the team’s email address before sending.';
function prepareInquiry() {
  const subject = 'SENSEAT — ' + topic.value;
  const intro = orgName.value.trim() ? 'I’m writing on behalf of ' + orgName.value.trim() + '. ' : '';
  const body = ['Hello SENSEAT team,', intro + 'I’d like to discuss ' + topic.value.toLowerCase() + '.',
    message.value.trim() || 'Could you share the next steps?'].join('\n\n');
  draft.href = 'mailto:' + recipient + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body);
  copyStatus.textContent = '';
  return subject + '\n\n' + body;
}
inquiry.addEventListener('input', prepareInquiry);
draft.addEventListener('click', prepareInquiry);
prepareInquiry();
inquiry.querySelector('#copy-draft').addEventListener('click', async () => {
  const text = prepareInquiry();
  try {
    await navigator.clipboard.writeText(text);
    copyStatus.textContent = 'Message copied.';
  } catch {
    const fallback = document.createElement('textarea');
    fallback.setAttribute('aria-label', 'Select and copy your message');
    fallback.readOnly = true;
    fallback.value = text;
    copyStatus.textContent = 'Copy the selected text below.';
    copyStatus.append(fallback);
    fallback.select();
  }
});
