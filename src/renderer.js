const pet = document.getElementById('pet');
const bubble = document.getElementById('bubble');
const form = document.getElementById('chatForm');
const input = document.getElementById('chatInput');
const messages = document.getElementById('messages');
const petNameEl = document.getElementById('petName');
const moodEl = document.getElementById('mood');
const moodFaceEl = document.getElementById('moodFace');
const bars = {
  food: document.getElementById('barFood'),
  fun: document.getElementById('barFun'),
  energy: document.getElementById('barEnergy')
};

// Keep in sync with main.js. Used for local movement bounds.
const PET_W = 132;
const PET_H = 160;
const DRAG_THRESHOLD = 6;

let screenW = 1920;
let screenH = 1080;

// How fast needs drift, in points per real minute.
const DECAY = { food: 1.4, fun: 1.0, energy: 0.7 };
const ENERGY_REGEN = 7; // per minute while sleeping
const CARE_GAIN = 32;

const clamp = (n) => Math.max(0, Math.min(100, n));

function loadNeeds() {
  try {
    const raw = JSON.parse(localStorage.getItem('petNeeds'));
    if (raw && typeof raw.food === 'number') {
      return { food: raw.food, fun: raw.fun, energy: raw.energy, updatedAt: raw.updatedAt || Date.now() };
    }
  } catch {}
  return { food: 80, fun: 80, energy: 80, updatedAt: Date.now() };
}

const state = {
  name: localStorage.getItem('petName') || 'Mochi',
  winX: Number(localStorage.getItem('petWinX')) || 240,
  winY: Number(localStorage.getItem('petWinY')) || 320,
  vx: 0,
  mode: 'idle',
  dragging: false,
  moved: false,
  bubbleOpen: false,
  lastActionAt: Date.now(),
  lastComplaintAt: 0,
  needs: loadNeeds()
};

petNameEl.textContent = state.name;

function saveNeeds() {
  localStorage.setItem('petNeeds', JSON.stringify(state.needs));
}

async function moveWindow() {
  const pos = await window.desktopPet?.moveTo({ x: state.winX, y: state.winY });
  if (pos) {
    state.winX = pos.x;
    state.winY = pos.y;
  }
}

// Pick the pet's overall mood from its lowest need (most urgent wins).
function deriveMood() {
  const n = state.needs;
  if (state.mode === 'sleeping') return { key: 'sleep', emoji: '😴', face: '' };
  if (n.energy <= 25) return { key: 'tired', emoji: '🥱', face: 'm-tired' };
  if (n.food <= 25) return { key: 'hungry', emoji: '🍽️', face: 'm-hungry' };
  if (n.fun <= 25) return { key: 'sad', emoji: '😟', face: 'm-sad' };
  if (Math.min(n.food, n.fun, n.energy) >= 65) return { key: 'happy', emoji: '😸', face: 'm-happy' };
  return { key: 'content', emoji: '🙂', face: '' };
}

function barClass(v) {
  if (v <= 25) return 'low';
  if (v <= 55) return 'mid';
  return '';
}

function renderNeeds() {
  for (const key of ['food', 'fun', 'energy']) {
    const v = state.needs[key];
    bars[key].style.width = `${Math.round(v)}%`;
    bars[key].className = barClass(v);
  }
  const mood = deriveMood();
  moodEl.textContent = mood.emoji;
  moodFaceEl.textContent = mood.emoji;
}

// The pet and bubble have fixed positions inside the window (set in CSS);
// here we only update visual state.
function renderPet() {
  const mood = deriveMood();
  const classes = ['pet', state.mode];
  if (state.vx < 0) classes.push('flip');
  if (mood.face) classes.push(mood.face);
  pet.className = classes.join(' ');
  pet.style.setProperty('--sleep-text-flip', state.vx < 0 ? -1 : 1);
  bubble.classList.toggle('hidden', !state.bubbleOpen);
}

function render() {
  renderPet();
  renderNeeds();
}

function setMode(mode) {
  state.mode = mode;
  render();
}

function chooseAction() {
  if (state.dragging || state.bubbleOpen) return;
  // Low energy makes the pet much more likely to nap.
  if (state.needs.energy < 30 && Math.random() < 0.6) {
    state.vx = 0;
    setMode('sleeping');
    state.lastActionAt = Date.now();
    return;
  }
  const r = Math.random();
  if (r < 0.55) {
    state.vx = Math.random() < 0.5 ? -1.2 : 1.2;
    setMode('walking');
  } else if (r < 0.85) {
    state.vx = 0;
    setMode('idle');
  } else {
    state.vx = 0;
    setMode('sleeping');
  }
  state.lastActionAt = Date.now();
}

function tick() {
  if (!state.dragging && !state.bubbleOpen && state.mode === 'walking') {
    state.winX += state.vx;
    const maxX = screenW - PET_W;
    if (state.winX < 0 || state.winX > maxX) {
      state.vx *= -1;
      state.winX = Math.max(0, Math.min(maxX, state.winX));
      renderPet();
    }
    void moveWindow();
  }
  if (Date.now() - state.lastActionAt > 2200 + Math.random() * 3800) chooseAction();
  requestAnimationFrame(tick);
}

// Drift the needs based on real elapsed time, so it keeps working even after
// the app was closed for a while.
function tickNeeds() {
  const now = Date.now();
  const minutes = (now - state.needs.updatedAt) / 60000;
  if (minutes <= 0) return;
  state.needs.updatedAt = now;
  state.needs.food = clamp(state.needs.food - DECAY.food * minutes);
  state.needs.fun = clamp(state.needs.fun - DECAY.fun * minutes);
  if (state.mode === 'sleeping') {
    state.needs.energy = clamp(state.needs.energy + ENERGY_REGEN * minutes);
  } else {
    state.needs.energy = clamp(state.needs.energy - DECAY.energy * minutes);
  }
  saveNeeds();
  render();
  maybeComplain();
}

function addMsg(text, who = 'pet') {
  const div = document.createElement('div');
  div.className = `msg ${who === 'user' ? 'user-msg' : 'pet-msg'}`;
  div.textContent = text;
  messages.appendChild(div);
  messages.scrollTop = messages.scrollHeight;
}

// If a need gets critical, let the pet speak up on its own (gently throttled,
// and only while the chat is open so it isn't intrusive).
function maybeComplain() {
  if (!state.bubbleOpen) return;
  if (Date.now() - state.lastComplaintAt < 45000) return;
  const n = state.needs;
  let line = null;
  if (n.energy <= 18) line = 'Mình buồn ngủ quá... cho mình chợp mắt nha 💤';
  else if (n.food <= 18) line = 'Bụng mình kêu rồi nè, cho mình ăn được không? 🍖';
  else if (n.fun <= 18) line = 'Chán quá à... chơi với mình chút đi 🥺';
  if (line) {
    addMsg(line, 'pet');
    state.lastComplaintAt = Date.now();
  }
}

// Shared care logic for both the quick-action buttons and chat commands.
function applyCare(kind) {
  if (kind === 'food') {
    state.needs.food = clamp(state.needs.food + CARE_GAIN);
    setMode('happy');
  } else if (kind === 'fun') {
    state.needs.fun = clamp(state.needs.fun + CARE_GAIN);
    setMode('happy');
  } else if (kind === 'sleep') {
    setMode(state.mode === 'sleeping' ? 'idle' : 'sleeping');
  }
  saveNeeds();
  render();
}

function careMessage(kind) {
  if (kind === 'food') return state.needs.food >= 95 ? 'Mình no căng rồi, cảm ơn nha! 😋' : 'Ngon quá, cảm ơn bạn! 🍖';
  if (kind === 'fun') return 'Yeee chơi vui ghê! 🎮';
  if (kind === 'sleep') return state.mode === 'sleeping' ? 'Khò khò... 💤' : 'Mình tỉnh rồi nè!';
  return '';
}

function reply(text) {
  const t = text.toLowerCase().trim();
  state.needs.fun = clamp(state.needs.fun + 4); // chatting is a bit fun

  const rename = text.match(/(?:đổi tên thành|ten la|tên là|name is)\s+(.+)/i);
  if (rename?.[1]) {
    state.name = rename[1].trim().replace(/[.!?]$/, '').slice(0, 24);
    localStorage.setItem('petName', state.name);
    petNameEl.textContent = state.name;
    setMode('happy');
    return `Từ giờ mình tên là ${state.name} nha ✨`;
  }
  if (t.includes('cho ăn') || t.includes('cho an') || t.includes('đói') || /(^|\s)ăn(\s|$)/.test(t)) {
    applyCare('food');
    return careMessage('food');
  }
  if (t.includes('ngủ')) {
    applyCare('sleep');
    return 'Oke, mình ngủ gật một chút để hồi năng lượng nha. ⚡';
  }
  if (t.includes('chơi') || t.includes('vui') || t.includes('happy')) {
    applyCare('fun');
    return careMessage('fun');
  }
  if (t.includes('lại đây') || t.includes('come here')) {
    state.winX = Math.max(40, Math.round(screenW / 2 - PET_W / 2));
    moveWindow();
    setMode('happy');
    return 'Mình chạy lại gần rồi nè.';
  }
  if (t.includes('khỏe') || t.includes('thế nào') || t.includes('how are')) {
    const n = state.needs;
    return `No ${Math.round(n.food)}% · Vui ${Math.round(n.fun)}% · Năng lượng ${Math.round(n.energy)}%. ${deriveMood().emoji}`;
  }
  if (t.includes('chào') || t.includes('hello') || t.includes('hi')) {
    setMode('happy');
    return `Chào Duy, mình là ${state.name}. Bản demo này đang sống trên màn hình Linux đó.`;
  }
  if (t.includes('mày làm được gì') || t.includes('bạn làm được gì')) {
    return 'Mình biết đi quanh màn hình, kéo thả, đổi tên, và mình có cảm xúc nữa! Nhớ cho mình ăn (🍖), chơi (🎮) và ngủ (💤) để mình luôn vui nha.';
  }
  setMode('idle');
  return 'Mình nghe rồi. Demo này chưa nối AI thật, nhưng luồng chat + nhu cầu của pet đang hoạt động.';
}

pet.addEventListener('click', async (event) => {
  event.stopPropagation();
  if (state.moved) { state.moved = false; return; } // it was a drag, not a click
  state.bubbleOpen = !state.bubbleOpen;
  const pos = await window.desktopPet?.setOpen(state.bubbleOpen);
  if (pos) { state.winX = pos.x; state.winY = pos.y; }
  render();
  if (state.bubbleOpen) setTimeout(() => input.focus(), 40);
});

// Quick-action care buttons.
bubble.addEventListener('click', (event) => {
  const btn = event.target.closest('button[data-care]');
  if (!btn) return;
  const kind = btn.dataset.care;
  applyCare(kind);
  addMsg(careMessage(kind), 'pet');
});

let dragOffX = 0;
let dragOffY = 0;
pet.addEventListener('mousedown', (event) => {
  state.dragging = true;
  state.moved = false;
  dragOffX = event.screenX - state.winX;
  dragOffY = event.screenY - state.winY;
  setMode('idle');
});
window.addEventListener('mousemove', (event) => {
  if (!state.dragging) return;
  const nextX = event.screenX - dragOffX;
  const nextY = event.screenY - dragOffY;
  if (Math.hypot(nextX - state.winX, nextY - state.winY) < DRAG_THRESHOLD && !state.moved) return;
  state.moved = true;
  state.winX = Math.max(0, Math.min(screenW - PET_W, nextX));
  state.winY = Math.max(0, Math.min(screenH - PET_H, nextY));
  void moveWindow();
});
window.addEventListener('mouseup', () => {
  if (!state.dragging) return;
  state.dragging = false;
  localStorage.setItem('petWinX', String(Math.round(state.winX)));
  localStorage.setItem('petWinY', String(Math.round(state.winY)));
});

form.addEventListener('submit', (event) => {
  event.preventDefault();
  const text = input.value.trim();
  if (!text) return;
  addMsg(text, 'user');
  input.value = '';
  setTimeout(() => addMsg(reply(text), 'pet'), 250);
});

window.addEventListener('keydown', async (event) => {
  if (event.key === 'Escape' && state.bubbleOpen) {
    state.bubbleOpen = false;
    const pos = await window.desktopPet?.setOpen(false);
    if (pos) { state.winX = pos.x; state.winY = pos.y; }
    render();
  }
});

async function start() {
  const size = await window.desktopPet?.getScreenSize();
  if (size?.width) screenW = size.width;
  if (size?.height) screenH = size.height;
  state.winX = Math.max(0, Math.min(screenW - PET_W, state.winX));
  state.winY = Math.max(0, Math.min(screenH - PET_H, state.winY));
  render();
  void moveWindow();
  chooseAction();
  tick();
  tickNeeds();
  setInterval(tickNeeds, 3000);
}

start();
