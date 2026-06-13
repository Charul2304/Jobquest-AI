# 🎮 JobQuest AI — Your Career RPG

JobQuest AI is a gamified, RPG-style career management platform that transforms the job search into an immersive role-playing experience. Level up, earn XP, maintain streaks, and complete daily quests while tracking applications and tailoring resumes with advanced AI matching.

---

## 🌟 Key Features

1. **⚔️ Command Center (Dashboard)**: Gamified overview featuring level-ups (every 200 XP), login streaks, stats, daily quests, and badges.
2. **🎯 AI-Matched Job Hunting**: Search for jobs ranked by an AI Fit Score computed against your target roles and technical arsenal.
3. **📋 Kanban Application Tracker**: Drag-and-drop job stages (Applied, Screening, Interview, Offer, Closed) with automatic XP rewards.
4. **⚡ AI Resume Tailoring**: Instant analysis of the gap between your profile and job description, plus generation of customized resumes.
5. **📚 Interactive Study Plan**: AI-generated study guides (daily, weekly, or monthly) addressing your skill gaps, with completion rate metrics.
6. **📥 CSV Export**: One-click download of your application history.
7. **📱 Premium Glassmorphism UI**: Collapsible sidebar, dark mode aesthetics, and skeleton loading screens optimized for mobile and desktop.

---

## 🛠️ Tech Stack

- **Frontend**: React, React Router, Context API (for game/theme state), Vanilla CSS (custom glassmorphism style system), Vite.
- **Backend**: Python Flask, SQLite (indexed for performance), Google Gemini Pro API.
- **Production Gunicorn Server** + environment-based CORS configuration.

---

## 🚀 Getting Started

### Prerequisites
- Python 3.10+
- Node.js 18+
- A Gemini API Key from Google AI Studio

### 1. Backend Setup

```bash
cd backend
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
```

Create a `.env` file from the example:
```bash
cp .env.example .env
```
And add your `GEMINI_API_KEY`:
```ini
GEMINI_API_KEY=your_actual_api_key_here
FLASK_ENV=development
PORT=5001
```

Start the backend server:
```bash
python app.py
```
*Note: The server will automatically initialize and seed the database if it is empty.*

### 2. Frontend Setup

```bash
cd frontend
npm install
```

Create a `.env` file from the example:
```bash
cp .env.example .env
```

Start the Vite dev server:
```bash
npm run dev
```

Open `http://localhost:5173` in your browser.

---

## ☁️ Deployment Guide

### Backend (Railway / Render)
1. Link your GitHub repository.
2. Set the root directory to `backend`.
3. Set the start command to `gunicorn "app:create_app()"`.
4. Configure the environment variables:
   - `GEMINI_API_KEY`
   - `FLASK_ENV=production`
   - `FRONTEND_URL` (Set this to your Vercel URL to allow CORS)

### Frontend (Vercel)
1. Link your GitHub repository.
2. Set the root directory to `frontend`.
3. Set the build command to `npm run build`.
4. Set the output directory to `dist`.
5. Configure the environment variable:
   - `VITE_API_URL` (Set this to your backend's deployed URL, e.g., `https://your-backend.railway.app/api`)

---

## 🏆 Development Achievements (Fixes & Optimizations)
- **Stale Context closures**: Resolved React state rendering delays in the XP leveling engine.
- **Optimized SQL Queries**: Added strategic database indexes on lookup fields and consolidated multiple database handles into single connections.
- **Request Cancellation**: Integrated `AbortController` onto API queries to prevent network race conditions during fast tab-switching.
- **Gamification Logic**: Implemented cron-less daily auto-quest generator and activity streak increment/reset guards.
