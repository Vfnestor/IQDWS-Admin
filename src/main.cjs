'use strict';

const { app, BrowserWindow, ipcMain, session, safeStorage } = require('electron');
const path = require('node:path');
const fs = require('node:fs/promises');
const { fileURLToPath } = require('node:url');

const RENDERER_FILE = path.resolve(__dirname, 'renderer', 'index.html');
const SESSION_FILE = path.join(app.getPath('userData'), 'auth-session.bin');
const APP_ID = 'iqdws-admin';
let accessToken = null;

function isTrustedMainFrame(event) {
  try {
    if (!event.senderFrame || event.senderFrame !== event.sender.mainFrame) return false;
    const senderPath = path.resolve(fileURLToPath(event.senderFrame.url));
    return process.platform === 'win32' ? senderPath.toLowerCase() === RENDERER_FILE.toLowerCase() : senderPath === RENDERER_FILE;
  } catch { return false; }
}
function assertTrustedMainFrame(event) { if (!isTrustedMainFrame(event)) throw new Error('UNTRUSTED_IPC_SENDER'); }
function getApiBaseUrl() {
  const base = new URL(process.env.IQDWS_API_BASE_URL || 'http://127.0.0.1:3000');
  if (!['http:', 'https:'].includes(base.protocol) || base.username || base.password || base.search || base.hash) throw new Error('INVALID_API_CONFIGURATION');
  if (base.protocol !== 'https:' && !['localhost', '127.0.0.1', '[::1]'].includes(base.hostname)) throw new Error('HTTPS_REQUIRED_FOR_REMOTE_API');
  base.pathname = `${base.pathname.replace(/\/+$/, '')}/`;
  return base;
}
function apiUrl(pathname) { return new URL(pathname.replace(/^\/+/, ''), getApiBaseUrl()); }
async function apiRequest(pathname, { method = 'GET', body, token } = {}) {
  const headers = { accept: 'application/json' };
  if (body !== undefined) headers['content-type'] = 'application/json';
  if (token) headers.authorization = `Bearer ${token}`;
  const response = await fetch(apiUrl(pathname), { method, headers, body: body === undefined ? undefined : JSON.stringify(body), redirect: 'error', signal: AbortSignal.timeout(10000) });
  if (response.status === 204) return null;
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw Object.assign(new Error(payload?.error?.message || 'API_REQUEST_FAILED'), { code: payload?.error?.code || 'API_REQUEST_FAILED', status: response.status });
  return payload;
}
async function persistRefreshToken(token) {
  if (!safeStorage.isEncryptionAvailable()) throw Object.assign(new Error('OS_CREDENTIAL_ENCRYPTION_UNAVAILABLE'), { code: 'OS_CREDENTIAL_ENCRYPTION_UNAVAILABLE' });
  const encrypted = safeStorage.encryptString(token);
  const tempFile = `${SESSION_FILE}.tmp`;
  await fs.writeFile(tempFile, encrypted, { mode: 0o600 });
  await fs.rename(tempFile, SESSION_FILE);
}
async function readRefreshToken() {
  if (!safeStorage.isEncryptionAvailable()) throw Object.assign(new Error('OS_CREDENTIAL_ENCRYPTION_UNAVAILABLE'), { code: 'OS_CREDENTIAL_ENCRYPTION_UNAVAILABLE' });
  try { return safeStorage.decryptString(await fs.readFile(SESSION_FILE)); }
  catch { await clearStoredSession(); return null; }
}
async function clearStoredSession() {
  accessToken = null;
  await fs.rm(SESSION_FILE, { force: true }).catch(() => {});
  await fs.rm(`${SESSION_FILE}.tmp`, { force: true }).catch(() => {});
}
async function resolveUser(token) {
  const result = await apiRequest('api/v1/auth/me', { token });
  return result.user;
}
async function acceptTokens(tokens) {
  const user = await resolveUser(tokens.accessToken);
  if (user.role !== 'system_admin') {
    try { await apiRequest('api/v1/auth/logout', { method: 'POST', token: tokens.accessToken }); } catch {}
    throw Object.assign(new Error('FORBIDDEN'), { code: 'FORBIDDEN' });
  }
  await persistRefreshToken(tokens.refreshToken);
  accessToken = tokens.accessToken;
  return { ok: true, user };
}
function requireAccessToken() {
  if (!accessToken) throw Object.assign(new Error('SESSION_EXPIRED'), { code: 'SESSION_EXPIRED' });
  return accessToken;
}

ipcMain.handle('iqdws:get-runtime', event => {
  assertTrustedMainFrame(event);
  return { application: 'IQDWS Admin', version: app.getVersion(), platform: process.platform };
});
ipcMain.handle('iqdws:auth-login', async (event, credentials) => {
  assertTrustedMainFrame(event);
  try {
    const tokens = await apiRequest('api/v1/auth/login', { method: 'POST', body: credentials });
    return await acceptTokens(tokens);
  } catch (error) { await clearStoredSession(); return { ok: false, code: error.code || 'AUTH_UNAVAILABLE' }; }
});
ipcMain.handle('iqdws:auth-restore', async event => {
  assertTrustedMainFrame(event);
  try {
    const refreshToken = await readRefreshToken();
    if (!refreshToken) return { ok: false, code: 'NO_SESSION' };
    const tokens = await apiRequest('api/v1/auth/refresh', { method: 'POST', body: { refreshToken } });
    return await acceptTokens(tokens);
  } catch (error) { await clearStoredSession(); return { ok: false, code: error.code || 'SESSION_EXPIRED' }; }
});
ipcMain.handle('iqdws:auth-change-password', async (event, credentials) => {
  assertTrustedMainFrame(event);
  try {
    const result = await apiRequest('api/v1/auth/change-password', { method: 'POST', body: credentials, token: requireAccessToken() });
    return { ok: true, user: result.user };
  } catch (error) { return { ok: false, code: error.code || 'AUTH_UNAVAILABLE' }; }
});
ipcMain.handle('iqdws:auth-logout', async event => {
  assertTrustedMainFrame(event);
  try { if (accessToken) await apiRequest('api/v1/auth/logout', { method: 'POST', token: accessToken }); }
  catch { /* Local credentials are always cleared even when the API is unreachable. */ }
  await clearStoredSession();
  return { ok: true };
});
ipcMain.handle('iqdws:admin-configuration', async event => {
  assertTrustedMainFrame(event);
  try { return { ok: true, data: await apiRequest('api/v1/admin/configuration', { token: requireAccessToken() }) }; }
  catch (error) { return { ok: false, code: error.code || 'ADMIN_API_FAILED' }; }
});
ipcMain.handle('iqdws:admin-menu', async event => {
  assertTrustedMainFrame(event);
  try { return { ok: true, data: await apiRequest('api/v1/admin/menu', { token: requireAccessToken() }) }; }
  catch (error) { return { ok: false, code: error.code || 'ADMIN_API_FAILED' }; }
});
ipcMain.handle('iqdws:admin-update-setting', async (event, input) => {
  assertTrustedMainFrame(event);
  try {
    const key = String(input?.key || '');
    if (!/^(maintenanceBanner|supportEmail)$/.test(key)) throw Object.assign(new Error('SETTING_KEY_NOT_ALLOWED'), { code: 'SETTING_KEY_NOT_ALLOWED' });
    return { ok: true, data: await apiRequest(`api/v1/admin/settings/${key}`, {
      method: 'PUT', body: { value: input.value, expectedVersion: input.expectedVersion }, token: requireAccessToken()
    }) };
  } catch (error) { return { ok: false, code: error.code || 'ADMIN_API_FAILED' }; }
});
ipcMain.handle('iqdws:admin-update-theme', async (event, input) => {
  assertTrustedMainFrame(event);
  try { return { ok: true, data: await apiRequest('api/v1/admin/theme', { method: 'PUT', body: input, token: requireAccessToken() }) }; }
  catch (error) { return { ok: false, code: error.code || 'ADMIN_API_FAILED' }; }
});
ipcMain.handle('iqdws:admin-audit', async (event, query = {}) => {
  assertTrustedMainFrame(event);
  try {
    const params = new URLSearchParams();
    if (query.limit) params.set('limit', String(query.limit));
    if (query.before) params.set('before', String(query.before));
    return { ok: true, data: await apiRequest(`api/v1/admin/audit?${params}`, { token: requireAccessToken() }) };
  } catch (error) { return { ok: false, code: error.code || 'ADMIN_API_FAILED' }; }
});

function installNavigationGuards(contents) {
  contents.setWindowOpenHandler(() => ({ action: 'deny' }));
  contents.on('will-navigate', (event, targetUrl) => {
    try {
      const targetPath = path.resolve(fileURLToPath(targetUrl));
      const allowed = process.platform === 'win32' ? targetPath.toLowerCase() === RENDERER_FILE.toLowerCase() : targetPath === RENDERER_FILE;
      if (!allowed) event.preventDefault();
    } catch { event.preventDefault(); }
  });
  contents.on('will-attach-webview', event => event.preventDefault());
}
function createMainWindow() {
  const window = new BrowserWindow({ width: 1440, height: 900, minWidth: 1100, minHeight: 700, show: false, autoHideMenuBar: true, backgroundColor: '#f3f5f8', webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, nodeIntegration: false, sandbox: true, webSecurity: true, allowRunningInsecureContent: false, webviewTag: false, devTools: !app.isPackaged } });
  window.once('ready-to-show', () => window.show());
  window.loadFile(RENDERER_FILE);
  return window;
}
app.whenReady().then(() => {
  session.defaultSession.setPermissionRequestHandler((_contents, _permission, callback) => callback(false));
  session.defaultSession.setPermissionCheckHandler(() => false);
  app.on('web-contents-created', (_event, contents) => installNavigationGuards(contents));
  createMainWindow();
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createMainWindow(); });
}).catch(error => { console.error(`${APP_ID} startup failed:`, error.message); app.quit(); });
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
