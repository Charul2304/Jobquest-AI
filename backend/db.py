import sqlite3
import os
import json
from datetime import datetime, date

DB_PATH = os.getenv('DATABASE_PATH') or os.getenv('DB_PATH') or os.path.join(os.path.dirname(__file__), 'jobquest.db')


def get_db():
    """Get a database connection with row factory."""
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    return conn


def _add_column_if_not_exists(cursor, table, column, col_type, default=None):
    """Safely add a column to an existing table if it doesn't exist."""
    try:
        if default is not None:
            cursor.execute(f"ALTER TABLE {table} ADD COLUMN {column} {col_type} DEFAULT {default}")
        else:
            cursor.execute(f"ALTER TABLE {table} ADD COLUMN {column} {col_type}")
    except sqlite3.OperationalError:
        pass  # Column already exists


def init_db():
    """Initialize the database schema."""
    conn = get_db()
    cursor = conn.cursor()

    cursor.executescript('''
        CREATE TABLE IF NOT EXISTS user_profile (
            id INTEGER PRIMARY KEY DEFAULT 1,
            name TEXT DEFAULT 'Job Hunter',
            title TEXT DEFAULT 'Software Engineer',
            xp INTEGER DEFAULT 0,
            level INTEGER DEFAULT 1,
            streak INTEGER DEFAULT 0,
            last_active DATE,
            resume_text TEXT DEFAULT '',
            skills TEXT DEFAULT '[]',
            target_roles TEXT DEFAULT '[]',
            target_salary_min INTEGER DEFAULT 0,
            target_salary_max INTEGER DEFAULT 0,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS jobs (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            title TEXT NOT NULL,
            company TEXT NOT NULL,
            location TEXT,
            salary_min INTEGER,
            salary_max INTEGER,
            job_type TEXT DEFAULT 'Full-time',
            description TEXT,
            requirements TEXT DEFAULT '[]',
            nice_to_have TEXT DEFAULT '[]',
            fit_score INTEGER DEFAULT 0,
            fit_reasoning TEXT DEFAULT '',
            matched_skills TEXT DEFAULT '[]',
            missing_skills TEXT DEFAULT '[]',
            gap_analysis TEXT DEFAULT '',
            prep_tips TEXT DEFAULT '',
            url TEXT DEFAULT '',
            posted_date DATE,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS applications (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            job_id INTEGER,
            company TEXT NOT NULL,
            role TEXT NOT NULL,
            stage TEXT DEFAULT 'applied',
            applied_date DATE,
            last_updated TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            tailored_resume TEXT DEFAULT '',
            notes TEXT DEFAULT '',
            response_received BOOLEAN DEFAULT 0,
            FOREIGN KEY (job_id) REFERENCES jobs(id)
        );

        CREATE TABLE IF NOT EXISTS study_tasks (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            title TEXT NOT NULL,
            description TEXT DEFAULT '',
            category TEXT DEFAULT 'general',
            difficulty TEXT DEFAULT 'medium',
            xp_reward INTEGER DEFAULT 10,
            completed BOOLEAN DEFAULT 0,
            completed_at TIMESTAMP,
            due_date DATE,
            timeframe TEXT DEFAULT 'daily',
            order_index INTEGER DEFAULT 0,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS quests (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            title TEXT NOT NULL,
            description TEXT DEFAULT '',
            xp_reward INTEGER DEFAULT 20,
            quest_type TEXT DEFAULT 'daily',
            completed BOOLEAN DEFAULT 0,
            completed_at TIMESTAMP,
            date_assigned DATE,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS badges (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL UNIQUE,
            description TEXT DEFAULT '',
            icon TEXT DEFAULT '🏆',
            category TEXT DEFAULT 'general',
            requirement TEXT DEFAULT '',
            requirement_value INTEGER DEFAULT 1,
            unlocked BOOLEAN DEFAULT 0,
            unlocked_at TIMESTAMP,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS library_items (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            title TEXT NOT NULL,
            content TEXT DEFAULT '',
            category TEXT DEFAULT 'notes',
            tags TEXT DEFAULT '[]',
            item_type TEXT DEFAULT 'text',
            url TEXT DEFAULT '',
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS daily_targets (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            date DATE NOT NULL,
            applications_target INTEGER DEFAULT 5,
            applications_done INTEGER DEFAULT 0,
            study_hours_target REAL DEFAULT 2.0,
            study_hours_done REAL DEFAULT 0.0,
            networking_target INTEGER DEFAULT 3,
            networking_done INTEGER DEFAULT 0,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        );
    ''')

    # --- Migrate: add new profile columns for existing databases ---
    new_profile_columns = [
        ('email', 'TEXT', "''"),
        ('phone', 'TEXT', "''"),
        ('location', 'TEXT', "''"),
        ('linkedin_url', 'TEXT', "''"),
        ('github_url', 'TEXT', "''"),
        ('portfolio_url', 'TEXT', "''"),
        ('years_experience', 'INTEGER', '0'),
        ('education', 'TEXT', "'[]'"),
        ('work_history', 'TEXT', "'[]'"),
        ('certifications', 'TEXT', "'[]'"),
        ('languages', 'TEXT', "'[]'"),
        ('preferred_locations', 'TEXT', "'[]'"),
        ('remote_preference', 'TEXT', "'any'"),
        ('job_type_preference', 'TEXT', "'any'"),
        ('availability', 'TEXT', "'immediate'"),
        ('bio', 'TEXT', "''"),
        ('profile_completed', 'BOOLEAN', '0'),
        ('resume_text', 'TEXT', "''"),
    ]
    for col_name, col_type, col_default in new_profile_columns:
        _add_column_if_not_exists(cursor, 'user_profile', col_name, col_type, col_default)

    # Ensure default user profile exists
    cursor.execute('SELECT COUNT(*) FROM user_profile')
    if cursor.fetchone()[0] == 0:
        cursor.execute('''
            INSERT INTO user_profile (id, name, title, skills, target_roles)
            VALUES (1, 'Job Hunter', 'Software Engineer',
                    '["Python", "JavaScript", "React", "Node.js", "SQL", "Git", "REST APIs", "System Design"]',
                    '["Software Engineer", "Full Stack Developer", "Backend Engineer"]')
        ''')

    # --- Performance indexes ---
    cursor.executescript('''
        CREATE INDEX IF NOT EXISTS idx_jobs_fit_score ON jobs(fit_score DESC);
        CREATE INDEX IF NOT EXISTS idx_applications_stage ON applications(stage);
        CREATE INDEX IF NOT EXISTS idx_applications_applied_date ON applications(applied_date DESC);
        CREATE INDEX IF NOT EXISTS idx_study_tasks_due_date ON study_tasks(due_date);
        CREATE INDEX IF NOT EXISTS idx_study_tasks_completed ON study_tasks(completed);
        CREATE INDEX IF NOT EXISTS idx_quests_date ON quests(date_assigned);
        CREATE INDEX IF NOT EXISTS idx_library_category ON library_items(category);
    ''')

    conn.commit()
    conn.close()


def dict_from_row(row):
    """Convert a sqlite3.Row to a dictionary."""
    if row is None:
        return None
    d = dict(row)
    # Parse JSON fields
    json_fields = ['skills', 'target_roles', 'requirements', 'nice_to_have',
                   'matched_skills', 'missing_skills', 'tags',
                   'education', 'work_history', 'certifications',
                   'languages', 'preferred_locations']
    for field in json_fields:
        if field in d and isinstance(d[field], str):
            try:
                d[field] = json.loads(d[field])
            except (json.JSONDecodeError, TypeError):
                pass
    return d
