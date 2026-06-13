export const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://127.0.0.1:5001/api';
const API = API_BASE_URL;

async function request(path, options = {}) {
  const res = await fetch(`${API}${path}`, {
    headers: { 'Content-Type': 'application/json', ...options.headers },
    ...options,
  });
  if (!res.ok) throw new Error(`API error: ${res.status}`);
  return res.json();
}

export const api = {
  // Dashboard
  getDashboard: (options = {}) => request('/dashboard', options),
  completeQuest: (id) => request(`/quests/${id}/complete`, { method: 'POST' }),
  getProfile: (options = {}) => request('/profile', options),
  updateProfile: (data) => request('/profile', { method: 'PUT', body: JSON.stringify(data) }),

  // Jobs
  getJobs: (query = '', options = {}) => request(`/jobs${query ? '?' + query : ''}`, options),
  matchJobs: () => request('/jobs/match', { method: 'POST' }),
  generateJobs: () => request('/jobs/generate', { method: 'POST' }),
  getGapCheck: (id) => request(`/jobs/${id}/gap`),
  getPrepTips: (id) => request(`/jobs/${id}/prep`),
  applyToJob: (id) => request(`/jobs/${id}/apply`, { method: 'POST' }),

  // Applications
  getApplications: (options = {}) => request('/applications', options),
  updateApplication: (id, data) => request(`/applications/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  getAppStats: () => request('/applications/stats'),
  analyzePatterns: () => request('/applications/analyze', { method: 'POST' }),

  // Study Plan
  getStudyPlan: (view = 'daily', options = {}) => request(`/studyplan?view=${view}`, options),
  generateStudyPlan: (data) => request('/studyplan/generate', { method: 'POST', body: JSON.stringify(data) }),
  completeStudyTask: (id) => request(`/studyplan/${id}/complete`, { method: 'POST' }),
  createStudyTask: (data) => request('/studyplan/tasks', { method: 'POST', body: JSON.stringify(data) }),
  deleteStudyTask: (id) => request(`/studyplan/${id}`, { method: 'DELETE' }),

  // Resume
  getResume: (options = {}) => request('/resume', options),
  updateResume: (data) => request('/resume', { method: 'PUT', body: JSON.stringify(data) }),
  analyzeResume: (data) => request('/resume/analyze', { method: 'POST', body: JSON.stringify(data) }),
  tailorResume: (data) => request('/resume/tailor', { method: 'POST', body: JSON.stringify(data) }),

  // Library
  getLibrary: (search = '', category = '', options = {}) => request(`/library?search=${search}&category=${category}`, options),
  addLibraryItem: (data) => request('/library', { method: 'POST', body: JSON.stringify(data) }),
  updateLibraryItem: (id, data) => request(`/library/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteLibraryItem: (id) => request(`/library/${id}`, { method: 'DELETE' }),
  generateNegotiation: (data) => request('/library/generate-negotiation', { method: 'POST', body: JSON.stringify(data) }),
};
