'use strict';

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('iqdwsAdmin', Object.freeze({
  getRuntime: () => ipcRenderer.invoke('iqdws:get-runtime'),
  checkApiHealth: () => ipcRenderer.invoke('iqdws:check-api-health')
}));
