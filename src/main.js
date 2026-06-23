const { app, BrowserWindow, ipcMain, screen } = require('electron');
const path = require('path');

// Small-window architecture: the window is only as big as the pet (plus the
// chat bubble when open) and is fully interactive. The pet "walks" by moving
// the window itself. This avoids fullscreen click-through (setIgnoreMouseEvents
// + the `forward` option), which is unreliable on Linux/Wayland.
const PET_W = 132;
const PET_H = 160;
const OPEN_W = 430;
const OPEN_H = 340;

let win;

function workArea() {
  return screen.getPrimaryDisplay().workAreaSize;
}

function clampToScreen(x, y, w, h) {
  const wa = workArea();
  return {
    x: Math.max(0, Math.min(Math.round(x), wa.width - w)),
    y: Math.max(0, Math.min(Math.round(y), wa.height - h))
  };
}

function createWindow() {
  const wa = workArea();

  win = new BrowserWindow({
    width: PET_W,
    height: PET_H,
    x: 240,
    y: Math.max(40, wa.height - PET_H - 80),
    transparent: true,
    frame: false,
    resizable: false,
    maximizable: false,
    movable: true,
    hasShadow: false,
    alwaysOnTop: true,
    skipTaskbar: true,
    focusable: true,
    fullscreenable: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  win.setAlwaysOnTop(true, 'screen-saver');
  win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  win.loadFile(path.join(__dirname, 'index.html'));
}

// Move the whole window — used for both walking and dragging. Returns the
// clamped top-left so the renderer does not drift out of sync at screen edges.
ipcMain.handle('pet:move-to', (_event, pos) => {
  if (!win || win.isDestroyed() || !pos) return null;
  const b = win.getBounds();
  const p = clampToScreen(pos.x, pos.y, b.width, b.height);
  win.setPosition(p.x, p.y);
  return p;
});

// Grow/shrink the window when the chat bubble opens/closes. Returns the
// (possibly clamped) top-left so the renderer keeps its position in sync.
ipcMain.handle('pet:set-open', (_event, open) => {
  if (!win || win.isDestroyed()) return null;
  const b = win.getBounds();
  const w = open ? OPEN_W : PET_W;
  const h = open ? OPEN_H : PET_H;
  const p = clampToScreen(b.x, b.y, w, h);
  win.setResizable(true);
  win.setBounds({ x: p.x, y: p.y, width: w, height: h });
  win.setResizable(false);
  return p;
});

ipcMain.handle('pet:get-screen-size', () => workArea());

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
