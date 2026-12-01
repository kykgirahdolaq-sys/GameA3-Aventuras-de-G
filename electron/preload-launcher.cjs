'use strict';
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('launcher', {
  info: () => ipcRenderer.invoke('launcher:info'),
  atualizar: () => ipcRenderer.invoke('launcher:atualizar'),
  jogar: () => ipcRenderer.invoke('launcher:jogar'),
  aoMudarEstado: (cb) => {
    if (typeof cb !== 'function') return;
    ipcRenderer.on('launcher:estado', (_e, estado) => cb(estado));
  },
});
