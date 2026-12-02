import { Button } from '@/components/ui/button';
import { useState } from 'react';
import { motion } from 'framer-motion';
import { X, FolderOpen, Palette, Trash2, Database, Shield } from 'lucide-react';
import type { DbData } from './App';

interface SettingsProps {
  dbData: DbData;
  setDbData: (data: DbData) => void;
  onClose: () => void;
  api: any;
  handleSelectTheme: (theme: string) => void;
  privacyMode: boolean;
  setPrivacyMode: (val: boolean) => void;
}

export function SettingsModal({ dbData, setDbData, onClose, api, handleSelectTheme, privacyMode, setPrivacyMode }: SettingsProps) {
  const [activeTab, setActiveTab] = useState<'appearance' | 'storage' | 'preferences'>('appearance');

  const scanPaths = dbData.scanPaths || (dbData.projectsDir ? [dbData.projectsDir] : []);

  const addPath = async () => {
    if (!api) return;
    const dir = await api.selectDirectory();
    if (dir && !scanPaths.includes(dir)) {
      const newPaths = [...scanPaths, dir];
      const updatedDb = { ...dbData, scanPaths: newPaths };
      setDbData(updatedDb);
      api.saveDbData(updatedDb);
      if (api.updateWatcher) api.updateWatcher(newPaths);
    }
  };

  const removePath = (pathToRemove: string) => {
    const newPaths = scanPaths.filter(p => p !== pathToRemove);
    const updatedDb = { ...dbData, scanPaths: newPaths };
    setDbData(updatedDb);
    if (api) {
      api.saveDbData(updatedDb);
      if (api.updateWatcher) api.updateWatcher(newPaths);
    }
  };

  const setVaultPath = async () => {
    if (!api) return;
    const dir = await api.selectDirectory();
    if (dir) {
      const updatedDb = { ...dbData, sampleVaultPath: dir };
      setDbData(updatedDb);
      api.saveDbData(updatedDb);
    }
  };

  const clearCache = () => {
    if (confirm('Are you sure you want to clear your local cache? This will not delete your projects, but will clear plays and hearts.')) {
      const resetDb = { scanPaths: dbData.scanPaths, theme: dbData.theme, projects: {} };
      setDbData(resetDb as any);
      if (api) api.saveDbData(resetDb);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2, ease: 'easeOut' }}
      style={{
        position: 'fixed', top: 0, left: 0, width: '100vw', height: '100vh',
        backgroundColor: 'rgba(0,0,0,0.6)', zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center',
        backdropFilter: 'blur(8px)'
      }}
    >
      <motion.div
        className="glass-panel"
        initial={{ opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.96 }}
        transition={{ type: 'spring', bounce: 0, duration: 0.3 }}
        style={{
          width: 'min(700px, calc(100vw - 48px))',
          height: 'min(500px, calc(100vh - 96px))',
          backgroundColor: 'var(--glass-bg)',
          borderRadius: '20px',
          border: '1px solid var(--glass-border)',
          display: 'flex',
          overflow: 'hidden',
          boxShadow: '0 24px 48px rgba(0,0,0,0.5)'
        }}
      >
        {/* Sidebar */}
        <div style={{ width: '200px', backgroundColor: 'var(--overlay-1)', borderRight: '1px solid var(--panel-border)', padding: '24px 16px' }}>
          <h2 style={{ fontSize: '18px', marginBottom: '24px', paddingLeft: '8px', color: 'var(--text-main)' }}>Settings</h2>
          
          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
            <Button className={`button ${activeTab === 'appearance' ? 'primary' : ''}`} style={{ justifyContent: 'flex-start' }} onClick={() => setActiveTab('appearance')}>
              <Palette size={16} /> Appearance
            </Button>
            <Button className={`button ${activeTab === 'storage' ? 'primary' : ''}`} style={{ justifyContent: 'flex-start' }} onClick={() => setActiveTab('storage')}>
              <FolderOpen size={16} /> Storage & Paths
            </Button>
            <Button className={`button ${activeTab === 'preferences' ? 'primary' : ''}`} style={{ justifyContent: 'flex-start' }} onClick={() => setActiveTab('preferences')}>
              <Database size={16} /> Preferences
            </Button>
          </div>
        </div>

        {/* Content */}
        <div style={{ flex: 1, padding: '32px', position: 'relative', overflowY: 'auto' }}>
          <Button variant="ghost" size="icon" aria-label="Close Settings" style={{ position: 'absolute', top: '24px', right: '24px' }} onClick={onClose}>
            <X size={20} />
          </Button>

          {activeTab === 'appearance' && (
            <div>
              <h3 style={{ fontSize: '20px', marginBottom: '24px', color: 'var(--text-main)' }}>Appearance</h3>
              
              <div style={{ marginBottom: '24px' }}>
                <label style={{ display: 'block', marginBottom: '8px', color: 'var(--text-muted)' }}>Theme Palette</label>
                <div style={{ position: 'relative', width: '250px' }}>
                  <select 
                    className="input" 
                    style={{ appearance: 'none', paddingRight: '32px', cursor: 'pointer', width: '100%', color: 'var(--text-main)', backgroundColor: 'var(--surface)' }}
                    value={dbData.theme || 'cyanic'}
                    onChange={(e) => handleSelectTheme(e.target.value)}
                  >
                    <option value="cyanic">Cyanic Ocean (Web Inspiration)</option>
                    <option value="nextwork">NextWork Leather (Warm Dark)</option>
                    <option value="nextwork-light">NextWork Paper (Warm Light)</option>
                    <option value="slate">Slate (Default)</option>
                    <option value="te">Teenage Engineering</option>
                    <option value="monokai">Monokai Pro</option>
                    <option value="solarized">Solarized Dark</option>
                    <option value="amoled">AMOLED Pitch</option>
                    <option value="glass">Liquid Glass</option>
                    <option value="nord">Nord</option>
                    <option value="gruvbox">Gruvbox</option>
                    <option value="tokyo">Tokyo Night</option>
                    <option value="synthwave">Synthwave '84</option>
                    <option value="catppuccin">Catppuccin</option>
                  </select>
                  <Palette size={14} style={{ position: 'absolute', right: '12px', top: '12px', pointerEvents: 'none', color: 'var(--text-muted)' }} />
                </div>
              </div>

              <div style={{ marginBottom: '24px' }}>
                <label style={{ display: 'block', marginBottom: '8px', color: 'var(--text-muted)' }}>Privacy Mode</label>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <Button aria-label="Toggle Privacy Mode" className={`button ${privacyMode ? 'primary' : ''}`} onClick={() => setPrivacyMode(!privacyMode)}>
                    <Shield size={16} /> {privacyMode ? 'Privacy On' : 'Privacy Off'}
                  </Button>
                  <span style={{ fontSize: '13px', color: 'var(--text-muted)' }}>Blurs project names and paths in the UI.</span>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'storage' && (
            <div>
              <h3 style={{ fontSize: '20px', marginBottom: '24px', color: 'var(--text-main)' }}>Storage & Paths</h3>
              
              <div style={{ marginBottom: '24px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
                  <label style={{ color: 'var(--text-muted)' }}>Project Scan Paths</label>
                  <Button onClick={addPath}>
                    <FolderOpen size={16} /> Add Path
                  </Button>
                </div>
                
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {scanPaths.length === 0 && (
                    <div style={{ padding: '16px', background: 'var(--overlay-1)', borderRadius: '10px', color: 'var(--text-muted)', textAlign: 'center' }}>
                      No paths added. Add your Ableton or FL Studio project folders to begin scanning.
                    </div>
                  )}
                  {scanPaths.map((p, idx) => (
                    <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px', background: 'var(--surface)', border: '1px solid var(--glass-border)', borderRadius: '10px', gap: '8px' }}>
                      <div style={{ flex: 1, fontSize: '13px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p}</div>
                      <Button aria-label={`Remove path ${p}`} className="action-btn" onClick={() => removePath(p)}>
                        <Trash2 size={16} color="var(--health-red)" />
                      </Button>
                    </div>
                  ))}
                </div>
              </div>

              <div style={{ marginBottom: '24px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
                  <label style={{ color: 'var(--text-muted)' }}>Sample Vault Location</label>
                  <Button onClick={setVaultPath}>
                    <FolderOpen size={16} /> {dbData.sampleVaultPath ? 'Change Path' : 'Select Path'}
                  </Button>
                </div>
                {dbData.sampleVaultPath ? (
                  <div style={{ padding: '12px', background: 'var(--surface)', border: '1px solid var(--glass-border)', borderRadius: '10px', fontSize: '13px' }}>
                    {dbData.sampleVaultPath}
                  </div>
                ) : (
                  <div style={{ padding: '12px', background: 'var(--overlay-1)', borderRadius: '10px', color: 'var(--text-muted)', textAlign: 'center', fontSize: '13px' }}>
                    Not configured. Choose a folder to save your exported bounces.
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === 'preferences' && (
            <div>
              <h3 style={{ fontSize: '20px', marginBottom: '24px', color: 'var(--text-main)' }}>Preferences</h3>
              
              <div style={{ marginBottom: '24px' }}>
                <label style={{ display: 'block', marginBottom: '8px', color: 'var(--text-muted)' }}>Audio Player</label>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <input
                    type="checkbox"
                    id="autoplay"
                    style={{ accentColor: 'var(--accent)', width: 16, height: 16, cursor: 'pointer' }}
                    checked={dbData.autoPlayAudio !== false}
                    onChange={(e) => {
                      const updatedDb = { ...dbData, autoPlayAudio: e.target.checked };
                      setDbData(updatedDb);
                      if (api) api.saveDbData(updatedDb);
                    }}
                  />
                  <label htmlFor="autoplay" style={{ fontSize: '14px', color: 'var(--text-main)', cursor: 'pointer' }}>Autoplay audio when selecting a file</label>
                </div>
              </div>

              <div style={{ marginTop: '48px', paddingTop: '24px', borderTop: '1px solid var(--panel-border)' }}>
                <h4 style={{ color: 'var(--health-red)', marginBottom: '16px' }}>Danger Zone</h4>
                <Button variant="secondary" style={{ border: '1px solid var(--health-red)', color: 'var(--health-red)' }} onClick={clearCache}>
                  <Trash2 size={16} /> Reset App Cache
                </Button>
                <p style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '8px' }}>
                  This will clear all saved plays, notes, hearts, and collections. It will NOT delete any actual project files on your hard drive.
                </p>
              </div>
            </div>
          )}
        </div>
      </motion.div>
    </motion.div>
  );
}
