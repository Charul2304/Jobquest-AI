from flask import Blueprint, jsonify, request
from db import get_db, dict_from_row
from gemini_service import gemini
from datetime import date, datetime, timedelta
import json

bp = Blueprint('studyplan', __name__, url_prefix='/api')


@bp.route('/studyplan', methods=['GET'])
def get_study_plan():
    view = request.args.get('view', 'daily')
    conn = get_db()
    today = date.today()

    if view == 'daily':
        tasks = [dict_from_row(r) for r in conn.execute(
            'SELECT * FROM study_tasks WHERE due_date = ? OR (due_date < ? AND completed = 0) ORDER BY due_date, order_index',
            (today.isoformat(), today.isoformat())).fetchall()]
    elif view == 'weekly':
        week_start = today - timedelta(days=today.weekday())
        week_end = week_start + timedelta(days=6)
        tasks = [dict_from_row(r) for r in conn.execute(
            'SELECT * FROM study_tasks WHERE due_date BETWEEN ? AND ? ORDER BY due_date, order_index',
            (week_start.isoformat(), week_end.isoformat())).fetchall()]
    else:  # monthly
        month_start = today.replace(day=1)
        if today.month == 12:
            month_end = today.replace(year=today.year + 1, month=1, day=1) - timedelta(days=1)
        else:
            month_end = today.replace(month=today.month + 1, day=1) - timedelta(days=1)
        tasks = [dict_from_row(r) for r in conn.execute(
            'SELECT * FROM study_tasks WHERE due_date BETWEEN ? AND ? ORDER BY due_date, order_index',
            (month_start.isoformat(), month_end.isoformat())).fetchall()]

    total = len(tasks)
    completed = sum(1 for t in tasks if t['completed'])
    total_xp = sum(t['xp_reward'] for t in tasks)
    earned_xp = sum(t['xp_reward'] for t in tasks if t['completed'])

    conn.close()
    return jsonify({
        'tasks': tasks,
        'view': view,
        'total': total,
        'completed': completed,
        'completion_rate': round(completed / max(total, 1) * 100),
        'total_xp': total_xp,
        'earned_xp': earned_xp
    })


@bp.route('/studyplan/generate', methods=['POST'])
def generate_plan():
    data = request.json or {}
    timeframe = data.get('timeframe', 'daily')
    goals = data.get('goals', ['Prepare for software engineering interviews'])
    skill_gaps = data.get('skill_gaps', ['System Design', 'Algorithms'])
    custom_prompt = data.get('custom_prompt', None)

    conn = get_db()
    # Clean up old tasks for this timeframe first
    conn.execute('DELETE FROM study_tasks WHERE timeframe = ?', (timeframe,))
    
    profile = dict_from_row(conn.execute('SELECT * FROM user_profile WHERE id = 1').fetchone())

    tasks = gemini.generate_study_plan(goals, timeframe, skill_gaps, profile.get('skills'), custom_prompt)

    today = date.today()
    for i, task in enumerate(tasks):
        if timeframe == 'daily':
            due = today.isoformat()
        elif timeframe == 'weekly':
            due = (today + timedelta(days=i % 7)).isoformat()
        else:
            due = (today + timedelta(days=i * 3)).isoformat()

        conn.execute('''INSERT INTO study_tasks (title, description, category, difficulty,
                        xp_reward, due_date, timeframe, order_index)
                        VALUES (?,?,?,?,?,?,?,?)''',
                     (task.get('title', 'Study Task'),
                      task.get('description', ''),
                      task.get('category', 'general'),
                      task.get('difficulty', 'medium'),
                      task.get('xp_reward', 20),
                      due, timeframe, i))

    conn.commit()

    # Return updated plan
    all_tasks = [dict_from_row(r) for r in conn.execute(
        'SELECT * FROM study_tasks WHERE timeframe = ? ORDER BY due_date, order_index',
        (timeframe,)).fetchall()]
    conn.close()
    return jsonify({'tasks': all_tasks, 'generated': len(tasks)})


@bp.route('/studyplan/tasks', methods=['POST'])
def create_task():
    data = request.json or {}
    title = data.get('title', 'New Task')
    description = data.get('description', '')
    category = data.get('category', 'general')
    difficulty = data.get('difficulty', 'medium')
    xp_reward = data.get('xp_reward', 10)
    timeframe = data.get('timeframe', 'daily')

    today = date.today()
    if timeframe == 'daily':
        due = today.isoformat()
    elif timeframe == 'weekly':
        due = (today + timedelta(days=6)).isoformat()
    else:
        due = (today + timedelta(days=30)).isoformat()

    conn = get_db()
    
    # Get highest order index for this date
    max_idx = conn.execute('SELECT MAX(order_index) FROM study_tasks WHERE due_date = ?', (due,)).fetchone()[0]
    next_idx = (max_idx or 0) + 1

    cursor = conn.execute('''INSERT INTO study_tasks (title, description, category, difficulty,
                    xp_reward, due_date, timeframe, order_index)
                    VALUES (?,?,?,?,?,?,?,?)''',
                 (title, description, category, difficulty, xp_reward, due, timeframe, next_idx))
    conn.commit()
    
    task = dict_from_row(conn.execute('SELECT * FROM study_tasks WHERE id = ?', (cursor.lastrowid,)).fetchone())
    conn.close()
    
    return jsonify(task), 201


@bp.route('/studyplan/<int:task_id>/complete', methods=['POST'])
def complete_task(task_id):
    conn = get_db()
    task = dict_from_row(conn.execute('SELECT * FROM study_tasks WHERE id = ?', (task_id,)).fetchone())
    if not task:
        conn.close()
        return jsonify({'error': 'Task not found'}), 404

    now = datetime.now().isoformat()
    completed = not task['completed']
    xp_change = task['xp_reward'] if completed else -task['xp_reward']

    conn.execute('UPDATE study_tasks SET completed = ?, completed_at = ? WHERE id = ?',
                 (completed, now if completed else None, task_id))
    conn.execute('UPDATE user_profile SET xp = MAX(0, xp + ?) WHERE id = 1', (xp_change,))

    profile = dict_from_row(conn.execute('SELECT * FROM user_profile WHERE id = 1').fetchone())
    conn.commit()
    conn.close()

    return jsonify({
        'success': True,
        'completed': completed,
        'xp_change': xp_change,
        'total_xp': profile['xp']
    })


@bp.route('/studyplan/<int:task_id>', methods=['DELETE'])
def delete_task(task_id):
    conn = get_db()
    conn.execute('DELETE FROM study_tasks WHERE id = ?', (task_id,))
    conn.commit()
    conn.close()
    return jsonify({'success': True})
