from flask import Blueprint, jsonify, request, Response
from db import get_db, dict_from_row
from gemini_service import gemini
import json
import csv
import io

bp = Blueprint('applications', __name__, url_prefix='/api')

STAGE_XP = {'screening': 10, 'interview': 25, 'offer': 50}
# Stage order for advancement detection
STAGE_ORDER = ['applied', 'screening', 'interview', 'offer', 'closed']


@bp.route('/applications', methods=['GET'])
def get_applications():
    conn = get_db()
    apps = [dict_from_row(r) for r in conn.execute(
        'SELECT * FROM applications ORDER BY applied_date DESC').fetchall()]
    conn.close()
    return jsonify(apps)


@bp.route('/applications/<int:app_id>', methods=['PUT'])
def update_application(app_id):
    data = request.json
    conn = get_db()
    app = dict_from_row(conn.execute('SELECT * FROM applications WHERE id = ?', (app_id,)).fetchone())
    if not app:
        conn.close()
        return jsonify({'error': 'Application not found'}), 404

    fields, values = [], []
    for key in ['stage', 'notes', 'response_received']:
        if key in data:
            fields.append(f'{key} = ?')
            values.append(data[key])

    xp_gained = 0
    if fields:
        fields.append('last_updated = CURRENT_TIMESTAMP')
        values.append(app_id)
        conn.execute(f'UPDATE applications SET {", ".join(fields)} WHERE id = ?', values)

        # Award XP only when stage is advancing forward
        if 'stage' in data and data['stage'] != app['stage']:
            old_idx = STAGE_ORDER.index(app['stage']) if app['stage'] in STAGE_ORDER else -1
            new_idx = STAGE_ORDER.index(data['stage']) if data['stage'] in STAGE_ORDER else -1
            if new_idx > old_idx:  # Only for advancement, not regression
                xp_gained = STAGE_XP.get(data['stage'], 0)
                if xp_gained:
                    conn.execute('UPDATE user_profile SET xp = xp + ? WHERE id = 1', (xp_gained,))

        conn.commit()

    result = dict_from_row(conn.execute('SELECT * FROM applications WHERE id = ?', (app_id,)).fetchone())
    conn.close()
    return jsonify({
        'application': result,
        'xp_gained': xp_gained
    })


@bp.route('/applications/stats', methods=['GET'])
def get_stats():
    conn = get_db()
    total = conn.execute('SELECT COUNT(*) FROM applications').fetchone()[0]
    stages = {}
    for stage in ['applied', 'screening', 'interview', 'offer', 'closed']:
        stages[stage] = conn.execute('SELECT COUNT(*) FROM applications WHERE stage = ?', (stage,)).fetchone()[0]

    responded = conn.execute('SELECT COUNT(*) FROM applications WHERE response_received = 1').fetchone()[0]
    response_rate = round(responded / max(total, 1) * 100)

    # Conversion rates
    active = stages['applied'] + stages['screening'] + stages['interview'] + stages['offer']
    screening_rate = round(stages['screening'] / max(active, 1) * 100)
    interview_rate = round(stages['interview'] / max(stages['screening'] + stages['interview'] + stages['offer'], 1) * 100) if stages['screening'] > 0 else 0
    offer_rate = round(stages['offer'] / max(stages['interview'] + stages['offer'], 1) * 100) if stages['interview'] > 0 else 0

    conn.close()
    return jsonify({
        'total': total,
        'stages': stages,
        'response_rate': response_rate,
        'screening_rate': screening_rate,
        'interview_rate': interview_rate,
        'offer_rate': offer_rate
    })


@bp.route('/applications/analyze', methods=['POST'])
def analyze_patterns():
    conn = get_db()
    apps = [dict_from_row(r) for r in conn.execute('SELECT * FROM applications').fetchall()]
    conn.close()

    history = [{
        'company': a['company'],
        'role': a['role'],
        'stage': a['stage'],
        'applied_date': a['applied_date'],
        'response_received': bool(a['response_received'])
    } for a in apps]

    result = gemini.analyze_patterns(history)
    return jsonify(result)


@bp.route('/applications/export.csv', methods=['GET'])
def export_csv():
    """Export all applications as a CSV file."""
    conn = get_db()
    apps = [dict_from_row(r) for r in conn.execute(
        'SELECT * FROM applications ORDER BY applied_date DESC'
    ).fetchall()]
    conn.close()

    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow(['ID', 'Company', 'Role', 'Stage', 'Applied Date', 'Response Received', 'Notes', 'Last Updated'])
    for a in apps:
        writer.writerow([
            a.get('id', ''),
            a.get('company', ''),
            a.get('role', ''),
            a.get('stage', ''),
            a.get('applied_date', ''),
            'Yes' if a.get('response_received') else 'No',
            a.get('notes', ''),
            a.get('last_updated', ''),
        ])

    csv_content = output.getvalue()
    return Response(
        csv_content,
        mimetype='text/csv',
        headers={'Content-Disposition': 'attachment; filename=applications.csv'}
    )
