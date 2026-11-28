import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useState, useEffect } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { motion, AnimatePresence } from 'framer-motion';
import { Edit3, Save, FileText, Folder } from 'lucide-react';

function NotesWindow() {
  const [dbData, setDbData] = useState<any>({ projects: {} });
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [noteContent, setNoteContent] = useState('');
  
  const api = (window as any).electronAPI;

  const loadData = async () => {
    if (!api) return;
    const db = await api.getDbData();
    setDbData(db || { projects: {} });
    if (db?.theme) {
      document.body.className = `theme-${db.theme}`;
    } else {
      document.body.className = 'theme-cyanic';
    }
  };

  useEffect(() => {
    loadData();
    // Instead of polling aggressively, we can load once and maybe rely on an event
    // But since the main window might update notes, we can poll gently or just listen to 'projects-changed'.
    if (api && api.onProjectsChanged) {
      const unsubscribe = api.onProjectsChanged(() => {
        loadData();
      });
      return () => unsubscribe();
    } else {
      const interval = setInterval(loadData, 5000);
      return () => clearInterval(interval);
    }
  }, []);

  // Sync selected note content when switching projects or receiving external db updates
  useEffect(() => {
    if (isEditing) return;
    if (selectedProjectId && dbData.projects[selectedProjectId]) {
      setNoteContent(dbData.projects[selectedProjectId].notes || '');
    } else {
      setNoteContent('');
    }
  }, [selectedProjectId, dbData, isEditing]);

  const saveNotes = async (newNotes: string) => {
    if (!selectedProjectId || !api) return;
    
    // Optimistic update locally
    setNoteContent(newNotes);
    const newDb = { ...dbData };
    if (!newDb.projects[selectedProjectId]) {
      newDb.projects[selectedProjectId] = {};
    }
    newDb.projects[selectedProjectId].notes = newNotes;
    setDbData(newDb);
    
    // Save to disk
    await api.saveDbData(newDb);
  };

  const toggleCheckbox = (index: number, checked: boolean) => {
    let count = 0;
    const updated = noteContent.replace(/- \[[ xX]\]/g, (match) => {
      if (count === index) {
        count++;
        return checked ? '- [x]' : '- [ ]';
      }
      count++;
      return match;
    });
    saveNotes(updated);
  };

  const projectsWithNotes = Object.entries(dbData.projects)
    .filter(([_, data]: [string, any]) => data.notes && data.notes.trim().length > 0)
    .map(([id, data]: [string, any]) => {
      const name = id.split(/[\\/]/).pop() || id;
      return { id, name, ...data };
    });

  // Auto-select first project if none selected
  useEffect(() => {
    if (!selectedProjectId && projectsWithNotes.length > 0) {
      setSelectedProjectId(projectsWithNotes[0].id);
    }
  }, [projectsWithNotes, selectedProjectId]);

  let checkboxIndex = 0;
  const renderers = {
    input: ({ node, ...props }: any) => {
      if (props.type === 'checkbox') {
        const currentIndex = checkboxIndex++;
        return (
          <input
            type="checkbox"
            checked={props.checked}
            onChange={(e) => toggleCheckbox(currentIndex, e.target.checked)}
            className="md-checkbox"
          />
        );
      }
      return <Input {...props} />;
    }
  };

  return (
    <div style={{ height: '100%', display: 'flex', flexDirection: 'column', paddingTop: '38px' }}>
      <div className="titlebar" style={{ background: 'var(--bg-sidebar)' }}>
        <div className="titlebar-title">Notepad</div>
      </div>
      
      <div style={{ display: 'flex', flex: 1, overflow: 'hidden' }}>
        {/* Sidebar */}
        <div className="notes-sidebar">
          <div className="notes-sidebar-header">
            Projects
          </div>
          <div className="notes-sidebar-list">
            {projectsWithNotes.length === 0 ? (
              <div style={{ padding: '16px', color: 'var(--text-muted)', fontSize: '12px' }}>
                No notes found. Add notes in the main app!
              </div>
            ) : (
              projectsWithNotes.map(p => (
                <div 
                  key={p.id} 
                  className={`notes-sidebar-item ${selectedProjectId === p.id ? 'active' : ''}`}
                  onClick={() => { setSelectedProjectId(p.id); setIsEditing(false); }}
                >
                  <FileText size={14} style={{ minWidth: 14 }} />
                  <span className="notes-sidebar-item-text">{p.name}</span>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Main Editor */}
        <div className="notes-editor-pane">
          {selectedProjectId ? (
            <>
              <div className="notes-editor-header">
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Folder size={16} color="var(--accent)" />
                  <div className="notes-editor-title">
                    {projectsWithNotes.find(p => p.id === selectedProjectId)?.name || 'Unknown Project'}
                  </div>
                </div>
                
                <Button
                  className={`button ${isEditing ? 'primary' : ''}`}
                  onClick={() => {
                    if (isEditing) saveNotes(noteContent);
                    setIsEditing(!isEditing);
                  }}
                  style={{ padding: '4px 12px', fontSize: '12px' }}
                >
                  <AnimatePresence mode="popLayout" initial={false}>
                    <motion.span
                      key={isEditing ? 'save' : 'edit'}
                      initial={{ scale: 0.25, opacity: 0, filter: 'blur(4px)' }}
                      animate={{ scale: 1, opacity: 1, filter: 'blur(0px)' }}
                      exit={{ scale: 0.25, opacity: 0, filter: 'blur(4px)' }}
                      transition={{ type: 'spring', duration: 0.3, bounce: 0 }}
                      style={{ display: 'inline-flex', alignItems: 'center' }}
                    >
                      {isEditing ? <Save size={14} /> : <Edit3 size={14} />}
                    </motion.span>
                  </AnimatePresence>
                  {isEditing ? 'Save' : 'Edit'}
                </Button>
              </div>
              
              <div className="notes-editor-content">
                {isEditing ? (
                  <textarea
                    className="note-input"
                    value={noteContent}
                    onChange={(e) => setNoteContent(e.target.value)}
                    style={{ height: '100%', border: 'none', background: 'transparent' }}
                    placeholder="Type your notes here... Markdown is supported!"
                    autoFocus
                  />
                ) : (
                  <div className="markdown-body">
                    {noteContent ? (
                      <ReactMarkdown remarkPlugins={[remarkGfm]} components={renderers}>
                        {noteContent}
                      </ReactMarkdown>
                    ) : (
                      <div className="empty-state">
                        <p>No notes for this project.</p>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="empty-state" style={{ height: '100%' }}>
              <p>Select a project to view notes</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default NotesWindow;
