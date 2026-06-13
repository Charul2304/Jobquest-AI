import { BrowserRouter, Routes, Route, NavLink } from 'react-router-dom';
import { useState } from 'react';
import { GameProvider, useGame } from './context/GameContext';
import { ToastProvider } from './components/Toast';
import Dashboard from './pages/Dashboard';
import JobHunt from './pages/JobHunt';
import Applications from './pages/Applications';
import StudyPlan from './pages/StudyPlan';
import ResumeTailor from './pages/ResumeTailor';
import Library from './pages/Library';
import Profile from './pages/Profile';
import './index.css';

const navItems = [
  { path: '/', icon: '🏠', label: 'Dashboard' },
  { path: '/profile', icon: '👤', label: 'Profile' },
  { path: '/jobs', icon: '🎯', label: 'Job Hunt' },
  { path: '/applications', icon: '📋', label: 'Applications' },
  { path: '/study', icon: '📚', label: 'Study Plan' },
  { path: '/resume', icon: '📝', label: 'Resume Tailor' },
  { path: '/library', icon: '📖', label: 'Library' },
];

function Sidebar({ isOpen, onClose }) {
  const { xp, level } = useGame();
  const xpProgress = xp - (level - 1) * 200;
  return (
    <aside className={`sidebar ${isOpen ? 'open' : ''}`}>
      <button className="sidebar-close-btn" onClick={onClose} aria-label="Close sidebar">×</button>
      <div className="sidebar-logo">
        <h1>JOBQUEST AI</h1>
        <div className="subtitle">Your Career RPG</div>
      </div>
      <div className="sidebar-level">
        <div className="level-num">{level}</div>
        <div className="level-label">Level</div>
      </div>
      <div className="sidebar-xp">
        <div className="xp-bar-bg"><div className="xp-bar-fill" style={{ width: `${Math.min((xpProgress / 200) * 100, 100)}%` }} /></div>
        <div className="xp-text">{xpProgress} / 200 XP</div>
      </div>
      <nav className="nav-items">
        {navItems.map(n => (
          <NavLink key={n.path} to={n.path} end={n.path === '/'} className={({ isActive }) => isActive ? 'active' : ''} onClick={onClose}>
            <span className="nav-icon">{n.icon}</span>{n.label}
          </NavLink>
        ))}
      </nav>
    </aside>
  );
}

function MobileHeader({ onMenuClick }) {
  const { level } = useGame();
  return (
    <header className="mobile-header">
      <button className="hamburger-btn" onClick={onMenuClick} aria-label="Open sidebar">
        ☰
      </button>
      <div className="mobile-logo">JOBQUEST AI</div>
      <div className="mobile-stats">
        <span className="level-badge">Lvl {level}</span>
      </div>
    </header>
  );
}

function Popups() {
  const { xpPopup, levelUpPopup, level, setLevelUpPopup } = useGame();
  return (<>
    {xpPopup && <div className="xp-popup" key={xpPopup.id}>+{xpPopup.amount} XP</div>}
    {levelUpPopup && (
      <div className="modal-overlay" onClick={() => setLevelUpPopup(false)}>
        <div className="levelup-popup">
          <div style={{ fontSize: '3rem', marginBottom: 16 }}>🎉</div>
          <h2 style={{ color: 'var(--gold)', marginBottom: 8 }}>LEVEL UP!</h2>
          <div style={{ fontFamily: 'Orbitron', fontSize: '3rem', color: 'var(--gold)' }}>{level}</div>
          <p style={{ color: 'var(--text-secondary)', marginTop: 12, fontSize: '0.85rem' }}>Keep grinding, adventurer!</p>
        </div>
      </div>
    )}
  </>);
}

function MainLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  return (
    <div className="app-layout">
      <MobileHeader onMenuClick={() => setSidebarOpen(true)} />
      {sidebarOpen && <div className="sidebar-overlay" onClick={() => setSidebarOpen(false)} />}
      <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      <main className="main-content">
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/profile" element={<Profile />} />
          <Route path="/jobs" element={<JobHunt />} />
          <Route path="/applications" element={<Applications />} />
          <Route path="/study" element={<StudyPlan />} />
          <Route path="/resume" element={<ResumeTailor />} />
          <Route path="/library" element={<Library />} />
        </Routes>
      </main>
      <Popups />
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <GameProvider>
          <MainLayout />
        </GameProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}
