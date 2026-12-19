const { app, BrowserWindow } = require('electron');
const path = require('node:path');
const fs = require('node:fs');

// Reuse whichever user-data folder the previous desktop build created.
const appDataDirectory = app.getPath('appData');
const previousDataFolders = [
  path.join(appDataDirectory, 'BLOCK WORLD'),
  path.join(appDataDirectory, 'react-vite-tailwind'),
];
const existingDataFolder = previousDataFolders.find((folder) => fs.existsSync(folder));
app.setPath('userData', existingDataFolder || previousDataFolders[0]);

function createWindow() {
  const win = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 900,
    minHeight: 600,
    title: 'BLOCK WORLD – نسخه دوم',
    icon: path.join(__dirname, 'assets', 'block-world.ico'),
    backgroundColor: '#111827',
    autoHideMenuBar: true,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });

  win.loadFile(path.join(__dirname, 'dist', 'index.html'));
}

app.whenReady().then(() => {
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
