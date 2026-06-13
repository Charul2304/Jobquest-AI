import { useState, useEffect } from 'react';
import { useGame } from '../context/GameContext';
import { api } from '../utils/api';

export default function Dashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const { syncFromServer, addXp } = useGame();

  useEffect(() => {
    let active = true;
    api.getDashboard().then(d => {
      if (active) {
        setData(d);
        syncFromServer({ xp: d.xp, level: d.level, streak: d.streak });
        setLoading(false);
      }
    }).catch(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [syncFromServer]);

  const completeQuest = async (id) => {
    try {
      const res = await api.completeQuest(id);
      addXp(res.xp_gained);
      setData(prev => ({
        ...prev,
        quests: prev.quests.map(q => q.id === id ? { ...q, completed: true } : q),
        xp: res.total_xp
      }));
    } catch (e) { console.error(e); }
  };

  if (loading) {
    return (
      <div className="skeleton-container animate-pulse">
        <div className="page-header" style={{ marginBottom: 20 }}>
          <div className="skeleton-title" style={{ width: '250px', height: '24px', backgroundColor: 'var(--border-color)', borderRadius: '4px', marginBottom: '8px' }} />
          <div className="skeleton-subtitle" style={{ width: '380px', height: '14px', backgroundColor: 'var(--border-color)', borderRadius: '4px' }} />
        </div>
        <div className="card skeleton-card" style={{ height: '80px', marginBottom: 20, backgroundColor: 'var(--border-color)' }} />
        <div className="grid-4" style={{ marginBottom: 20 }}>
          <div className="card skeleton-card" style={{ height: '110px', backgroundColor: 'var(--border-color)' }} />
          <div className="card skeleton-card" style={{ height: '110px', backgroundColor: 'var(--border-color)' }} />
          <div className="card skeleton-card" style={{ height: '110px', backgroundColor: 'var(--border-color)' }} />
          <div className="card skeleton-card" style={{ height: '110px', backgroundColor: 'var(--border-color)' }} />
        </div>
        <div className="grid-2">
          <div className="card skeleton-card" style={{ height: '250px', backgroundColor: 'var(--border-color)' }} />
          <div className="card skeleton-card" style={{ height: '250px', backgroundColor: 'var(--border-color)' }} />
        </div>
      </div>
    );
  }

  if (!data) return <div className="empty-state"><p>Could not load dashboard. Is the backend running?</p></div>;

  const { profile, quests, badges, targets, stats, streak, xp, xp_progress, xp_needed } = data;

  return (
    <div>
      <div className="page-header">
        <h2>⚔️ Command Center</h2>
        <p>Welcome back, {profile?.name || 'Adventurer'}. Your quest continues.</p>
      </div>

      {/* XP Bar */}
      <div className="card" style={{ marginBottom: 20 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
          <span style={{ fontFamily: 'Orbitron', fontSize: '0.85rem', color: 'var(--gold)' }}>Level {data.level}</span>
          <span className="streak-badge">🔥 {streak} day streak</span>
        </div>
        <div className="xp-bar"><div className="xp-bar-fill" style={{ width: `${(xp_progress / xp_needed) * 100}%` }} /></div>
        <div style={{ textAlign: 'center', fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: 6 }}>{xp_progress} / {xp_needed} XP to next level • Total: {xp} XP</div>
      </div>

      {/* Stats */}
      <div className="grid-4" style={{ marginBottom: 20 }}>
        {[
          { label: 'Applications', value: stats.total_applications, icon: '📨' },
          { label: 'Interviews', value: stats.interviews, icon: '🎤' },
          { label: 'Offers', value: stats.offers, icon: '🏆' },
          { label: 'Tasks Done', value: stats.study_completed, icon: '✅' },
        ].map(s => (
          <div className="card stat-card" key={s.label}>
            <div style={{ fontSize: '1.5rem', marginBottom: 8 }}>{s.icon}</div>
            <div className="stat-value">{s.value}</div>
            <div className="stat-label">{s.label}</div>
          </div>
        ))}
      </div>

      <div className="grid-2">
        {/* Today's Quests */}
        <div className="card">
          <h3 style={{ fontSize: '0.95rem', marginBottom: 16 }}>🗡️ Today's Quests</h3>
          {quests?.length ? quests.map(q => (
            <div key={q.id} className={`quest-card ${q.completed ? 'completed' : ''}`} onClick={() => !q.completed && completeQuest(q.id)}>
              <div className="quest-check">{q.completed ? '✓' : ''}</div>
              <div className="quest-info">
                <div className="quest-title">{q.title}</div>
                <div className="quest-desc">{q.description}</div>
              </div>
              <div className="quest-xp">+{q.xp_reward} XP</div>
            </div>
          )) : <div className="empty-state"><p>No quests today</p></div>}
        </div>

        {/* Badges */}
        <div className="card">
          <h3 style={{ fontSize: '0.95rem', marginBottom: 16 }}>🏅 Badges Earned</h3>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
            {badges?.map(b => (
              <div key={b.id} className={`badge ${b.unlocked ? 'unlocked' : 'locked'}`}>
                {b.icon}
                <div className="badge-tooltip"><strong>{b.name}</strong><br />{b.description}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Daily Targets */}
      {targets && (
        <div className="card" style={{ marginTop: 20 }}>
          <h3 style={{ fontSize: '0.95rem', marginBottom: 16 }}>🎯 Daily Targets</h3>
          <div className="grid-3">
            {[
              { label: 'Applications', done: targets.applications_done, target: targets.applications_target, color: 'var(--cyan)' },
              { label: 'Study Hours', done: targets.study_hours_done, target: targets.study_hours_target, color: 'var(--purple)' },
              { label: 'Networking', done: targets.networking_done, target: targets.networking_target, color: 'var(--magenta)' },
            ].map(t => {
              const pct = Math.min((t.done / t.target) * 100, 100);
              return (
                <div key={t.label} style={{ textAlign: 'center' }}>
                  <svg width="80" height="80" viewBox="0 0 80 80">
                    <circle cx="40" cy="40" r="34" fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth="6" />
                    <circle cx="40" cy="40" r="34" fill="none" stroke={t.color} strokeWidth="6"
                      strokeDasharray={`${2 * Math.PI * 34}`} strokeDashoffset={`${2 * Math.PI * 34 * (1 - pct / 100)}`}
                      strokeLinecap="round" transform="rotate(-90 40 40)" style={{ transition: 'stroke-dashoffset 1s' }} />
                    <text x="40" y="38" textAnchor="middle" fill="var(--text-primary)" fontSize="14" fontFamily="Orbitron">{t.done}</text>
                    <text x="40" y="52" textAnchor="middle" fill="var(--text-muted)" fontSize="9">/ {t.target}</text>
                  </svg>
                  <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', marginTop: 4 }}>{t.label}</div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
