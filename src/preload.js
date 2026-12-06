const { contextBridge, ipcRenderer } = require('electron');

const on = (channel, fn) => ipcRenderer.on(channel, (_e, payload) => fn(payload));

contextBridge.exposeInMainWorld('pad', {
  platform: process.platform,
  getData: () => ipcRenderer.invoke('data:get'),
  save: (data) => ipcRenderer.invoke('data:save', data),
  applySettings: (data) => ipcRenderer.invoke('settings:apply', data),
  suspendHotkeys: (on) => ipcRenderer.invoke('hotkeys:suspend', on),
  hide: () => ipcRenderer.invoke('pad:hide'),
  pin: (on) => ipcRenderer.invoke('pad:pin', on),
  bounds: () => ipcRenderer.invoke('pad:bounds'),
  resizeLive: (width, height) => ipcRenderer.invoke('pad:resize-live', { width, height }),
  peekOpen: () => ipcRenderer.invoke('peek:open'),
  quickAdd: (text) => ipcRenderer.invoke('quick:add', text),
  quickClose: () => ipcRenderer.invoke('quick:close'),
  openDataFolder: () => ipcRenderer.invoke('app:open-data-folder'),
  backupNow: () => ipcRenderer.invoke('app:backup-now'),
  exportFile: (name, content) => ipcRenderer.invoke('app:export', { name, content }),
  info: () => ipcRenderer.invoke('app:info'),
  quit: () => ipcRenderer.invoke('app:quit'),
  on,
});
