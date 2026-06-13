import os
from flask import Flask
from flask_cors import CORS
from dotenv import load_dotenv

load_dotenv()


def create_app():
    app = Flask(__name__)

    # Allow both local dev and deployed frontend origins
    allowed_origins = [
        'http://localhost:5173',
        'http://127.0.0.1:5173',
        'http://localhost:4173',  # vite preview
    ]
    # Add any FRONTEND_URL from environment (set this on Railway to your Vercel URL)
    frontend_url = os.getenv('FRONTEND_URL', '')
    if frontend_url:
        allowed_origins.append(frontend_url)

    CORS(app, origins=allowed_origins, supports_credentials=True)

    # Register blueprints
    from routes.dashboard import bp as dashboard_bp
    from routes.jobs import bp as jobs_bp
    from routes.applications import bp as applications_bp
    from routes.studyplan import bp as studyplan_bp
    from routes.resume import bp as resume_bp
    from routes.library import bp as library_bp

    app.register_blueprint(dashboard_bp)
    app.register_blueprint(jobs_bp)
    app.register_blueprint(applications_bp)
    app.register_blueprint(studyplan_bp)
    app.register_blueprint(resume_bp)
    app.register_blueprint(library_bp)

    # Initialize database
    from db import init_db
    init_db()

    @app.route('/api/health', methods=['GET'])
    def health():
        return {'status': 'ok', 'message': 'JobQuest AI Backend Running 🎮'}

    return app


if __name__ == '__main__':
    app = create_app()

    # Seed data if database is empty
    from db import get_db
    conn = get_db()
    count = conn.execute('SELECT COUNT(*) FROM jobs').fetchone()[0]
    conn.close()
    if count == 0:
        print("🌱 Seeding database...")
        from seed_data import seed
        seed()

    port = int(os.getenv('PORT', 5001))
    debug = os.getenv('FLASK_ENV', 'development') == 'development'
    print(f"🚀 JobQuest AI Backend starting on http://localhost:{port}")
    app.run(debug=debug, port=port, host='0.0.0.0')
