const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  openNotesWindow: () => ipcRenderer.invoke('open-notes-window'),
  openInFinder: (filePath) => ipcRenderer.invoke('open-in-finder', filePath),
  launchAbleton: (filePath) => ipcRenderer.invoke('launch-ableton', filePath),
  scanProjects: (dirPath) => ipcRenderer.invoke('scan-projects', dirPath),
  getDbData: () => ipcRenderer.invoke('get-db-data'),
  saveDbData: (data) => ipcRenderer.invoke('save-db-data', data),
  selectDirectory: () => ipcRenderer.invoke('select-directory'),
  selectImageFile: () => ipcRenderer.invoke('select-image-file'),
  updateWatcher: (dir) => ipcRenderer.invoke('update-watcher', dir),
  onProjectsChanged: (callback) => {
    ipcRenderer.on('projects-changed', callback);
    return () => {
      ipcRenderer.removeListener('projects-changed', callback);
    };
  }
});
