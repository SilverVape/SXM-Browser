const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  startDrag: (filePath) => ipcRenderer.send('ondragstart', filePath),
  openNotesWindow: () => ipcRenderer.invoke('open-notes-window'),
  openInFinder: (filePath) => ipcRenderer.invoke('open-in-finder', filePath),
  launchAbleton: (filePath) => ipcRenderer.invoke('launch-ableton', filePath),
  createDawProject: (payload) => ipcRenderer.invoke('create-daw-project', payload),
  scanProjects: (dirPaths) => ipcRenderer.invoke('scan-projects', dirPaths),
  analyzeAudio: (dir, wavPath, created) => ipcRenderer.invoke('analyze-audio', dir, wavPath, created),
  getDbData: () => ipcRenderer.invoke('get-db-data'),
  saveDbData: (data) => ipcRenderer.invoke('save-db-data', data),
  selectDirectory: () => ipcRenderer.invoke('select-directory'),
  selectImageFile: () => ipcRenderer.invoke('select-image-file'),
  selectAudioFile: () => ipcRenderer.invoke('select-audio-file'),
  updateWatcher: (dir) => ipcRenderer.invoke('update-watcher', dir),
  renderFLProject: (flpPath) => ipcRenderer.invoke('render-fl-project', flpPath),
  renameProject: (oldPath, newName) => ipcRenderer.invoke('rename-project', oldPath, newName),
  sendToVault: (filePath, vaultPath, projectName) => ipcRenderer.invoke('send-to-vault', filePath, vaultPath, projectName),
  addMoodboardImage: (projectPath) => ipcRenderer.invoke('add-moodboard-image', projectPath),
  saveMilestone: (projectPath, note, sourceWav) => ipcRenderer.invoke('save-milestone', projectPath, note, sourceWav),
  restoreMilestone: (projectPath, milestoneId) => ipcRenderer.invoke('restore-milestone', projectPath, milestoneId),
  onProjectsChanged: (callback) => {
    ipcRenderer.on('projects-changed', callback);
    return () => {
      ipcRenderer.removeListener('projects-changed', callback);
    };
  },
  onMetadataUpdated: (callback) => {
    const subscription = (event, project) => callback(project);
    ipcRenderer.on('metadata-updated', subscription);
    return () => {
      ipcRenderer.removeListener('metadata-updated', subscription);
    };
  }
});
