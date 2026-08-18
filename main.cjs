const { app, BrowserWindow, ipcMain, shell, dialog } = require('electron');
const path = require('path');
const fs = require('fs');
const chokidar = require('chokidar');
const zlib = require('zlib');
const { XMLParser } = require('fast-xml-parser');
const nodemailer = require('nodemailer');
const dotenv = require('dotenv');
const { execFile } = require('child_process');
const util = require('util');
const execFileAsync = util.promisify(execFile);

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
const { analyzeAudioFile, findProjects, extractBPM, extractFLPBPM } = require('./scanner.cjs');

app.whenReady().then(() => {
  createWindow();
  createTray();
  
  // Database migration
  const oldDbPath = path.join(app.getPath('userData'), 'kshmr-db.json');
  const dbPath = path.join(app.getPath('userData'), 'sxm-db.json');
  
  if (fs.existsSync(oldDbPath) && !fs.existsSync(dbPath)) {
    fs.renameSync(oldDbPath, dbPath);
  }

  // Start watcher using saved db path if available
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
  projectWatcher.on('add', triggerRefresh);
  projectWatcher.on('unlink', triggerRefresh);
  projectWatcher.on('change', triggerRefresh);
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

ipcMain.handle('render-fl-project', async (event, flpPath) => {
  try {
    const executablePath = '/Applications/FL Studio 2026.app/Contents/MacOS/OsxFL';
    // Run the FL Studio background renderer
    await execFileAsync(executablePath, ['/R', '/Eflac', flpPath]);
    return { success: true };
  } catch (error) {
    console.error('Error rendering FLP:', error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle('rename-project', async (event, oldPath, newName) => {
  try {
    const parentDir = path.dirname(oldPath);
    const newPath = path.join(parentDir, newName);
    await fs.promises.rename(oldPath, newPath);
    return { success: true, newPath };
  } catch (error) {
    console.error('Error renaming project:', error);
    return { success: false, error: error.message };
  }
});



let metadataQueue = [];
let isProcessingQueue = false;

async function processMetadataQueue() {
  if (isProcessingQueue || metadataQueue.length === 0) return;
  isProcessingQueue = true;
  
  const dbPath = path.join(app.getPath('userData'), 'sxm-db.json');
  const cachePath = path.join(app.getPath('userData'), 'bpmCache.json');

  while (metadataQueue.length > 0) {
    const project = metadataQueue.shift();
    let updated = false;
    
    // Process BPM
    if (!project.bpm) {
      try {
        if (project.type === 'ableton') {
          const bpm = await extractBPM(project.projectFilePath);
          if (bpm) { project.bpm = bpm; updated = true; }
        } else if (project.type === 'fl-studio') {
          const bpm = await extractFLPBPM(project.projectFilePath);
          if (bpm) { project.bpm = bpm; updated = true; }
        }

        // Update bpmCache
        if (updated) {
           let bpmCache = {};
           try { bpmCache = JSON.parse(fs.readFileSync(cachePath, 'utf8')); } catch(e) {}
           bpmCache[project.projectFilePath] = { mtime: project.lastModified, bpm: project.bpm };
           fs.writeFileSync(cachePath, JSON.stringify(bpmCache), 'utf8');
        }
      } catch (e) {
        console.error("Error extracting BPM in background:", e);
      }
    }
    
    // Process Audio Analysis
    if (project.wavFiles && project.wavFiles.length > 0 && !project.detectedEnergy) {
      try {
        const topWav = project.wavFiles[0];
        const result = await analyzeAudioFile(project.path, topWav.path, topWav.created);
        if (result) {
          project.detectedKey = result.key;
          project.detectedEnergy = result.energy;
          updated = true;
        }
      } catch (e) {
        console.error("Error extracting Audio in background:", e);
      }
    }
    
    if (updated && mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('metadata-updated', project);
    }
  }
  
  isProcessingQueue = false;
}


// Scanner handler
ipcMain.handle('send-to-vault', async (event, sourcePath, vaultPath, projectName) => {
  try {
    const fs = require('fs').promises;
    const path = require('path');
    
    // Check if vault directory exists, if not create it
    try {
      await fs.access(vaultPath);
    } catch {
      await fs.mkdir(vaultPath, { recursive: true });
    }
    
    const ext = path.extname(sourcePath);
    let destFileName = `${projectName}${ext}`;
    
    // Check if file already exists in vault, append timestamp if so
    let destPath = path.join(vaultPath, destFileName);
    try {
      await fs.access(destPath);
      // File exists
      destFileName = `${projectName}_${Date.now()}${ext}`;
      destPath = path.join(vaultPath, destFileName);
    } catch {
      // File doesn't exist, we are good
    }
    
    await fs.copyFile(sourcePath, destPath);
    return { success: true };
  } catch (error) {
    console.error('Error in send-to-vault:', error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle('add-moodboard-image', async (event, projectPath) => {
  try {
    const { canceled, filePaths } = await dialog.showOpenDialog({
      properties: ['openFile'],
      filters: [{ name: 'Images', extensions: ['jpg', 'png', 'jpeg', 'webp'] }]
    });
    if (canceled || filePaths.length === 0) return { success: false, error: 'Cancelled' };
    
    const fs = require('fs').promises;
    const path = require('path');
    const moodboardPath = path.join(projectPath, '.sxm', 'moodboard');
    
    try { await fs.access(moodboardPath); } 
    catch { await fs.mkdir(moodboardPath, { recursive: true }); }
    
    const sourcePath = filePaths[0];
    const destPath = path.join(moodboardPath, path.basename(sourcePath));
    
    await fs.copyFile(sourcePath, destPath);
    return { success: true };
  } catch (error) {
    console.error('Error adding moodboard image:', error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle('save-milestone', async (event, projectPath, note, sourceWav) => {
  try {
    const fs = require('fs').promises;
    const path = require('path');
    
    // Find project file (.flp or .als)
    const files = await fs.readdir(projectPath);
    const projFile = files.find(f => f.toLowerCase().endsWith('.flp') || f.toLowerCase().endsWith('.als'));
    if (!projFile) return { success: false, error: 'No project file found' };
    
    const timestamp = Date.now().toString();
    const milestonesDir = path.join(projectPath, '.sxm', 'milestones');
    const milestoneDir = path.join(milestonesDir, timestamp);
    
    await fs.mkdir(milestoneDir, { recursive: true });
    
    // Copy project file
    const projExt = path.extname(projFile);
    await fs.copyFile(path.join(projectPath, projFile), path.join(milestoneDir, `project${projExt}`));
    
    // Copy wav bounce if provided
    let hasAudio = false;
    if (sourceWav) {
      try {
        const audioExt = path.extname(sourceWav);
        await fs.copyFile(sourceWav, path.join(milestoneDir, `bounce${audioExt}`));
        hasAudio = true;
      } catch (e) {
        console.error("Could not copy audio bounce:", e);
      }
    }
    
    // Read and update manifest
    const manifestPath = path.join(milestonesDir, 'manifest.json');
    let manifest = [];
    try {
      const data = await fs.readFile(manifestPath, 'utf8');
      manifest = JSON.parse(data);
    } catch (e) {}
    
    manifest.push({
      id: timestamp,
      timestamp: parseInt(timestamp),
      note: note,
      hasAudio: hasAudio,
      projectExt: projExt
    });
    
    await fs.writeFile(manifestPath, JSON.stringify(manifest, null, 2), 'utf8');
    
    return { success: true };
  } catch (error) {
    console.error('Error saving milestone:', error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle('restore-milestone', async (event, projectPath, milestoneId) => {
  try {
    const fs = require('fs').promises;
    const path = require('path');
    const fsSync = require('fs');
    
    const milestonesDir = path.join(projectPath, '.sxm', 'milestones');
    const manifestPath = path.join(milestonesDir, 'manifest.json');
    const data = await fs.readFile(manifestPath, 'utf8');
    const manifest = JSON.parse(data);
    
    const ms = manifest.find(m => m.id === milestoneId);
    if (!ms) return { success: false, error: 'Milestone not found' };
    
    const milestoneDir = path.join(milestonesDir, milestoneId);
    
    // Find current project file to replace
    const files = await fs.readdir(projectPath);
    const currProjFile = files.find(f => f.toLowerCase().endsWith('.flp') || f.toLowerCase().endsWith('.als'));
    
    if (currProjFile) {
      // Backup current just in case!
      const backupDir = path.join(projectPath, 'Backup');
      if (!fsSync.existsSync(backupDir)) await fs.mkdir(backupDir);
      await fs.copyFile(path.join(projectPath, currProjFile), path.join(backupDir, `${currProjFile}.bak`));
      
      // We overwrite the existing file so FL studio opens it with the same name, or we can replace it with the old name
      await fs.copyFile(path.join(milestoneDir, `project${ms.projectExt}`), path.join(projectPath, currProjFile));
    } else {
      // If deleted for some reason, just drop it there
      await fs.copyFile(path.join(milestoneDir, `project${ms.projectExt}`), path.join(projectPath, `Restored_Project${ms.projectExt}`));
    }
    
    return { success: true };
  } catch (error) {
    console.error('Error restoring milestone:', error);
    return { success: false, error: error.message };
  }
});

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
      
      // Enqueue projects missing metadata
      for (const proj of projects) {
        if (!proj.bpm || (proj.wavFiles && proj.wavFiles.length > 0 && !proj.detectedEnergy)) {
          metadataQueue.push(proj);
        }
      }
    }
  }
  
  // Start background processing without awaiting
  processMetadataQueue();
  
  try {
    fs.writeFileSync(cachePath, JSON.stringify(bpmCache), 'utf8');
  } catch(e) {}

  return allProjects;
});

ipcMain.handle('get-db-data', () => {
  const dbPath = path.join(app.getPath('userData'), 'sxm-db.json');
  if (fs.existsSync(dbPath)) {
    return JSON.parse(fs.readFileSync(dbPath, 'utf8'));
  }
  return { projects: {} };
});

ipcMain.handle('save-db-data', (event, data) => {
  const dbPath = path.join(app.getPath('userData'), 'sxm-db.json');
  fs.writeFileSync(dbPath, JSON.stringify(data, null, 2), 'utf8');
  return true;
});

ipcMain.handle('analyze-audio', async (event, dir, wavPath, created) => {
  return await analyzeAudioFile(dir, wavPath, created);
});
