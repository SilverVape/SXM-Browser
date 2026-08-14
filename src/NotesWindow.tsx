import { useState, useEffect } from 'react';

function NotesWindow() {
  const [dbData, setDbData] = useState<any>({ projects: {} });
  const api = (window as any).electronAPI;

  const loadData = async () => {
    if (!api) return;
    const db = await api.getDbData();
    setDbData(db || { projects: {} });
  };

  useEffect(() => {
    loadData();
    const interval = setInterval(loadData, 5000); // Poll for updates from main window
    return () => clearInterval(interval);
  }, []);

  // Filter projects that have notes
  const projectsWithNotes = Object.entries(dbData.projects)
    .filter(([_, data]: [string, any]) => data.notes && data.notes.trim().length > 0)
    .map(([id, data]: [string, any]) => ({ id, ...data }));

  return (
    <div style={{ height: '100%', display: 'flex', flexDirection: 'column', paddingTop: '38px', padding: '20px' }}>
      <div className="titlebar" style={{ background: 'rgba(21, 24, 30, 0.9)' }}>
        <div className="titlebar-title">Floating Notes</div>
      </div>
      
      <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '16px' }}>
        {projectsWithNotes.length === 0 ? (
          <div className="empty-state">
            <p>No active notes found.</p>
          </div>
        ) : (
          projectsWithNotes.map(p => (
            <div key={p.id} className="note-item glass-panel" style={{ padding: '16px' }}>
              <div style={{ fontSize: '10px', color: 'var(--text-muted)', marginBottom: '8px', wordBreak: 'break-all' }}>
                {p.id}
              </div>
              <div style={{ whiteSpace: 'pre-wrap', fontFamily: 'Inter', fontSize: '13px' }}>
                {p.notes}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

export default NotesWindow;
