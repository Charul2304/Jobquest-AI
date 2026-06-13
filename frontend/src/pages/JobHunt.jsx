import { useState, useEffect, useRef, useCallback } from 'react';
import { useGame } from '../context/GameContext';
import { api } from '../utils/api';
import { Link } from 'react-router-dom';
import { useToast } from '../components/Toast';

export default function JobHunt() {
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState(null);
  const [modalData, setModalData] = useState(null);
  const [modalLoading, setModalLoading] = useState(false);
  const [profileComplete, setProfileComplete] = useState(true);
  const { addXp } = useGame();
  const toast = useToast();

  // Filters
  const [search, setSearch] = useState('');
  const [locationFilter, setLocationFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [remoteFilter, setRemoteFilter] = useState('');
  const [sortBy, setSortBy] = useState('fit_score');

  const filtersRef = useRef({ search, locationFilter, typeFilter, remoteFilter, sortBy });
  const abortControllerRef = useRef(null);

  useEffect(() => {
    filtersRef.current = { search, locationFilter, typeFilter, remoteFilter, sortBy };
  }, [search, locationFilter, typeFilter, remoteFilter, sortBy]);

  const fetchJobs = useCallback((params = {}) => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    abortControllerRef.current = new AbortController();

    setLoading(true);
    const q = new URLSearchParams();
    const currentFilters = filtersRef.current;
    
    const s = params.hasOwnProperty('search') ? params.search : currentFilters.search;
    const loc = params.hasOwnProperty('location') ? params.location : currentFilters.locationFilter;
    const ty = params.hasOwnProperty('type') ? params.type : currentFilters.typeFilter;
    const rem = params.hasOwnProperty('remote') ? params.remote : currentFilters.remoteFilter;
    const sort = params.hasOwnProperty('sort') ? params.sort : currentFilters.sortBy;

    if (s) q.set('search', s);
    if (loc) q.set('location', loc);
    if (ty && ty !== 'all') q.set('type', ty);
    if (rem) q.set('remote', rem);
    if (sort) q.set('sort', sort);

    api.getJobs(q.toString(), { signal: abortControllerRef.current.signal })
      .then(j => { setJobs(j); setLoading(false); })
      .catch((err) => {
        if (err.name !== 'AbortError') {
          setLoading(false);
        }
      });
  }, []);

  useEffect(() => {
    fetchJobs();
    // Check profile completion
    api.getProfile().then(p => {
      setProfileComplete(!!p.profile_completed);
    }).catch(() => {});

    return () => {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
    };
  }, [fetchJobs]);

  const applyFilters = () => fetchJobs();

  const handleSort = (val) => {
    setSortBy(val);
    fetchJobs({ sort: val });
  };

  const handleGapCheck = async (job) => {
    setModal('gap'); setModalLoading(true); setModalData(null);
    const data = await api.getGapCheck(job.id);
    setModalData({ ...data, job }); setModalLoading(false);
  };

  const handlePrep = async (job) => {
    setModal('prep'); setModalLoading(true); setModalData(null);
    const data = await api.getPrepTips(job.id);
    setModalData({ ...data, job }); setModalLoading(false);
  };

  const [appliedJob, setAppliedJob] = useState(null);

  const handleApply = async (job) => {
    try {
      setModalLoading(true);
      const res = await api.applyToJob(job.id);
      addXp(res.xp_gained);
      const tailoredStr = res.tailored_resume?.tailored_resume || res.tailored_resume || 'Resume failed to generate.';
      setAppliedJob({ ...job, tailored_resume: tailoredStr });
      setModalLoading(false);
      toast.success(`Applied successfully to ${job.company}!`);
    } catch (e) {
      toast.error('Error applying. You might have already applied, or your resume text is empty.');
      setModalLoading(false);
    }
  };

  const fitColor = (s) => s >= 70 ? 'fit-high' : s >= 40 ? 'fit-mid' : 'fit-low';
  const salaryFmt = (n) => n ? `$${(n/1000).toFixed(0)}k` : '?';
  const dotClass = (s) => s >= 70 ? 'high' : s >= 40 ? 'mid' : 'low';

  return (
    <div>
      <div className="page-header">
        <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center' }}>
          <div><h2>🎯 Job Hunt</h2><p>AI-matched openings tailored to your profile</p></div>
          <div style={{ display:'flex', gap: 8 }}>
            <button className="btn btn-primary" disabled={loading}
              onClick={() => {
                setLoading(true);
                api.generateJobs().then(j => {
                  setJobs(j);
                  setLoading(false);
                  toast.success('Generated new matched jobs!');
                })
                .catch(() => {
                  setLoading(false);
                  toast.error('Error generating jobs. Check your profile is filled in.');
                });
              }}>
              🎲 Find Jobs for Me
            </button>
            <button className="btn btn-secondary" disabled={loading}
              onClick={() => {
                setLoading(true);
                api.matchJobs().then(j => {
                  setJobs(j);
                  setLoading(false);
                  toast.success('Re-matched all jobs!');
                })
                .catch(() => {
                  setLoading(false);
                  toast.error('Error matching jobs.');
                });
              }}>
              🤖 AI Re-Match
            </button>
          </div>
        </div>
      </div>

      {/* Profile Completion Banner */}
      {!profileComplete && (
        <div className="profile-banner">
          <div className="pb-text">
            ⚠️ <strong>Your profile is incomplete.</strong> Complete your profile to get better job matches.
          </div>
          <Link to="/profile">Complete Profile →</Link>
        </div>
      )}

      {/* Filter Bar */}
      <div className="filter-bar">
        <input type="text" placeholder="🔍 Search jobs, companies..." value={search}
          onChange={e => setSearch(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter') applyFilters(); }} />
        <select value={typeFilter} onChange={e => { setTypeFilter(e.target.value); fetchJobs({ type: e.target.value }); }}>
          <option value="all">All Types</option>
          <option value="full-time">Full-time</option>
          <option value="part-time">Part-time</option>
          <option value="contract">Contract</option>
        </select>
        <select value={remoteFilter} onChange={e => { setRemoteFilter(e.target.value); fetchJobs({ remote: e.target.value }); }}>
          <option value="">Any Location</option>
          <option value="remote">Remote</option>
          <option value="onsite">On-site</option>
        </select>
        <button className="btn btn-secondary btn-sm" onClick={applyFilters}>Filter</button>
      </div>

      {/* Results Summary & Sort */}
      <div className="results-summary">
        <div className="rs-count">
          Showing <strong>{jobs.length}</strong> job{jobs.length !== 1 ? 's' : ''}
        </div>
        <div className="sort-control">
          <label>Sort by</label>
          <select value={sortBy} onChange={e => handleSort(e.target.value)}>
            <option value="fit_score">Best Match</option>
            <option value="salary">Highest Salary</option>
            <option value="date">Most Recent</option>
            <option value="company">Company A-Z</option>
          </select>
        </div>
      </div>

      {loading ? (
        <div className="loading"><div className="spinner" /></div>
      ) : jobs.length === 0 ? (
        <div className="empty-state">
          <div className="empty-icon">🔍</div>
          <p>No jobs found matching your filters. Try adjusting your search.</p>
        </div>
      ) : (
        jobs.map(job => (
          <div key={job.id} className="card job-card">
            <div className="job-header">
              <div>
                <div className="job-title">{job.title}</div>
                <div className="job-company">{job.company}</div>
              </div>
              <div style={{ textAlign:'right' }}>
                <div style={{ fontFamily:'Orbitron', fontSize:'1.4rem', color: job.fit_score >= 70 ? 'var(--green)' : job.fit_score >= 40 ? 'var(--orange)' : 'var(--red)' }}>{job.fit_score}%</div>
                <div style={{ fontSize:'0.65rem', color:'var(--text-muted)' }}>FIT SCORE</div>
              </div>
            </div>
            <div className="job-meta">
              <span>📍 {job.location}</span>
              <span>💰 {salaryFmt(job.salary_min)} - {salaryFmt(job.salary_max)}</span>
              <span>💼 {job.job_type}</span>
            </div>
            <div className="fit-bar"><div className={`fit-bar-fill ${fitColor(job.fit_score)}`} style={{ width:`${job.fit_score}%` }} /></div>

            {/* Match Breakdown */}
            {job.match_details && (
              <div className="match-breakdown">
                {[
                  { label: 'Skills', val: job.match_details.skills },
                  { label: 'Location', val: job.match_details.location },
                  { label: 'Salary', val: job.match_details.salary },
                  { label: 'Type', val: job.match_details.type },
                  { label: 'Experience', val: job.match_details.experience },
                ].map(m => (
                  <div key={m.label} className="mb-item">
                    <span className={`mb-dot ${dotClass(m.val)}`} />
                    <span>{m.label} {m.val}%</span>
                  </div>
                ))}
              </div>
            )}

            <div className="job-tags" style={{ marginTop: 12 }}>
              {(job.matched_skills || []).map(s => <span key={s} className="tag tag-green">{s}</span>)}
              {(job.missing_skills || []).map(s => <span key={s} className="tag tag-red">{s}</span>)}
            </div>
            <div className="job-actions">
              <button className="btn btn-primary btn-sm" onClick={() => handleApply(job)}>⚡ Tailor & Apply</button>
              <button className="btn btn-secondary btn-sm" onClick={() => handleGapCheck(job)}>🔍 Gap Check</button>
              <button className="btn btn-secondary btn-sm" onClick={() => handlePrep(job)}>📋 Prep Tips</button>
            </div>
          </div>
        ))
      )}

      {modal && (
        <div className="modal-overlay" onClick={() => setModal(null)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            {modalLoading ? <div className="loading"><div className="spinner" /></div> : modalData && (
              modal === 'gap' ? (
                <div>
                  <h3>🔍 Gap Analysis — {modalData.job?.title} at {modalData.job?.company}</h3>
                  <div style={{ textAlign:'center', margin:'20px 0' }}>
                    <div style={{ fontFamily:'Orbitron', fontSize:'2.5rem', color: modalData.overall_fit >= 70 ? 'var(--green)' : 'var(--orange)' }}>{modalData.overall_fit}%</div>
                    <div style={{ fontSize:'0.75rem', color:'var(--text-muted)' }}>Overall Fit</div>
                  </div>
                  <div className="grid-2" style={{ marginBottom:16 }}>
                    <div><h4 style={{ color:'var(--green)', fontSize:'0.8rem', marginBottom:8 }}>✅ Matched Skills</h4>
                      {(modalData.matched_skills||[]).map(s => <span key={s} className="tag tag-green" style={{margin:'0 4px 4px 0'}}>{s}</span>)}
                    </div>
                    <div><h4 style={{ color:'var(--red)', fontSize:'0.8rem', marginBottom:8 }}>❌ Missing Skills</h4>
                      {(modalData.missing_skills||[]).map(s => <span key={s} className="tag tag-red" style={{margin:'0 4px 4px 0'}}>{s}</span>)}
                    </div>
                  </div>
                  {modalData.recommendations && <div><h4 style={{ fontSize:'0.8rem', marginBottom:8 }}>💡 Recommendations</h4>
                    <ul style={{ fontSize:'0.78rem', color:'var(--text-secondary)', paddingLeft:16 }}>{modalData.recommendations.map((r,i) => <li key={i} style={{marginBottom:4}}>{r}</li>)}</ul>
                  </div>}
                  <p style={{ fontSize:'0.75rem', color:'var(--cyan)', marginTop:12 }}>⏱️ Time to ready: {modalData.time_to_ready}</p>
                </div>
              ) : (
                <div>
                  <h3>📋 Prep Tips — {modalData.job?.title}</h3>
                  {modalData.key_topics && <div style={{marginBottom:16}}><h4 style={{fontSize:'0.8rem',marginBottom:8}}>🎯 Key Topics</h4>
                    <div style={{display:'flex',flexWrap:'wrap',gap:6}}>{modalData.key_topics.map(t => <span key={t} className="tag tag-cyan">{t}</span>)}</div></div>}
                  {modalData.technical_questions && <div style={{marginBottom:16}}><h4 style={{fontSize:'0.8rem',marginBottom:8}}>💻 Technical Questions</h4>
                    <ol style={{fontSize:'0.78rem',color:'var(--text-secondary)',paddingLeft:16}}>{modalData.technical_questions.map((q,i) => <li key={i} style={{marginBottom:4}}>{q}</li>)}</ol></div>}
                  {modalData.behavioral_questions && <div style={{marginBottom:16}}><h4 style={{fontSize:'0.8rem',marginBottom:8}}>🗣️ Behavioral Questions</h4>
                    <ol style={{fontSize:'0.78rem',color:'var(--text-secondary)',paddingLeft:16}}>{modalData.behavioral_questions.map((q,i) => <li key={i} style={{marginBottom:4}}>{q}</li>)}</ol></div>}
                  {modalData.tips && <div><h4 style={{fontSize:'0.8rem',marginBottom:8}}>💡 Tips</h4>
                    <ul style={{fontSize:'0.78rem',color:'var(--text-secondary)',paddingLeft:16}}>{modalData.tips.map((t,i) => <li key={i} style={{marginBottom:4}}>{t}</li>)}</ul></div>}
                </div>
              )
            )}
            <button className="btn btn-secondary" onClick={() => setModal(null)} style={{marginTop:16}}>Close</button>
          </div>
        </div>
      )}

      {/* Applied Job Success / Resume Modal */}
      {appliedJob && (
        <div className="modal-overlay" onClick={() => setAppliedJob(null)}>
          <div className="modal" style={{ maxWidth: '800px', width: '90%' }} onClick={e => e.stopPropagation()}>
            <div style={{ textAlign: 'center', marginBottom: 20 }}>
              <div style={{ fontSize: '3rem', marginBottom: 10 }}>🎉</div>
              <h3>Application Tracked!</h3>
              <p style={{ color: 'var(--cyan)' }}>You gained +15 XP for applying to {appliedJob.company}.</p>
            </div>
            
            <h4 style={{ fontSize: '0.85rem', marginBottom: 10 }}>✨ Your Custom Tailored Resume</h4>
            <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginBottom: 16 }}>
              Copy this resume and use it when applying on their actual website.
            </p>
            
            <textarea 
              value={appliedJob.tailored_resume || 'Resume failed to generate. Please check your profile.'} 
              readOnly 
              style={{ minHeight: 400, width: '100%', padding: 16, fontFamily: 'monospace', fontSize: '0.8rem', background: 'rgba(0,0,0,0.2)' }} 
            />
            
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12, marginTop: 20 }}>
              <button className="btn btn-primary" onClick={() => {
                navigator.clipboard.writeText(appliedJob.tailored_resume || '');
                toast.success('Copied to clipboard!');
              }}>📋 Copy Resume</button>
              <button className="btn btn-secondary" onClick={() => setAppliedJob(null)}>Done</button>
            </div>
          </div>
        </div>
      )}

      {/* Loading Overlay for Apply action */}
      {modalLoading && !modal && (
        <div className="modal-overlay">
          <div className="modal" style={{ textAlign: 'center', background: 'transparent', border: 'none' }}>
            <div className="loading"><div className="spinner" /></div>
            <p style={{ marginTop: 20, color: 'var(--cyan)', fontFamily: 'Orbitron' }}>Tailoring Resume & Tracking Application...</p>
          </div>
        </div>
      )}
    </div>
  );
}
