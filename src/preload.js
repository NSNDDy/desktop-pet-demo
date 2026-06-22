const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('desktopPet', {
  moveTo: (pos) => ipcRenderer.send('pet:move-to', pos),
  setOpen: (open) => ipcRenderer.invoke('pet:set-open', open),
  getScreenSize: () => ipcRenderer.invoke('pet:get-screen-size')
});
