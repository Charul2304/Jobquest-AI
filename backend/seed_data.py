"""Seed the database with realistic mock data."""
import json
from datetime import date, timedelta, datetime
from db import get_db, init_db


def seed():
    init_db()
    conn = get_db()
    c = conn.cursor()

    # Clear existing data
    for table in ['jobs', 'applications', 'study_tasks', 'quests', 'badges', 'library_items', 'daily_targets']:
        c.execute(f'DELETE FROM {table}')

    # --- JOBS ---
    jobs = [
        ("Senior Software Engineer", "Google", "Mountain View, CA", 180000, 250000, "Full-time",
         "Design and build scalable distributed systems. Work with a team of world-class engineers on products used by billions.",
         '["Python", "Go", "Distributed Systems", "Kubernetes", "gRPC", "SQL", "System Design"]',
         '["Machine Learning", "Terraform"]'),
        ("Full Stack Developer", "Stripe", "San Francisco, CA (Remote)", 160000, 220000, "Full-time",
         "Build payment infrastructure that powers millions of businesses. Full stack role working with React, Ruby, and AWS.",
         '["React", "TypeScript", "Ruby", "PostgreSQL", "AWS", "REST APIs", "Git"]',
         '["GraphQL", "Redis"]'),
        ("Backend Engineer", "Spotify", "Stockholm, Sweden (Remote)", 140000, 190000, "Full-time",
         "Build microservices powering music streaming for 500M+ users. Focus on data pipelines and recommendation systems.",
         '["Java", "Python", "Kafka", "Microservices", "GCP", "SQL", "Docker"]',
         '["Scala", "Apache Beam"]'),
        ("Software Engineer II", "Microsoft", "Redmond, WA", 150000, 210000, "Full-time",
         "Work on Azure cloud services. Build reliable, high-performance infrastructure at massive scale.",
         '["C#", ".NET", "Azure", "Distributed Systems", "SQL", "REST APIs", "CI/CD"]',
         '["TypeScript", "React"]'),
        ("Frontend Engineer", "Airbnb", "San Francisco, CA", 165000, 225000, "Full-time",
         "Create beautiful, accessible user experiences for the world's travel platform. React + TypeScript focused.",
         '["React", "TypeScript", "CSS", "GraphQL", "Node.js", "Testing", "Accessibility"]',
         '["React Native", "Animation Libraries"]'),
        ("Platform Engineer", "Netflix", "Los Gatos, CA", 200000, 300000, "Full-time",
         "Build and maintain the platform that serves 230M+ subscribers. Focus on reliability and performance.",
         '["Java", "Python", "AWS", "Microservices", "Cassandra", "Kafka", "Docker", "Kubernetes"]',
         '["Zuul", "Eureka"]'),
        ("DevOps Engineer", "Shopify", "Ottawa, Canada (Remote)", 130000, 175000, "Full-time",
         "Build CI/CD pipelines and infrastructure for the world's leading commerce platform.",
         '["Kubernetes", "Terraform", "AWS", "Docker", "Python", "CI/CD", "Linux"]',
         '["Ruby", "Datadog"]'),
        ("AI/ML Engineer", "OpenAI", "San Francisco, CA", 250000, 400000, "Full-time",
         "Work on frontier AI systems. Research and implement large language models and reinforcement learning systems.",
         '["Python", "PyTorch", "Transformers", "CUDA", "Distributed Training", "Math", "Research"]',
         '["Triton", "JAX"]'),
    ]
    for j in jobs:
        c.execute('''INSERT INTO jobs (title, company, location, salary_min, salary_max, job_type,
                     description, requirements, nice_to_have, posted_date)
                     VALUES (?,?,?,?,?,?,?,?,?,?)''',
                  (*j, (date.today() - timedelta(days=2)).isoformat()))

    # --- APPLICATIONS ---
    apps = [
        (1, "Google", "Senior Software Engineer", "screening", -10),
        (2, "Stripe", "Full Stack Developer", "applied", -3),
        (5, "Airbnb", "Frontend Engineer", "interview", -14),
        (3, "Spotify", "Backend Engineer", "applied", -5),
        (4, "Microsoft", "Software Engineer II", "closed", -21),
        (7, "Shopify", "DevOps Engineer", "screening", -7),
    ]
    for job_id, company, role, stage, days_ago in apps:
        applied_date = (date.today() + timedelta(days=days_ago)).isoformat()
        c.execute('''INSERT INTO applications (job_id, company, role, stage, applied_date, response_received)
                     VALUES (?,?,?,?,?,?)''',
                  (job_id, company, role, stage, applied_date, 1 if stage != 'applied' else 0))

    # --- QUESTS ---
    today = date.today().isoformat()
    quests = [
        ("Apply to 3 jobs today", "Submit 3 tailored applications", 30, "daily"),
        ("Complete 1 LeetCode problem", "Solve a medium-difficulty problem", 20, "daily"),
        ("Review your resume", "Update resume with recent projects", 15, "daily"),
        ("Network on LinkedIn", "Send 3 connection requests with personalized messages", 25, "daily"),
        ("Practice a behavioral question", "Record yourself answering a STAR question", 20, "daily"),
    ]
    for title, desc, xp, qtype in quests:
        c.execute('INSERT INTO quests (title, description, xp_reward, quest_type, date_assigned) VALUES (?,?,?,?,?)',
                  (title, desc, xp, qtype, today))

    # --- BADGES ---
    badges = [
        ("First Blood", "Submit your first job application", "⚔️", "applications", "applications_count", 1, True),
        ("Streak Starter", "Maintain a 3-day streak", "🔥", "streak", "streak_days", 3, True),
        ("Resume Artisan", "Tailor your resume for the first time", "📝", "resume", "resume_tailored", 1, True),
        ("Study Warrior", "Complete 10 study tasks", "📚", "study", "study_completed", 10, False),
        ("Application Machine", "Submit 25 applications", "🚀", "applications", "applications_count", 25, False),
        ("Interview Ready", "Complete all prep for an interview", "🎯", "interview", "interview_prep", 1, False),
        ("Streak Master", "Maintain a 7-day streak", "💎", "streak", "streak_days", 7, False),
        ("Streak Legend", "Maintain a 30-day streak", "👑", "streak", "streak_days", 30, False),
        ("Knowledge Base", "Add 20 items to your library", "🧠", "library", "library_count", 20, False),
        ("Negotiator", "Generate a salary negotiation script", "💰", "career", "negotiation_used", 1, False),
        ("Gap Closer", "Close 5 skill gaps identified by AI", "🔧", "skills", "gaps_closed", 5, False),
        ("Level 5 Hero", "Reach level 5", "🏅", "level", "level_reached", 5, False),
        ("Level 10 Elite", "Reach level 10", "🏆", "level", "level_reached", 10, False),
        ("Centurion", "Earn 1000 total XP", "💫", "xp", "total_xp", 1000, False),
    ]
    for name, desc, icon, cat, req, req_val, unlocked in badges:
        c.execute('''INSERT INTO badges (name, description, icon, category, requirement, requirement_value, unlocked, unlocked_at)
                     VALUES (?,?,?,?,?,?,?,?)''',
                  (name, desc, icon, cat, req, req_val, unlocked,
                   datetime.now().isoformat() if unlocked else None))

    # --- STUDY TASKS ---
    categories = ['dsa', 'system_design', 'behavioral', 'framework', 'devops']
    study_tasks = [
        ("Two Sum & Variants", "Solve Two Sum, 3Sum, and 4Sum on LeetCode", "dsa", "easy", 15),
        ("Binary Search Mastery", "Implement binary search and solve 3 problems", "dsa", "medium", 25),
        ("Design a Chat System", "Design WhatsApp-like messaging system", "system_design", "hard", 40),
        ("STAR Stories Prep", "Write 5 STAR format stories for behavioral interviews", "behavioral", "easy", 15),
        ("React Performance", "Learn React.memo, useMemo, useCallback patterns", "framework", "medium", 25),
        ("Docker Fundamentals", "Build multi-stage Dockerfiles, docker-compose", "devops", "medium", 25),
        ("Graph Algorithms", "BFS, DFS, Dijkstra's - solve 3 problems each", "dsa", "hard", 40),
        ("API Design Best Practices", "REST vs GraphQL, versioning, pagination", "system_design", "medium", 25),
    ]
    for i, (title, desc, cat, diff, xp) in enumerate(study_tasks):
        due = (date.today() + timedelta(days=i % 7)).isoformat()
        c.execute('''INSERT INTO study_tasks (title, description, category, difficulty, xp_reward, due_date, timeframe, order_index)
                     VALUES (?,?,?,?,?,?,?,?)''',
                  (title, desc, cat, diff, xp, due, 'daily' if i < 3 else 'weekly', i))

    # --- LIBRARY ITEMS ---
    library = [
        ("Python Interview Cheat Sheet", "Key Python concepts: generators, decorators, GIL, async/await, data structures complexity", "study_material", '["python", "interview"]', "text"),
        ("System Design Template", "Step-by-step framework: Requirements → Estimation → API Design → Schema → High-level → Deep Dive → Bottlenecks", "study_material", '["system_design", "template"]', "text"),
        ("Salary Negotiation: Initial Offer", "Script for responding to the first salary offer with a professional counter", "negotiation", '["salary", "negotiation", "script"]', "text"),
        ("Salary Negotiation: Competing Offers", "How to leverage multiple offers without burning bridges", "negotiation", '["salary", "negotiation", "leverage"]', "text"),
        ("Behavioral Questions Bank", "50 most common behavioral interview questions organized by category", "study_material", '["behavioral", "interview", "questions"]', "text"),
        ("Mock Interview: Google SWE", "Recording of mock system design interview for Google L5 role", "mock_interview", '["google", "system_design", "mock"]', "recording"),
        ("Mock Interview: Meta Frontend", "Recording of mock frontend coding interview for Meta E5", "mock_interview", '["meta", "frontend", "mock"]', "recording"),
        ("React Hooks Complete Guide", "Comprehensive guide to all React hooks with examples and best practices", "study_material", '["react", "hooks", "frontend"]', "text"),
        ("DSA Patterns Cheat Sheet", "14 coding patterns: sliding window, two pointers, fast/slow, merge intervals, etc.", "study_material", '["dsa", "patterns", "leetcode"]', "text"),
        ("AWS Services Overview", "Quick reference for key AWS services: EC2, S3, Lambda, RDS, DynamoDB, SQS, SNS", "study_material", '["aws", "cloud", "devops"]', "text"),
    ]
    for title, content, cat, tags, itype in library:
        c.execute('''INSERT INTO library_items (title, content, category, tags, item_type) VALUES (?,?,?,?,?)''',
                  (title, content, cat, tags, itype))

    # --- DAILY TARGETS ---
    c.execute('''INSERT INTO daily_targets (date, applications_target, applications_done,
                 study_hours_target, study_hours_done, networking_target, networking_done)
                 VALUES (?, 5, 2, 2.0, 0.5, 3, 1)''', (today,))

    # Update user profile
    c.execute('''UPDATE user_profile SET xp = 350, level = 3, streak = 5,
                 last_active = ?, resume_text = ? WHERE id = 1''',
              (today, """JOHN DOE
Software Engineer | Python, React, Node.js

EXPERIENCE
Senior Developer at TechCorp (2022-Present)
- Built microservices handling 10M+ requests/day
- Led migration from monolith to microservices architecture
- Reduced API latency by 40% through caching strategies

Software Engineer at StartupXYZ (2020-2022)
- Full-stack development with React and Node.js
- Implemented CI/CD pipelines with GitHub Actions
- Designed and built RESTful APIs serving 50k users

SKILLS
Python, JavaScript, TypeScript, React, Node.js, SQL, PostgreSQL, MongoDB,
Docker, Git, REST APIs, System Design, Agile, AWS (basic)

EDUCATION
B.S. Computer Science, State University (2020)"""))

    conn.commit()
    conn.close()
    print("✅ Database seeded successfully!")


if __name__ == '__main__':
    seed()
