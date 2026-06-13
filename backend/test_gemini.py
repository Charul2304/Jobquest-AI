import json
from gemini_service import gemini

goals = ['Prepare for software engineering interviews']
skill_gaps = ['System Design', 'Algorithms']
current_skills = ['Python', 'React']
custom_prompt = "I want to learn Docker"

res = gemini.generate_study_plan(goals, 'daily', skill_gaps, current_skills, custom_prompt)
print("Result:")
print(json.dumps(res, indent=2))
