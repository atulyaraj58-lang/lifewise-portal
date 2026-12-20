"""Master curriculum seeder for all 17 LIFEWISE INDIA pillars, lessons, guides, and daily insights."""

import json
import sqlite3

from backend.db import now_iso
from backend.seed_pillars_1_6 import VERIFIED_DATE, get_lessons_1_6
from backend.seed_pillars_7_12 import get_lessons_7_12
from backend.seed_pillars_13_17 import (
    get_daily_insights,
    get_learning_paths,
    get_lessons_13_17,
    get_situation_guides,
)

PILLARS_DATA = [
    {
        "number": "01",
        "slug": "personal-identity",
        "title": "Personal Identity",
        "tagline": "Understanding yourself, values, boundaries, and self-respect.",
        "description": "Build real self-awareness: personality, temperament, emotional clarity, decision-making, personal boundaries, and digital reputation.",
        "icon_name": "user",
        "subcategories": [
            {"name": "Self-Discovery", "topics": ["Understanding personality", "Discovering strengths and weaknesses", "Identifying personal values", "Self-awareness", "Understanding emotions", "Introversion and extroversion", "Finding interests", "Discovering personal strengths"]},
            {"name": "Character & Reputation", "topics": ["Building confidence", "Personal boundaries", "Self-respect", "Decision-making", "Building an identity", "Understanding social behaviour", "Personal presentation", "Building a personal brand", "Reputation management", "Digital identity", "Understanding personal responsibilities"]}
        ]
    },
    {
        "number": "02",
        "slug": "financial-intelligence",
        "title": "Financial Intelligence",
        "tagline": "How money, banking, taxes, credit, and investing work in India.",
        "description": "Plain-language Indian Rupee literacy covering banking, UPI, CIBIL scores, taxes, insurance, inflation, compounding, and fraud protection.",
        "icon_name": "rupee",
        "subcategories": [
            {"name": "Banking & Payments", "topics": ["Understanding money", "Banking fundamentals", "Savings accounts", "Current accounts", "Fixed deposits", "Recurring deposits", "UPI", "NEFT, RTGS and IMPS", "Credit cards", "Debit cards", "CIBIL score", "Loans and EMIs", "Interest rates"]},
            {"name": "Taxes, Protection & Wealth", "topics": ["Inflation", "Income tax", "PAN", "Aadhaar-related financial awareness", "ITR filing", "GST basics", "Budgeting", "Emergency funds", "Insurance", "Health insurance", "Term insurance", "Investing", "Mutual funds", "SIP", "Stocks", "Bonds", "Gold", "Real estate", "Rental income", "Compound interest", "Financial scams", "Fraud prevention", "Retirement planning", "Wealth creation", "Financial independence"]}
        ]
    },
    {
        "number": "03",
        "slug": "government-indian-systems",
        "title": "Government & Indian Systems",
        "tagline": "How India is governed, civic rights, documents, and official portals.",
        "description": "Verified step-by-step procedures for Aadhaar, PAN, Voter ID, Passport, Driving Licence, FIR, RTI, Consumer Rights, and understanding Indian democracy.",
        "icon_name": "landmark",
        "subcategories": [
            {"name": "Civics & Justice", "topics": ["Indian Constitution", "Fundamental rights", "Fundamental duties", "Parliament", "Lok Sabha", "Rajya Sabha", "Prime Minister", "President", "State governments", "Chief Minister", "Governors", "District administration", "Municipal corporations", "Panchayats", "Police system", "Courts", "FIR", "Consumer rights", "RTI", "Voting", "Elections", "Basic legal awareness"]},
            {"name": "Essential Indian Documents & Portals", "topics": ["Government schemes", "Ration cards", "Voter ID", "PAN card", "Aadhaar", "Passport", "Driving licence", "Birth certificates", "Marriage registration", "Property registration", "Government offices", "Online government portals", "Cybercrime reporting", "Emergency helplines"]}
        ]
    },
    {
        "number": "04",
        "slug": "physical-health",
        "title": "Physical Health",
        "tagline": "Understanding nutrition, sleep, fitness, preventive care, and first aid.",
        "description": "Science-backed beginner awareness of how the human body works, Indian nutrition balance, sleep, posture, preventive checkups, and recognising medical emergencies.",
        "icon_name": "heart",
        "subcategories": [
            {"name": "Daily Body Care", "topics": ["Human anatomy", "Nutrition", "Protein, carbohydrates and fats", "Vitamins and minerals", "Hydration", "Sleep", "Exercise", "Strength training", "Cardiovascular health", "Flexibility", "Posture", "Body composition", "Weight management"]},
            {"name": "Preventive Care & Emergencies", "topics": ["Dental health", "Eye health", "Skin health", "Hair health", "Hygiene", "Sexual health education", "Reproductive health", "Preventive healthcare", "Vaccination awareness", "Medical checkups", "Understanding medical reports", "First aid", "Recognising medical emergencies"]}
        ]
    },
    {
        "number": "05",
        "slug": "mental-health-emotional-intelligence",
        "title": "Mental Health & Emotional Intelligence",
        "tagline": "Calm awareness of stress, anxiety, resilience, therapy, and support.",
        "description": "Responsible, stigma-free education on emotional regulation, stress, anxiety, grief, rejection, seeking therapy, and verified 24/7 Indian helplines.",
        "icon_name": "brain",
        "subcategories": [
            {"name": "Emotional Clarity", "topics": ["Understanding mental health", "Stress management", "Anxiety awareness", "Depression awareness", "Emotional regulation", "Loneliness", "Overthinking", "Self-esteem", "Confidence", "Rejection", "Breakups", "Grief"]},
            {"name": "Resilience & Care", "topics": ["Emotional intelligence", "Anger management", "Social anxiety", "Building resilience", "Setting boundaries", "Healthy coping mechanisms", "Seeking professional help", "Understanding therapy"]}
        ]
    },
    {
        "number": "06",
        "slug": "communication-social-intelligence",
        "title": "Communication & Social Intelligence",
        "tagline": "Speaking clearly, listening actively, boundaries, emails, and negotiation.",
        "description": "Real-life scripts and social frameworks for conversations, public speaking, active listening, saying no politely, handling criticism, and professional emails.",
        "icon_name": "message",
        "subcategories": [
            {"name": "Everyday Social Skills", "topics": ["Starting conversations", "Speaking confidently", "Public speaking", "Storytelling", "Active listening", "Body language", "Eye contact", "Group conversations", "Meeting new people", "Making friends", "Understanding social cues", "Social etiquette"]},
            {"name": "Professional & Difficult Conversations", "topics": ["Networking", "Negotiation", "Persuasion", "Conflict resolution", "Professional communication", "Interview communication", "Telephone etiquette", "Email writing", "Handling criticism", "Saying no", "Dealing with difficult people", "Leadership"]}
        ]
    },
    {
        "number": "07",
        "slug": "education-college-life",
        "title": "Education & College Life",
        "tagline": "First-year college survival, credits, CGPA, loans, internships, and exams.",
        "description": "Designed specifically for Indian students: navigating degrees vs diplomas, attendance, backlogs, scholarships, education loans, projects, and hostel life.",
        "icon_name": "book-open",
        "subcategories": [
            {"name": "Inside University Systems", "topics": ["Choosing a college", "Understanding degrees", "Diploma versus degree", "University systems", "Semester systems", "Credits", "CGPA", "Attendance", "Backlogs", "Academic documentation", "Hostel life", "Flat and roommate management"]},
            {"name": "Growth, Funding & Next Steps", "topics": ["Scholarships", "Education loans", "Internships", "Industrial training", "College placements", "Campus networking", "Student clubs", "College competitions", "Research papers", "Academic projects", "Certifications", "Building a portfolio", "Higher education", "Studying abroad", "GATE", "Government examinations"]}
        ]
    },
    {
        "number": "08",
        "slug": "career-professional-life",
        "title": "Career & Professional Life",
        "tagline": "How companies work, resumes, CTC vs in-hand, interviews, and exits.",
        "description": "Practical truths about startups vs MNCs, ATS resumes, salary negotiation, offer letters, probation, notice periods, workplace ethics, and layoffs.",
        "icon_name": "briefcase",
        "subcategories": [
            {"name": "Entering the Workforce", "topics": ["Understanding career paths", "Identifying career interests", "Choosing industries", "Understanding job roles", "Corporate hierarchy", "Startups", "Multinational companies", "Government jobs", "Private jobs", "Resume building", "Cover letters", "LinkedIn", "Interviews", "Salary negotiation"]},
            {"name": "Employment Reality & Growth", "topics": ["Offer letters", "Employment contracts", "Probation periods", "Notice periods", "Workplace behaviour", "Professional networking", "Promotions", "Workplace politics and ethics", "Resignation", "Layoffs", "Freelancing", "Entrepreneurship", "Remote work", "Working internationally", "Professional reputation"]}
        ]
    },
    {
        "number": "09",
        "slug": "travel-independent-mobility",
        "title": "Travel & Independent Mobility",
        "tagline": "IRCTC trains, flights, solo safety, passports, visas, and navigation.",
        "description": "Step-by-step preparedness for booking trains and flights, navigating airports, safe solo and female travel, travel scams, and going abroad.",
        "icon_name": "compass",
        "subcategories": [
            {"name": "Domestic Transport & Stays", "topics": ["Booking flights", "Understanding airports", "Boarding passes", "Baggage rules", "Train booking", "IRCTC", "Railway classes", "Tatkal", "Bus travel", "Cab services", "Hotel bookings", "Hostel bookings", "Navigation", "Google Maps"]},
            {"name": "Safety & International Travel", "topics": ["Travel insurance", "International travel", "Passport", "Visa", "Immigration", "Customs", "Currency exchange", "Travel budgeting", "Solo travel", "Female travel safety", "Travel scams", "Emergency situations", "Mountain travel", "Trekking awareness", "Responsible tourism"]}
        ]
    },
    {
        "number": "10",
        "slug": "relationships-and-partnerships",
        "title": "Relationships & Partnerships",
        "tagline": "Consent, respect, red flags, financial alignment, and healthy commitment.",
        "description": "Grounded relationship literacy covering friendships, romantic communication, boundaries, consent, arranged vs love marriage, and family expectations.",
        "icon_name": "users",
        "subcategories": [
            {"name": "Connection & Boundaries", "topics": ["Understanding relationships", "Friendship", "Romantic relationships", "Finding a compatible partner", "Emotional maturity", "Communication between partners", "Trust", "Loyalty", "Respect", "Consent", "Personal boundaries", "Red flags", "Green flags", "Toxic relationships", "Breakups", "Long-distance relationships"]},
            {"name": "Marriage & Long-Term Life", "topics": ["Marriage", "Arranged marriage", "Love marriage", "Family expectations", "Financial compatibility", "Conflict resolution", "Parenting awareness", "Healthy partnership"]}
        ]
    },
    {
        "number": "11",
        "slug": "daily-life-independent-living",
        "title": "Daily Life & Independent Living",
        "tagline": "Renting flats, utility bills, cooking basics, appliances, and home safety.",
        "description": "Master the practical logistics of living away from home: 11-month rent agreements, deposits, groceries, food safety, basic maintenance, and life documents.",
        "icon_name": "home",
        "subcategories": [
            {"name": "Housing & Utilities", "topics": ["Renting a house", "Understanding rental agreements", "Security deposits", "Electricity bills", "Water bills", "Internet connections", "Dealing with landlords", "Moving houses"]},
            {"name": "Everyday Household Management", "topics": ["Household budgeting", "Cooking basics", "Grocery shopping", "Food safety", "Laundry", "Cleaning", "Basic home maintenance", "Understanding appliances", "Hiring services", "Managing documents", "Personal safety", "Emergency preparedness"]}
        ]
    },
    {
        "number": "12",
        "slug": "technology-digital-intelligence",
        "title": "Technology & Digital Intelligence",
        "tagline": "Passwords, 2FA, spotting Indian cyber scams, AI literacy, and privacy.",
        "description": "Use technology confidently without getting fooled: passwords, 2FA, cloud backups, malicious .apk scams, AI fact-checking, and digital footprint care.",
        "icon_name": "shield",
        "subcategories": [
            {"name": "Security & Privacy", "topics": ["Password security", "Two-factor authentication", "Digital privacy", "Cybersecurity", "Phishing", "Online scams", "Digital payments", "Data protection"]},
            {"name": "Systems, AI & Digital Citizenship", "topics": ["Understanding computers", "Smartphones", "Operating systems", "Internet fundamentals", "Email", "Cloud storage", "AI", "Artificial intelligence literacy", "Coding fundamentals", "Online identity", "Social media", "Digital footprints", "Productivity tools", "Online reputation"]}
        ]
    },
    {
        "number": "13",
        "slug": "books-and-knowledge",
        "title": "Books & Knowledge",
        "tagline": "Curated original concept guides across psychology, finance, history, and systems.",
        "description": "Structured non-fiction knowledge briefs explaining core ideas, reading estimates, difficulty levels, and practical real-world takeaways.",
        "icon_name": "library",
        "subcategories": [
            {"name": "Core Thinking Disciplines", "topics": ["Psychology", "Philosophy", "Economics", "History", "Science", "Politics", "Sociology", "Geography"]},
            {"name": "Applied Life Domains", "topics": ["Business", "Leadership", "Personal development", "Communication", "Finance", "Human behaviour", "Technology"]}
        ]
    },
    {
        "number": "14",
        "slug": "habits-and-personal-development",
        "title": "Habits & Personal Development",
        "tagline": "Sustainable focus, deep work, time management, and beating procrastination.",
        "description": "Evidence-based habit building and time management without toxic hustle-culture myths—understand dopamine, focus blocks, and long-term consistency.",
        "icon_name": "layers",
        "subcategories": [
            {"name": "Focus & Execution", "topics": ["Building discipline", "Time management", "Goal setting", "Consistency", "Procrastination", "Focus", "Deep work", "Productivity"]},
            {"name": "Behaviour & Routines", "topics": ["Dopamine and reward systems", "Habit formation", "Breaking bad habits", "Morning routines", "Evening routines", "Accountability", "Self-reflection", "Long-term thinking", "Personal growth"]}
        ]
    },
    {
        "number": "15",
        "slug": "business-and-entrepreneurship",
        "title": "Business & Entrepreneurship",
        "tagline": "Revenue, profit, cash flow, Udyam/GST basics, and customer validation.",
        "description": "Understand how businesses survive and scale in India—from unit economics and cash flow to free MSME Udyam registration and why early startups fail.",
        "icon_name": "trending-up",
        "subcategories": [
            {"name": "Business Fundamentals", "topics": ["How businesses work", "Business models", "Revenue", "Profit", "Expenses", "Cash flow", "Marketing", "Sales", "Branding", "Customer acquisition", "Customer retention"]},
            {"name": "Indian Compliance & Startups", "topics": ["Business registration", "MSME", "Udyam registration", "GST awareness", "Business banking", "Hiring", "Leadership", "Negotiation", "Startups", "Fundraising", "Business failures", "Business case studies", "Building digital products"]}
        ]
    },
    {
        "number": "16",
        "slug": "safety-rights-protection",
        "title": "Safety, Rights & Real-World Protection",
        "tagline": "Road safety, police interactions, POSH, tenant rights, and contract awareness.",
        "description": "Practical lawful self-protection across Indian roads, workplaces, leases, harassment reporting, contracts, and emergency preparedness.",
        "icon_name": "scale",
        "subcategories": [
            {"name": "Physical & Everyday Safety", "topics": ["Personal safety", "Road safety", "Online safety", "Safe transportation", "Emergency response", "Disaster preparedness", "Responsible self-defence awareness"]},
            {"name": "Rights & Legal Awareness", "topics": ["Financial fraud", "Identity theft", "Consumer protection", "Workplace rights", "Tenant rights", "Basic criminal law awareness", "Police interactions", "Reporting harassment", "Understanding contracts", "Recognising exploitation"]}
        ]
    },
    {
        "number": "17",
        "slug": "world-knowledge-general-awareness",
        "title": "World Knowledge & General Awareness",
        "tagline": "World geography, global economies, international organisations, and space/climate.",
        "description": "Understand how countries, global supply chains, international institutions, climate shifts, and global careers connect directly to modern Indian life.",
        "icon_name": "globe",
        "subcategories": [
            {"name": "Geography, History & Institutions", "topics": ["Countries", "Continents", "Geography", "World history", "International relations", "Global economies", "Different cultures", "Religions and belief systems", "World organisations"]},
            {"name": "Science, Planet & Global Future", "topics": ["Science discoveries", "Space", "Environment", "Climate change", "Important world events", "Global technology", "International education", "Global career opportunities"]}
        ]
    },
]


def seed_all(conn: sqlite3.Connection) -> None:
    """Seed all 17 pillars, lessons, situation guides, daily insights, and learning paths."""
    pillar_id_by_slug = {}
    for idx, p in enumerate(PILLARS_DATA, start=1):
        cur = conn.execute(
            """
            INSERT INTO pillars (slug, number, title, tagline, description, icon_name, subcategories_json, sort_order, is_active)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)
            """,
            (
                p["slug"],
                p["number"],
                p["title"],
                p["tagline"],
                p["description"],
                p["icon_name"],
                json.dumps(p["subcategories"]),
                idx,
            ),
        )
        pillar_id_by_slug[p["slug"]] = cur.lastrowid

    now = now_iso()
    all_lessons = get_lessons_1_6() + get_lessons_7_12() + get_lessons_13_17()
    for lesson in all_lessons:
        pid = pillar_id_by_slug[lesson["pillar_slug"]]
        conn.execute(
            """
            INSERT INTO lessons (
                slug, pillar_id, title, subtitle, format, difficulty, read_minutes,
                summary, explanation, why_it_matters, indian_example,
                key_points_json, common_mistakes_json, practical_application,
                procedure_steps_json, book_meta_json, quiz_questions_json,
                references_json, related_slugs_json, tags_json,
                author_name, verified_date, updated_at, is_published, is_featured
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)
            """,
            (
                lesson["slug"],
                pid,
                lesson["title"],
                lesson["subtitle"],
                lesson["format"],
                lesson["difficulty"],
                lesson["read_minutes"],
                lesson["summary"],
                lesson["explanation"],
                lesson["why_it_matters"],
                lesson["indian_example"],
                json.dumps(lesson.get("key_points", [])),
                json.dumps(lesson.get("common_mistakes", [])),
                lesson.get("practical_application", ""),
                json.dumps(lesson.get("procedure_steps", {})),
                json.dumps(lesson.get("book_meta", {})),
                json.dumps(lesson.get("quiz_questions", [])),
                json.dumps(lesson.get("references", [])),
                json.dumps(lesson.get("related_slugs", [])),
                json.dumps(lesson.get("tags", [])),
                "LIFEWISE INDIA Editorial Desk",
                VERIFIED_DATE,
                now,
                1 if lesson.get("is_featured") else 0,
            ),
        )

    for guide in get_situation_guides():
        conn.execute(
            """
            INSERT INTO situation_guides (
                slug, title, subtitle, category_tag, what_is_happening, understand_first,
                what_to_do, steps_json, required_docs_json, common_mistakes_json,
                risks_precautions_json, official_links_json, next_lessons_json,
                verified_date, is_published, sort_order
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)
            """,
            (
                guide["slug"],
                guide["title"],
                guide["subtitle"],
                guide["category_tag"],
                guide["what_is_happening"],
                guide["understand_first"],
                guide["what_to_do"],
                json.dumps(guide["steps"]),
                json.dumps(guide["required_docs"]),
                json.dumps(guide["common_mistakes"]),
                json.dumps(guide["risks_precautions"]),
                json.dumps(guide["official_links"]),
                json.dumps(guide["next_lessons"]),
                VERIFIED_DATE,
                guide["sort_order"],
            ),
        )

    for di in get_daily_insights():
        conn.execute(
            """
            INSERT INTO daily_insights (day_number, title, concept_summary, why_today, quick_takeaway, lesson_slug, is_active, created_at)
            VALUES (?, ?, ?, ?, ?, ?, 1, ?)
            """,
            (
                di["day_number"],
                di["title"],
                di["concept_summary"],
                di["why_today"],
                di["quick_takeaway"],
                di["lesson_slug"],
                now,
            ),
        )

    for lp in get_learning_paths():
        conn.execute(
            """
            INSERT INTO learning_paths (slug, title, description, target_life_stage, lesson_slugs_json, is_published)
            VALUES (?, ?, ?, ?, ?, 1)
            """,
            (
                lp["slug"],
                lp["title"],
                lp["description"],
                lp["target_life_stage"],
                json.dumps(lp["lesson_slugs"]),
            ),
        )
