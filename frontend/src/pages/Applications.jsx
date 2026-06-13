import { useState, useEffect } from 'react';
import { api, API_BASE_URL } from '../utils/api';
import { useGame } from '../context/GameContext';
import { useToast } from '../components/Toast';

const STAGES = ['applied', 'screening', 'interview', 'offer', 'closed'];
const STAGE_LABELS = { applied: 'Applied', screening: 'Screening', interview: 'Interview', offer: 'Offer', closed: 'Closed' };

export default function Applications() {
  const [apps, setApps] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [analysis, setAnalysis] = useState(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [dragItem, setDragItem] = useState(null);
  const [viewApp, setViewApp] = useState(null);
  const { addXp } = useGame();
  const toast = useToast();

  useEffect(() => {
    Promise.all([api.getApplications(), api.getAppStats()])
      .then(([a, s]) => { setApps(a); setStats(s); setLoading(false); })
      .catch(() => setLoading(false));
  }, []);

  const handleDragStart = (e, app) => { setDragItem(app); e.dataTransfer.effectAllowed = 'move'; };
  const handleDragOver = (e) => { e.preventDefault(); e.currentTarget.classList.add('drag-over'); };
  const handleDragLeave = (e) => { e.currentTarget.classList.remove('drag-over'); };
  const handleDrop = async (e, stage) => {
    e.preventDefault(); e.currentTarget.classList.remove('drag-over');
    if (!dragItem || dragItem.stage === stage) return;
    
    const originalStage = dragItem.stage;
    const appId = dragItem.id;

    // Optimistic UI update
    setApps(prev => prev.map(a => a.id === appId ? { ...a, stage } : a));
    
    try {
      const res = await api.updateApplication(appId, { stage });
      if (res.xp_gained > 0) {
        addXp(res.xp_gained);
        toast.success(`Advanced to ${STAGE_LABELS[stage]}! +${res.xp_gained} XP gained.`);
      } else {
        toast.info(`Moved application to ${STAGE_LABELS[stage]}.`);
      }
      api.getAppStats().then(setStats).catch(() => {});
    } catch (err) {
      console.error(err);
      toast.error('Failed to update application stage. Reverting...');
      // Rollback
      setApps(prev => prev.map(a => a.id === appId ? { ...a, stage: originalStage } : a));
    } finally {
      setDragItem(null);
    }
  };

  const handleAnalyze = async () => {
    setAnalyzing(true);
    const res = await api.analyzePatterns();
    setAnalysis(res); setAnalyzing(false);
  };

  if (loading) return <div className="loading"><div className="spinner" /></div>;

  return (
    <div>
      <div className="page-header">
        <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center' }}>
          <div><h2>📋 Applications</h2><p>Track every application from submit to offer</p></div>
          <div style={{ display:'flex', gap: 8 }}>
            <a href={`${API_BASE_URL}/applications/export.csv`} className="btn btn-secondary" download="applications.csv" style={{ textDecoration: 'none', display: 'inline-flex', alignItems: 'center' }}>
              📥 Export CSV
            </a>
            <button className="btn btn-primary" onClick={handleAnalyze} disabled={analyzing}>
              {analyzing ? '🔄 Analyzing...' : '🔍 Analyze My Patterns'}
            </button>
          </div>
        </div>
      </div>

      {stats && (
        <div className="card stats-bar" style={{ marginBottom: 20 }}>
          {[
            { label: 'Total', val: stats.total },
            { label: 'Response Rate', val: `${stats.response_rate}%` },
            { label: '→ Screening', val: `${stats.screening_rate}%` },
            { label: '→ Interview', val: `${stats.interview_rate}%` },
            { label: '→ Offer', val: `${stats.offer_rate}%` },
          ].map(s => <div key={s.label} className="stat"><div className="stat-val">{s.val}</div><div className="stat-lbl">{s.label}</div></div>)}
        </div>
      )}

      <div className="kanban">
        {STAGES.map(stage => (
          <div key={stage} className="kanban-col" data-stage={stage}
            onDragOver={handleDragOver} onDragLeave={handleDragLeave} onDrop={e => handleDrop(e, stage)}>
            <div className="kanban-col-title">
              <span>{STAGE_LABELS[stage]}</span>
              <span style={{fontSize:'0.65rem',opacity:0.6}}>{apps.filter(a=>a.stage===stage).length}</span>
            </div>
            {apps.filter(a => a.stage === stage).map(app => (
              <div key={app.id} className={`kanban-card ${dragItem?.id===app.id?'dragging':''}`}
                draggable onDragStart={e => handleDragStart(e, app)}
                onClick={() => setViewApp(app)}>
                <div className="kc-company">{app.company}</div>
                <div className="kc-role">{app.role}</div>
                <div className="kc-date">📅 {app.applied_date}</div>
              </div>
            ))}
          </div>
        ))}
      </div>

      {viewApp && (
        <div className="modal-overlay" onClick={() => setViewApp(null)}>
          <div className="modal" style={{ maxWidth: '800px', width: '90%' }} onClick={e => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
              <div>
                <h3 style={{ marginBottom: 4 }}>{viewApp.role} at {viewApp.company}</h3>
                <span className={`ps-badge complete`} style={{ fontSize: '0.65rem' }}>{STAGE_LABELS[viewApp.stage]}</span>
              </div>
              <button className="btn btn-secondary btn-sm" onClick={() => setViewApp(null)}>×</button>
            </div>
            
            <h4 style={{ fontSize: '0.85rem', marginBottom: 10 }}>✨ Tailored Resume Used</h4>
            <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginBottom: 16 }}>
              This is the resume that was generated specifically for this application.
            </p>
            
            <textarea 
              value={viewApp.tailored_resume || 'No custom resume was saved for this application.'} 
              readOnly 
              style={{ minHeight: 400, width: '100%', padding: 16, fontFamily: 'monospace', fontSize: '0.8rem', background: 'rgba(0,0,0,0.2)' }} 
            />
            
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12, marginTop: 20 }}>
              <button className="btn btn-primary" onClick={() => {
                navigator.clipboard.writeText(viewApp.tailored_resume || '');
                toast.success('Copied to clipboard!');
              }}>📋 Copy Resume</button>
            </div>
          </div>
        </div>
      )}

      {analysis && (
        <div className="modal-overlay" onClick={() => setAnalysis(null)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <h3>🔍 Pattern Analysis</h3>
            <p style={{color:'var(--cyan)',fontFamily:'Orbitron',fontSize:'1.2rem',margin:'12px 0'}}>Response Rate: {analysis.overall_response_rate}</p>
            <h4 style={{fontSize:'0.85rem',margin:'16px 0 8px'}}>Insights</h4>
            {(analysis.insights||[]).map((ins,i) => (
              <div key={i} className={`card insight-card severity-${ins.severity}`}>
                <div className="insight-title">{ins.pattern}</div>
                <div className="insight-desc">{ins.description}</div>
                <div className="insight-fix">💡 {ins.suggestion}</div>
              </div>
            ))}
            {analysis.top_3_actions && <div style={{marginTop:16}}>
              <h4 style={{fontSize:'0.85rem',marginBottom:8}}>🎯 Top Actions</h4>
              <ol style={{fontSize:'0.78rem',color:'var(--text-secondary)',paddingLeft:16}}>{analysis.top_3_actions.map((a,i) => <li key={i} style={{marginBottom:4}}>{a}</li>)}</ol>
            </div>}
            <button className="btn btn-secondary" onClick={() => setAnalysis(null)} style={{marginTop:16}}>Close</button>
          </div>
        </div>
      )}
    </div>
  );
}
