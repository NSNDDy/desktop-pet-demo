const pet = document.getElementById('pet');
const bubble = document.getElementById('bubble');
const form = document.getElementById('chatForm');
const input = document.getElementById('chatInput');
const messages = document.getElementById('messages');
const petNameEl = document.getElementById('petName');

const state = {
  name: localStorage.getItem('petName') || 'Mochi',
  x: Number(localStorage.getItem('petX')) || 180,
  y: Number(localStorage.getItem('petY')) || 300,
  vx: 0,
  mode: 'idle',
  dragging: false,
  bubbleOpen: false,
  lastActionAt: Date.now()
};

petNameEl.textContent = state.name;

function setMouseInteractive(interactive) {
  window.desktopPet?.setMouseEvents(!interactive);
}

function render() {
  pet.style.left = `${state.x}px`;
  pet.style.top = `${state.y}px`;
  bubble.style.left = `${Math.min(state.x + 125, window.innerWidth - 340)}px`;
  bubble.style.top = `${Math.max(20, state.y - 70)}px`;
  pet.className = `pet ${state.mode}` + (state.vx < 0 ? ' flip' : '');
  pet.style.setProperty('--sleep-text-flip', state.vx < 0 ? -1 : 1);
  bubble.classList.toggle('hidden', !state.bubbleOpen);
}

function setMode(mode) {
  state.mode = mode;
  render();
}

function chooseAction() {
  if (state.dragging || state.bubbleOpen) return;
  const r = Math.random();
  if (r < 0.55) {
    state.vx = Math.random() < 0.5 ? -1.15 : 1.15;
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
    state.x += state.vx;
    const maxX = window.innerWidth - 130;
    if (state.x < 8 || state.x > maxX) {
      state.vx *= -1;
      state.x = Math.max(8, Math.min(maxX, state.x));
    }
    render();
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
    state.x = Math.max(40, window.innerWidth / 2 - 60);
    state.y = Math.max(80, window.innerHeight / 2 - 60);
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

pet.addEventListener('mouseenter', () => setMouseInteractive(true));
pet.addEventListener('mouseleave', () => { if (!state.dragging && !state.bubbleOpen) setMouseInteractive(false); });
bubble.addEventListener('mouseenter', () => setMouseInteractive(true));
bubble.addEventListener('mouseleave', () => { if (!state.dragging) setMouseInteractive(false); });

pet.addEventListener('click', (event) => {
  if (state.dragging) return;
  state.bubbleOpen = !state.bubbleOpen;
  setMouseInteractive(state.bubbleOpen);
  if (state.bubbleOpen) setTimeout(() => input.focus(), 30);
  render();
  event.stopPropagation();
});

let offsetX = 0;
let offsetY = 0;
pet.addEventListener('mousedown', (event) => {
  state.dragging = true;
  offsetX = event.clientX - state.x;
  offsetY = event.clientY - state.y;
  setMode('idle');
});
window.addEventListener('mousemove', (event) => {
  if (!state.dragging) return;
  state.x = Math.max(8, Math.min(window.innerWidth - 130, event.clientX - offsetX));
  state.y = Math.max(8, Math.min(window.innerHeight - 140, event.clientY - offsetY));
  render();
});
window.addEventListener('mouseup', () => {
  if (!state.dragging) return;
  state.dragging = false;
  localStorage.setItem('petX', String(Math.round(state.x)));
  localStorage.setItem('petY', String(Math.round(state.y)));
});

form.addEventListener('submit', (event) => {
  event.preventDefault();
  const text = input.value.trim();
  if (!text) return;
  addMsg(text, 'user');
  input.value = '';
  setTimeout(() => addMsg(reply(text), 'pet'), 250);
});

window.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') {
    state.bubbleOpen = false;
    setMouseInteractive(false);
    render();
  }
});

render();
setMouseInteractive(false);
chooseAction();
tick();
