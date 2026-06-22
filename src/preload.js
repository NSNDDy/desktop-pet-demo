const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('desktopPet', {
  setMouseEvents: (ignore) => ipcRenderer.send('pet:set-mouse-events', ignore),
  getScreenSize: () => ipcRenderer.invoke('pet:get-screen-size')
});
