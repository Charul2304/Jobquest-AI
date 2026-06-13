import { useState, useEffect } from 'react';
import { useGame } from '../context/GameContext';
import { api } from '../utils/api';

export default function ResumeTailor() {
  const [jobs, setJobs] = useState([]);
  const [mode, setMode] = useState('job'); // 'job' | 'custom'
  const [selectedJob, setSelectedJob] = useState(null);
  const [customJob, setCustomJob] = useState({ title: '', company: '', description: '' });
  const [analysis, setAnalysis] = useState(null);
  const [tailored, setTailored] = useState(null);
  const [loading, setLoading] = useState(false);
  const [tailoring, setTailoring] = useState(false);
  const { addXp } = useGame();

  useEffect(() => { api.getJobs().then(setJobs).catch(() => {}); }, []);

  const analyze = async (jobId) => {
    setLoading(true); setTailored(null);
    const res = await api.analyzeResume({ job_id: jobId });
    setAnalysis(res); setLoading(false);
  };

  const analyzeCustom = async () => {
    if (!customJob.description.trim()) return;
    setLoading(true); setTailored(null);
    const res = await api.analyzeResume({
      job_description: customJob.description,
      requirements: [],
    });
    // Patch in custom title/company for display
    setAnalysis({ ...res, job_title: customJob.title || 'Custom Role', company: customJob.company || '' });
    setLoading(false);
  };

  const tailor = async () => {
    setTailoring(true);
    let res;
    if (mode === 'job' && selectedJob) {
      res = await api.tailorResume({ job_id: selectedJob });
    } else {
      res = await api.tailorResume({ job_description: customJob.description });
    }
    setTailored(res); addXp(10); setTailoring(false);
  };

  const inputStyle = {
    width: '100%', padding: '8px', marginTop: 4,
    background: 'rgba(0,0,0,0.2)', border: '1px solid var(--border)',
    color: 'white', borderRadius: 4,
  };

  return (
    <div>
      <div className="page-header">
        <h2>📝 Resume Tailor</h2>
        <p>AI-powered keyword analysis and one-click resume optimization</p>
      </div>

      {/* Mode toggle */}
      <div className="view-toggle" style={{ marginBottom: 20 }}>
        <button className={mode === 'job' ? 'active' : ''} onClick={() => { setMode('job'); setAnalysis(null); setTailored(null); }}>
          🎯 Match to Saved Job
        </button>
        <button className={mode === 'custom' ? 'active' : ''} onClick={() => { setMode('custom'); setAnalysis(null); setTailored(null); }}>
          📋 Paste Custom JD
        </button>
      </div>

      {mode === 'job' ? (
        <div className="card" style={{ marginBottom: 20 }}>
          <label>Select a job to analyze against:</label>
          <select style={{ width: '100%', marginTop: 8 }} value={selectedJob || ''}
            onChange={e => { setSelectedJob(Number(e.target.value)); analyze(Number(e.target.value)); }}>
            <option value="">Choose a job...</option>
            {jobs.map(j => <option key={j.id} value={j.id}>{j.title} — {j.company}</option>)}
          </select>
        </div>
      ) : (
        <div className="card" style={{ marginBottom: 20, display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', gap: 12 }}>
            <div style={{ flex: 1 }}>
              <label>Job Title</label>
              <input type="text" value={customJob.title} style={inputStyle}
                placeholder="e.g. Mobile Flutter Engineer"
                onChange={e => setCustomJob({ ...customJob, title: e.target.value })} />
            </div>
            <div style={{ flex: 1 }}>
              <label>Company (optional)</label>
              <input type="text" value={customJob.company} style={inputStyle}
                placeholder="e.g. Startup Inc."
                onChange={e => setCustomJob({ ...customJob, company: e.target.value })} />
            </div>
          </div>
          <div>
            <label>Job Description *</label>
            <textarea value={customJob.description} rows={8} style={inputStyle}
              placeholder="Paste the full job description here..."
              onChange={e => setCustomJob({ ...customJob, description: e.target.value })} />
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <button className="btn btn-primary" onClick={analyzeCustom}
              disabled={!customJob.description.trim() || loading}>
              {loading ? '🔄 Analyzing...' : '🔍 Analyze My Resume'}
            </button>
          </div>
        </div>
      )}

      {loading && mode === 'job' && <div className="loading"><div className="spinner" /></div>}

      {analysis && !loading && (
        <div className="resume-split">
          <div>
            <div className="card" style={{ marginBottom: 16, textAlign: 'center' }}>
              <div style={{ fontFamily: 'Orbitron', fontSize: '3rem', color: analysis.match_score >= 70 ? 'var(--green)' : analysis.match_score >= 40 ? 'var(--orange)' : 'var(--red)' }}>
                {analysis.match_score}%
              </div>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Resume Match Score</div>
              <div style={{ marginTop: 8, fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                {analysis.job_title}{analysis.company ? ` at ${analysis.company}` : ''}
              </div>
            </div>

            <div className="card" style={{ marginBottom: 16 }}>
              <h4 style={{ fontSize: '0.85rem', color: 'var(--green)', marginBottom: 10 }}>✅ Matched Keywords ({analysis.matched_keywords?.length || 0})</h4>
              <div className="keyword-list">{(analysis.matched_keywords || []).map(k => <span key={k} className="tag tag-green">{k}</span>)}</div>
            </div>

            <div className="card">
              <h4 style={{ fontSize: '0.85rem', color: 'var(--red)', marginBottom: 10 }}>❌ Missing Keywords ({analysis.missing_keywords?.length || 0})</h4>
              <div className="keyword-list">{(analysis.missing_keywords || []).map(k => <span key={k} className="tag tag-red">{k}</span>)}</div>
            </div>
          </div>

          <div>
            <div className="card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                <h4 style={{ fontSize: '0.85rem' }}>{tailored ? '✨ Tailored Resume' : '📄 Current Resume'}</h4>
                {!tailored && (
                  <button className="btn btn-primary btn-sm" onClick={tailor} disabled={tailoring}>
                    {tailoring ? '🔄 Tailoring...' : '🤖 AI Rewrite'}
                  </button>
                )}
              </div>
              {tailored ? (
                <div>
                  {tailored.match_score_before !== undefined && (
                    <div style={{ display: 'flex', gap: 16, marginBottom: 12, fontSize: '0.78rem' }}>
                      <span>Before: <strong style={{ color: 'var(--red)' }}>{tailored.match_score_before}%</strong></span>
                      <span>→</span>
                      <span>After: <strong style={{ color: 'var(--green)' }}>{tailored.match_score_after}%</strong></span>
                    </div>
                  )}
                  <textarea value={tailored.tailored_resume} readOnly style={{ minHeight: 300 }} />
                  {tailored.changes_made && (
                    <div style={{ marginTop: 12 }}>
                      <h5 style={{ fontSize: '0.78rem', marginBottom: 6 }}>Changes Made:</h5>
                      <ul style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', paddingLeft: 16 }}>
                        {tailored.changes_made.map((c, i) => <li key={i}>{c}</li>)}
                      </ul>
                    </div>
                  )}
                </div>
              ) : (
                <textarea value={analysis.resume_text || ''} readOnly style={{ minHeight: 300 }} />
              )}
            </div>
          </div>
        </div>
      )}

      {!analysis && !loading && (
        <div className="empty-state">
          <div className="empty-icon">📝</div>
          <p>{mode === 'job' ? 'Select a job above to analyze your resume match' : 'Paste a job description above and click Analyze'}</p>
        </div>
      )}
    </div>
  );
}
