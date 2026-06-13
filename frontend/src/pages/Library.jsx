import { useState, useEffect } from 'react';
import { api } from '../utils/api';

export default function Library() {
  const [items, setItems] = useState([]);
  const [categories, setCategories] = useState({});
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterCat, setFilterCat] = useState('');

  // Add Item modal
  const [showAddModal, setShowAddModal] = useState(false);
  const [addForm, setAddForm] = useState({ title: '', content: '', category: 'notes', tags: '', url: '', item_type: 'text' });
  const [addingSaving, setAddingSaving] = useState(false);

  // Negotiation modal
  const [showNegModal, setShowNegModal] = useState(false);
  const [negParams, setNegParams] = useState({ role: '', salary_offered: '', target_salary: '' });
  const [negotiation, setNegotiation] = useState(null);
  const [generating, setGenerating] = useState(false);

  const load = () => {
    setLoading(true);
    api.getLibrary(search, filterCat).then(res => {
      setItems(res.items);
      setCategories(res.categories);
      setLoading(false);
    }).catch(() => setLoading(false));
  };

  useEffect(() => {
    const delay = setTimeout(load, 300);
    return () => clearTimeout(delay);
  }, [search, filterCat]);

  const handleAddItem = async (e) => {
    e.preventDefault();
    if (!addForm.title.trim()) return;
    setAddingSaving(true);
    const tags = addForm.tags
      .split(',')
      .map(t => t.trim())
      .filter(Boolean);
    await api.addLibraryItem({ ...addForm, tags });
    setAddingSaving(false);
    setShowAddModal(false);
    setAddForm({ title: '', content: '', category: 'notes', tags: '', url: '', item_type: 'text' });
    load();
  };

  const handleGenerateNegotiation = async (e) => {
    e.preventDefault();
    if (!negParams.role || !negParams.salary_offered || !negParams.target_salary) return;
    setShowNegModal(false);
    setGenerating(true);
    const res = await api.generateNegotiation({
      role: negParams.role,
      salary_offered: Number(negParams.salary_offered),
      target_salary: Number(negParams.target_salary),
    });
    setNegotiation(res);
    setGenerating(false);
  };

  const inputStyle = {
    width: '100%', padding: '8px', marginTop: 4,
    background: 'rgba(0,0,0,0.2)', border: '1px solid var(--border)',
    color: 'white', borderRadius: 4,
  };

  return (
    <div>
      <div className="page-header">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <h2>📖 Library Base</h2>
            <p>Your ultimate knowledge repository and prep material</p>
          </div>
          <button className="btn btn-primary" onClick={() => setShowAddModal(true)}>➕ Add Item</button>
        </div>
      </div>

      <div className="search-bar">
        <input
          type="text"
          placeholder="Search materials, mock interviews, notes..."
          value={search}
          onChange={e => setSearch(e.target.value)}
        />
        <select value={filterCat} onChange={e => setFilterCat(e.target.value)}>
          <option value="">All Categories</option>
          {Object.entries(categories).map(([cat, count]) => (
            <option key={cat} value={cat}>{cat.replace('_', ' ')} ({count})</option>
          ))}
        </select>
      </div>

      <div style={{ marginBottom: 24 }}>
        <button className="btn btn-secondary" onClick={() => setShowNegModal(true)} disabled={generating}>
          {generating ? '🔄 Generating Script...' : '💬 Generate Salary Negotiation Script'}
        </button>
      </div>

      {negotiation && (
        <div className="card" style={{ marginBottom: 24, borderLeft: '3px solid var(--gold)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
            <h3 style={{ color: 'var(--gold)', fontSize: '1.1rem' }}>AI Negotiation Script</h3>
            <button className="btn-icon" onClick={() => setNegotiation(null)}>✕</button>
          </div>

          <div style={{ marginBottom: 16 }}>
            <h4 style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: 8 }}>Opening</h4>
            <p style={{ fontSize: '0.9rem', fontStyle: 'italic', background: 'rgba(255,255,255,0.05)', padding: 12, borderRadius: 8 }}>"{negotiation.opening_statement}"</p>
          </div>

          <div className="grid-2">
            <div>
              <h4 style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: 8 }}>Key Points to Make</h4>
              <ul style={{ fontSize: '0.85rem', paddingLeft: 16, display: 'flex', flexDirection: 'column', gap: 6 }}>
                {negotiation.key_points?.map((pt, i) => <li key={i}>{pt}</li>)}
              </ul>
            </div>
            <div>
              <h4 style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: 8 }}>Pushback Responses</h4>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {negotiation.responses_to_pushback?.map((resp, i) => (
                  <div key={i} style={{ background: 'rgba(255,255,255,0.03)', padding: 8, borderRadius: 6 }}>
                    <div style={{ fontSize: '0.75rem', color: 'var(--red)', marginBottom: 4 }}>They say: "{resp.pushback}"</div>
                    <div style={{ fontSize: '0.8rem', color: 'var(--green)' }}>You say: "{resp.response}"</div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {negotiation.counter_offer_script && (
            <div style={{ marginTop: 16 }}>
              <h4 style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: 8 }}>Counter-Offer Script</h4>
              <p style={{ fontSize: '0.85rem', fontStyle: 'italic', background: 'rgba(255,255,255,0.05)', padding: 12, borderRadius: 8 }}>"{negotiation.counter_offer_script}"</p>
            </div>
          )}

          {negotiation.tips && (
            <div style={{ marginTop: 16 }}>
              <h4 style={{ fontSize: '0.85rem', color: 'var(--cyan)', marginBottom: 8 }}>💡 Tips</h4>
              <ul style={{ fontSize: '0.8rem', paddingLeft: 16, color: 'var(--text-secondary)' }}>
                {negotiation.tips.map((t, i) => <li key={i} style={{ marginBottom: 4 }}>{t}</li>)}
              </ul>
            </div>
          )}
        </div>
      )}

      {loading ? (
        <div className="loading"><div className="spinner" /></div>
      ) : (
        <div className="library-grid">
          {items.map(item => (
            <div key={item.id} className="card library-card">
              <div className="lc-category" style={{ color: item.item_type === 'recording' ? 'var(--magenta)' : 'var(--cyan)' }}>
                {item.item_type === 'recording' ? '🎙️ ' : '📄 '} {item.category.replace('_', ' ')}
              </div>
              <div className="lc-title">{item.title}</div>
              <div className="lc-content">{item.content}</div>
              {item.url && (
                <a href={item.url} target="_blank" rel="noreferrer" style={{ fontSize: '0.72rem', color: 'var(--cyan)', marginTop: 6, display: 'block' }}>
                  🔗 {item.url}
                </a>
              )}
              <div className="lc-tags">
                {(item.tags || []).map(t => <span key={t} className="tag tag-purple">{t}</span>)}
              </div>
            </div>
          ))}
          {items.length === 0 && <div className="empty-state" style={{ gridColumn: '1 / -1' }}><p>No items found. Add your first one!</p></div>}
        </div>
      )}

      {/* ── Add Item Modal ── */}
      {showAddModal && (
        <div className="modal-overlay" onClick={() => setShowAddModal(false)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <h3>➕ Add Library Item</h3>
            <form onSubmit={handleAddItem} style={{ display: 'flex', flexDirection: 'column', gap: 14, marginTop: 16 }}>
              <div>
                <label>Title *</label>
                <input type="text" required autoFocus value={addForm.title}
                  onChange={e => setAddForm({ ...addForm, title: e.target.value })}
                  style={inputStyle} placeholder="e.g. System Design Cheatsheet" />
              </div>

              <div style={{ display: 'flex', gap: 12 }}>
                <div style={{ flex: 1 }}>
                  <label>Category</label>
                  <select value={addForm.category} onChange={e => setAddForm({ ...addForm, category: e.target.value })} style={inputStyle}>
                    <option value="notes">Notes</option>
                    <option value="system_design">System Design</option>
                    <option value="dsa">DSA</option>
                    <option value="behavioral">Behavioral</option>
                    <option value="negotiation">Negotiation</option>
                    <option value="company_research">Company Research</option>
                    <option value="other">Other</option>
                  </select>
                </div>
                <div style={{ flex: 1 }}>
                  <label>Type</label>
                  <select value={addForm.item_type} onChange={e => setAddForm({ ...addForm, item_type: e.target.value })} style={inputStyle}>
                    <option value="text">Text / Note</option>
                    <option value="link">Link / Resource</option>
                    <option value="recording">Recording</option>
                  </select>
                </div>
              </div>

              <div>
                <label>Content / Notes</label>
                <textarea value={addForm.content} rows={4}
                  onChange={e => setAddForm({ ...addForm, content: e.target.value })}
                  style={inputStyle} placeholder="Your notes, key points, or summary..." />
              </div>

              <div>
                <label>URL (optional)</label>
                <input type="text" value={addForm.url}
                  onChange={e => setAddForm({ ...addForm, url: e.target.value })}
                  style={inputStyle} placeholder="https://..." />
              </div>

              <div>
                <label>Tags (comma-separated)</label>
                <input type="text" value={addForm.tags}
                  onChange={e => setAddForm({ ...addForm, tags: e.target.value })}
                  style={inputStyle} placeholder="e.g. arrays, trees, graphs" />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12, marginTop: 8 }}>
                <button type="button" className="btn btn-secondary" onClick={() => setShowAddModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={addingSaving}>
                  {addingSaving ? '⏳ Saving...' : '💾 Save Item'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── Negotiation Params Modal ── */}
      {showNegModal && (
        <div className="modal-overlay" onClick={() => setShowNegModal(false)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <h3>💬 Salary Negotiation Script</h3>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', marginTop: 8 }}>
              Enter your offer details to generate a personalized negotiation script.
            </p>
            <form onSubmit={handleGenerateNegotiation} style={{ display: 'flex', flexDirection: 'column', gap: 14, marginTop: 16 }}>
              <div>
                <label>Job Role / Title</label>
                <input type="text" required autoFocus value={negParams.role}
                  onChange={e => setNegParams({ ...negParams, role: e.target.value })}
                  style={inputStyle} placeholder="e.g. Senior Frontend Engineer" />
              </div>
              <div style={{ display: 'flex', gap: 12 }}>
                <div style={{ flex: 1 }}>
                  <label>Salary Offered</label>
                  <input type="number" required value={negParams.salary_offered}
                    onChange={e => setNegParams({ ...negParams, salary_offered: e.target.value })}
                    style={inputStyle} placeholder="e.g. 1500000" />
                  <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)', marginTop: 4 }}>Enter in your local currency</div>
                </div>
                <div style={{ flex: 1 }}>
                  <label>Your Target Salary</label>
                  <input type="number" required value={negParams.target_salary}
                    onChange={e => setNegParams({ ...negParams, target_salary: e.target.value })}
                    style={inputStyle} placeholder="e.g. 1800000" />
                  <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)', marginTop: 4 }}>What you want to achieve</div>
                </div>
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12, marginTop: 8 }}>
                <button type="button" className="btn btn-secondary" onClick={() => setShowNegModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary">🤖 Generate Script</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
