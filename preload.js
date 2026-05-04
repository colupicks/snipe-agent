const { contextBridge, ipcRenderer } = require('electron');

// Exponemos solo las funciones necesarias al renderer de forma segura
contextBridge.exposeInMainWorld('snipe', {
  // Window controls
  minimizeToTray: () => ipcRenderer.send('minimize-to-tray'),
  quit: () => ipcRenderer.send('quit-app'),
  toggleFloating: (value) => ipcRenderer.send('toggle-floating', value),
  minimize: () => ipcRenderer.send('minimize-window'),

  // Token / licencia
  getToken: () => ipcRenderer.invoke('get-token'),
  saveToken: (token) => ipcRenderer.invoke('save-token', token),
  clearToken: () => ipcRenderer.invoke('clear-token'),

  // Escuchar cambios de modo flotante desde el tray
  onFloatingChanged: (callback) =>
    ipcRenderer.on('floating-changed', (_, value) => callback(value)),
});
