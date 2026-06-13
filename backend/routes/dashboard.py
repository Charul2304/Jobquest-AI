from flask import Blueprint, jsonify, request
from db import get_db, dict_from_row
from datetime import date, datetime, timedelta
import json

bp = Blueprint('dashboard', __name__, url_prefix='/api')


def calculate_level(xp):
    """Level up every 200 XP."""
    return max(1, xp // 200 + 1)


def xp_for_next_level(level):
    return level * 200


def _auto_generate_quests(conn, today):
    """Auto-generate daily quests if none exist for today."""
    existing = conn.execute(
        'SELECT COUNT(*) FROM quests WHERE date_assigned = ?', (today,)
    ).fetchone()[0]
    if existing > 0:
        return

    default_quests = [
        ('Apply to 3 Jobs', 'Submit at least 3 tailored applications today', 30, 'apply'),
        ('Complete a Study Task', 'Finish one item from your study plan', 20, 'study'),
        ('Update Your Profile', 'Add or improve a section of your profile', 15, 'profile'),
        ('Run AI Job Match', 'Use AI to re-score your job matches', 10, 'match'),
    ]

    # Check what the user actually has pending and pick relevant quests
    has_study = conn.execute(
        'SELECT COUNT(*) FROM study_tasks WHERE completed = 0 AND due_date <= ?', (today,)
    ).fetchone()[0]
    has_apps = conn.execute('SELECT COUNT(*) FROM applications').fetchone()[0]
    has_jobs = conn.execute('SELECT COUNT(*) FROM jobs').fetchone()[0]

    quests_to_add = []
    quests_to_add.append(('Complete a Study Task', 'Finish one item from your study plan', 20, 'study'))
    quests_to_add.append(('Apply to 2 Jobs', 'Submit 2 targeted, tailored applications', 25, 'apply'))
    if has_jobs == 0:
        quests_to_add.append(('Generate Job Listings', 'Use AI to find jobs tailored to your profile', 15, 'match'))
    else:
        quests_to_add.append(('Run AI Re-Match', 'Re-score all jobs against your updated profile', 10, 'match'))

    for title, desc, xp, qtype in quests_to_add:
        conn.execute(
            '''INSERT INTO quests (title, description, xp_reward, quest_type, date_assigned)
               VALUES (?, ?, ?, ?, ?)''',
            (title, desc, xp, qtype, today)
        )
    conn.commit()


def _update_streak(conn, profile, today):
    """Update login streak: increment if last_active was yesterday, reset if older, keep if same day."""
    last_active = profile.get('last_active')
    streak = profile.get('streak', 0) or 0

    if last_active:
        try:
            last_date = date.fromisoformat(last_active)
            yesterday = date.today() - timedelta(days=1)
            if last_date == yesterday:
                streak += 1
            elif last_date < yesterday:
                streak = 1  # Reset streak
            # If last_date == today, no change (already counted)
        except (ValueError, TypeError):
            streak = 1
    else:
        streak = 1

    conn.execute(
        'UPDATE user_profile SET streak = ?, last_active = ? WHERE id = 1',
        (streak, today)
    )
    return streak


@bp.route('/dashboard', methods=['GET'])
def get_dashboard():
    conn = get_db()
    profile = dict_from_row(conn.execute('SELECT * FROM user_profile WHERE id = 1').fetchone())
    today = date.today().isoformat()

    # Update streak
    streak = _update_streak(conn, profile, today)
    conn.commit()

    # Auto-generate quests for today if none exist
    _auto_generate_quests(conn, today)

    # Get today's quests
    quests = [dict_from_row(r) for r in conn.execute(
        'SELECT * FROM quests WHERE date_assigned = ? ORDER BY id', (today,)).fetchall()]

    # Get badges
    badges = [dict_from_row(r) for r in conn.execute(
        'SELECT * FROM badges ORDER BY unlocked DESC, id').fetchall()]

    # Get today's targets
    targets = dict_from_row(conn.execute(
        'SELECT * FROM daily_targets WHERE date = ?', (today,)).fetchone())
    if not targets:
        conn.execute('''INSERT INTO daily_targets (date) VALUES (?)''', (today,))
        conn.commit()
        targets = dict_from_row(conn.execute(
            'SELECT * FROM daily_targets WHERE date = ?', (today,)).fetchone())

    # Stats
    total_apps = conn.execute('SELECT COUNT(*) FROM applications').fetchone()[0]
    interviews = conn.execute("SELECT COUNT(*) FROM applications WHERE stage = 'interview'").fetchone()[0]
    offers = conn.execute("SELECT COUNT(*) FROM applications WHERE stage = 'offer'").fetchone()[0]
    study_done = conn.execute('SELECT COUNT(*) FROM study_tasks WHERE completed = 1').fetchone()[0]

    # Re-fetch profile after streak update
    profile = dict_from_row(conn.execute('SELECT * FROM user_profile WHERE id = 1').fetchone())

    level = calculate_level(profile['xp'])
    current_level_xp = (level - 1) * 200
    xp_progress = profile['xp'] - current_level_xp

    conn.close()
    return jsonify({
        'profile': profile,
        'level': level,
        'xp': profile['xp'],
        'xp_progress': xp_progress,
        'xp_needed': 200,
        'streak': streak,
        'quests': quests,
        'badges': badges,
        'targets': targets,
        'stats': {
            'total_applications': total_apps,
            'interviews': interviews,
            'offers': offers,
            'study_completed': study_done
        }
    })


@bp.route('/quests/<int:quest_id>/complete', methods=['POST'])
def complete_quest(quest_id):
    conn = get_db()
    quest = dict_from_row(conn.execute('SELECT * FROM quests WHERE id = ?', (quest_id,)).fetchone())
    if not quest:
        conn.close()
        return jsonify({'error': 'Quest not found'}), 404
    if quest['completed']:
        conn.close()
        return jsonify({'error': 'Quest already completed'}), 400

    now = datetime.now().isoformat()
    conn.execute('UPDATE quests SET completed = 1, completed_at = ? WHERE id = ?', (now, quest_id))

    # Award XP
    xp_reward = quest['xp_reward']

    # Get XP BEFORE update so we can compare levels correctly
    profile_before = dict_from_row(conn.execute('SELECT * FROM user_profile WHERE id = 1').fetchone())
    old_level = calculate_level(profile_before['xp'])

    conn.execute('UPDATE user_profile SET xp = xp + ? WHERE id = 1', (xp_reward,))

    # Get updated profile
    profile = dict_from_row(conn.execute('SELECT * FROM user_profile WHERE id = 1').fetchone())
    new_level = calculate_level(profile['xp'])

    # Fix: compare new_level vs old_level (pre-update), not stored level column
    leveled_up = new_level > old_level
    if leveled_up:
        conn.execute('UPDATE user_profile SET level = ? WHERE id = 1', (new_level,))

    conn.commit()
    conn.close()
    return jsonify({
        'success': True,
        'xp_gained': xp_reward,
        'total_xp': profile['xp'],
        'level': new_level,
        'leveled_up': leveled_up
    })


@bp.route('/badges', methods=['GET'])
def get_badges():
    conn = get_db()
    badges = [dict_from_row(r) for r in conn.execute('SELECT * FROM badges ORDER BY unlocked DESC, id').fetchall()]
    conn.close()
    return jsonify(badges)


@bp.route('/profile', methods=['GET'])
def get_profile():
    conn = get_db()
    profile = dict_from_row(conn.execute('SELECT * FROM user_profile WHERE id = 1').fetchone())
    conn.close()
    return jsonify(profile)


@bp.route('/profile', methods=['PUT'])
def update_profile():
    data = request.json
    conn = get_db()
    fields = []
    values = []

    # Simple text/number fields
    simple_fields = ['name', 'title', 'target_salary_min', 'target_salary_max',
                     'email', 'phone', 'location', 'linkedin_url', 'github_url',
                     'portfolio_url', 'years_experience', 'remote_preference',
                     'job_type_preference', 'availability', 'bio', 'resume_text']
    for key in simple_fields:
        if key in data:
            fields.append(f'{key} = ?')
            values.append(data[key])

    # JSON array fields
    json_fields = ['skills', 'target_roles', 'education', 'work_history',
                   'certifications', 'languages', 'preferred_locations']
    for key in json_fields:
        if key in data:
            fields.append(f'{key} = ?')
            values.append(json.dumps(data[key]))

    if fields:
        values.append(1)
        conn.execute(f'UPDATE user_profile SET {", ".join(fields)}, updated_at = CURRENT_TIMESTAMP WHERE id = ?', values)
        conn.commit()

    # Compute profile_completed
    profile = dict_from_row(conn.execute('SELECT * FROM user_profile WHERE id = 1').fetchone())
    completed_sections = 0
    total_sections = 6

    # 1. Identity: name and title filled
    if profile.get('name') and profile['name'] != 'Job Hunter' and profile.get('title'):
        completed_sections += 1
    # 2. Contact: at least email filled
    if profile.get('email'):
        completed_sections += 1
    # 3. Skills: at least 1 skill
    if profile.get('skills') and len(profile['skills']) > 0:
        completed_sections += 1
    # 4. Work history: at least 1 entry
    if profile.get('work_history') and len(profile['work_history']) > 0:
        completed_sections += 1
    # 5. Education: at least 1 entry
    if profile.get('education') and len(profile['education']) > 0:
        completed_sections += 1
    # 6. Preferences: target roles filled
    if profile.get('target_roles') and len(profile['target_roles']) > 0:
        completed_sections += 1

    is_completed = completed_sections >= 4  # At least 4 of 6 sections
    conn.execute('UPDATE user_profile SET profile_completed = ? WHERE id = 1', (1 if is_completed else 0,))
    conn.commit()

    profile = dict_from_row(conn.execute('SELECT * FROM user_profile WHERE id = 1').fetchone())
    profile['completion_sections'] = completed_sections
    profile['completion_total'] = total_sections
    conn.close()
    return jsonify(profile)
