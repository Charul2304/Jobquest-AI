from flask import Blueprint, jsonify, request
from db import get_db, dict_from_row
from gemini_service import gemini
import json

bp = Blueprint('jobs', __name__, url_prefix='/api')


def _compute_match_details(profile, job):
    """Compute a detailed match breakdown between profile and job."""
    details = {
        'skills_score': 0,
        'location_score': 0,
        'salary_score': 0,
        'type_score': 0,
        'experience_score': 0,
    }

    # --- Skills match ---
    user_skills = set(s.lower() for s in (profile.get('skills') or []))
    req = job.get('requirements') or []
    if isinstance(req, str):
        try:
            req = json.loads(req)
        except Exception:
            req = []
    req_lower = set(s.lower() for s in req)
    matched = user_skills & req_lower
    missing = req_lower - user_skills
    details['skills_score'] = int(len(matched) / max(len(req_lower), 1) * 100) if req_lower else 50
    details['matched_skills'] = list(matched)
    details['missing_skills'] = list(missing)

    # --- Location match ---
    pref_locations = [loc.lower() for loc in (profile.get('preferred_locations') or [])]
    job_location = (job.get('location') or '').lower()
    remote_pref = (profile.get('remote_preference') or 'any').lower()

    if not pref_locations and remote_pref == 'any':
        details['location_score'] = 80
    elif 'remote' in job_location:
        details['location_score'] = 100 if remote_pref in ('remote', 'any') else 60
    elif any(loc in job_location for loc in pref_locations):
        details['location_score'] = 100
    elif pref_locations:
        details['location_score'] = 30
    else:
        details['location_score'] = 70

    # --- Salary match ---
    user_min = profile.get('target_salary_min') or 0
    user_max = profile.get('target_salary_max') or 0
    job_min = job.get('salary_min') or 0
    job_max = job.get('salary_max') or 0

    if not user_min and not user_max:
        details['salary_score'] = 80
    elif job_max and user_min:
        if job_max >= user_min:
            details['salary_score'] = 100
        elif job_max >= user_min * 0.85:
            details['salary_score'] = 70
        else:
            details['salary_score'] = 40
    else:
        details['salary_score'] = 70

    # --- Job type match ---
    type_pref = (profile.get('job_type_preference') or 'any').lower()
    job_type = (job.get('job_type') or 'full-time').lower()

    if type_pref == 'any' or type_pref in job_type:
        details['type_score'] = 100
    else:
        details['type_score'] = 40

    # --- Experience match ---
    years_exp = profile.get('years_experience') or 0
    title = (job.get('title') or '').lower()

    if 'senior' in title or 'staff' in title or 'principal' in title:
        details['experience_score'] = 100 if years_exp >= 5 else max(30, years_exp * 15)
    elif 'junior' in title or 'entry' in title or 'intern' in title:
        details['experience_score'] = 100 if years_exp <= 3 else 70
    elif 'ii' in title or 'mid' in title:
        details['experience_score'] = 100 if 2 <= years_exp <= 7 else 60
    else:
        details['experience_score'] = 80

    # --- Composite score ---
    weights = {'skills': 0.45, 'location': 0.15, 'salary': 0.15, 'type': 0.10, 'experience': 0.15}
    composite = int(
        details['skills_score'] * weights['skills'] +
        details['location_score'] * weights['location'] +
        details['salary_score'] * weights['salary'] +
        details['type_score'] * weights['type'] +
        details['experience_score'] * weights['experience']
    )
    details['composite_score'] = composite

    return details


@bp.route('/jobs', methods=['GET'])
def get_jobs():
    conn = get_db()
    profile = dict_from_row(conn.execute('SELECT * FROM user_profile WHERE id = 1').fetchone())

    # Build query with filters
    query = 'SELECT * FROM jobs WHERE 1=1'
    params = []

    search = request.args.get('search', '').strip()
    if search:
        query += ' AND (LOWER(title) LIKE ? OR LOWER(company) LIKE ? OR LOWER(description) LIKE ?)'
        s = f'%{search.lower()}%'
        params.extend([s, s, s])

    location_filter = request.args.get('location', '').strip()
    if location_filter:
        query += ' AND LOWER(location) LIKE ?'
        params.append(f'%{location_filter.lower()}%')

    type_filter = request.args.get('type', '').strip()
    if type_filter and type_filter != 'all':
        query += ' AND LOWER(job_type) LIKE ?'
        params.append(f'%{type_filter.lower()}%')

    remote_filter = request.args.get('remote', '').strip()
    if remote_filter == 'remote':
        query += ' AND LOWER(location) LIKE ?'
        params.append('%remote%')
    elif remote_filter == 'onsite':
        query += ' AND LOWER(location) NOT LIKE ?'
        params.append('%remote%')

    min_salary = request.args.get('min_salary', '').strip()
    if min_salary and min_salary.isdigit():
        query += ' AND salary_max >= ?'
        params.append(int(min_salary))

    query += ' ORDER BY fit_score DESC, id'

    jobs = [dict_from_row(r) for r in conn.execute(query, params).fetchall()]

    # Compute match details for each job and batch-update scores
    update_batch = []
    for job in jobs:
        details = _compute_match_details(profile, job)
        job['fit_score'] = details['composite_score']
        job['matched_skills'] = details['matched_skills']
        job['missing_skills'] = details['missing_skills']
        job['match_details'] = {
            'skills': details['skills_score'],
            'location': details['location_score'],
            'salary': details['salary_score'],
            'type': details['type_score'],
            'experience': details['experience_score'],
        }
        update_batch.append((
            details['composite_score'],
            json.dumps(details['matched_skills']),
            json.dumps(details['missing_skills']),
            job['id']
        ))

    # Batch update — one executemany instead of N individual UPDATEs
    if update_batch:
        conn.executemany(
            'UPDATE jobs SET fit_score=?, matched_skills=?, missing_skills=? WHERE id=?',
            update_batch
        )
        conn.commit()

    # Sort by requested field
    sort_by = request.args.get('sort', 'fit_score')
    if sort_by == 'salary':
        jobs.sort(key=lambda j: j.get('salary_max') or 0, reverse=True)
    elif sort_by == 'date':
        jobs.sort(key=lambda j: j.get('posted_date') or '', reverse=True)
    elif sort_by == 'company':
        jobs.sort(key=lambda j: (j.get('company') or '').lower())
    else:
        jobs.sort(key=lambda j: j.get('fit_score') or 0, reverse=True)

    conn.close()
    return jsonify(jobs)


@bp.route('/jobs/match', methods=['POST'])
def match_jobs():
    """Re-run AI matching on all jobs."""
    conn = get_db()
    profile = dict_from_row(conn.execute('SELECT * FROM user_profile WHERE id = 1').fetchone())
    jobs = [dict_from_row(r) for r in conn.execute('SELECT * FROM jobs').fetchall()]

    results = gemini.match_jobs(profile, jobs)
    if results:
        batch = []
        for result in results:
            batch.append((
                result.get('fit_score', 0),
                result.get('reasoning', ''),
                json.dumps(result.get('matched_skills', [])),
                json.dumps(result.get('missing_skills', [])),
                result.get('job_id')
            ))
        conn.executemany(
            'UPDATE jobs SET fit_score=?, fit_reasoning=?, matched_skills=?, missing_skills=? WHERE id=?',
            batch
        )
        conn.commit()

    jobs = [dict_from_row(r) for r in conn.execute('SELECT * FROM jobs ORDER BY fit_score DESC').fetchall()]

    for job in jobs:
        details = _compute_match_details(profile, job)
        job['match_details'] = {
            'skills': details['skills_score'],
            'location': details['location_score'],
            'salary': details['salary_score'],
            'type': details['type_score'],
            'experience': details['experience_score'],
        }

    conn.close()
    return jsonify(jobs)


@bp.route('/jobs/generate', methods=['POST'])
def generate_jobs():
    """Generate personalized job listings based on user profile."""
    from datetime import date, timedelta
    conn = get_db()
    profile = dict_from_row(conn.execute('SELECT * FROM user_profile WHERE id = 1').fetchone())

    new_jobs = gemini.generate_jobs_for_profile(profile)

    if not new_jobs:
        conn.close()
        return jsonify({'error': 'Could not generate jobs'}), 500

    # Preserve jobs with active applications — fix: pass as tuple
    applied_job_ids = [r[0] for r in conn.execute(
        'SELECT DISTINCT job_id FROM applications WHERE job_id IS NOT NULL'
    ).fetchall()]

    if applied_job_ids:
        placeholders = ','.join('?' * len(applied_job_ids))
        conn.execute(f'DELETE FROM jobs WHERE id NOT IN ({placeholders})', tuple(applied_job_ids))
    else:
        conn.execute('DELETE FROM jobs')

    # Insert new jobs
    for i, j in enumerate(new_jobs):
        posted_days_ago = i % 7 + 1
        conn.execute(
            '''INSERT INTO jobs (title, company, location, salary_min, salary_max, job_type,
                 description, requirements, nice_to_have, posted_date)
                 VALUES (?,?,?,?,?,?,?,?,?,?)''',
            (j.get('title', 'Software Engineer'),
             j.get('company', 'Unknown'),
             j.get('location', 'Remote'),
             j.get('salary_min', 0),
             j.get('salary_max', 0),
             j.get('job_type', 'Full-time'),
             j.get('description', ''),
             json.dumps(j.get('requirements', [])),
             json.dumps(j.get('nice_to_have', [])),
             (date.today() - timedelta(days=posted_days_ago)).isoformat())
        )

    conn.commit()

    # Return with match scores (batch update)
    jobs = [dict_from_row(r) for r in conn.execute('SELECT * FROM jobs ORDER BY id DESC').fetchall()]
    update_batch = []
    for job in jobs:
        details = _compute_match_details(profile, job)
        job['fit_score'] = details['composite_score']
        job['matched_skills'] = details['matched_skills']
        job['missing_skills'] = details['missing_skills']
        job['match_details'] = {
            'skills': details['skills_score'],
            'location': details['location_score'],
            'salary': details['salary_score'],
            'type': details['type_score'],
            'experience': details['experience_score'],
        }
        update_batch.append((
            details['composite_score'],
            json.dumps(details['matched_skills']),
            json.dumps(details['missing_skills']),
            job['id']
        ))

    if update_batch:
        conn.executemany(
            'UPDATE jobs SET fit_score=?, matched_skills=?, missing_skills=? WHERE id=?',
            update_batch
        )
        conn.commit()

    jobs.sort(key=lambda j: j.get('fit_score', 0), reverse=True)
    conn.close()
    return jsonify(jobs)


@bp.route('/jobs/<int:job_id>/gap', methods=['GET'])
def gap_check(job_id):
    conn = get_db()
    job = dict_from_row(conn.execute('SELECT * FROM jobs WHERE id = ?', (job_id,)).fetchone())
    if not job:
        conn.close()
        return jsonify({'error': 'Job not found'}), 404

    # Return cached result if available
    if job.get('gap_analysis') and job['gap_analysis'] not in ('', '""', 'null'):
        try:
            cached = json.loads(job['gap_analysis']) if isinstance(job['gap_analysis'], str) else job['gap_analysis']
            if isinstance(cached, dict) and cached.get('overall_fit'):
                conn.close()
                return jsonify(cached)
        except (json.JSONDecodeError, TypeError):
            pass

    profile = dict_from_row(conn.execute('SELECT * FROM user_profile WHERE id = 1').fetchone())
    result = gemini.analyze_gap(profile, job.get('description', ''))

    conn.execute('UPDATE jobs SET gap_analysis = ? WHERE id = ?', (json.dumps(result), job_id))
    conn.commit()
    conn.close()
    return jsonify(result)


@bp.route('/jobs/<int:job_id>/prep', methods=['GET'])
def prep_tips(job_id):
    conn = get_db()
    job = dict_from_row(conn.execute('SELECT * FROM jobs WHERE id = ?', (job_id,)).fetchone())
    if not job:
        conn.close()
        return jsonify({'error': 'Job not found'}), 404

    # Return cached result if available
    if job.get('prep_tips') and job['prep_tips'] not in ('', '""', 'null'):
        try:
            cached = json.loads(job['prep_tips']) if isinstance(job['prep_tips'], str) else job['prep_tips']
            if isinstance(cached, dict) and cached.get('key_topics'):
                conn.close()
                return jsonify(cached)
        except (json.JSONDecodeError, TypeError):
            pass

    result = gemini.generate_prep_tips(job.get('description', ''), job.get('title', ''))

    conn.execute('UPDATE jobs SET prep_tips = ? WHERE id = ?', (json.dumps(result), job_id))
    conn.commit()
    conn.close()
    return jsonify(result)


@bp.route('/jobs/<int:job_id>/apply', methods=['POST'])
def apply_to_job(job_id):
    """Tailor resume and create application."""
    conn = get_db()
    job = dict_from_row(conn.execute('SELECT * FROM jobs WHERE id = ?', (job_id,)).fetchone())
    if not job:
        conn.close()
        return jsonify({'error': 'Job not found'}), 404

    profile = dict_from_row(conn.execute('SELECT * FROM user_profile WHERE id = 1').fetchone())

    # Check if already applied
    existing = conn.execute(
        'SELECT id FROM applications WHERE job_id = ?', (job_id,)
    ).fetchone()
    if existing:
        conn.close()
        return jsonify({'error': 'Already applied to this job'}), 409

    tailored = gemini.tailor_resume(profile.get('resume_text', ''), job.get('description', ''))

    from datetime import date
    today = date.today().isoformat()

    conn.execute(
        '''INSERT INTO applications (job_id, company, role, stage, applied_date, tailored_resume)
                    VALUES (?, ?, ?, 'applied', ?, ?)''',
        (job_id, job['company'], job['title'], today, tailored.get('tailored_resume', ''))
    )

    conn.execute('UPDATE user_profile SET xp = xp + 15 WHERE id = 1')
    conn.execute(
        'UPDATE daily_targets SET applications_done = applications_done + 1 WHERE date = ?',
        (today,)
    )
    conn.commit()

    updated_profile = dict_from_row(conn.execute('SELECT * FROM user_profile WHERE id = 1').fetchone())
    conn.close()

    return jsonify({
        'success': True,
        'tailored_resume': tailored,
        'xp_gained': 15,
        'total_xp': updated_profile['xp']
    })
