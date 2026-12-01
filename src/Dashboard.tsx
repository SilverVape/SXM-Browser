import React, { useMemo } from 'react';
import { ActivityCalendar } from 'react-activity-calendar';
import { format, subYears } from 'date-fns';
import { Trophy, Flame, Library, Play, CheckCircle, Image as ImageIcon, Camera, Percent, Music2, Drum, Disc3 } from 'lucide-react';
import { motion } from 'framer-motion';
import { Button } from "@/components/ui/button";
import type { Project, DbData, ProjectFile, ArtistProfile } from './App';
import { normalizeStage } from './types/production';

interface DashboardProps {
  projects: Project[];
  dbData: DbData;
  onProjectClick: (project: Project) => void;
  updateArtistProfile: (profile: ArtistProfile) => void;
  privacyMode?: boolean;
}

export const Dashboard: React.FC<DashboardProps> = ({ projects, dbData, onProjectClick, updateArtistProfile, privacyMode = false }) => {
  const { activityData, currentStreak, longestStreak, analytics } = useMemo(() => {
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
    today.setHours(0, 0, 0, 0);

    let currentStreak = 0;
    let longestStreak = 0;
    let tempStreak = 0;

    // Longest streak over the past 365 days
    for (let i = 365; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(d.getDate() - i);
      const dateStr = format(d, 'yyyy-MM-dd');
      if (activityMap[dateStr]) {
        tempStreak++;
        if (tempStreak > longestStreak) longestStreak = tempStreak;
      } else {
        tempStreak = 0;
      }
    }

    // Current active streak ending today (or yesterday if no saves yet today)
    const todayStr = format(today, 'yyyy-MM-dd');
    const startOffset = activityMap[todayStr] ? 0 : 1;
    for (let i = startOffset; i < 365; i++) {
      const d = new Date(today);
      d.setDate(d.getDate() - i);
      const dateStr = format(d, 'yyyy-MM-dd');
      if (activityMap[dateStr]) {
        currentStreak++;
      } else {
        break;
      }
    }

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

    let doneCount = 0;
    const keyCounts: Record<string, number> = {};
    const bpmCounts: Record<string, number> = {};
    let totalSessions = 0;

    projects.forEach(p => {
      if (normalizeStage(dbData.projects[p.id]?.status) === 'Released') doneCount++;

      const key = dbData.projects[p.id]?.key || p.detectedKey;
      if (key) keyCounts[key] = (keyCounts[key] || 0) + 1;

      const bpm = p.bpm;
      if (bpm) bpmCounts[bpm] = (bpmCounts[bpm] || 0) + 1;

      const backupCount = p.projectFiles?.length || 1;
      const milestoneCount = p.milestones?.length || 0;
      totalSessions += backupCount + milestoneCount;
    });

    const completionRate = projects.length > 0 ? Math.round((doneCount / projects.length) * 100) : 0;
    const mostUsedKey = Object.entries(keyCounts).sort((a, b) => b[1] - a[1])[0]?.[0] || '-';
    const mostUsedBPM = Object.entries(bpmCounts).sort((a, b) => b[1] - a[1])[0]?.[0] || '-';

    const analytics = {
      completionRate,
      mostUsedKey,
      mostUsedBPM,
      totalSessions
    };

    return { activityData: calendarData, currentStreak, longestStreak, analytics };
  }, [projects, dbData.projects]);

  const activeProjects = projects.filter(p => {
    const s = normalizeStage(dbData.projects[p.id]?.status);
    return s === 'Arrangement' || s === 'Mixing' || s === 'Mastering';
  });
  const doneProjects = projects.filter(p => normalizeStage(dbData.projects[p.id]?.status) === 'Released');

  const theme = {
    light: [
      'var(--panel-bg)',
      'color-mix(in srgb, var(--accent) 25%, transparent)',
      'color-mix(in srgb, var(--accent) 50%, transparent)',
      'color-mix(in srgb, var(--accent) 75%, transparent)',
      'var(--accent)'
    ],
    dark: [
      'var(--panel-bg)',
      'color-mix(in srgb, var(--accent) 25%, transparent)',
      'color-mix(in srgb, var(--accent) 50%, transparent)',
      'color-mix(in srgb, var(--accent) 75%, transparent)',
      'var(--accent)'
    ],
  };

  const profile: ArtistProfile = dbData.artistProfile || {
    name: 'Artist Name',
    bannerType: 'gradient',
    bannerValue: 'linear-gradient(135deg, var(--accent) 0%, #ff3366 100%)',
  };

  const toFileUrl = (filePath: string) =>
    'file://' + filePath.split('/').map(encodeURIComponent).join('/');

  const handleBannerChange = async () => {
    const file = await (window as any).electronAPI?.selectImageFile();
    if (file) {
      updateArtistProfile({ ...profile, bannerType: 'image', bannerValue: toFileUrl(file) });
    }
  };

  const handleBannerGradient = () => {
    const gradients = [
      'linear-gradient(135deg, var(--accent) 0%, #ff3366 100%)',
      'linear-gradient(135deg, #4facfe 0%, #00f2fe 100%)',
      'linear-gradient(135deg, #43e97b 0%, #38f9d7 100%)',
      'linear-gradient(135deg, #fa709a 0%, #fee140 100%)',
      'linear-gradient(135deg, #a18cd1 0%, #fbc2eb 100%)',
      'linear-gradient(135deg, #84fab0 0%, #8fd3f4 100%)'
    ];
    const currentIdx = gradients.indexOf(profile.bannerValue);
    const nextIdx = (currentIdx + 1) % gradients.length;
    updateArtistProfile({ ...profile, bannerType: 'gradient', bannerValue: gradients[nextIdx] });
  };

  const handleAvatarChange = async () => {
    const file = await (window as any).electronAPI?.selectImageFile();
    if (file) {
      updateArtistProfile({ ...profile, avatarUrl: toFileUrl(file) });
    }
  };

  return (
    <motion.div
      className="dashboard-container"
      style={{ padding: '0 0 24px 0', color: 'var(--text-main)' }}
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2, ease: "easeOut" }}
    >

      {/* Notion-style Banner Section */}
      <div
        className="profile-banner group"
        style={{
          height: '250px',
          width: '100%',
          position: 'relative',
          background: profile.bannerType === 'image' ? `url("${profile.bannerValue}") center/cover no-repeat` : profile.bannerValue,
          borderBottom: '1px solid var(--border)',
          outline: '1px solid var(--img-outline)',
          outlineOffset: -1
        }}
      >
        <div className="banner-controls" style={{ position: 'absolute', top: '16px', right: '16px', display: 'flex', gap: '8px', opacity: 0, transition: 'opacity 160ms var(--ease-out)' }}>
          <Button variant="secondary" size="sm" style={{ color: '#ffffff' }} className="bg-black/60 backdrop-blur-md border-white/10 hover:bg-black/80" onClick={handleBannerGradient}>
            Change Gradient
          </Button>
          <Button variant="secondary" size="sm" style={{ color: '#ffffff' }} className="bg-black/60 backdrop-blur-md border-white/10 hover:bg-black/80" onClick={handleBannerChange}>
            <ImageIcon size={14} /> Upload Image/GIF
          </Button>
        </div>
      </div>

      <div style={{ maxWidth: '1000px', margin: '0 auto', padding: '0 24px' }}>

        {/* Avatar and Name */}
        <div style={{ display: 'flex', alignItems: 'flex-end', gap: '20px', marginTop: '-40px', marginBottom: '32px' }}>
          <div
            className="avatar-container group"
            style={{
              width: '120px',
              height: '120px',
              borderRadius: '50%',
              background: profile.avatarUrl ? `url("${profile.avatarUrl}") center/cover no-repeat` : 'var(--surface-hover)',
              border: '4px solid var(--bg-color)',
              outline: '1px solid var(--img-outline)',
              outlineOffset: -1,
              position: 'relative',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '48px',
              fontWeight: 'bold',
              cursor: 'pointer',
              boxShadow: '0 4px 12px rgba(0,0,0,0.5)',
              overflow: 'hidden'
            }}
            onClick={handleAvatarChange}
          >
            {!profile.avatarUrl && profile.name.charAt(0).toUpperCase()}
            <div className="avatar-overlay" style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.5)', color: '#ffffff', display: 'flex', alignItems: 'center', justifyContent: 'center', opacity: 0, transition: 'opacity 160ms var(--ease-out)' }}>
              <Camera size={24} />
            </div>
          </div>
          <div style={{ paddingBottom: '10px', flex: 1, minWidth: 0 }}>
            <input
              value={profile.name}
              onChange={(e) => updateArtistProfile({ ...profile, name: e.target.value })}
              style={{ fontSize: '32px', margin: 0, marginBottom: '4px', fontWeight: 'bold', background: 'transparent', border: 'none', color: 'var(--text-main)', width: '100%', borderRadius: '6px' }}
              placeholder="Artist Name"
            />
            <div style={{ color: 'var(--text-muted)', fontSize: '14px' }}>Welcome back. Keep the streak alive.</div>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))', gap: '16px', marginBottom: '32px' }}>
          <div className="stat-card" style={{ background: 'var(--surface)', padding: '20px', borderRadius: '12px', border: '1px solid var(--border)' }}>
            <div style={{ color: 'var(--text-muted)', fontSize: '13px', display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
              <Library size={16} color="var(--text-muted)" /> Total Projects
            </div>
            <div style={{ fontSize: '32px', fontWeight: 'bold', color: 'var(--text-main)' }}>{projects.length}</div>
          </div>
          <div className="stat-card" style={{ background: 'var(--surface)', padding: '20px', borderRadius: '12px', border: '1px solid var(--border)' }}>
            <div style={{ color: 'var(--text-muted)', fontSize: '13px', display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
              <Play size={16} color="var(--accent)" /> Active WIPs
            </div>
            <div style={{ fontSize: '32px', fontWeight: 'bold', color: 'var(--text-main)' }}>{activeProjects.length}</div>
          </div>
          <div className="stat-card" style={{ background: 'var(--surface)', padding: '20px', borderRadius: '12px', border: '1px solid var(--border)' }}>
            <div style={{ color: 'var(--text-muted)', fontSize: '13px', display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
              <CheckCircle size={16} color="var(--health-green, #10b981)" /> Tracks Finished
            </div>
            <div style={{ fontSize: '32px', fontWeight: 'bold', color: 'var(--text-main)' }}>{doneProjects.length}</div>
          </div>
          <div className="stat-card" style={{ background: 'var(--surface)', padding: '20px', borderRadius: '12px', border: '1px solid var(--border)' }}>
            <div style={{ color: 'var(--text-muted)', fontSize: '13px', display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
              <Flame size={16} color="var(--health-red, #ef4444)" /> Current / Longest
            </div>
            <div style={{ fontSize: '32px', fontWeight: 'bold', color: 'var(--text-main)' }}>
              {currentStreak} <span style={{ fontSize: '18px', color: 'var(--text-muted)', fontWeight: 'normal' }}>/ {longestStreak} days</span>
            </div>
          </div>
          <div className="stat-card" style={{ background: 'var(--surface)', padding: '20px', borderRadius: '12px', border: '1px solid var(--border)' }}>
            <div style={{ color: 'var(--text-muted)', fontSize: '13px', display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
              <Percent size={16} color="var(--health-green, #10b981)" /> Completion Rate
            </div>
            <div style={{ fontSize: '32px', fontWeight: 'bold', color: 'var(--text-main)' }}>{analytics.completionRate}%</div>
          </div>
          <div className="stat-card" style={{ background: 'var(--surface)', padding: '20px', borderRadius: '12px', border: '1px solid var(--border)' }}>
            <div style={{ color: 'var(--text-muted)', fontSize: '13px', display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
              <Music2 size={16} color="#8b5cf6" /> Signature Key
            </div>
            <div style={{ fontSize: '28px', fontWeight: 'bold', color: 'var(--text-main)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{analytics.mostUsedKey}</div>
          </div>
          <div className="stat-card" style={{ background: 'var(--surface)', padding: '20px', borderRadius: '12px', border: '1px solid var(--border)' }}>
            <div style={{ color: 'var(--text-muted)', fontSize: '13px', display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
              <Drum size={16} color="#ec4899" /> Signature BPM
            </div>
            <div style={{ fontSize: '32px', fontWeight: 'bold', color: 'var(--text-main)' }}>{analytics.mostUsedBPM}</div>
          </div>
          <div className="stat-card" style={{ background: 'var(--surface)', padding: '20px', borderRadius: '12px', border: '1px solid var(--border)' }}>
            <div style={{ color: 'var(--text-muted)', fontSize: '13px', display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
              <Disc3 size={16} color="var(--accent)" /> Total Sessions
            </div>
            <div style={{ fontSize: '32px', fontWeight: 'bold', color: 'var(--text-main)' }}>{analytics.totalSessions}</div>
          </div>
        </div>

        <div style={{ background: 'var(--surface)', padding: '24px', borderRadius: '12px', border: '1px solid var(--border)', marginBottom: '32px' }}>
          <h2 style={{ fontSize: '18px', margin: 0, marginBottom: '24px', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Trophy size={18} /> Production Activity
          </h2>
          <div style={{ overflowX: 'auto', paddingBottom: '16px' }}>
            {activityData.length > 0 && (
              <ActivityCalendar
                data={activityData}
                theme={theme as any}
                colorScheme={dbData.theme === 'te' ? 'light' : 'dark'}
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

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '24px' }}>
          <div style={{ background: 'var(--surface)', padding: '24px', borderRadius: '12px', border: '1px solid var(--border)', minWidth: 0 }}>
            <h2 style={{ fontSize: '16px', margin: 0, marginBottom: '16px', color: 'var(--text-main)' }}>Currently Focused (Active)</h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {activeProjects.slice(0, 5).map(p => (
                <div
                  key={p.id}
                  className="dashboard-project-item"
                  onClick={() => onProjectClick(p)}
                  style={{ background: 'var(--overlay-1)', padding: '12px', borderRadius: '8px', cursor: 'pointer', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px' }}
                >
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div className={privacyMode || dbData.projects[p.id]?.hidden ? 'privacy-blur' : ''} style={{ fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.name}</div>
                    <div className={privacyMode || dbData.projects[p.id]?.hidden ? 'privacy-blur' : ''} style={{ fontSize: '12px', color: 'var(--text-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.topFolder}</div>
                  </div>
                  <div style={{ fontSize: '12px', color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                    {p.projectFiles?.length || 0} saves
                  </div>
                </div>
              ))}
              {activeProjects.length === 0 && <div style={{ color: 'var(--text-muted)', fontSize: '14px', fontStyle: 'italic' }}>No active projects. Set a project status to Active!</div>}
            </div>
          </div>

          <div style={{ background: 'var(--surface)', padding: '24px', borderRadius: '12px', border: '1px solid var(--border)', minWidth: 0 }}>
            <h2 style={{ fontSize: '16px', margin: 0, marginBottom: '16px', color: 'var(--accent)' }}>Recent Releases (Done)</h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {doneProjects.slice(0, 5).map(p => (
                <div
                  key={p.id}
                  className="dashboard-project-item"
                  onClick={() => onProjectClick(p)}
                  style={{ background: 'var(--overlay-1)', padding: '12px', borderRadius: '8px', cursor: 'pointer', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px' }}
                >
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div className={privacyMode || dbData.projects[p.id]?.hidden ? 'privacy-blur' : ''} style={{ fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.name}</div>
                    <div className={privacyMode || dbData.projects[p.id]?.hidden ? 'privacy-blur' : ''} style={{ fontSize: '12px', color: 'var(--text-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.topFolder}</div>
                  </div>
                  <div style={{ fontSize: '12px', color: 'var(--accent)', whiteSpace: 'nowrap' }}>
                    {p.bpm ? `${p.bpm} BPM` : 'Done'}
                  </div>
                </div>
              ))}
              {doneProjects.length === 0 && <div style={{ color: 'var(--text-muted)', fontSize: '14px', fontStyle: 'italic' }}>No finished projects yet. Get to work!</div>}
            </div>
          </div>
        </div>
      </div>

    </motion.div>
  );
};
