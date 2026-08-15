const { app, BrowserWindow, ipcMain, shell, dialog } = require('electron');
const path = require('path');
const fs = require('fs');
const chokidar = require('chokidar');
const zlib = require('zlib');
const { XMLParser } = require('fast-xml-parser');
const nodemailer = require('nodemailer');
const dotenv = require('dotenv');

dotenv.config();

let mainWindow;
let notesWindow;
let projectWatcher = null;

const isDev = !app.isPackaged && process.env.NODE_ENV !== 'production';

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    titleBarStyle: 'hiddenInset',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      webSecurity: false,
    },
  });

  if (isDev) {
    mainWindow.loadURL('http://localhost:5173');
    // mainWindow.webContents.openDevTools();
  } else {
    mainWindow.loadFile(path.join(__dirname, 'dist', 'index.html'));
  }
}

function createNotesWindow() {
  if (notesWindow) {
    notesWindow.focus();
    return;
  }

  notesWindow = new BrowserWindow({
    width: 800,
    height: 600,
    alwaysOnTop: true,
    titleBarStyle: 'hiddenInset',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      webSecurity: false,
    },
  });

  const url = isDev 
    ? 'http://localhost:5173/#/notes' 
    : `file://${path.join(__dirname, 'dist', 'index.html')}#/notes`;
    
  notesWindow.loadURL(url);

  notesWindow.on('closed', () => {
    notesWindow = null;
  });
}

let tray = null;
const { Menu, Tray } = require('electron');

function createTray() {
  // Use a generic icon for now, would typically be a 16x16 png
  // In dev, we might not have the icon, so we use a fallback or skip if missing
  const iconPath = path.join(__dirname, 'public/vite.svg'); // Just an existing fallback
  if (fs.existsSync(iconPath)) {
    tray = new Tray(iconPath);
    const contextMenu = Menu.buildFromTemplate([
      { label: 'Show App', click: () => {
          if (mainWindow) mainWindow.show();
          else createWindow();
        } 
      },
      { label: 'Floating Notes', click: () => createNotesWindow() },
      { type: 'separator' },
      { label: 'Quit', click: () => app.quit() }
    ]);
    tray.setToolTip('SXM Browser');
    tray.setContextMenu(contextMenu);
  }
}

const { startWatcher } = require('./mailer.cjs');

app.whenReady().then(() => {
  createWindow();
  createTray();
  
  // Start watcher using saved db path if available
  const dbPath = path.join(app.getPath('userData'), 'kshmr-db.json');
  if (fs.existsSync(dbPath)) {
    const data = JSON.parse(fs.readFileSync(dbPath, 'utf8'));
    const paths = data.scanPaths && data.scanPaths.length > 0 ? data.scanPaths : (data.projectsDir ? [data.projectsDir] : []);
    if (paths.length > 0) {
      startWatcher(paths);
      setupProjectWatcher(paths);
    }
  }

  app.on('activate', function () {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', function () {
  if (process.platform !== 'darwin') app.quit();
});

// IPC Handlers
function setupProjectWatcher(paths) {
  if (projectWatcher) {
    projectWatcher.close();
    projectWatcher = null;
  }
  if (!paths || paths.length === 0) return;

  projectWatcher = chokidar.watch(paths, {
    depth: 3,
    ignoreInitial: true,
    ignored: /(^|[\/\\])\../,
  });

  let timeout;
  const triggerRefresh = () => {
    clearTimeout(timeout);
    timeout = setTimeout(() => {
      if (mainWindow) {
        mainWindow.webContents.send('projects-changed');
      }
    }, 1000);
  };

  projectWatcher.on('addDir', triggerRefresh);
  projectWatcher.on('unlinkDir', triggerRefresh);
}

ipcMain.handle('open-notes-window', () => {
  createNotesWindow();
});

ipcMain.handle('open-in-finder', (event, filePath) => {
  shell.showItemInFolder(filePath);
});

ipcMain.handle('launch-ableton', (event, filePath) => {
  shell.openPath(filePath);
});

ipcMain.handle('select-directory', async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    properties: ['openDirectory']
  });
  return result.canceled ? null : result.filePaths[0];
});

ipcMain.handle('select-image-file', async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    properties: ['openFile'],
    filters: [
      { name: 'Images', extensions: ['jpg', 'jpeg', 'png', 'gif', 'webp'] }
    ]
  });
  return result.canceled ? null : result.filePaths[0];
});

ipcMain.handle('update-watcher', async (event, dirPath) => {
  const paths = Array.isArray(dirPath) ? dirPath : [dirPath];
  startWatcher(paths);
  setupProjectWatcher(paths);
  return true;
});

const { findProjects } = require('./scanner.cjs');

// Scanner handler
ipcMain.handle('scan-projects', async (event, dirPaths) => {
  if (!dirPaths) return [];
  
  const cachePath = path.join(app.getPath('userData'), 'bpm-cache.json');
  let bpmCache = {};
  if (fs.existsSync(cachePath)) {
    try {
      bpmCache = JSON.parse(fs.readFileSync(cachePath, 'utf8'));
    } catch(e) {}
  }

  const pathsToScan = Array.isArray(dirPaths) ? dirPaths : [dirPaths];
  let allProjects = [];
  
  for (const dirPath of pathsToScan) {
    if (fs.existsSync(dirPath)) {
      const projects = await findProjects(dirPath, dirPath, [], bpmCache);
      allProjects = allProjects.concat(projects);
    }
  }
  
  try {
    fs.writeFileSync(cachePath, JSON.stringify(bpmCache), 'utf8');
  } catch(e) {}

  return allProjects;
});

ipcMain.handle('get-db-data', () => {
  const dbPath = path.join(app.getPath('userData'), 'kshmr-db.json');
  if (fs.existsSync(dbPath)) {
    return JSON.parse(fs.readFileSync(dbPath, 'utf8'));
  }
  return { projects: {} };
});

ipcMain.handle('save-db-data', (event, data) => {
  const dbPath = path.join(app.getPath('userData'), 'kshmr-db.json');
  fs.writeFileSync(dbPath, JSON.stringify(data, null, 2), 'utf8');
  return true;
});
