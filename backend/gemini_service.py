import os
import json
from google import genai
from dotenv import load_dotenv

load_dotenv()


class GeminiService:
    """Wrapper around Google Gemini API for all AI operations."""

    def __init__(self):
        api_key = os.getenv('GEMINI_API_KEY', '')
        self.client = None
        if api_key and api_key != 'your_gemini_api_key_here':
            try:
                self.client = genai.Client(api_key=api_key)
            except Exception as e:
                print(f"Warning: Could not initialize Gemini client: {e}")

    def _call(self, prompt, json_output=False):
        """Make a Gemini API call."""
        if not self.client:
            return None
        try:
            config = {}
            if json_output:
                config = {"response_mime_type": "application/json"}
            response = self.client.models.generate_content(
                model="gemini-2.0-flash",
                contents=prompt,
                config=config if config else None
            )
            text = response.text.strip()
            if json_output:
                try:
                    return json.loads(text)
                except json.JSONDecodeError:
                    if '```json' in text:
                        text = text.split('```json')[1].split('```')[0].strip()
                    elif '```' in text:
                        text = text.split('```')[1].split('```')[0].strip()
                    return json.loads(text)
            return text
        except Exception as e:
            print(f"Gemini API error: {e}")
            return None

    def tailor_resume(self, resume_text, job_description):
        prompt = f"""You are an expert resume writer. Tailor the following resume to better match the job description.
Keep the same structure but optimize keywords, highlight relevant experience, and adjust phrasing.

RESUME:
{resume_text}

JOB DESCRIPTION:
{job_description}

Return JSON: {{"tailored_resume":"...","changes_made":["..."],"match_score_before":<0-100>,"match_score_after":<0-100>,"matched_keywords":["..."],"missing_keywords":["..."]}}"""
        result = self._call(prompt, json_output=True)
        return result or {
            "tailored_resume": resume_text,
            "changes_made": ["AI unavailable - configure GEMINI_API_KEY"],
            "match_score_before": 45, "match_score_after": 45,
            "matched_keywords": [], "missing_keywords": []
        }

    def analyze_gap(self, profile, job_description):
        prompt = f"""Analyze the gap between this candidate and the job requirements.
PROFILE: Skills: {json.dumps(profile.get('skills', []))}, Title: {profile.get('title', '')},
Years of Experience: {profile.get('years_experience', 0)},
Work History: {json.dumps(profile.get('work_history', []))},
Education: {json.dumps(profile.get('education', []))},
Certifications: {json.dumps(profile.get('certifications', []))}
JOB: {job_description}
Return JSON: {{"overall_fit":<0-100>,"matched_skills":["..."],"missing_skills":["..."],"experience_gaps":["..."],"recommendations":["..."],"time_to_ready":"..."}}"""
        result = self._call(prompt, json_output=True)
        return result or {
            "overall_fit": 65,
            "matched_skills": profile.get('skills', [])[:4],
            "missing_skills": ["Kubernetes", "AWS", "CI/CD"],
            "experience_gaps": ["Cloud infrastructure", "Team lead experience"],
            "recommendations": ["Take AWS cert", "Open source DevOps projects"],
            "time_to_ready": "2-3 months"
        }

    def match_jobs(self, profile, jobs):
        """AI-powered matching using full profile data."""
        jobs_summary = []
        for j in jobs:
            jobs_summary.append({
                'id': j.get('id'),
                'title': j.get('title'),
                'company': j.get('company'),
                'requirements': j.get('requirements', []),
                'description': (j.get('description') or '')[:200],
                'location': j.get('location'),
                'job_type': j.get('job_type'),
                'salary_min': j.get('salary_min'),
                'salary_max': j.get('salary_max'),
            })

        prompt = f"""You are a job matching AI. Score how well this candidate fits each job.
CANDIDATE PROFILE:
- Name: {profile.get('name', 'Unknown')}
- Title: {profile.get('title', '')}
- Skills: {json.dumps(profile.get('skills', []))}
- Years of Experience: {profile.get('years_experience', 0)}
- Work History: {json.dumps(profile.get('work_history', []))}
- Education: {json.dumps(profile.get('education', []))}
- Certifications: {json.dumps(profile.get('certifications', []))}
- Target Roles: {json.dumps(profile.get('target_roles', []))}
- Preferred Locations: {json.dumps(profile.get('preferred_locations', []))}
- Remote Preference: {profile.get('remote_preference', 'any')}
- Salary Range: {profile.get('target_salary_min', 0)} - {profile.get('target_salary_max', 0)}

JOBS:
{json.dumps(jobs_summary, indent=2)}

Return a JSON array with one object per job:
[{{"job_id":<id>,"fit_score":<0-100>,"reasoning":"...","matched_skills":["..."],"missing_skills":["..."]}}]"""

        result = self._call(prompt, json_output=True)
        if result:
            return result if isinstance(result, list) else result.get('matches', [])
        return None

    def generate_study_plan(self, goals, timeframe, skill_gaps, current_skills=None, custom_prompt=None):
        base_prompt = f"Create a {timeframe} study plan for a job seeker."
        if custom_prompt:
            base_prompt += f"\nUSER REQUEST: {custom_prompt}\nFocus the plan entirely on satisfying this user request."
            
        prompt = f"""{base_prompt}
GOALS: {json.dumps(goals)}, GAPS: {json.dumps(skill_gaps)}, SKILLS: {json.dumps(current_skills or [])}
Return JSON array of tasks: [{{"title":"...","description":"...","category":"dsa|system_design|behavioral|language|framework|devops|project|general","difficulty":"easy|medium|hard","xp_reward":<10-50>,"estimated_hours":<0.5-4>}}]
Generate 5-8 specific, actionable tasks."""
        result = self._call(prompt, json_output=True)
        if result:
            return result if isinstance(result, list) else result.get('tasks', [])
        return self._fallback_study_plan()

    def _fallback_study_plan(self):
        return [
            {"title": "LeetCode: Two Pointer Problems", "description": "Solve 3 medium two-pointer problems", "category": "dsa", "difficulty": "medium", "xp_reward": 25, "estimated_hours": 1.5},
            {"title": "System Design: URL Shortener", "description": "Design a URL shortening service", "category": "system_design", "difficulty": "medium", "xp_reward": 30, "estimated_hours": 2},
            {"title": "React Hooks Deep Dive", "description": "Master useCallback, useMemo, custom hooks", "category": "framework", "difficulty": "medium", "xp_reward": 20, "estimated_hours": 1.5},
            {"title": "Behavioral: STAR Method", "description": "Prepare 3 STAR stories", "category": "behavioral", "difficulty": "easy", "xp_reward": 15, "estimated_hours": 1},
            {"title": "Docker & K8s Basics", "description": "Containerize an app, deploy to minikube", "category": "devops", "difficulty": "hard", "xp_reward": 40, "estimated_hours": 3},
        ]

    def analyze_patterns(self, application_history):
        prompt = f"""Analyze this job application history and identify why the candidate isn't getting responses.
HISTORY: {json.dumps(application_history, indent=2)}
Return JSON: {{"overall_response_rate":"...","insights":[{{"pattern":"...","description":"...","severity":"high|medium|low","suggestion":"..."}}],"top_3_actions":["..."],"positive_patterns":["..."]}}"""
        result = self._call(prompt, json_output=True)
        return result or {
            "overall_response_rate": "23%",
            "insights": [
                {"pattern": "Spray & Pray", "description": "Too many apps without tailoring", "severity": "high", "suggestion": "Focus on 3-5 targeted applications per day"},
                {"pattern": "Missing Keywords", "description": "Resume doesn't match ATS requirements", "severity": "high", "suggestion": "Use Resume Tailor for every application"},
                {"pattern": "Late Applications", "description": "Applying to jobs posted 2+ weeks ago", "severity": "medium", "suggestion": "Prioritize jobs posted within 7 days"},
            ],
            "top_3_actions": ["Tailor resume per application", "Apply within 48 hours", "Follow up on LinkedIn"],
            "positive_patterns": ["Consistent daily habit", "Good role variety"]
        }

    def generate_prep_tips(self, job_description, role):
        prompt = f"""Generate interview prep tips for: {role}
JOB: {job_description}
Return JSON: {{"key_topics":["..."],"technical_questions":["5 questions"],"behavioral_questions":["3 questions"],"tips":["..."],"red_flags_to_avoid":["..."]}}"""
        result = self._call(prompt, json_output=True)
        return result or {
            "key_topics": ["Data Structures", "System Design", "REST APIs", "Database Design"],
            "technical_questions": ["Design a rate limiter", "SQL vs NoSQL differences", "Optimize a slow query", "Build real-time notifications", "Code review approach"],
            "behavioral_questions": ["Difficult technical decision", "Team disagreements", "Proudest project"],
            "tips": ["Practice whiteboard coding", "Prepare questions for interviewer", "Review company products"],
            "red_flags_to_avoid": ["Not asking questions", "Badmouthing employers", "Being vague"]
        }

    def generate_negotiation_script(self, offer_details):
        prompt = f"""Generate a salary negotiation script for: {json.dumps(offer_details)}
Return JSON: {{"opening_statement":"...","key_points":["..."],"counter_offer_script":"...","responses_to_pushback":[{{"pushback":"...","response":"..."}}],"closing_statement":"...","tips":["..."]}}"""
        result = self._call(prompt, json_output=True)
        return result or {
            "opening_statement": "Thank you for the offer. I'm excited about this opportunity and would like to discuss compensation.",
            "key_points": ["Market rate is typically higher", "My experience brings unique value", "I have competing offers"],
            "counter_offer_script": "Based on my research and experience, I was expecting a salary in the range of [X-Y]. Would you be able to meet me at [target]?",
            "responses_to_pushback": [
                {"pushback": "This is our final offer", "response": "Could we explore signing bonus, equity, or additional PTO?"},
                {"pushback": "We don't have budget", "response": "Could we revisit after a 6-month performance review?"}
            ],
            "closing_statement": "I appreciate you working with me on this.",
            "tips": ["Never give the first number", "Always negotiate", "Get everything in writing"]
        }

    def generate_jobs_for_profile(self, profile):
        """Generate realistic job listings tailored to the user's profile."""
        prompt = f"""You are a job board API. Generate 12 realistic job listings that would be GREAT matches
for this candidate. Include a mix of:
- Jobs that perfectly match their skills and location (high fit)
- Jobs that are a stretch but achievable (medium fit)
- Aspirational roles they could grow into (lower fit)

CANDIDATE PROFILE:
- Name: {profile.get('name', 'Unknown')}
- Title: {profile.get('title', '')}
- Skills: {json.dumps(profile.get('skills', []))}
- Years of Experience: {profile.get('years_experience', 0)}
- Location: {profile.get('location', 'Remote')}
- Preferred Locations: {json.dumps(profile.get('preferred_locations', []))}
- Remote Preference: {profile.get('remote_preference', 'any')}
- Target Roles: {json.dumps(profile.get('target_roles', []))}
- Salary Range: {profile.get('target_salary_min', 0)} - {profile.get('target_salary_max', 0)}
- Education: {json.dumps(profile.get('education', []))}
- Work History: {json.dumps(profile.get('work_history', []))}
- Bio: {profile.get('bio', '')}

IMPORTANT RULES:
1. Use REAL company names that hire in the candidate's location/region
2. Salary ranges should be realistic for the candidate's location and experience level
3. Include jobs from the candidate's preferred locations AND remote options
4. Requirements should include skills the candidate already has PLUS some they need to learn
5. Job types should match preferences but include variety
6. Include both startups and established companies
7. Make descriptions detailed and realistic

Return a JSON array of exactly 12 jobs:
[{{
  "title": "...",
  "company": "...",
  "location": "...",
  "salary_min": <number>,
  "salary_max": <number>,
  "job_type": "Full-time|Part-time|Contract",
  "description": "Detailed 2-3 sentence job description...",
  "requirements": ["skill1", "skill2", ...],
  "nice_to_have": ["skill1", "skill2", ...]
}}]"""

        result = self._call(prompt, json_output=True)
        if result:
            jobs = result if isinstance(result, list) else result.get('jobs', [])
            if jobs:
                return jobs

        # Fallback: generate profile-aware jobs
        return self._fallback_profile_jobs(profile)

    def _fallback_profile_jobs(self, profile):
        """Generate fallback jobs based on profile when AI is unavailable."""
        skills = profile.get('skills', [])
        location = profile.get('location', 'Remote')
        years = profile.get('years_experience', 0)
        target_roles = profile.get('target_roles', ['Software Engineer'])
        pref_locations = profile.get('preferred_locations', [])
        salary_min = profile.get('target_salary_min', 0)
        salary_max = profile.get('target_salary_max', 0)

        # Determine seniority
        if years <= 2:
            levels = ['Junior', '', 'Associate']
            sal_mult = 1.0
        elif years <= 5:
            levels = ['', 'Mid-level', 'Software Engineer II']
            sal_mult = 1.3
        else:
            levels = ['Senior', 'Staff', 'Lead']
            sal_mult = 1.8

        # Build location-aware companies
        loc_lower = location.lower()
        if 'india' in loc_lower or 'pune' in loc_lower or 'bangalore' in loc_lower or 'mumbai' in loc_lower or 'hyderabad' in loc_lower:
            companies = [
                ('Infosys', f'{pref_locations[0] if pref_locations else "Pune"}, India'),
                ('TCS', f'{pref_locations[0] if pref_locations else "Mumbai"}, India'),
                ('Wipro', f'{pref_locations[0] if pref_locations else "Bangalore"}, India'),
                ('Zoho', 'Chennai, India'),
                ('Freshworks', 'Chennai, India (Remote)'),
                ('Razorpay', 'Bangalore, India'),
                ('PhonePe', f'{pref_locations[0] if pref_locations else "Pune"}, India'),
                ('Atlassian', 'Bangalore, India'),
                ('Microsoft', 'Hyderabad, India'),
                ('Google', 'Bangalore, India'),
                ('Amazon', 'Hyderabad, India (Remote)'),
                ('Flipkart', 'Bangalore, India'),
            ]
            base_sal = salary_min if salary_min else int(800000 * sal_mult)
            max_sal = salary_max if salary_max else int(1500000 * sal_mult)
        else:
            companies = [
                ('Google', 'Mountain View, CA (Remote)'),
                ('Microsoft', 'Redmond, WA'),
                ('Amazon', 'Seattle, WA (Remote)'),
                ('Meta', 'Menlo Park, CA'),
                ('Apple', 'Cupertino, CA'),
                ('Stripe', 'San Francisco, CA (Remote)'),
                ('Shopify', 'Remote'),
                ('Spotify', 'Remote'),
                ('Airbnb', 'San Francisco, CA'),
                ('Netflix', 'Los Gatos, CA'),
                ('Datadog', 'New York, NY (Remote)'),
                ('Snowflake', 'San Mateo, CA (Remote)'),
            ]
            base_sal = salary_min if salary_min else int(80000 * sal_mult)
            max_sal = salary_max if salary_max else int(150000 * sal_mult)

        primary_skills = skills[:4] if skills else ['Python', 'JavaScript']
        secondary_skills = skills[4:] if len(skills) > 4 else ['Git', 'REST APIs']

        jobs = []
        for i, (company, comp_loc) in enumerate(companies):
            role = target_roles[i % len(target_roles)] if target_roles else 'Software Engineer'
            level = levels[i % len(levels)]
            title = f'{level} {role}'.strip() if level else role

            # Vary the requirements
            req = list(primary_skills[:3])
            if i % 3 == 0:
                req.extend(['Docker', 'CI/CD'])
            elif i % 3 == 1:
                req.extend(['AWS', 'Microservices'])
            else:
                req.extend(['TypeScript', 'PostgreSQL'])

            nice = ['Kubernetes', 'GraphQL', 'Redis', 'Terraform'][i % 4:i % 4 + 2]

            sal_var = 1.0 + (i % 5) * 0.15
            jobs.append({
                'title': title,
                'company': company,
                'location': comp_loc,
                'salary_min': int(base_sal * sal_var * 0.9),
                'salary_max': int(max_sal * sal_var),
                'job_type': 'Full-time',
                'description': f'{title} role at {company}. Work on impactful products using {", ".join(req[:3])}. Great team culture and growth opportunities.',
                'requirements': req,
                'nice_to_have': nice,
            })

        return jobs


gemini = GeminiService()
