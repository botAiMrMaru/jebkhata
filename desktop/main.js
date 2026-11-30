'use strict';

const { app, BrowserWindow, shell, Menu } = require('electron');
const path = require('path');

const TITLE = 'Jebkhata';

function createWindow() {
  const win = new BrowserWindow({
    width: 1280,
    height: 840,
    minWidth: 880,
    minHeight: 600,
    title: TITLE,
    icon: path.join(__dirname, 'icon.png'),
    autoHideMenuBar: true,
    show: false,
    backgroundColor: '#050505',
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
      devTools: false,
      spellcheck: true
    }
  });

  Menu.setApplicationMenu(null);
  win.setTitle(TITLE);
  win.on('page-title-updated', (e) => { e.preventDefault(); win.setTitle(TITLE); });
  win.once('ready-to-show', () => win.show());
  win.webContents.setUserAgent(win.webContents.getUserAgent() + ' JebkhataDesktop/1.0.0');

  win.webContents.setWindowOpenHandler(({ url }) => {
    try {
      const u = new URL(url);
      if (u.protocol === 'https:' || u.protocol === 'mailto:' || u.protocol === 'tel:') {
        shell.openExternal(url);
      }
    } catch (e) {}
    return { action: 'deny' };
  });

  win.webContents.on('will-navigate', (e, url) => {
    if (url.startsWith('file:') || url.startsWith('app:')) return;
    e.preventDefault();
    try { shell.openExternal(url); } catch (err) {}
  });
  win.webContents.on('devtools-opened', () => win.webContents.closeDevTools());
  win.webContents.on('before-input-event', (event, input) => {
    const key = (input.key || '').toLowerCase();
    if (key === 'f12') event.preventDefault();
    if (input.control && input.shift && (key === 'i' || key === 'j' || key === 'c')) event.preventDefault();
  });

  win.loadFile(path.join(__dirname, 'site', 'index.html'));
}

app.setName(TITLE);
app.on('window-all-closed', () => app.quit());
app.whenReady().then(createWindow);
