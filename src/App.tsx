import React, { useState, useEffect } from 'react';
import { Search, FolderOpen, Play, Heart, FileAudio, ExternalLink, EyeOff, LayoutPanelLeft, Plus, Disc, Library, ListMusic } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

// Types
interface Project {
  id: string;
  name: string;
  path: string;
  type: 'ableton' | 'fl-studio';
  lastModified: number;
  backupCount: number;
  bpm: number | null;
  wavFiles: { name: string; path: string; created: number }[];
}

interface Collection {
  id: string;
  name: string;
  type: 'ep' | 'album' | 'playlist';
  projects: string[];
}

interface DbData {
  projectsDir?: string;
  collections?: Collection[];
  projects: Record<string, {
    notes: string;
    heart: boolean;
    active: boolean;
  }>;
}

function App() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [dbData, setDbData] = useState<DbData>({ projects: {} });
  const [search, setSearch] = useState('');
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);
  const [selectedCollectionId, setSelectedCollectionId] = useState<string>('all');
  const [showNewCollection, setShowNewCollection] = useState(false);
  const [newCollectionName, setNewCollectionName] = useState('');
  const [newCollectionType, setNewCollectionType] = useState<'ep' | 'album' | 'playlist'>('ep');
  const [privacyMode, setPrivacyMode] = useState(false);
  const [loading, setLoading] = useState(false);
  
  // Note that electronAPI is exposed via preload script
  const api = (window as any).electronAPI;

  const loadData = async () => {
    if (!api) return;
    setLoading(true);
    // Load DB
    const db = await api.getDbData();
    const loadedDbData = db || { projects: {} };
    setDbData(loadedDbData);

    // Scan using configured directory
    if (loadedDbData.projectsDir) {
      const scanResult = await api.scanProjects(loadedDbData.projectsDir);
      setProjects(scanResult);
    } else {
      setProjects([]);
    }
    setLoading(false);
  };

  const handleSelectDirectory = async () => {
    if (!api) return;
    const dir = await api.selectDirectory();
    if (dir) {
      const newData = { ...dbData, projectsDir: dir };
      saveDb(newData);
      await api.updateWatcher(dir);
      loadData();
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const saveDb = (newData: DbData) => {
    setDbData(newData);
    if (api) api.saveDbData(newData);
  };

  const toggleHeart = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    const current = dbData.projects[id] || { notes: '', heart: false, active: false };
    const newData = {
      ...dbData,
      projects: {
        ...dbData.projects,
        [id]: { ...current, heart: !current.heart }
      }
    };
    saveDb(newData);
  };

  const updateNotes = (id: string, notes: string) => {
    const current = dbData.projects[id] || { notes: '', heart: false, active: false };
    const newData = {
      ...dbData,
      projects: {
        ...dbData.projects,
        [id]: { ...current, notes }
      }
    };
    saveDb(newData);
  };

  const createCollection = () => {
    if (!newCollectionName.trim()) return;
    const newCollection: Collection = {
      id: Date.now().toString(),
      name: newCollectionName.trim(),
      type: newCollectionType,
      projects: []
    };
    const newData = {
      ...dbData,
      collections: [...(dbData.collections || []), newCollection]
    };
    saveDb(newData);
    setNewCollectionName('');
    setShowNewCollection(false);
  };

  const toggleProjectInCollection = (projectId: string, collectionId: string) => {
    if (collectionId === '') return;
    const collections = [...(dbData.collections || [])];
    const colIndex = collections.findIndex(c => c.id === collectionId);
    if (colIndex === -1) return;
    
    const col = { ...collections[colIndex] };
    if (col.projects.includes(projectId)) {
      col.projects = col.projects.filter(id => id !== projectId);
    } else {
      col.projects = [...col.projects, projectId];
    }
    
    collections[colIndex] = col;
    saveDb({ ...dbData, collections });
  };

  const openInFinder = (e: React.MouseEvent, path: string) => {
    e.stopPropagation();
    if (api) api.openInFinder(path);
  };

  const launchAbleton = (e: React.MouseEvent, path: string) => {
    e.stopPropagation();
    // Assuming we launch the .als file directly
    if (api) api.launchAbleton(path);
  };

  const openNotesWindow = () => {
    if (api) api.openNotesWindow();
  };

  const getHealthColor = (backupCount: number) => {
    if (backupCount > 10) return 'var(--health-green)';
    if (backupCount > 2) return 'var(--health-yellow)';
    return 'var(--health-red)';
  };

  const getHealthWidth = (backupCount: number) => {
    return Math.min(100, Math.max(10, backupCount * 5)) + '%';
  };

  const selectedProject = projects.find(p => p.id === selectedProjectId);
  const selectedDbInfo = selectedProjectId ? dbData.projects[selectedProjectId] : null;

  const filteredProjects = projects.filter(p => {
    const matchesSearch = p.name.toLowerCase().includes(search.toLowerCase());
    if (!matchesSearch) return false;
    
    if (selectedCollectionId !== 'all') {
      const col = (dbData.collections || []).find(c => c.id === selectedCollectionId);
      if (!col || !col.projects.includes(p.id)) return false;
    }
    
    return true;
  }).sort((a, b) => {
    // Sort hearts first
    const aHeart = dbData.projects[a.id]?.heart ? 1 : 0;
    const bHeart = dbData.projects[b.id]?.heart ? 1 : 0;
    if (aHeart !== bHeart) return bHeart - aHeart;
    
    // Then sort by last modified
    return b.lastModified - a.lastModified;
  });

  return (
    <div className="app-container">
      <div className="titlebar">
        <div className="titlebar-title">KSHMR Browser</div>
      </div>

      <div className="content-area">
        <div className="topbar glass-panel" style={{ margin: '0 24px 12px 24px', borderRadius: '12px' }}>
          <div className="search-bar">
            <Search size={18} />
            <input 
              type="text" 
              className="input" 
              style={{ background: 'transparent', border: 'none' }}
              placeholder="Search projects..." 
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
          </div>
          <div style={{ display: 'flex', gap: '12px' }}>
            <button className="button" onClick={() => setPrivacyMode(!privacyMode)}>
              <EyeOff size={16} /> Privacy
            </button>
            <button className="button" onClick={handleSelectDirectory} title="Change Projects Directory">
              <FolderOpen size={16} /> {dbData.projectsDir ? 'Change Folder' : 'Set Folder'}
            </button>
            <button className="button primary" onClick={loadData} disabled={!dbData.projectsDir}>
              {loading ? 'Scanning...' : 'Scan Projects'}
            </button>
          </div>
        </div>

        <div style={{ display: 'flex', flex: 1, overflow: 'hidden' }}>
          {/* Left Navigation Sidebar */}
          <div className="left-sidebar">
            <div 
              className={`collection-item ${selectedCollectionId === 'all' ? 'active' : ''}`}
              onClick={() => setSelectedCollectionId('all')}
            >
              <Library size={18} />
              <span>All Projects</span>
            </div>

            <div style={{ marginTop: '16px' }}>
              <div className="collection-header">
                <span>Collections</span>
                <button className="action-btn" onClick={() => setShowNewCollection(!showNewCollection)}>
                  <Plus size={14} />
                </button>
              </div>

              {showNewCollection && (
                <div style={{ background: 'rgba(0,0,0,0.2)', padding: '12px', borderRadius: '8px', marginBottom: '12px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  <input 
                    className="input" 
                    style={{ padding: '6px', fontSize: '12px' }} 
                    placeholder="Collection Name" 
                    value={newCollectionName}
                    onChange={e => setNewCollectionName(e.target.value)}
                    autoFocus
                  />
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <select 
                      className="collection-select" 
                      style={{ flex: 1 }}
                      value={newCollectionType}
                      onChange={e => setNewCollectionType(e.target.value as any)}
                    >
                      <option value="ep">EP</option>
                      <option value="album">Album</option>
                      <option value="playlist">Playlist</option>
                    </select>
                    <button className="button primary" style={{ padding: '4px 8px', fontSize: '12px' }} onClick={createCollection}>Add</button>
                  </div>
                </div>
              )}

              {(dbData.collections || []).map(col => (
                <div 
                  key={col.id} 
                  className={`collection-item ${selectedCollectionId === col.id ? 'active' : ''}`}
                  onClick={() => setSelectedCollectionId(col.id)}
                >
                  {col.type === 'ep' ? <Disc size={16} /> : col.type === 'album' ? <Library size={16} /> : <ListMusic size={16} />}
                  <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{col.name}</span>
                  <span className="collection-badge">{col.projects.length}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="main-content">
            {projects.length === 0 && !loading ? (
              <div className="empty-state">
                <FolderOpen className="empty-icon" />
                <h3>{dbData.projectsDir ? 'No Projects Found' : 'No Folder Selected'}</h3>
                <p>
                  {dbData.projectsDir 
                    ? 'No Ableton or FL Studio sets were found in the selected folder.' 
                    : 'Click "Set Folder" to select your master projects directory.'}
                </p>
                {!dbData.projectsDir && (
                  <button className="button primary" style={{ marginTop: '16px' }} onClick={handleSelectDirectory}>
                    Select Projects Folder
                  </button>
                )}
              </div>
            ) : (
              <div className="project-list">
                <AnimatePresence>
                  {filteredProjects.map(project => (
                    <motion.div 
                      layout
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.95 }}
                      key={project.id} 
                      className={`project-item glass-panel ${selectedProjectId === project.id ? 'active-item' : ''}`}
                      onClick={() => setSelectedProjectId(project.id)}
                    >
                      <div className="project-info">
                        <div className="project-title">
                          <span className={privacyMode ? 'privacy-blur' : ''}>{project.name}</span>
                          <span className="badge" style={{ background: project.type === 'fl-studio' ? 'rgba(255, 100, 0, 0.2)' : 'rgba(255, 255, 255, 0.05)', color: project.type === 'fl-studio' ? '#ff8c00' : 'var(--text-muted)' }}>
                            {project.type === 'fl-studio' ? 'FL Studio' : 'Ableton'}
                          </span>
                          {project.wavFiles && project.wavFiles.length > 0 && (
                            <FileAudio size={14} color="var(--accent)" />
                          )}
                        </div>
                        <div className="project-meta">
                          <span className="badge">{project.bpm ? `${project.bpm} BPM` : 'BPM Unknown'}</span>
                          <span>Last modified: {new Date(project.lastModified).toLocaleDateString()}</span>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <span>Health:</span>
                            <div className="health-bar-container">
                              <div 
                                className="health-bar" 
                                style={{ 
                                  width: getHealthWidth(project.backupCount),
                                  background: getHealthColor(project.backupCount)
                                }}
                              />
                            </div>
                            <span style={{ fontSize: '10px' }}>({project.backupCount})</span>
                          </div>
                        </div>
                      </div>
                      
                      <div className="project-actions">
                        {(dbData.collections || []).length > 0 && (
                          <select 
                            className="collection-select"
                            style={{ opacity: 0.8 }}
                            onChange={(e) => toggleProjectInCollection(project.id, e.target.value)}
                            value=""
                          >
                            <option value="" disabled>Add to...</option>
                            {(dbData.collections || []).map(col => (
                              <option key={col.id} value={col.id}>
                                {col.projects.includes(project.id) ? '✓ ' : ''}{col.name}
                              </option>
                            ))}
                          </select>
                        )}
                        <button 
                          className={`action-btn heart ${dbData.projects[project.id]?.heart ? 'active' : ''}`} 
                          onClick={(e) => toggleHeart(e, project.id)}
                        >
                          <Heart size={18} fill={dbData.projects[project.id]?.heart ? 'currentColor' : 'none'} />
                        </button>
                        <button className="action-btn" onClick={(e) => launchAbleton(e, project.path)} title="Launch Project">
                          <Play size={18} />
                        </button>
                        <button className="action-btn" onClick={(e) => openInFinder(e, project.path)} title="Open in Finder">
                          <ExternalLink size={18} />
                        </button>
                      </div>
                    </motion.div>
                  ))}
                </AnimatePresence>
              </div>
            )}
          </div>

          {/* Sidebar */}
          {selectedProjectId && selectedProject && (
            <motion.div 
              initial={{ x: 300, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              className="sidebar"
            >
              <div className="sidebar-header">
                <div className="sidebar-title">Project Details</div>
                <button className="action-btn" onClick={openNotesWindow} title="Pop out notes">
                  <LayoutPanelLeft size={18} />
                </button>
              </div>
              
              <div className="notes-area">
                <div style={{ paddingBottom: '16px', borderBottom: '1px solid var(--panel-border)' }}>
                  <h4 style={{ marginBottom: '8px', color: 'var(--text-muted)' }}>Path</h4>
                  <div className={`badge ${privacyMode ? 'privacy-blur' : ''}`} style={{ fontFamily: 'monospace', wordBreak: 'break-all', whiteSpace: 'normal' }}>
                    {selectedProject.path}
                  </div>
                </div>

                {selectedProject.wavFiles && selectedProject.wavFiles.length > 0 && (
                  <div style={{ paddingBottom: '16px', borderBottom: '1px solid var(--panel-border)' }}>
                    <h4 style={{ marginBottom: '12px', color: 'var(--text-muted)' }}>Latest Bounces</h4>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      {selectedProject.wavFiles.slice(0, 3).map((w, i) => (
                        <div key={i} className="audio-player-mini">
                          <button className="play-btn"><Play size={12} /></button>
                          <span className={privacyMode ? 'privacy-blur' : ''} style={{ flex: 1, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                            {w.name}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
                  <h4 style={{ marginBottom: '12px', color: 'var(--text-muted)' }}>Project Notes</h4>
                  <textarea 
                    className="note-input" 
                    placeholder="Jot down ideas, to-do lists, or feedback..."
                    value={selectedDbInfo?.notes || ''}
                    onChange={(e) => updateNotes(selectedProject.id, e.target.value)}
                    style={{ flex: 1 }}
                  />
                </div>
              </div>
            </motion.div>
          )}
        </div>
      </div>
    </div>
  );
}

export default App;
