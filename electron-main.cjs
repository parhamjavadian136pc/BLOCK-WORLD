const { app, BrowserWindow } = require('electron');
const path = require('node:path');

// Keep the original Windows save folder so the version-two desktop build
// can continue using worlds created by the previous BLOCK WORLD release.
app.setPath('userData', path.join(app.getPath('appData'), 'BLOCK WORLD'));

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
