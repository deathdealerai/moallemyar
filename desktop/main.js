/**
 * معلم‌یار — پوستهٔ دسکتاپ ویندوز (Electron) — کار ۵۹/بند ۶
 * طراحی و توسعه: مهدی همتی علمدارلو — © ۱۴۰۵
 */
const { app, BrowserWindow, shell, Menu } = require('electron');
const path = require('node:path');
const { startServer } = require('./serve');

let server = null;

async function createWindow() {
  server = await startServer(path.join(__dirname, 'web'));
  const win = new BrowserWindow({
    width: 1180,
    height: 820,
    minWidth: 380,
    minHeight: 560,
    backgroundColor: '#F5F4FB',
    title: 'معلم‌یار',
    autoHideMenuBar: true,
    webPreferences: { contextIsolation: true, nodeIntegration: false, spellcheck: false },
  });
  Menu.setApplicationMenu(null);
  // هر پیوند بیرونی در مرورگر پیش‌فرض باز شود، نه داخل برنامه
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/i.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  await win.loadURL(server.url);
}

app.whenReady().then(createWindow).catch((e) => {
  console.error('راه‌اندازی معلم‌یار ناموفق:', e);
  app.quit();
});

app.on('window-all-closed', async () => {
  if (server) await server.close();
  if (process.platform !== 'darwin') app.quit();
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) createWindow();
});
