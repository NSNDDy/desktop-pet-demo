const pet = document.getElementById('pet');
const bubble = document.getElementById('bubble');
const form = document.getElementById('chatForm');
const input = document.getElementById('chatInput');
const messages = document.getElementById('messages');
const petNameEl = document.getElementById('petName');

// Keep in sync with main.js. Used for local movement bounds.
const PET_W = 132;
const PET_H = 160;
const DRAG_THRESHOLD = 6;

let screenW = 1920;
let screenH = 1080;

const state = {
  name: localStorage.getItem('petName') || 'Mochi',
  winX: Number(localStorage.getItem('petWinX')) || 240,
  winY: Number(localStorage.getItem('petWinY')) || 320,
  vx: 0,
  mode: 'idle',
  dragging: false,
  moved: false,
  bubbleOpen: false,
  lastActionAt: Date.now()
};

petNameEl.textContent = state.name;

async function moveWindow() {
  const pos = await window.desktopPet?.moveTo({ x: state.winX, y: state.winY });
  if (pos) {
    state.winX = pos.x;
    state.winY = pos.y;
  }
}

// The pet and bubble have fixed positions inside the window (set in CSS);
// here we only update visual state.
function renderPet() {
  pet.className = `pet ${state.mode}` + (state.vx < 0 ? ' flip' : '');
  pet.style.setProperty('--sleep-text-flip', state.vx < 0 ? -1 : 1);
  bubble.classList.toggle('hidden', !state.bubbleOpen);
}

function setMode(mode) {
  state.mode = mode;
  renderPet();
}

function chooseAction() {
  if (state.dragging || state.bubbleOpen) return;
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

function addMsg(text, who = 'pet') {
  const div = document.createElement('div');
  div.className = `msg ${who === 'user' ? 'user-msg' : 'pet-msg'}`;
  div.textContent = text;
  messages.appendChild(div);
  messages.scrollTop = messages.scrollHeight;
}

function reply(text) {
  const t = text.toLowerCase().trim();
  const rename = text.match(/(?:đổi tên thành|ten la|tên là|name is)\s+(.+)/i);
  if (rename?.[1]) {
    state.name = rename[1].trim().replace(/[.!?]$/, '').slice(0, 24);
    localStorage.setItem('petName', state.name);
    petNameEl.textContent = state.name;
    setMode('happy');
    return `Từ giờ mình tên là ${state.name} nha ✨`;
  }
  if (t.includes('ngủ')) {
    setMode('sleeping');
    return 'Oke, mình ngủ gật một chút. Khi nào cần thì gọi mình dậy nha.';
  }
  if (t.includes('vui') || t.includes('happy')) {
    setMode('happy');
    return 'Hehe mình vui rồi nè. Nhìn mình nhảy nhẹ không?';
  }
  if (t.includes('lại đây') || t.includes('come here')) {
    state.winX = Math.max(40, Math.round(screenW / 2 - PET_W / 2));
    moveWindow();
    setMode('happy');
    return 'Mình chạy lại gần rồi nè.';
  }
  if (t.includes('chào') || t.includes('hello') || t.includes('hi')) {
    setMode('happy');
    return `Chào Duy, mình là ${state.name}. Bản demo này đang sống trên màn hình Linux đó.`;
  }
  if (t.includes('mày làm được gì') || t.includes('bạn làm được gì')) {
    return 'Bản demo hiện tại mình biết đi quanh màn hình, kéo thả, chat cơ bản, đổi tên và đổi cảm xúc. Sau này mình có thể nối AI/local model.';
  }
  setMode('idle');
  return 'Mình nghe rồi. Demo này chưa nối AI thật, nhưng luồng chat + pet overlay đang hoạt động.';
}

pet.addEventListener('click', async (event) => {
  event.stopPropagation();
  if (state.moved) { state.moved = false; return; } // it was a drag, not a click
  state.bubbleOpen = !state.bubbleOpen;
  const pos = await window.desktopPet?.setOpen(state.bubbleOpen);
  if (pos) { state.winX = pos.x; state.winY = pos.y; }
  renderPet();
  if (state.bubbleOpen) setTimeout(() => input.focus(), 40);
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
    renderPet();
  }
});

async function start() {
  const size = await window.desktopPet?.getScreenSize();
  if (size?.width) screenW = size.width;
  if (size?.height) screenH = size.height;
  state.winX = Math.max(0, Math.min(screenW - PET_W, state.winX));
  state.winY = Math.max(0, Math.min(screenH - PET_H, state.winY));
  renderPet();
  void moveWindow();
  chooseAction();
  tick();
}

start();
