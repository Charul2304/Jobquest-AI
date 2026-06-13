from flask import Blueprint, jsonify, request
from db import get_db, dict_from_row
from gemini_service import gemini
import json

bp = Blueprint('library', __name__, url_prefix='/api')


@bp.route('/library', methods=['GET'])
def get_library():
    search = request.args.get('search', '')
    category = request.args.get('category', '')

    conn = get_db()
    query = 'SELECT * FROM library_items WHERE 1=1'
    params = []

    if search:
        query += ' AND (title LIKE ? OR content LIKE ? OR tags LIKE ?)'
        s = f'%{search}%'
        params.extend([s, s, s])
    if category:
        query += ' AND category = ?'
        params.append(category)

    query += ' ORDER BY created_at DESC'
    items = [dict_from_row(r) for r in conn.execute(query, params).fetchall()]

    # Get category counts in same connection
    categories = {}
    for row in conn.execute('SELECT category, COUNT(*) as count FROM library_items GROUP BY category').fetchall():
        categories[row['category']] = row['count']

    conn.close()
    return jsonify({'items': items, 'categories': categories})


@bp.route('/library', methods=['POST'])
def add_item():
    data = request.json
    conn = get_db()
    conn.execute(
        '''INSERT INTO library_items (title, content, category, tags, item_type, url)
                    VALUES (?,?,?,?,?,?)''',
        (data.get('title', 'Untitled'),
         data.get('content', ''),
         data.get('category', 'notes'),
         json.dumps(data.get('tags', [])),
         data.get('item_type', 'text'),
         data.get('url', ''))
    )
    conn.commit()

    item_id = conn.execute('SELECT last_insert_rowid()').fetchone()[0]
    item = dict_from_row(conn.execute('SELECT * FROM library_items WHERE id = ?', (item_id,)).fetchone())
    conn.close()
    return jsonify(item), 201


@bp.route('/library/<int:item_id>', methods=['PUT'])
def update_item(item_id):
    data = request.json
    conn = get_db()
    fields, values = [], []
    for key in ['title', 'content', 'category', 'item_type', 'url']:
        if key in data:
            fields.append(f'{key} = ?')
            values.append(data[key])
    if 'tags' in data:
        fields.append('tags = ?')
        values.append(json.dumps(data['tags']))

    if fields:
        fields.append('updated_at = CURRENT_TIMESTAMP')
        values.append(item_id)
        conn.execute(f'UPDATE library_items SET {", ".join(fields)} WHERE id = ?', values)
        conn.commit()

    item = dict_from_row(conn.execute('SELECT * FROM library_items WHERE id = ?', (item_id,)).fetchone())
    conn.close()
    return jsonify(item)


@bp.route('/library/<int:item_id>', methods=['DELETE'])
def delete_item(item_id):
    conn = get_db()
    conn.execute('DELETE FROM library_items WHERE id = ?', (item_id,))
    conn.commit()
    conn.close()
    return jsonify({'success': True})


@bp.route('/library/negotiation-scripts', methods=['GET'])
def get_negotiation_scripts():
    conn = get_db()
    items = [dict_from_row(r) for r in conn.execute(
        "SELECT * FROM library_items WHERE category = 'negotiation' ORDER BY created_at DESC").fetchall()]
    conn.close()
    return jsonify(items)


@bp.route('/library/generate-negotiation', methods=['POST'])
def generate_negotiation():
    data = request.json or {}
    result = gemini.generate_negotiation_script(data)
    return jsonify(result)
