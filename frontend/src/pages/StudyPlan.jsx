import { useState, useEffect } from 'react';
import { useGame } from '../context/GameContext';
import { api } from '../utils/api';

const CAT_COLORS = { dsa:'var(--cyan)', system_design:'var(--purple)', behavioral:'var(--magenta)', framework:'var(--green)', devops:'var(--orange)', language:'var(--yellow)', project:'var(--gold)', general:'var(--text-secondary)' };

export default function StudyPlan() {
  const [view, setView] = useState('daily');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);
  const [showGenerateModal, setShowGenerateModal] = useState(false);
  const [customPrompt, setCustomPrompt] = useState('');
  const [newTask, setNewTask] = useState({ title: '', description: '', category: 'general', difficulty: 'medium', xp_reward: 20 });
  const { addXp } = useGame();

  const load = (v) => { setLoading(true); api.getStudyPlan(v).then(d => { setData(d); setLoading(false); }).catch(() => setLoading(false)); };
  useEffect(() => { load(view); }, [view]);

  const toggleTask = async (id) => {
    const res = await api.completeStudyTask(id);
    if (res.xp_change > 0) addXp(res.xp_change);
    setData(prev => ({
      ...prev,
      tasks: prev.tasks.map(t => t.id === id ? { ...t, completed: res.completed } : t),
      completed: prev.completed + (res.completed ? 1 : -1),
      earned_xp: prev.earned_xp + res.xp_change
    }));
  };

  const generate = async (e) => {
    e?.preventDefault();
    setShowGenerateModal(false);
    setGenerating(true);
    await api.generateStudyPlan({ 
      timeframe: view, 
      goals: ['Prepare for software engineering interviews'], 
      skill_gaps: ['System Design', 'DSA'],
      custom_prompt: customPrompt 
    });
    setCustomPrompt('');
    load(view); setGenerating(false);
  };

  const handleAddTask = async (e) => {
    e.preventDefault();
    if (!newTask.title) return;
    await api.createStudyTask({ ...newTask, timeframe: view });
    setShowAddModal(false);
    setNewTask({ title: '', description: '', category: 'general', difficulty: 'medium', xp_reward: 20 });
    load(view);
  };

  const handleDeleteTask = async (e, id) => {
    e.stopPropagation();
    if (confirm('Are you sure you want to delete this task?')) {
      await api.deleteStudyTask(id);
      load(view);
    }
  };

  if (loading) return <div className="loading"><div className="spinner" /></div>;

  return (
    <div>
      <div className="page-header">
        <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center' }}>
          <div><h2>📚 Study Plan</h2><p>AI-generated learning path with XP rewards</p></div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="btn btn-secondary" onClick={() => setShowAddModal(true)}>➕ Add Task</button>
            <button className="btn btn-primary" onClick={() => setShowGenerateModal(true)} disabled={generating}>{generating ? '🔄 Generating...' : '🤖 Generate New Plan'}</button>
          </div>
        </div>
      </div>

      <div className="view-toggle">
        {['daily', 'weekly', 'monthly'].map(v => (
          <button key={v} className={view === v ? 'active' : ''} onClick={() => setView(v)}>{v.charAt(0).toUpperCase() + v.slice(1)}</button>
        ))}
      </div>

      {data && (
        <div className="card" style={{ marginBottom: 20, display:'flex', gap:32, alignItems:'center', padding:'16px 24px' }}>
          <div style={{ flex:1 }}>
            <div className="fit-bar" style={{ height:12, borderRadius:6 }}>
              <div className="fit-bar-fill fit-high" style={{ width: `${data.completion_rate}%`, borderRadius:6 }} />
            </div>
            <div style={{ fontSize:'0.72rem', color:'var(--text-muted)', marginTop:4 }}>{data.completed}/{data.total} tasks completed ({data.completion_rate}%)</div>
          </div>
          <div style={{ textAlign:'center' }}>
            <div style={{ fontFamily:'Orbitron', color:'var(--gold)' }}>{data.earned_xp}/{data.total_xp}</div>
            <div style={{ fontSize:'0.65rem', color:'var(--text-muted)' }}>XP EARNED</div>
          </div>
        </div>
      )}

      {data?.tasks?.length ? data.tasks.map(task => (
        <div key={task.id} className={`study-task cat-${task.category} ${task.completed ? 'completed' : ''}`}>
          <div className="st-check" onClick={() => toggleTask(task.id)}>{task.completed ? '✓' : ''}</div>
          <div style={{ width:6, height:32, borderRadius:3, background: CAT_COLORS[task.category] || 'var(--purple)', flexShrink:0 }} />
          <div className="st-info">
            <div className="st-title">{task.title}</div>
            <div className="st-desc">{task.description}</div>
            <div style={{ display:'flex', gap:8, marginTop:4 }}>
              <span className="tag tag-purple">{task.category?.replace('_',' ')}</span>
              <span className={`tag ${task.difficulty==='hard'?'tag-red':task.difficulty==='easy'?'tag-green':'tag-orange'}`}>{task.difficulty}</span>
            </div>
          </div>
          <div className="st-xp" style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 4 }}>
            <span>+{task.xp_reward} XP</span>
            <button onClick={(e) => handleDeleteTask(e, task.id)} style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '0.9rem', opacity: 0.6, padding: 4 }} title="Delete task">🗑️</button>
          </div>
        </div>
      )) : <div className="empty-state"><div className="empty-icon">📚</div><p>No tasks yet. Generate a study plan!</p></div>}

      {showGenerateModal && (
        <div className="modal-overlay" onClick={() => setShowGenerateModal(false)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <h3>Generate Custom Study Plan</h3>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', marginTop: 8 }}>
              What specifically do you want to study? Leave blank to generate based on your current profile gaps.
            </p>
            <form onSubmit={generate} style={{ display: 'flex', flexDirection: 'column', gap: 16, marginTop: 16 }}>
              <div>
                <label>Focus / Prompt (Optional)</label>
                <textarea 
                  value={customPrompt} 
                  onChange={e => setCustomPrompt(e.target.value)} 
                  placeholder="e.g. 'I want to focus entirely on React and Redux' or 'Give me 5 hard LeetCode graph problems'"
                  rows={4} 
                  style={{ width: '100%', padding: '8px', marginTop: 4, background: 'rgba(0,0,0,0.2)', border: '1px solid var(--border)', color: 'white', borderRadius: 4 }} 
                />
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12, marginTop: 8 }}>
                <button type="button" className="btn btn-secondary" onClick={() => setShowGenerateModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary">Generate</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showAddModal && (
        <div className="modal-overlay" onClick={() => setShowAddModal(false)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <h3>Add Custom Study Task</h3>
            <form onSubmit={handleAddTask} style={{ display: 'flex', flexDirection: 'column', gap: 16, marginTop: 16 }}>
              <div>
                <label>Title</label>
                <input type="text" value={newTask.title} onChange={e => setNewTask({...newTask, title: e.target.value})} required autoFocus style={{ width: '100%', padding: '8px', marginTop: 4, background: 'rgba(0,0,0,0.2)', border: '1px solid var(--border)', color: 'white', borderRadius: 4 }} />
              </div>
              <div>
                <label>Description</label>
                <textarea value={newTask.description} onChange={e => setNewTask({...newTask, description: e.target.value})} rows={3} style={{ width: '100%', padding: '8px', marginTop: 4, background: 'rgba(0,0,0,0.2)', border: '1px solid var(--border)', color: 'white', borderRadius: 4 }} />
              </div>
              <div style={{ display: 'flex', gap: 16 }}>
                <div style={{ flex: 1 }}>
                  <label>Category</label>
                  <select value={newTask.category} onChange={e => setNewTask({...newTask, category: e.target.value})} style={{ width: '100%', padding: '8px', marginTop: 4, background: 'rgba(0,0,0,0.2)', border: '1px solid var(--border)', color: 'white', borderRadius: 4 }}>
                    <option value="dsa">Data Structures & Algorithms</option>
                    <option value="system_design">System Design</option>
                    <option value="behavioral">Behavioral</option>
                    <option value="framework">Framework / Library</option>
                    <option value="devops">DevOps / Tooling</option>
                    <option value="language">Language Basics</option>
                    <option value="project">Project Work</option>
                    <option value="general">General</option>
                  </select>
                </div>
                <div style={{ flex: 1 }}>
                  <label>Difficulty</label>
                  <select value={newTask.difficulty} onChange={e => {
                    const diff = e.target.value;
                    const xps = { easy: 10, medium: 20, hard: 50 };
                    setNewTask(prev => ({...prev, difficulty: diff, xp_reward: xps[diff]}));
                  }} style={{ width: '100%', padding: '8px', marginTop: 4, background: 'rgba(0,0,0,0.2)', border: '1px solid var(--border)', color: 'white', borderRadius: 4 }}>
                    <option value="easy">Easy (10 XP)</option>
                    <option value="medium">Medium (20 XP)</option>
                    <option value="hard">Hard (50 XP)</option>
                  </select>
                </div>
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12, marginTop: 16 }}>
                <button type="button" className="btn btn-secondary" onClick={() => setShowAddModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary">Add Task</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
