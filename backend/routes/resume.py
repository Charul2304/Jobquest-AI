from flask import Blueprint, jsonify, request
from db import get_db, dict_from_row
from gemini_service import gemini
import json

bp = Blueprint('resume', __name__, url_prefix='/api')


@bp.route('/resume', methods=['GET'])
def get_resume():
    conn = get_db()
    profile = dict_from_row(conn.execute('SELECT resume_text, skills FROM user_profile WHERE id = 1').fetchone())
    conn.close()
    return jsonify(profile)


@bp.route('/resume', methods=['PUT'])
def update_resume():
    data = request.json
    conn = get_db()
    conn.execute('UPDATE user_profile SET resume_text = ?, updated_at = CURRENT_TIMESTAMP WHERE id = 1',
                 (data.get('resume_text', ''),))
    conn.commit()
    profile = dict_from_row(conn.execute('SELECT resume_text, skills FROM user_profile WHERE id = 1').fetchone())
    conn.close()
    return jsonify(profile)


@bp.route('/resume/analyze', methods=['POST'])
def analyze_resume():
    """Analyze resume against a specific job."""
    data = request.json
    job_id = data.get('job_id')

    conn = get_db()
    profile = dict_from_row(conn.execute('SELECT * FROM user_profile WHERE id = 1').fetchone())

    job = None  # Initialize to avoid NameError
    if job_id:
        job = dict_from_row(conn.execute('SELECT * FROM jobs WHERE id = ?', (job_id,)).fetchone())
        if not job:
            conn.close()
            return jsonify({'error': 'Job not found'}), 404
        job_desc = job.get('description', '')
        job_reqs = job.get('requirements', [])
    else:
        job_desc = data.get('job_description', '')
        job_reqs = data.get('requirements', [])

    # Simple keyword analysis
    resume_lower = (profile.get('resume_text', '') or '').lower()
    user_skills = set(s.lower() for s in (profile.get('skills') or []))

    if isinstance(job_reqs, str):
        try:
            job_reqs = json.loads(job_reqs)
        except Exception:
            job_reqs = []

    matched = []
    missing = []
    for req in job_reqs:
        if req.lower() in resume_lower or req.lower() in user_skills:
            matched.append(req)
        else:
            missing.append(req)

    match_score = round(len(matched) / max(len(job_reqs), 1) * 100)

    conn.close()
    return jsonify({
        'match_score': match_score,
        'matched_keywords': matched,
        'missing_keywords': missing,
        'total_keywords': len(job_reqs),
        'resume_text': profile.get('resume_text', ''),
        'job_title': job.get('title', '') if job else '',
        'company': job.get('company', '') if job else ''
    })


@bp.route('/resume/tailor', methods=['POST'])
def tailor_resume():
    """AI-powered resume tailoring for a specific job."""
    data = request.json
    job_id = data.get('job_id')

    conn = get_db()
    profile = dict_from_row(conn.execute('SELECT * FROM user_profile WHERE id = 1').fetchone())

    if job_id:
        job = dict_from_row(conn.execute('SELECT * FROM jobs WHERE id = ?', (job_id,)).fetchone())
        if not job:
            conn.close()
            return jsonify({'error': 'Job not found'}), 404
        job_desc = job.get('description', '')
    else:
        job_desc = data.get('job_description', '')

    result = gemini.tailor_resume(profile.get('resume_text', ''), job_desc)

    # Award XP for tailoring
    conn.execute('UPDATE user_profile SET xp = xp + 10 WHERE id = 1')
    conn.commit()
    conn.close()

    return jsonify(result)
