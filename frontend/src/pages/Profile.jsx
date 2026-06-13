import { useState, useEffect, useRef } from 'react';
import { api } from '../utils/api';

/* ── Small reusable components ── */

function TagEditor({ tags, onChange, placeholder }) {
  const [input, setInput] = useState('');
  const inputRef = useRef();

  const add = (val) => {
    const v = val.trim();
    if (v && !tags.includes(v)) onChange([...tags, v]);
    setInput('');
  };

  const handleKey = (e) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      add(input);
    } else if (e.key === 'Backspace' && !input && tags.length) {
      onChange(tags.slice(0, -1));
    }
  };

  return (
    <div className="tag-editor" onClick={() => inputRef.current?.focus()}>
      {tags.map(t => (
        <span key={t} className="te-tag">
          {t}
          <span className="te-remove" onClick={() => onChange(tags.filter(x => x !== t))}>×</span>
        </span>
      ))}
      <input ref={inputRef} className="te-input" value={input}
        onChange={e => setInput(e.target.value)} onKeyDown={handleKey}
        onBlur={() => { if (input.trim()) add(input); }}
        placeholder={tags.length ? '' : placeholder || 'Type and press Enter'} />
    </div>
  );
}

function Section({ icon, title, badge, defaultOpen, children }) {
  const [open, setOpen] = useState(defaultOpen ?? true);
  return (
    <div className="card profile-section">
      <div className="ps-header" onClick={() => setOpen(!open)}>
        <h3>{icon} {title}
          {badge !== undefined && (
            <span className={`ps-badge ${badge ? 'complete' : 'incomplete'}`}>
              {badge ? '✓ Complete' : 'Incomplete'}
            </span>
          )}
        </h3>
        <span className={`ps-toggle ${open ? 'open' : ''}`}>▼</span>
      </div>
      {open && <div className="ps-body">{children}</div>}
    </div>
  );
}

/* ── Main Profile page ── */

export default function Profile() {
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saveMsg, setSaveMsg] = useState('');

  // Entry form state
  const [workForm, setWorkForm] = useState(null);
  const [eduForm, setEduForm] = useState(null);
  const [certForm, setCertForm] = useState(null);

  useEffect(() => {
    api.getProfile().then(p => {
      setProfile(p);
      setLoading(false);
    }).catch(() => setLoading(false));
  }, []);

  const save = async (updates) => {
    setSaving(true);
    try {
      const updated = await api.updateProfile(updates);
      setProfile(updated);
      setSaveMsg('✓ Saved');
      setTimeout(() => setSaveMsg(''), 2000);
    } catch (e) {
      setSaveMsg('✗ Error saving');
      setTimeout(() => setSaveMsg(''), 3000);
    }
    setSaving(false);
  };

  const updateField = (field, value) => {
    setProfile(prev => ({ ...prev, [field]: value }));
  };

  const saveField = (field) => {
    save({ [field]: profile[field] });
  };

  if (loading) return <div className="loading"><div className="spinner" /></div>;
  if (!profile) return <div className="empty-state"><p>Could not load profile.</p></div>;

  /* ── Completion logic ── */
  const sections = [
    { label: 'Identity', done: profile.name && profile.name !== 'Job Hunter' && profile.title },
    { label: 'Contact', done: !!profile.email },
    { label: 'Skills', done: (profile.skills || []).length > 0 },
    { label: 'Experience', done: (profile.work_history || []).length > 0 },
    { label: 'Education', done: (profile.education || []).length > 0 },
    { label: 'Preferences', done: (profile.target_roles || []).length > 0 },
    { label: 'Resume', done: !!profile.resume_text },
  ];
  const completedCount = sections.filter(s => s.done).length;
  const completionPct = Math.round((completedCount / sections.length) * 100);
  const pctClass = completionPct >= 100 ? 'pct-full' : completionPct >= 66 ? 'pct-high' : completionPct >= 33 ? 'pct-mid' : 'pct-low';

  /* ── Work history helpers ── */
  const addWork = () => {
    if (!workForm?.title || !workForm?.company) return;
    const hist = [...(profile.work_history || []), { ...workForm }];
    save({ work_history: hist });
    setWorkForm(null);
  };
  const removeWork = (idx) => {
    const hist = (profile.work_history || []).filter((_, i) => i !== idx);
    save({ work_history: hist });
  };

  /* ── Education helpers ── */
  const addEdu = () => {
    if (!eduForm?.institution || !eduForm?.degree) return;
    const edu = [...(profile.education || []), { ...eduForm }];
    save({ education: edu });
    setEduForm(null);
  };
  const removeEdu = (idx) => {
    const edu = (profile.education || []).filter((_, i) => i !== idx);
    save({ education: edu });
  };

  /* ── Certification helpers ── */
  const addCert = () => {
    if (!certForm?.name) return;
    const certs = [...(profile.certifications || []), { ...certForm }];
    save({ certifications: certs });
    setCertForm(null);
  };
  const removeCert = (idx) => {
    const certs = (profile.certifications || []).filter((_, i) => i !== idx);
    save({ certifications: certs });
  };

  return (
    <div>
      <div className="page-header">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <h2>👤 Adventurer Profile</h2>
            <p>Forge your identity. The more complete your profile, the better your quest matches.</p>
          </div>
          {saveMsg && (
            <span style={{
              padding: '6px 16px', borderRadius: 20, fontSize: '0.78rem', fontWeight: 600,
              background: saveMsg.startsWith('✓') ? 'rgba(0,255,136,0.12)' : 'rgba(255,68,102,0.12)',
              color: saveMsg.startsWith('✓') ? 'var(--green)' : 'var(--red)',
              border: `1px solid ${saveMsg.startsWith('✓') ? 'rgba(0,255,136,0.25)' : 'rgba(255,68,102,0.25)'}`,
              animation: 'fadeIn 0.3s',
            }}>{saving ? '⏳ Saving...' : saveMsg}</span>
          )}
        </div>
      </div>

      {/* ── Completion Bar ── */}
      <div className="profile-completion-bar">
        <div className="pcb-header">
          <span className="pcb-title">⚡ Profile Power</span>
          <span className="pcb-pct" style={{ color: completionPct >= 66 ? 'var(--green)' : completionPct >= 33 ? 'var(--orange)' : 'var(--red)' }}>
            {completionPct}%
          </span>
        </div>
        <div className="pcb-track">
          <div className={`pcb-fill ${pctClass}`} style={{ width: `${completionPct}%` }} />
        </div>
        <div className="pcb-steps">
          {sections.map(s => (
            <span key={s.label} className={`pcb-step ${s.done ? 'done' : ''}`}>
              <span className="step-dot" />{s.label}
            </span>
          ))}
        </div>
      </div>

      {/* ── Section 1: Identity ── */}
      <Section icon="🧙" title="Identity" badge={sections[0].done}>
        <div className="profile-identity-header">
          <div className="avatar-circle">
            {(profile.name || 'J')[0].toUpperCase()}
          </div>
          <div className="pih-info">
            <div className="pih-name">{profile.name || 'Job Hunter'}</div>
            <div className="pih-title">{profile.title || 'Set your title'}</div>
          </div>
        </div>
        <div className="profile-form-row">
          <div className="profile-field">
            <label>Full Name</label>
            <input type="text" value={profile.name || ''} placeholder="Your full name"
              onChange={e => updateField('name', e.target.value)}
              onBlur={() => saveField('name')} />
          </div>
          <div className="profile-field">
            <label>Professional Title</label>
            <input type="text" value={profile.title || ''} placeholder="e.g. Full Stack Developer"
              onChange={e => updateField('title', e.target.value)}
              onBlur={() => saveField('title')} />
          </div>
        </div>
        <div className="profile-form-row single">
          <div className="profile-field">
            <label>Bio / Elevator Pitch</label>
            <textarea value={profile.bio || ''} placeholder="A brief professional summary about yourself..."
              onChange={e => updateField('bio', e.target.value)}
              onBlur={() => saveField('bio')} />
          </div>
        </div>
      </Section>

      {/* ── Section 2: Contact ── */}
      <Section icon="📬" title="Contact Info" badge={sections[1].done}>
        <div className="profile-form-row">
          <div className="profile-field">
            <label>Email</label>
            <input type="text" value={profile.email || ''} placeholder="your@email.com"
              onChange={e => updateField('email', e.target.value)}
              onBlur={() => saveField('email')} />
          </div>
          <div className="profile-field">
            <label>Phone</label>
            <input type="text" value={profile.phone || ''} placeholder="+1 (555) 123-4567"
              onChange={e => updateField('phone', e.target.value)}
              onBlur={() => saveField('phone')} />
          </div>
        </div>
        <div className="profile-form-row">
          <div className="profile-field">
            <label>Current Location</label>
            <input type="text" value={profile.location || ''} placeholder="City, State/Country"
              onChange={e => updateField('location', e.target.value)}
              onBlur={() => saveField('location')} />
          </div>
          <div className="profile-field">
            <label>Years of Experience</label>
            <input type="number" value={profile.years_experience || 0} min="0" max="50"
              onChange={e => updateField('years_experience', parseInt(e.target.value) || 0)}
              onBlur={() => saveField('years_experience')} />
          </div>
        </div>
        <div className="profile-form-row three">
          <div className="profile-field">
            <label>LinkedIn URL</label>
            <input type="text" value={profile.linkedin_url || ''} placeholder="https://linkedin.com/in/..."
              onChange={e => updateField('linkedin_url', e.target.value)}
              onBlur={() => saveField('linkedin_url')} />
          </div>
          <div className="profile-field">
            <label>GitHub URL</label>
            <input type="text" value={profile.github_url || ''} placeholder="https://github.com/..."
              onChange={e => updateField('github_url', e.target.value)}
              onBlur={() => saveField('github_url')} />
          </div>
          <div className="profile-field">
            <label>Portfolio URL</label>
            <input type="text" value={profile.portfolio_url || ''} placeholder="https://your-site.com"
              onChange={e => updateField('portfolio_url', e.target.value)}
              onBlur={() => saveField('portfolio_url')} />
          </div>
        </div>
      </Section>

      {/* ── Section 3: Skills ── */}
      <Section icon="⚔️" title="Skills & Arsenal" badge={sections[2].done}>
        <div className="profile-field" style={{ marginBottom: 0 }}>
          <label>Technical Skills</label>
          <TagEditor tags={profile.skills || []}
            onChange={(skills) => { updateField('skills', skills); save({ skills }); }}
            placeholder="Type a skill and press Enter (e.g. React, Python, AWS)" />
        </div>
        <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)', marginTop: 8 }}>
          💡 Add as many skills as you have. These are matched against job requirements.
        </div>
      </Section>

      {/* ── Section 4: Work History ── */}
      <Section icon="🏰" title="Battle History (Experience)" badge={sections[3].done}>
        {(profile.work_history || []).map((w, idx) => (
          <div key={idx} className="entry-card">
            <button className="ec-remove" onClick={() => removeWork(idx)}>×</button>
            <div className="ec-title">{w.title}</div>
            <div className="ec-subtitle">{w.company}</div>
            <div className="ec-date">{w.startDate}{w.endDate ? ` — ${w.endDate}` : ' — Present'}</div>
            {w.description && <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginTop: 8, lineHeight: 1.5 }}>{w.description}</p>}
          </div>
        ))}

        {workForm ? (
          <div className="entry-form">
            <div className="profile-form-row">
              <div className="profile-field">
                <label>Job Title</label>
                <input type="text" value={workForm.title || ''} placeholder="e.g. Senior Developer"
                  onChange={e => setWorkForm({ ...workForm, title: e.target.value })} />
              </div>
              <div className="profile-field">
                <label>Company</label>
                <input type="text" value={workForm.company || ''} placeholder="e.g. TechCorp"
                  onChange={e => setWorkForm({ ...workForm, company: e.target.value })} />
              </div>
            </div>
            <div className="profile-form-row">
              <div className="profile-field">
                <label>Start Date</label>
                <input type="text" value={workForm.startDate || ''} placeholder="e.g. Jan 2022"
                  onChange={e => setWorkForm({ ...workForm, startDate: e.target.value })} />
              </div>
              <div className="profile-field">
                <label>End Date (leave empty if current)</label>
                <input type="text" value={workForm.endDate || ''} placeholder="e.g. Dec 2024"
                  onChange={e => setWorkForm({ ...workForm, endDate: e.target.value })} />
              </div>
            </div>
            <div className="profile-form-row single">
              <div className="profile-field">
                <label>Description / Key Achievements</label>
                <textarea value={workForm.description || ''} placeholder="Describe your role and key achievements..."
                  onChange={e => setWorkForm({ ...workForm, description: e.target.value })} />
              </div>
            </div>
            <div className="ef-actions">
              <button className="btn btn-secondary btn-sm" onClick={() => setWorkForm(null)}>Cancel</button>
              <button className="btn btn-primary btn-sm" onClick={addWork}>💾 Save Entry</button>
            </div>
          </div>
        ) : (
          <button className="add-entry-btn" onClick={() => setWorkForm({ title: '', company: '', startDate: '', endDate: '', description: '' })}>
            + Add Work Experience
          </button>
        )}
      </Section>

      {/* ── Section 5: Education & Certifications ── */}
      <Section icon="📜" title="Education & Scrolls" badge={sections[4].done}>
        <h4 style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', marginBottom: 12 }}>🎓 Education</h4>
        {(profile.education || []).map((e, idx) => (
          <div key={idx} className="entry-card">
            <button className="ec-remove" onClick={() => removeEdu(idx)}>×</button>
            <div className="ec-title">{e.degree}{e.field ? ` in ${e.field}` : ''}</div>
            <div className="ec-subtitle">{e.institution}</div>
            {e.year && <div className="ec-date">{e.year}</div>}
          </div>
        ))}

        {eduForm ? (
          <div className="entry-form">
            <div className="profile-form-row">
              <div className="profile-field">
                <label>Degree</label>
                <input type="text" value={eduForm.degree || ''} placeholder="e.g. B.S. Computer Science"
                  onChange={ev => setEduForm({ ...eduForm, degree: ev.target.value })} />
              </div>
              <div className="profile-field">
                <label>Institution</label>
                <input type="text" value={eduForm.institution || ''} placeholder="e.g. MIT"
                  onChange={ev => setEduForm({ ...eduForm, institution: ev.target.value })} />
              </div>
            </div>
            <div className="profile-form-row">
              <div className="profile-field">
                <label>Field of Study</label>
                <input type="text" value={eduForm.field || ''} placeholder="e.g. Computer Science"
                  onChange={ev => setEduForm({ ...eduForm, field: ev.target.value })} />
              </div>
              <div className="profile-field">
                <label>Year</label>
                <input type="text" value={eduForm.year || ''} placeholder="e.g. 2020"
                  onChange={ev => setEduForm({ ...eduForm, year: ev.target.value })} />
              </div>
            </div>
            <div className="ef-actions">
              <button className="btn btn-secondary btn-sm" onClick={() => setEduForm(null)}>Cancel</button>
              <button className="btn btn-primary btn-sm" onClick={addEdu}>💾 Save</button>
            </div>
          </div>
        ) : (
          <button className="add-entry-btn" onClick={() => setEduForm({ degree: '', institution: '', field: '', year: '' })}>
            + Add Education
          </button>
        )}

        <h4 style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', margin: '24px 0 12px' }}>🏅 Certifications</h4>
        {(profile.certifications || []).map((c, idx) => (
          <div key={idx} className="entry-card">
            <button className="ec-remove" onClick={() => removeCert(idx)}>×</button>
            <div className="ec-title">{c.name}</div>
            {c.issuer && <div className="ec-subtitle">{c.issuer}</div>}
            {c.year && <div className="ec-date">{c.year}</div>}
          </div>
        ))}

        {certForm ? (
          <div className="entry-form">
            <div className="profile-form-row three">
              <div className="profile-field">
                <label>Certification Name</label>
                <input type="text" value={certForm.name || ''} placeholder="e.g. AWS Solutions Architect"
                  onChange={ev => setCertForm({ ...certForm, name: ev.target.value })} />
              </div>
              <div className="profile-field">
                <label>Issuer</label>
                <input type="text" value={certForm.issuer || ''} placeholder="e.g. Amazon"
                  onChange={ev => setCertForm({ ...certForm, issuer: ev.target.value })} />
              </div>
              <div className="profile-field">
                <label>Year</label>
                <input type="text" value={certForm.year || ''} placeholder="e.g. 2024"
                  onChange={ev => setCertForm({ ...certForm, year: ev.target.value })} />
              </div>
            </div>
            <div className="ef-actions">
              <button className="btn btn-secondary btn-sm" onClick={() => setCertForm(null)}>Cancel</button>
              <button className="btn btn-primary btn-sm" onClick={addCert}>💾 Save</button>
            </div>
          </div>
        ) : (
          <button className="add-entry-btn" onClick={() => setCertForm({ name: '', issuer: '', year: '' })}>
            + Add Certification
          </button>
        )}
      </Section>

      {/* ── Section 6: Quest Preferences ── */}
      <Section icon="🗺️" title="Quest Preferences" badge={sections[5].done}>
        <div className="profile-field" style={{ marginBottom: 16 }}>
          <label>Target Roles</label>
          <TagEditor tags={profile.target_roles || []}
            onChange={(roles) => { updateField('target_roles', roles); save({ target_roles: roles }); }}
            placeholder="Type a target role and press Enter" />
        </div>
        <div className="profile-field" style={{ marginBottom: 16 }}>
          <label>Preferred Locations</label>
          <TagEditor tags={profile.preferred_locations || []}
            onChange={(locs) => { updateField('preferred_locations', locs); save({ preferred_locations: locs }); }}
            placeholder="Type a city/region and press Enter" />
        </div>
        <div className="profile-field" style={{ marginBottom: 16 }}>
          <label>Spoken Languages</label>
          <TagEditor tags={profile.languages || []}
            onChange={(langs) => { updateField('languages', langs); save({ languages: langs }); }}
            placeholder="Type a language and press Enter" />
        </div>
        <div className="profile-form-row">
          <div className="profile-field">
            <label>Remote Preference</label>
            <select value={profile.remote_preference || 'any'}
              onChange={e => { updateField('remote_preference', e.target.value); save({ remote_preference: e.target.value }); }}>
              <option value="any">Any (No preference)</option>
              <option value="remote">Remote Only</option>
              <option value="hybrid">Hybrid</option>
              <option value="onsite">On-site Only</option>
            </select>
          </div>
          <div className="profile-field">
            <label>Job Type Preference</label>
            <select value={profile.job_type_preference || 'any'}
              onChange={e => { updateField('job_type_preference', e.target.value); save({ job_type_preference: e.target.value }); }}>
              <option value="any">Any</option>
              <option value="full-time">Full-time</option>
              <option value="part-time">Part-time</option>
              <option value="contract">Contract</option>
            </select>
          </div>
        </div>
        <div className="profile-form-row">
          <div className="profile-field">
            <label>Target Salary (Min)</label>
            <input type="number" value={profile.target_salary_min || 0} min="0" step="5000"
              onChange={e => updateField('target_salary_min', parseInt(e.target.value) || 0)}
              onBlur={() => saveField('target_salary_min')} />
          </div>
          <div className="profile-field">
            <label>Target Salary (Max)</label>
            <input type="number" value={profile.target_salary_max || 0} min="0" step="5000"
              onChange={e => updateField('target_salary_max', parseInt(e.target.value) || 0)}
              onBlur={() => saveField('target_salary_max')} />
          </div>
        </div>
        <div className="profile-form-row">
          <div className="profile-field">
            <label>Availability</label>
            <select value={profile.availability || 'immediate'}
              onChange={e => { updateField('availability', e.target.value); save({ availability: e.target.value }); }}>
              <option value="immediate">Immediate</option>
              <option value="2_weeks">2 Weeks Notice</option>
              <option value="1_month">1 Month Notice</option>
              <option value="3_months">3 Months Notice</option>
            </select>
          </div>
        </div>
      </Section>

      {/* ── Section 7: Resume Text ── */}
      <Section icon="📄" title="Raw Resume Text" badge={!!profile.resume_text}>
        <div className="profile-form-row single">
          <div className="profile-field">
            <label>Resume (Text format)</label>
            <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginBottom: 10 }}>
              Paste your raw resume text here. This text is used by the AI to match against job descriptions and generate tailored resumes.
            </p>
            <textarea 
              value={profile.resume_text || ''} 
              placeholder="Paste your raw resume text here..."
              style={{ minHeight: 300, fontFamily: 'monospace' }}
              onChange={e => updateField('resume_text', e.target.value)}
              onBlur={() => saveField('resume_text')} 
            />
          </div>
        </div>
      </Section>
    </div>
  );
}
