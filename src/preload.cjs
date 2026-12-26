'use strict';
const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('iqdwsAdmin',Object.freeze({
getRuntime:()=>ipcRenderer.invoke('iqdws:get-runtime'),login:c=>ipcRenderer.invoke('iqdws:auth-login',c),restoreSession:()=>ipcRenderer.invoke('iqdws:auth-restore'),changePassword:c=>ipcRenderer.invoke('iqdws:auth-change-password',c),logout:()=>ipcRenderer.invoke('iqdws:auth-logout'),
getConfiguration:()=>ipcRenderer.invoke('iqdws:admin-configuration'),getMenu:()=>ipcRenderer.invoke('iqdws:admin-menu'),getDashboard:q=>ipcRenderer.invoke('iqdws:admin-dashboard',q),
updateSettings:u=>ipcRenderer.invoke('iqdws:admin-update-settings',u),updateSetting:i=>ipcRenderer.invoke('iqdws:admin-update-setting',i),updateTheme:i=>ipcRenderer.invoke('iqdws:admin-update-theme',i),getAudit:q=>ipcRenderer.invoke('iqdws:admin-audit',q),
listSupplierAudits:q=>ipcRenderer.invoke('iqdws:supplier-audits-list',q),getSupplierAuditHistory:(id,q)=>ipcRenderer.invoke('iqdws:supplier-audits-history',id,q),
listSyncOperations:q=>ipcRenderer.invoke('iqdws:admin-sync-list',q),resolveSyncOperation:(id,input)=>ipcRenderer.invoke('iqdws:admin-sync-resolve',id,input),
listUsers:()=>ipcRenderer.invoke('iqdws:admin-users-list'),listRoles:()=>ipcRenderer.invoke('iqdws:admin-roles-list'),listModules:()=>ipcRenderer.invoke('iqdws:admin-modules-list'),updateUserRole:(id,input)=>ipcRenderer.invoke('iqdws:admin-user-role-update',id,input),updateUserModules:(id,input)=>ipcRenderer.invoke('iqdws:admin-user-modules-update',id,input)
}));
