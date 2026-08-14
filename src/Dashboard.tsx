import React, { useMemo } from 'react';
import { ActivityCalendar } from 'react-activity-calendar';
import { format, subYears } from 'date-fns';
import { Trophy, Flame, Library, Play, CheckCircle } from 'lucide-react';
import type { Project, DbData, ProjectFile } from './App';

interface DashboardProps {
  projects: Project[];
  dbData: DbData;
  onProjectClick: (project: Project) => void;
}

export const Dashboard: React.FC<DashboardProps> = ({ projects, dbData, onProjectClick }) => {
  const { activityData, currentStreak, longestStreak } = useMemo(() => {
    const activityMap: Record<string, number> = {};
    const oneYearAgo = subYears(new Date(), 1);

    projects.forEach(p => {
      p.projectFiles?.forEach((pf: ProjectFile) => {
        if (pf.modified) {
          const d = new Date(pf.modified);
          if (d >= oneYearAgo) {
            const dateStr = format(d, 'yyyy-MM-dd');
            activityMap[dateStr] = (activityMap[dateStr] || 0) + 1;
          }
        }
      });
      if (p.lastModified) {
        const d = new Date(p.lastModified);
        if (d >= oneYearAgo) {
          const dateStr = format(d, 'yyyy-MM-dd');
          activityMap[dateStr] = (activityMap[dateStr] || 0) + 1;
        }
      }
    });

    const today = new Date();
    today.setHours(0,0,0,0);
    
    let currentStreak = 0;
    let longestStreak = 0;
    let tempStreak = 0;
    
    for (let i = 0; i < 365; i++) {
        const d = new Date(today);
        d.setDate(d.getDate() - i);
        const dateStr = format(d, 'yyyy-MM-dd');
        
        if (activityMap[dateStr]) {
            tempStreak++;
            if (i === 0 || tempStreak > currentStreak) {
                currentStreak = tempStreak;
            }
        } else {
            if (tempStreak > longestStreak) longestStreak = tempStreak;
            if (i > 0) tempStreak = 0;
        }
    }
    if (tempStreak > longestStreak) longestStreak = tempStreak;

    const calendarData = [];
    const maxCount = Math.max(...Object.values(activityMap), 1);
    
    for (let i = 365; i >= 0; i--) {
        const d = new Date(today);
        d.setDate(d.getDate() - i);
        const dateStr = format(d, 'yyyy-MM-dd');
        const count = activityMap[dateStr] || 0;
        
        let level = 0;
        if (count > 0) {
            if (count > maxCount * 0.75) level = 4;
            else if (count > maxCount * 0.5) level = 3;
            else if (count > maxCount * 0.25) level = 2;
            else level = 1;
        }
        
        calendarData.push({
            date: dateStr,
            count,
            level
        });
    }

    return { activityData: calendarData, currentStreak, longestStreak };
  }, [projects]);

  const activeProjects = projects.filter(p => dbData.projects[p.id]?.status === 'Active');
  const doneProjects = projects.filter(p => dbData.projects[p.id]?.status === 'Done');
  
  const theme = {
    light: ['var(--bg-color)', '#1f4d36', '#2d7a53', '#3caa71', 'var(--accent)'],
    dark: ['rgba(255,255,255,0.05)', '#1f4d36', '#2d7a53', '#3caa71', 'var(--accent)'],
  };

  return (
    <div className="dashboard-container" style={{ padding: '24px', maxWidth: '1000px', margin: '0 auto', color: '#fff' }}>
      
      <div style={{ display: 'flex', alignItems: 'center', gap: '20px', marginBottom: '32px' }}>
        <div style={{ width: '80px', height: '80px', borderRadius: '50%', background: 'linear-gradient(135deg, var(--accent) 0%, #ff3366 100%)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '32px', fontWeight: 'bold' }}>
          K
        </div>
        <div>
          <h1 style={{ fontSize: '32px', margin: 0, marginBottom: '4px' }}>Artist Dashboard</h1>
          <div style={{ color: 'var(--text-muted)', fontSize: '14px' }}>Welcome back. Keep the streak alive.</div>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '16px', marginBottom: '32px' }}>
        <div className="stat-card" style={{ background: 'var(--surface)', padding: '20px', borderRadius: '12px', border: '1px solid var(--border)' }}>
          <div style={{ color: 'var(--text-muted)', fontSize: '13px', display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
            <Library size={16} /> Total Projects
          </div>
          <div style={{ fontSize: '32px', fontWeight: 'bold' }}>{projects.length}</div>
        </div>
        <div className="stat-card" style={{ background: 'var(--surface)', padding: '20px', borderRadius: '12px', border: '1px solid var(--border)' }}>
          <div style={{ color: 'var(--text-muted)', fontSize: '13px', display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
            <Play size={16} /> Active WIPs
          </div>
          <div style={{ fontSize: '32px', fontWeight: 'bold', color: '#ffb86c' }}>{activeProjects.length}</div>
        </div>
        <div className="stat-card" style={{ background: 'var(--surface)', padding: '20px', borderRadius: '12px', border: '1px solid var(--border)' }}>
          <div style={{ color: 'var(--text-muted)', fontSize: '13px', display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
            <CheckCircle size={16} /> Tracks Finished
          </div>
          <div style={{ fontSize: '32px', fontWeight: 'bold', color: 'var(--accent)' }}>{doneProjects.length}</div>
        </div>
        <div className="stat-card" style={{ background: 'var(--surface)', padding: '20px', borderRadius: '12px', border: '1px solid var(--border)' }}>
          <div style={{ color: 'var(--text-muted)', fontSize: '13px', display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
            <Flame size={16} color="#ff5555" /> Current / Longest
          </div>
          <div style={{ fontSize: '32px', fontWeight: 'bold', color: '#ff5555' }}>
            {currentStreak} <span style={{ fontSize: '18px', color: 'var(--text-muted)', fontWeight: 'normal' }}>/ {longestStreak} days</span>
          </div>
        </div>
      </div>

      <div style={{ background: 'var(--surface)', padding: '24px', borderRadius: '12px', border: '1px solid var(--border)', marginBottom: '32px' }}>
        <h2 style={{ fontSize: '18px', margin: 0, marginBottom: '24px', display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Trophy size={18} /> Production Activity
        </h2>
        <div style={{ overflowX: 'auto', paddingBottom: '8px' }}>
            {activityData.length > 0 && (
              <ActivityCalendar 
                data={activityData} 
                theme={theme as any}
                colorScheme="dark"
                labels={{
                  legend: {
                    less: 'Less',
                    more: 'More',
                  },
                  months: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
                  totalCount: '{{count}} interactions in the last year',
                  weekdays: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
                }}
              />
            )}
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '24px' }}>
        <div style={{ background: 'var(--surface)', padding: '24px', borderRadius: '12px', border: '1px solid var(--border)' }}>
          <h2 style={{ fontSize: '16px', margin: 0, marginBottom: '16px', color: '#ffb86c' }}>Currently Focused (Active)</h2>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {activeProjects.slice(0, 5).map(p => (
              <div 
                key={p.id} 
                className="dashboard-project-item"
                onClick={() => onProjectClick(p)}
                style={{ background: 'rgba(255,255,255,0.05)', padding: '12px', borderRadius: '8px', cursor: 'pointer', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
              >
                <div>
                  <div style={{ fontWeight: 500 }}>{p.name}</div>
                  <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>{p.folder}</div>
                </div>
                <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                  {p.projectFiles?.length || 0} saves
                </div>
              </div>
            ))}
            {activeProjects.length === 0 && <div style={{ color: 'var(--text-muted)', fontSize: '14px', fontStyle: 'italic' }}>No active projects. Set a project status to Active!</div>}
          </div>
        </div>

        <div style={{ background: 'var(--surface)', padding: '24px', borderRadius: '12px', border: '1px solid var(--border)' }}>
          <h2 style={{ fontSize: '16px', margin: 0, marginBottom: '16px', color: 'var(--accent)' }}>Recent Releases (Done)</h2>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {doneProjects.slice(0, 5).map(p => (
              <div 
                key={p.id} 
                className="dashboard-project-item"
                onClick={() => onProjectClick(p)}
                style={{ background: 'rgba(255,255,255,0.05)', padding: '12px', borderRadius: '8px', cursor: 'pointer', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
              >
                <div>
                  <div style={{ fontWeight: 500 }}>{p.name}</div>
                  <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>{p.folder}</div>
                </div>
                <div style={{ fontSize: '12px', color: 'var(--accent)' }}>
                  {p.bpm ? `${p.bpm} BPM` : 'Done'}
                </div>
              </div>
            ))}
            {doneProjects.length === 0 && <div style={{ color: 'var(--text-muted)', fontSize: '14px', fontStyle: 'italic' }}>No finished projects yet. Get to work!</div>}
          </div>
        </div>
      </div>
      
    </div>
  );
};
