'use strict';

const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('iqdwsAdmin', Object.freeze({
  getRuntime: () => ipcRenderer.invoke('iqdws:get-runtime'),
  login: credentials => ipcRenderer.invoke('iqdws:auth-login', credentials),
  restoreSession: () => ipcRenderer.invoke('iqdws:auth-restore'),
  changePassword: credentials => ipcRenderer.invoke('iqdws:auth-change-password', credentials),
  logout: () => ipcRenderer.invoke('iqdws:auth-logout'),
  getConfiguration: () => ipcRenderer.invoke('iqdws:admin-configuration'),
  getMenu: () => ipcRenderer.invoke('iqdws:admin-menu'),
  updateSetting: input => ipcRenderer.invoke('iqdws:admin-update-setting', input),
  updateTheme: input => ipcRenderer.invoke('iqdws:admin-update-theme', input),
  getAudit: query => ipcRenderer.invoke('iqdws:admin-audit', query)
}));
