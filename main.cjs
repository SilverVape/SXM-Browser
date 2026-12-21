const { app, BrowserWindow, ipcMain, shell, dialog } = require('electron');
const path = require('path');
const fs = require('fs');
const chokidar = require('chokidar');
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
    minWidth: 1100,
    minHeight: 680,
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
const { Menu, Tray, nativeImage } = require('electron');

function createTray() {
  const iconCandidates = [
    path.join(__dirname, 'build/icon.png'),
    path.join(__dirname, 'public/favicon.svg'),
    path.join(__dirname, 'public/vite.svg')
  ];
  const iconPath = iconCandidates.find(p => fs.existsSync(p));
  if (iconPath) {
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
const { analyzeAudioFile, findProjects, extractAbletonMeta, extractFLPMeta } = require('./scanner.cjs');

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
    ignored: (filePath) => /(^|[\/\\])\./.test(filePath) || filePath.includes(`${path.sep}.sxm`),
  });

  const isRelevantFile = (filePath) => {
    if (!filePath) return true;
    const lower = filePath.toLowerCase();
    return lower.endsWith('.als') || lower.endsWith('.flp') || lower.endsWith('.wav') || lower.endsWith('.mp3') || lower.endsWith('.flac');
  };

  let timeout;
  const triggerRefresh = (filePath) => {
    if (filePath && !isRelevantFile(filePath)) return;
    clearTimeout(timeout);
    timeout = setTimeout(() => {
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('projects-changed');
      }
      if (notesWindow && !notesWindow.isDestroyed()) {
        notesWindow.webContents.send('projects-changed');
      }
    }, 1200);
  };

  projectWatcher.on('addDir', () => triggerRefresh(null));
  projectWatcher.on('unlinkDir', () => triggerRefresh(null));
  projectWatcher.on('add', (p) => triggerRefresh(p));
  projectWatcher.on('unlink', (p) => triggerRefresh(p));
  projectWatcher.on('change', (p) => triggerRefresh(p));
}

ipcMain.on('ondragstart', (event, filePath) => {
  if (!filePath || !fs.existsSync(filePath)) return;
  const iconCandidates = [
    path.join(__dirname, 'build/icon.png'),
    path.join(__dirname, 'public/favicon.svg')
  ];
  const iconPath = iconCandidates.find(p => fs.existsSync(p));
  const icon = iconPath ? nativeImage.createFromPath(iconPath).resize({ width: 32, height: 32 }) : nativeImage.createEmpty();
  event.sender.startDrag({
    file: filePath,
    icon
  });
});

ipcMain.handle('open-notes-window', () => {
  createNotesWindow();
});

ipcMain.handle('open-in-finder', (event, filePath) => {
  shell.showItemInFolder(filePath);
});

ipcMain.handle('launch-ableton', async (event, filePath) => {
  const err = await shell.openPath(filePath);
  if (err) {
    console.error('Error launching project:', err);
    return { success: false, error: err };
  }
  return { success: true };
});

function findDawTemplate(daw) {
  try {
    const apps = fs.readdirSync('/Applications');
    if (daw === 'ableton') {
      const abletonApps = apps.filter(a => a.startsWith('Ableton Live') && a.endsWith('.app')).sort().reverse();
      for (const appName of abletonApps) {
        const candidates = [
          path.join('/Applications', appName, 'Contents/App-Resources/Builtin/Templates/DefaultLiveSet.als'),
          path.join('/Applications', appName, 'Contents/App-Resources/Core Library/Templates/8-Track Template.als'),
        ];
        for (const c of candidates) {
          if (fs.existsSync(c)) return c;
        }
      }
    } else {
      const flApps = apps.filter(a => a.startsWith('FL Studio') && a.endsWith('.app')).sort().reverse();
      for (const appName of flApps) {
        const candidates = [
          path.join('/Applications', appName, 'Contents/Resources/FL/Data/Templates/Empty/Empty.flp'),
          path.join('/Applications', appName, 'Contents/Resources/FL/Data/Templates/Minimal/Empty/Empty.flp'),
        ];
        for (const c of candidates) {
          if (fs.existsSync(c)) return c;
        }
      }
    }
  } catch (err) {
    console.error('Error finding DAW template:', err);
  }
  return null;
}

ipcMain.handle('create-daw-project', async (event, payload) => {
  try {
    const { baseDir, folderName, songName, daw = 'fl-studio', openNow = true } = payload || {};
    if (!baseDir || !songName || !songName.trim()) {
      return { success: false, error: 'Missing projects folder or song name.' };
    }
    const sanitize = (s) => s.trim().replace(/[<>:"/\\|?*\x00-\x1F]/g, '').replace(/\.+$/g, '').trim();
    const safeSong = sanitize(songName);
    const safeFolder = folderName ? sanitize(folderName) : '';
    if (!safeSong) {
      return { success: false, error: 'Invalid song name.' };
    }

    const ext = daw === 'ableton' ? '.als' : '.flp';
    const templatePath = findDawTemplate(daw);
    if (!templatePath) {
      return {
        success: false,
        error: `Could not find an installed ${daw === 'ableton' ? 'Ableton Live' : 'FL Studio'} template in /Applications.`,
      };
    }

    const projectDir = safeFolder
      ? path.join(baseDir, safeFolder, safeSong)
      : path.join(baseDir, safeSong);
    const projectFilePath = path.join(projectDir, `${safeSong}${ext}`);

    if (fs.existsSync(projectFilePath)) {
      if (openNow) await shell.openPath(projectFilePath);
      return { success: true, projectDir, projectFilePath, alreadyExists: true };
    }

    fs.mkdirSync(projectDir, { recursive: true });
    fs.copyFileSync(templatePath, projectFilePath);

    if (openNow) {
      const err = await shell.openPath(projectFilePath);
      if (err) {
        return { success: true, projectDir, projectFilePath, openError: err };
      }
    }
    return { success: true, projectDir, projectFilePath };
  } catch (err) {
    console.error('Error creating DAW project:', err);
    return { success: false, error: err.message };
  }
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

ipcMain.handle('select-audio-file', async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    properties: ['openFile'],
    filters: [
      { name: 'Audio', extensions: ['wav', 'mp3', 'flac', 'aiff', 'm4a'] }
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
let metadataQueuedIds = new Set();
let isProcessingQueue = false;

async function processMetadataQueue() {
  if (isProcessingQueue || metadataQueue.length === 0) return;
  isProcessingQueue = true;

  const cachePath = path.join(app.getPath('userData'), 'bpm-cache.json');
  let bpmCache = {};
  try { bpmCache = JSON.parse(fs.readFileSync(cachePath, 'utf8')); } catch(e) {}
  let cacheDirty = false;
  let pendingBatch = [];

  const flushBatch = () => {
    if (pendingBatch.length > 0 && mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('metadata-updated', pendingBatch);
      pendingBatch = [];
    }
    if (cacheDirty) {
      try { fs.writeFileSync(cachePath, JSON.stringify(bpmCache), 'utf8'); } catch(e) {}
      cacheDirty = false;
    }
  };

  while (metadataQueue.length > 0) {
    const project = metadataQueue.shift();
    metadataQueuedIds.delete(project.id);
    let updated = false;

    const cachedEntry = bpmCache[project.projectFilePath];
    const alreadyMetaScanned = cachedEntry && cachedEntry.mtime === project.lastModified && cachedEntry.scanned;

    // Process BPM & Plugins once per file mtime
    if (!alreadyMetaScanned) {
      try {
        let meta = { bpm: null, plugins: [] };
        if (project.type === 'ableton') {
          meta = await extractAbletonMeta(project.projectFilePath);
        } else if (project.type === 'fl-studio') {
          meta = await extractFLPMeta(project.projectFilePath);
        }
        if (meta.bpm) project.bpm = meta.bpm;
        project.plugins = meta.plugins || [];
        bpmCache[project.projectFilePath] = {
          mtime: project.lastModified,
          bpm: project.bpm,
          plugins: project.plugins,
          scanned: true
        };
        cacheDirty = true;
        if (meta.bpm || (meta.plugins && meta.plugins.length > 0)) {
          updated = true;
        }
      } catch (e) {
        console.error("Error extracting DAW metadata in background:", e);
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
          project.detectedLufs = result.lufs ?? null;
          project.detectedPeakDb = result.peak_db ?? null;
          updated = true;
        }
      } catch (e) {
        console.error("Error extracting Audio in background:", e);
      }
    }

    if (updated) {
      pendingBatch.push(project);
      if (pendingBatch.length >= 8) {
        flushBatch();
      }
    }
  }

  flushBatch();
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

    // Find newest project file (.flp or .als)
    const files = await fs.readdir(projectPath);
    const projCandidates = files.filter(f => f.toLowerCase().endsWith('.flp') || f.toLowerCase().endsWith('.als'));
    if (projCandidates.length === 0) return { success: false, error: 'No project file found' };
    const withStats = await Promise.all(projCandidates.map(async (f) => ({
      name: f,
      mtimeMs: (await fs.stat(path.join(projectPath, f))).mtimeMs
    })));
    withStats.sort((a, b) => b.mtimeMs - a.mtimeMs);
    const projFile = withStats[0].name;

    const timestamp = Date.now().toString();
    const milestonesDir = path.join(projectPath, '.sxm', 'milestones');
    const milestoneDir = path.join(milestonesDir, timestamp);

    await fs.mkdir(milestoneDir, { recursive: true });

    // Copy project file
    const projExt = path.extname(projFile);
    await fs.copyFile(path.join(projectPath, projFile), path.join(milestoneDir, `project${projExt}`));

    // Copy wav/mp3/flac bounce if provided
    let hasAudio = false;
    let audioExt = null;
    if (sourceWav) {
      try {
        audioExt = path.extname(sourceWav);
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
      audioExt: audioExt,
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
    
    // Find newest current project file to replace
    const files = await fs.readdir(projectPath);
    const projCandidates = files.filter(f => f.toLowerCase().endsWith('.flp') || f.toLowerCase().endsWith('.als'));
    let currProjFile = null;
    if (projCandidates.length > 0) {
      const withStats = await Promise.all(projCandidates.map(async (f) => ({
        name: f,
        mtimeMs: (await fs.stat(path.join(projectPath, f))).mtimeMs
      })));
      withStats.sort((a, b) => b.mtimeMs - a.mtimeMs);
      currProjFile = withStats[0].name;
    }
    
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
      
      // Enqueue projects missing metadata (deduplicated)
      for (const proj of projects) {
        const cached = bpmCache[proj.projectFilePath];
        const needsMeta = !(cached && cached.mtime === proj.lastModified && cached.scanned);
        const needsAudio = proj.wavFiles && proj.wavFiles.length > 0 && !proj.detectedEnergy;
        if ((needsMeta || needsAudio) && !metadataQueuedIds.has(proj.id)) {
          metadataQueuedIds.add(proj.id);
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
  if (notesWindow && !notesWindow.isDestroyed() && event.sender !== notesWindow.webContents) {
    notesWindow.webContents.send('projects-changed');
  }
  if (mainWindow && !mainWindow.isDestroyed() && event.sender !== mainWindow.webContents) {
    mainWindow.webContents.send('projects-changed');
  }
  return true;
});

ipcMain.handle('analyze-audio', async (event, dir, wavPath, created) => {
  return await analyzeAudioFile(dir, wavPath, created);
});
