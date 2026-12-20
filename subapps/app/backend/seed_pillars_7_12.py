"""Verified curriculum content for Pillars 07 through 12 (LIFEWISE INDIA)."""


def get_lessons_7_12():
    return [
        # ---------------- PILLAR 07: EDUCATION AND COLLEGE LIFE ----------------
        {
            "slug": "first-year-college-survival-guide-india",
            "pillar_slug": "education-college-life",
            "title": "First-Year College Survival Guide: Credits, CGPA, Attendance & Hostel Life",
            "subtitle": "Everything Indian schools never told you about how university systems actually work.",
            "format": "deep_learning",
            "difficulty": "Beginner",
            "read_minutes": 8,
            "is_featured": True,
            "tags": ["college", "first year", "CGPA", "credits", "attendance", "hostel", "backlogs"],
            "summary": "A complete beginner's manual for Indian college freshers—how semesters, credits, CGPA, attendance cutoffs, backlogs, and hostel/roommate boundaries work.",
            "explanation": (
                "College in India operates very differently from school—nobody chases you to submit homework, yet missing rules quietly triggers severe consequences:\n\n"
                "• **Semesters & Credits:** Most Indian universities follow a semester system (2 terms/year) where each subject carries **credits** (e.g., a 4-credit core subject affects your GPA twice as much as a 2-credit lab).\n"
                "• **SGPA vs CGPA:** **SGPA** is your grade average for one semester; **CGPA** is your cumulative average across all semesters completed. Many campus placements and higher-study exams have strict CGPA cutoffs (commonly 6.5–7.5+).\n"
                "• **Attendance Rules:** Most universities enforce a strict **75% minimum attendance** rule per subject. Falling below can bar you from sitting the end-semester exam regardless of your marks.\n"
                "• **Backlogs (KT / Arrears):** Failing a subject means you clear it in a supplementary/next exam. Leaving backlogs un-cleared blocks placements and degree completion.\n"
                "• **Hostel & Roommates:** Agree early on lights-out times, headphones, cleaning turns, and never lending ID cards or passwords."
            ),
            "why_it_matters": (
                "First-year students often treat Semester 1 as a vacation and damage their CGPA permanently—raising a low CGPA in Semester 6 is mathematically very hard."
            ),
            "indian_example": (
                "Vikram scored 92% in Class 12, relaxed in Semester 1 of B.Tech in Bhopal, hit 68% attendance in Engineering Maths, and got debarred—turning one casual month into a backlog that affected internship eligibility in Year 3."
            ),
            "key_points": [
                "Track attendance per subject from Week 1—save buffer absences strictly for illness or emergencies.",
                "Never rely purely on textbook marks: join 1–2 active clubs, build 2–3 real projects, and build relationships with seniors and faculty.",
                "Keep original marksheets locked safely; carry DigiLocker/photocopies unless originals are specifically required."
            ],
            "common_mistakes": [
                "Skipping early morning classes assuming medical certificates easily override attendance rules.",
                "Spending money recklessly in Month 1 on peer pressure outings.",
                "Waiting until Year 4 to start an internship, portfolio, or LinkedIn profile."
            ],
            "practical_application": (
                "Download your university's official academic handbook/ordinance PDF in Week 1 and note: (1) minimum attendance %, (2) credit weightage, and (3) backlog rules."
            ),
            "quiz_questions": [
                {
                    "question": "Why does a 4-credit course impact your CGPA more than a 1-credit lab?",
                    "options": [
                        "CGPA is weighted by credits—higher-credit courses carry more weight in the average",
                        "It doesn't; all subjects count equally",
                        "Only labs count toward CGPA"
                    ],
                    "answer_index": 0,
                    "explanation": "Grade points are multiplied by each subject's credits before averaging."
                }
            ],
            "references": [
                {"label": "UGC — University Grants Commission Student Resources", "url": "https://www.ugc.gov.in/"}
            ],
            "related_slugs": ["education-loans-scholarships-degrees", "internships-projects-gate-gov-exams"]
        },
        {
            "slug": "education-loans-scholarships-degrees",
            "pillar_slug": "education-college-life",
            "title": "Degrees vs Diplomas, Scholarships & Education Loans in India",
            "subtitle": "Understanding Vidya Lakshmi, moratorium interest, and avoiding predatory college debt.",
            "format": "practical_guide",
            "difficulty": "Beginner",
            "read_minutes": 6,
            "is_featured": False,
            "tags": ["degree", "diploma", "scholarship", "education loan", "Vidya Lakshmi"],
            "summary": "How to compare degrees vs diplomas honestly, check real government scholarship portals, and understand how Indian bank education loans charge interest.",
            "explanation": (
                "• **Degree vs Diploma:** A **Degree** (B.A., B.Sc., B.Com, B.Tech, MBBS) is awarded by a UGC/AICTE-recognised university (usually 3–4+ years) and is required for most UPSC/GATE/MNC roles. A **Diploma** (1–3 years, e.g., polytechnic) builds hands-on trade/technical readiness faster.\n"
                "• **Scholarships:** Always verify official portals like the **National Scholarship Portal (`scholarships.gov.in`)**, state scholarship portals, and AICTE Pragati/Saksham schemes rather than paying middlemen.\n"
                "• **Education Loans (`vidyalakshmi.co.in`):** Public and private banks offer loans covering tuition and hostel fees. Crucially, the **Moratorium Period** (course duration + 6–12 months) is **NOT interest-free**—simple interest usually accumulates every month while you study unless covered by a central interest-subsidy scheme (like CSIS for eligible EWS families)."
            ),
            "why_it_matters": (
                "Taking a ₹15 lakh loan for a low-placement college can burden your early 20s with ₹20,000+ monthly EMIs right when you start your first job."
            ),
            "indian_example": (
                "Before signing a ₹10 lakh education loan at 10% interest for a 4-year course, Kavya checks realistic starting salaries of recent alumni (not brochure 'highest package' banners) and ensures expected EMI won't exceed 30% of likely starting monthly pay."
            ),
            "key_points": [
                "Verify college recognition on UGC (`ugc.gov.in`) or AICTE (`aicte-india.org`) before paying admission fees.",
                "Paying even just the monthly interest during study years sharply shrinks total loan cost.",
                "Original certificates should never be held illegally by private institutes after fee rules."
            ],
            "common_mistakes": [
                "Confusing 'highest international package' in college ads with median graduate salary.",
                "Thinking no interest accrues during the college study moratorium."
            ],
            "practical_application": (
                "Check `scholarships.gov.in` and `vidyalakshmi.co.in` before taking any high-interest private NBFC study loan."
            ),
            "quiz_questions": [
                {
                    "question": "During the 'moratorium period' of a standard Indian education loan, what happens?",
                    "options": [
                        "No interest is ever calculated",
                        "You don't have to pay full EMIs while studying, though interest generally continues accumulating",
                        "The loan is automatically forgiven"
                    ],
                    "answer_index": 1,
                    "explanation": "A moratorium pauses mandatory EMI repayment during study + grace period, while interest continues accruing unless subsidised under eligible government schemes."
                }
            ],
            "references": [
                {"label": "National Scholarship Portal (NSP)", "url": "https://scholarships.gov.in/"},
                {"label": "Vidya Lakshmi — Official Education Loan Portal", "url": "https://www.vidyalakshmi.co.in/"}
            ],
            "related_slugs": ["first-year-college-survival-guide-india", "internships-projects-gate-gov-exams"]
        },
        {
            "slug": "internships-projects-gate-gov-exams",
            "pillar_slug": "education-college-life",
            "title": "Internships, Projects, Certifications & GATE / Govt Exam Reality",
            "subtitle": "Separating real career proof from 'pay-to-get-certificate' traps.",
            "format": "deep_learning",
            "difficulty": "Intermediate",
            "read_minutes": 6,
            "is_featured": False,
            "tags": ["internships", "portfolio", "GATE", "government exams", "certifications"],
            "summary": "Why paying an agency ₹5,000 for an 'internship certificate' hurts you, what builds a real portfolio, and how to plan sustainably for competitive exams.",
            "explanation": (
                "**1. Real Internships vs Fake Paid 'Training Internships':**\n"
                "In real internships, **you work on real problems and the organisation pays you a stipend** (or at minimum offers genuine mentorship without charging you money). Never pay someone to call you an 'intern' just for a PDF certificate—recruiters spot these immediately.\n\n"
                "**2. Projects & Portfolios Beat Empty Certificates:**\n"
                "Ten identical online course PDFs matter less than **2–3 documented projects** where you solved a real problem, wrote clean code/analysis/design, and can explain every decision you made.\n\n"
                "**3. GATE, UPSC, SSC & Government Exams:**\n"
                "Competition ratios are steep (often <1% selection). Have a clear **time limit (e.g., 1–2 focused attempts)** and maintain a **Plan B skill path** so you don't lose 5 years without work experience."
            ),
            "why_it_matters": (
                "Students lose both money and crucial early-career momentum buying useless certificates or spending unmeasured years in coaching without a backup plan."
            ),
            "indian_example": (
                "Instead of paying ₹4,000 for a generic 4-week 'internship certificate', Sneha built a clean expense-tracker analysis project using real Indian household data, documented it on GitHub, and used it to land a paid ₹15,000/month internship."
            ),
            "key_points": [
                "Use NPTEL / SWAYAM (`swayam.gov.in`) for free high-quality university-level Indian courses.",
                "Always get an official internship offer letter stating duration, role, and stipend before starting.",
                "Never drop out of skill-building completely for multi-year exam prep without a strict timeline review."
            ],
            "common_mistakes": [
                "Paying companies for 'guaranteed internship certificates'.",
                "Putting 15 basic completion certificates on a resume without a single tangible project."
            ],
            "practical_application": (
                "Pick one practical problem in your field this month and build a small public portfolio artifact you can link on your resume."
            ),
            "quiz_questions": [
                {
                    "question": "If a company asks YOU to pay ₹3,500 for an 'internship certificate', what should you usually do?",
                    "options": [
                        "Pay immediately because recruiters love it",
                        "Decline—that is a paid course/scam disguised as an internship",
                        "Take a loan to buy three of them"
                    ],
                    "answer_index": 1,
                    "explanation": "Legitimate internships do not charge candidates fees to work or receive an internship certificate."
                }
            ],
            "references": [
                {"label": "SWAYAM — Free Government of India Online Courses", "url": "https://swayam.gov.in/"},
                {"label": "AICTE Internship Portal", "url": "https://internship.aicte-india.org/"}
            ],
            "related_slugs": ["resumes-linkedin-first-interview", "first-year-college-survival-guide-india"]
        },

        # ---------------- PILLAR 08: CAREER AND PROFESSIONAL LIFE ----------------
        {
            "slug": "how-companies-actually-work-india",
            "pillar_slug": "career-professional-life",
            "title": "How Companies Actually Work: Startups, MNCs & Corporate Hierarchy",
            "subtitle": "Understanding departments, reporting managers, appraisals, and how value turns into salary.",
            "format": "deep_learning",
            "difficulty": "Beginner",
            "read_minutes": 6,
            "is_featured": True,
            "tags": ["corporate", "startups", "MNC", "hierarchy", "career"],
            "summary": "Schools run on fixed syllabi; companies run on revenue, customers, and deadlines. Here is what actually happens inside Indian startups and MNCs.",
            "explanation": (
                "Every private company exists to solve a customer problem sustainably so revenue exceeds costs. Your salary exists because your work either **generates revenue**, **saves cost/time**, or **reduces risk**.\n\n"
                "• **Startups (10–200 people):** Faster decisions, broader roles (you may write code, talk to users, and fix bugs in one week), higher learning speed, less formal structure, and higher job/funding risk.\n"
                "• **MNCs / Large Enterprises (1,000–100,000+ people):** Clear hierarchy (Analyst/Associate → Senior → Manager → Director → VP), specialised roles, structured HR policies, predictable pay cycles, slower promotions.\n"
                "• **Key Teams Inside a Company:** Product/Engineering (builds), Sales/Marketing (brings customers), Operations/Support (delivers), Finance/Legal (tracks money & compliance), and HR/People (hiring, payroll, policies—note HR balances employee welfare with company interests)."
            ),
            "why_it_matters": (
                "Freshers often think hard work alone gets noticed automatically. Inside companies, clear communication, reliability on deadlines, and solving your manager's real team bottlenecks drive growth."
            ),
            "indian_example": (
                "In a 40-person Bengaluru SaaS startup, a fresher works directly with founders and learns 3 tools in 6 months; in a 50,000-person IT services MNC, a fresher undergoes structured 3-month training and specialises in one enterprise module."
            ),
            "key_points": [
                "Always understand who your team's real customer is—internal or external.",
                "HR is responsible for policy compliance and company risk as well as employee support—keep personal sensitive matters discrete.",
                "Document your measurable achievements every quarter for appraisal reviews."
            ],
            "common_mistakes": [
                "Waiting passively for someone to assign every tiny task like a schoolteacher.",
                "Ignoring written email trails when responsibilities or deadlines change."
            ],
            "practical_application": (
                "Write down 3 outcomes (not just hours sat at desk) that your current or target job role produces for a company."
            ),
            "quiz_questions": [
                {
                    "question": "Compared to large MNCs, what typically characterises early-stage startups?",
                    "options": [
                        "Narrow, rigid roles with zero risk",
                        "Broader hands-on responsibility, faster pace, and higher business uncertainty",
                        "Automatic lifetime job guarantee"
                    ],
                    "answer_index": 1,
                    "explanation": "Startups move quickly with fewer layers and broader roles, carrying higher uncertainty than established MNCs."
                }
            ],
            "references": [
                {"label": "National Career Service (NCS) — Ministry of Labour & Employment", "url": "https://www.ncs.gov.in/"}
            ],
            "related_slugs": ["offer-letters-ctc-probation-notice-period", "resumes-linkedin-first-interview"]
        },
        {
            "slug": "resumes-linkedin-first-interview",
            "pillar_slug": "career-professional-life",
            "title": "Resumes, LinkedIn & Cracking Your First Job Interview",
            "subtitle": "How recruiters screen in 15 seconds—and how to answer cleanly without faking experience.",
            "format": "practical_guide",
            "difficulty": "Beginner",
            "read_minutes": 7,
            "is_featured": False,
            "tags": ["resume", "LinkedIn", "interview", "STAR method", "first job"],
            "summary": "A practical guide to 1-page ATS-friendly resumes, honest LinkedIn outreach, and answering interview questions using concrete examples.",
            "explanation": (
                "**1. Your 1-Page Resume Rules (Freshers & Early Career):**\n"
                "• Use a clean, single-column PDF—no fancy graphic bars or photo (unless requested). Standard fonts pass Automated Tracking Systems (ATS).\n"
                "• Put Contact + LinkedIn/Portfolio → Education → Skills → Projects/Internships (use **Action Verb + What You Built + Measurable Result**).\n"
                "• Never put fake skills—interviewers will drill straight into them.\n\n"
                "**2. LinkedIn:** Clear headline (`Final-Year B.Com | Financial Modelling & Excel` rather than `Aspiring Future CEO`), clean headshot, real projects, and polite short connection notes.\n\n"
                "**3. Interviews (Use STAR):** For behavioural questions ('Tell me about a challenge'), answer with **Situation → Task → Action → Result** in under 90 seconds. Always prepare 2 thoughtful questions to ask the interviewer at the end."
            ),
            "why_it_matters": (
                "Strong candidates get rejected daily simply because their 3-page colourful resume is unreadable by ATS software or their interview answers ramble without examples."
            ),
            "indian_example": (
                "Weak bullet: 'Worked on college website.' Strong bullet: 'Built responsive hostel complaint portal using Python & SQLite, reducing paper form delays across 180 students.'"
            ),
            "key_points": [
                "Name your resume file professionally: `Riya_Verma_Resume.pdf`.",
                "Never pay any 'recruiter' or agency money to get an interview or job offer—real employers never charge candidates.",
                "Send a brief polite thank-you / follow-up note if appropriate after interviews."
            ],
            "common_mistakes": [
                "Writing 'Objective: Seeking a challenging role to grow with organisation...'—waste of top space.",
                "Lying about tools or projects on your resume.",
                "Paying 'registration/security fees' for fake MNC job offers."
            ],
            "practical_application": (
                "Review your resume today: cut it to 1 clean page, remove irrelevant hobbies, and rewrite every project bullet with an action verb and concrete outcome."
            ),
            "quiz_questions": [
                {
                    "question": "If an online recruiter asks you to pay ₹2,500 as 'refundable interview security deposit', what is it?",
                    "options": [
                        "Standard Indian MNC practice",
                        "A recruitment scam—legitimate companies do not charge candidates to apply or interview",
                        "Mandatory government tax"
                    ],
                    "answer_index": 1,
                    "explanation": "Reputable employers never ask job applicants for deposits, laptop fees, or registration payments."
                }
            ],
            "references": [
                {"label": "National Career Service — Job Seeker Resources", "url": "https://www.ncs.gov.in/"}
            ],
            "related_slugs": ["offer-letters-ctc-probation-notice-period", "workplace-ethics-negotiation-resignation"]
        },
        {
            "slug": "offer-letters-ctc-probation-notice-period",
            "pillar_slug": "career-professional-life",
            "title": "Offer Letters, CTC vs In-Hand Salary, Probation & Notice Periods",
            "subtitle": "Why a ₹6,00,000 CTC does not put ₹50,000/month into your bank account.",
            "format": "quick_knowledge",
            "difficulty": "Beginner",
            "read_minutes": 5,
            "is_featured": True,
            "tags": ["CTC", "in-hand salary", "offer letter", "EPF", "probation", "notice period"],
            "summary": "Decode Indian salary structures before signing an offer letter: fixed vs variable pay, Employer PF, gratuity, probation, bonds, and notice periods.",
            "explanation": (
                "**CTC (Cost to Company)** is the total annual amount a company budgets on you—NOT your cash take-home pay.\n\n"
                "**What sits inside CTC before your bank credit:**\n"
                "• **Basic Salary + HRA + Special Allowance** (Fixed cash base)\n"
                "• **Employer EPF (12%) & Gratuity:** Long-term retirement benefits deducted/held separately—not monthly cash.\n"
                "• **Variable / Performance Bonus:** Only paid if company & personal targets are met (often 10%–20% of CTC!).\n"
                "• **Professional Tax (₹200/month in several states) & Income Tax (TDS)** + Employee PF (12% of Basic) are deducted from gross pay.\n\n"
                "**Key Contract Terms:**\n"
                "• **Probation Period (typically 3–6 months):** Trial period where notice period is often shorter (e.g., 15–30 days) while performance is evaluated.\n"
                "• **Notice Period (typically 30–90 days):** Mandatory days you must serve after resigning (or pay shortfall if policy requires)."
            ),
            "why_it_matters": (
                "Understanding CTC vs In-Hand stops you from signing a flat rent of ₹25,000 thinking your ₹6 LPA job gives you ₹50,000 cash every month."
            ),
            "indian_example": (
                "On a ₹6,00,000 CTC with ₹60,000 annual variable bonus + Employer PF + Gratuity, fixed gross pay might be ₹43,000/month, and after Employee PF & Professional Tax, actual monthly **in-hand bank credit** is roughly **₹38,500–₹40,000**."
            ),
            "key_points": [
                "Always ask HR for a **month-wise salary breakup** before accepting an offer.",
                "Watch carefully for **90-day notice periods** or harsh **training bond penalties** before signing.",
                "Keep your **UAN (Universal Account Number)** safe so EPF balances transfer smoothly across jobs."
            ],
            "common_mistakes": [
                "Dividing CTC by 12 and planning rent/EMIs on that number.",
                "Signing employment bonds handing over original degree certificates (never surrender original certificates!)."
            ],
            "practical_application": (
                "When you receive any offer letter, highlight four items before signing: (1) Fixed monthly cash vs Variable, (2) Probation length, (3) Notice period days, and (4) Non-compete/bond clauses."
            ),
            "quiz_questions": [
                {
                    "question": "Why is your monthly in-hand salary lower than CTC ÷ 12?",
                    "options": [
                        "Banks keep 20% permanently",
                        "CTC includes Employer PF, gratuity, insurance, and variable bonus—plus Employee PF/tax deductions apply",
                        "HR forgets to add Basic salary"
                    ],
                    "answer_index": 1,
                    "explanation": "CTC includes non-cash employer contributions and variable components, and statutory deductions apply."
                }
            ],
            "references": [
                {"label": "EPFO — Employees' Provident Fund Organisation India", "url": "https://www.epfindia.gov.in/"}
            ],
            "related_slugs": ["workplace-ethics-negotiation-resignation", "income-tax-pan-itr-india"]
        },
        {
            "slug": "workplace-ethics-negotiation-resignation",
            "pillar_slug": "career-professional-life",
            "title": "Salary Negotiation, Layoffs, Workplace Politics & Resigning Gracefully",
            "subtitle": "Protecting your dignity, mental peace, and Full & Final settlement in any job transition.",
            "format": "deep_learning",
            "difficulty": "Intermediate",
            "read_minutes": 7,
            "is_featured": False,
            "tags": ["negotiation", "resignation", "layoffs", "relieving letter", "FnF", "workplace"],
            "summary": "How to negotiate your pay calmly using data, navigate office politics ethically, handle layoffs without panic, and exit cleanly with your relieving letter.",
            "explanation": (
                "**1. Salary Negotiation:** Never quote a number blindly first if avoidable—ask 'What is the budgeted band for this role?' Research industry ranges, highlight specific skills/outcomes, and negotiate fixed base pay politely.\n\n"
                "**2. Navigating Workplace Politics:** Keep promises, avoid office gossip, share credit generously, and keep key project decisions documented in email/tickets.\n\n"
                "**3. Resigning Gracefully:** Always resign in writing by email after a respectful 1-on-1 call with your manager. Serve your notice period professionally, prepare handover notes, and collect your **Relieving Letter, Experience Certificate, Form 16, and Full & Final (FnF) Settlement**.\n\n"
                "**4. Layoffs:** A layoff reflects business cuts, not your personal worth. Ask calmly for severance details, notice pay, relieving date, and unused leave encashment in writing, and verify EPF exit dates."
            ),
            "why_it_matters": (
                "Absconding (disappearing without serving notice) can block your Experience/Relieving Letter and fail background verification at your next Indian employer."
            ),
            "indian_example": (
                "When leaving his first job after 18 months in Gurugram, Rohit gives 60 days' written notice, documents all code/process files, sends a warm farewell email, and obtains his Relieving Letter and Form 16 cleanly—ensuring smooth BGV at his next MNC."
            ),
            "key_points": [
                "Never resign from your current job until the new employer's **written offer letter** is signed and confirmed.",
                "Always save personal copies of payslips, offer letters, and appraisal letters to your personal email/drive (never company-only).",
                "Leave every workplace cleanly—Indian industries are smaller networks than they look."
            ],
            "common_mistakes": [
                "Resigning based only on a verbal WhatsApp or phone promise from a recruiter.",
                "Absconding mid-month without completing handover."
            ],
            "practical_application": (
                "Create a private folder in your personal cloud drive today containing your resume, offer letter, payslips, and Form 16."
            ),
            "quiz_questions": [
                {
                    "question": "When is it safe to submit your resignation at your current job?",
                    "options": [
                        "Right after the first HR phone screen",
                        "Only after receiving and reviewing the written offer letter from the new employer",
                        "After seeing a job post on LinkedIn"
                    ],
                    "answer_index": 1,
                    "explanation": "Verbal assurances can be delayed or withdrawn; always wait for a signed written offer letter."
                }
            ],
            "references": [
                {"label": "Ministry of Labour & Employment — India", "url": "https://labour.gov.in/"}
            ],
            "related_slugs": ["offer-letters-ctc-probation-notice-period", "how-companies-actually-work-india"]
        },

        # ---------------- PILLAR 09: TRAVEL AND INDEPENDENT MOBILITY ----------------
        {
            "slug": "indian-railways-irctc-complete-guide",
            "pillar_slug": "travel-independent-mobility",
            "title": "Indian Railways & IRCTC Guide: Classes, CNF, RAC, WL & Tatkal",
            "subtitle": "Everything first-time independent travellers need to know before boarding an Indian train.",
            "format": "practical_guide",
            "difficulty": "Beginner",
            "read_minutes": 6,
            "is_featured": False,
            "tags": ["IRCTC", "trains", "Tatkal", "RAC", "waiting list", "Indian Railways"],
            "summary": "Never panic at a train station again—understand Sleeper vs 3A vs 2A vs CC, CNF vs RAC vs WL rules, Tatkal timings, and railway helpline 139.",
            "explanation": (
                "**1. Train Travel Classes:**\n"
                "• **GN / UR:** Unreserved general coach (crowded, short trips).\n"
                "• **SL (Sleeper):** Non-AC sleeper berths (budget-friendly).\n"
                "• **3A / 3E (AC 3-Tier / Economy):** Air-conditioned sleeper berths with curtains/linens (3A provides bedding; check 3E rules)—best value for long solo journeys.\n"
                "• **2A (AC 2-Tier):** Spacious, fewer people per bay, curtains.\n"
                "• **CC / EC:** AC Chair Car for daytime intercity trains (Shatabdi / Vande Bharat).\n\n"
                "**2. Ticket Status Codes (Crucial Rule!):**\n"
                "• **CNF (Confirmed):** Full seat/berth assigned.\n"
                "• **RAC (Reservation Against Cancellation):** You CAN board the train and get a shared sitting seat; upgrades to full berth if cancellations occur.\n"
                "• **WL (Waitlisted):** If your online e-ticket stays WL after chart preparation (~4 hours before departure), it **automatically cancels and refunds**—you **cannot** board reserved coaches with an unconfirmed e-ticket!\n\n"
                "**3. Tatkal Booking:** Opens **1 day before train origin date** at **10:00 AM for AC classes** and **11:00 AM for Non-AC (Sleeper)**."
            ),
            "why_it_matters": (
                "Boarding a train with an automatically cancelled e-ticket attracts TTE fines, and knowing chart/Tatkal rules saves emergency travel plans."
            ),
            "indian_example": (
                "If your 3A e-ticket shows `WL 4` and stays `WL` when the chart prepares at 2 PM for a 6 PM train, do NOT board—IRCTC refunds automatically. Look for a current-booking vacant berth or alternative bus/train."
            ),
            "key_points": [
                "Always carry one original photo ID (Aadhaar, PAN, Voter ID, DL, or Passport; DigiLocker Aadhaar/DL works too).",
                "Save **139** (RailMadad helpline) for medical, security, or coach cleanliness help on board.",
                "Lock luggage with a small chain under the lower berth on overnight trains."
            ],
            "common_mistakes": [
                "Boarding reserved coaches with an unconfirmed online WL e-ticket.",
                "Buying Tatkal tickets from shady unauthorised agents at double prices."
            ],
            "practical_application": (
                "Create your personal IRCTC account at `irctc.co.in` and add your Master Passenger List beforehand so Tatkal bookings take 60 seconds."
            ),
            "quiz_questions": [
                {
                    "question": "What happens if an IRCTC online e-ticket remains fully Waitlisted (WL) after the final chart is prepared?",
                    "options": [
                        "You can sleep in any AC berth",
                        "It cancels automatically for a refund and does NOT permit boarding reserved coaches",
                        "You must pay double at the gate"
                    ],
                    "answer_index": 1,
                    "explanation": "Online WL tickets auto-cancel when unconfirmed after charting."
                }
            ],
            "references": [
                {"label": "IRCTC — Official Railway Ticketing Portal", "url": "https://www.irctc.co.in/"},
                {"label": "RailMadad (139) — Indian Railways Assistance", "url": "https://railmadad.indianrailways.gov.in/"}
            ],
            "related_slugs": ["first-time-flight-airport-guide", "solo-travel-female-safety-international-basics"]
        },
        {
            "slug": "first-time-flight-airport-guide",
            "pillar_slug": "travel-independent-mobility",
            "title": "First-Time Flight & Airport Guide: Check-In, Baggage & Security",
            "subtitle": "Walk through an Indian airport confidently from terminal entry to baggage claim.",
            "format": "practical_guide",
            "difficulty": "Beginner",
            "read_minutes": 6,
            "is_featured": False,
            "tags": ["flights", "airport", "boarding pass", "baggage", "DigiYatra"],
            "summary": "A step-by-step walkthrough of what happens at an Indian airport: Web Check-In, Cabin vs Check-in baggage rules, CISF security, and boarding gates.",
            "explanation": (
                "Flying for the first time feels intimidating only until you know the 6 exact stations at any airport:\n\n"
                "1. **Web Check-In (48–24 hrs before flight):** Do this free on your airline's website/app to get your **Boarding Pass** (PDF/QR on phone).\n"
                "2. **Terminal Entry:** Arrive **2 hours early for domestic** (3 hours for international). Show your Boarding Pass/Ticket + Original Govt Photo ID (Aadhaar/Passport/DL) to CISF at the main door.\n"
                "3. **Baggage Rules & Drop:**\n"
                "   • **Cabin Bag (carried inside plane, usually 7 kg):** Keep laptops, **power banks**, spare batteries, valuables, and small medicines here (**power banks are strictly banned in check-in luggage!**).\n"
                "   • **Check-In Bag (dropped at counter, usually 15 kg domestic):** Keep liquids >100 ml, sharp nail cutters/scissors here.\n"
                "4. **Security Check:** Empty pockets, place phone, laptop, tablet, and power bank in separate grey trays, walk through metal detector.\n"
                "5. **Boarding Gate:** Follow signs to your Gate number (check overhead screens—gates sometimes change!), board when your row/zone is called.\n"
                "6. **Arrival:** Follow 'Baggage Claim' signs to the belt number matching your flight."
            ),
            "why_it_matters": (
                "Keeping a power bank in check-in luggage delays baggage clearance, and missing Web Check-In or strict gate closing times (often 25 min prior) can make you miss your flight."
            ),
            "indian_example": (
                "When flying Bengaluru → Delhi, Kabir completes Web Check-In the evening before, packs his laptop and power bank in his 6 kg backpack, drops his 14 kg suitcase at the airline counter in 5 minutes, and waits calmly at Gate 14."
            ),
            "key_points": [
                "Power banks and lithium batteries ALWAYS go inside Cabin hand luggage—never Check-In bags.",
                "For domestic flights, liquid bottles inside Cabin bags generally face 100 ml container limits at many airports—pack toiletries in Check-In luggage.",
                "Never buy overpriced airport taxis—check official prepaid taxi counters or metro/app pickup zones."
            ],
            "common_mistakes": [
                "Putting a power bank inside check-in suitcase.",
                "Arriving 45 minutes before departure when bag-drop counters already close 60 minutes prior.",
                "Using random Wi-Fi without caution or leaving bags unattended."
            ],
            "practical_application": (
                "Save this 6-step airport checklist before your next trip and weigh both bags at home to avoid ₹500–₹600/kg excess baggage fees."
            ),
            "quiz_questions": [
                {
                    "question": "Where must you carry a power bank when flying?",
                    "options": [
                        "Inside your checked-in suitcase",
                        "Inside your Cabin (hand) luggage carried with you into the plane",
                        "Inside a sealed bottle"
                    ],
                    "answer_index": 1,
                    "explanation": "Due to lithium battery fire safety regulations, power banks are strictly permitted only in cabin hand baggage."
                }
            ],
            "references": [
                {"label": "BCAS — Bureau of Civil Aviation Security India (Prohibited Items)", "url": "https://bcasindia.gov.in/"}
            ],
            "related_slugs": ["indian-railways-irctc-complete-guide", "solo-travel-female-safety-international-basics"]
        },
        {
            "slug": "solo-travel-female-safety-international-basics",
            "pillar_slug": "travel-independent-mobility",
            "title": "Solo Travel, Safety Awareness & International Travel Fundamentals",
            "subtitle": "How to plan safe stays, handle immigration/customs abroad, and dodge common tourist scams.",
            "format": "deep_learning",
            "difficulty": "Intermediate",
            "read_minutes": 7,
            "is_featured": False,
            "tags": ["solo travel", "safety", "visa", "immigration", "customs", "scams"],
            "summary": "Practical checklists for safe solo journeys in India (including female safety precautions), plus Passport validity, Visas, Forex, and Immigration basics for going abroad.",
            "explanation": (
                "**1. Solo & Female Travel Safety Basics:**\n"
                "• Book stays with verified recent reviews (check lighting, locks, female-only dorms if in hostels) and plan arrivals during daylight whenever possible.\n"
                "• Share live location + hotel name + cab number with one trusted family member/friend.\n"
                "• Verify Google Maps routes independently and never share your room number aloud at hotel receptions.\n\n"
                "**2. International Travel Essentials:**\n"
                "• **6-Month Passport Rule:** Most countries deny boarding if your Indian Passport expires within **6 months** of your travel date.\n"
                "• **Visa & Travel Insurance:** Always check official embassy/VFS rules for visa-free, e-Visa, or sticker visa requirements—and never travel abroad without **medical travel insurance**.\n"
                "• **Forex & Customs:** Carry a **Forex card** + small local cash rather than exchanging all money at expensive airport kiosks. Declare restricted items honestly at Customs."
            ),
            "why_it_matters": (
                "One unverified stay or an expired-within-6-months passport can derail an entire trip or leave you stranded at an airport."
            ),
            "indian_example": (
                "Before her solo trip to Rishikesh and later an international conference in Singapore, Meera verifies her passport has 14 months validity, buys a ₹700 travel medical policy, saves offline Google Maps, and emails PDF scans of passport/visa to herself."
            ),
            "key_points": [
                "Keep cloud + offline copies of Passport, Visa, Insurance, and Emergency Contacts.",
                "Watch for classic travel scams: broken taxi meters, 'hotel is closed/burned' rickshaw detours, and unofficial currency changers.",
                "Trust subtle gut discomfort—leave uncomfortable places early without worrying about sounding polite."
            ],
            "common_mistakes": [
                "Booking international flights before checking visa processing timelines or the 6-month passport validity rule.",
                "Skipping international health/travel insurance to save ₹800."
            ],
            "practical_application": (
                "Check your passport expiry date today and save emergency contacts (`112`, local police, Indian Embassy helpline when abroad) in your wallet."
            ),
            "quiz_questions": [
                {
                    "question": "Why do many airlines deny boarding even if your Indian passport hasn't technically expired yet?",
                    "options": [
                        "Because most destinations require at least 6 months of remaining passport validity beyond travel dates",
                        "Because passports expire every 2 years",
                        "Only blue pens are allowed"
                    ],
                    "answer_index": 0,
                    "explanation": "The 6-month validity rule is enforced strictly by immigration authorities worldwide."
                }
            ],
            "references": [
                {"label": "Ministry of External Affairs — Travel Advisory & Passport Rules", "url": "https://www.mea.gov.in/"}
            ],
            "related_slugs": ["passport-and-driving-licence-india", "first-time-flight-airport-guide"]
        },

        # ---------------- PILLAR 10: RELATIONSHIPS AND PARTNERSHIPS ----------------
        {
            "slug": "healthy-relationships-consent-red-flags",
            "pillar_slug": "relationships-and-partnerships",
            "title": "Healthy Relationships: Consent, Respect, Green Flags & Red Flags",
            "subtitle": "Separating Bollywood drama from genuine respect, emotional safety, and personal boundaries.",
            "format": "deep_learning",
            "difficulty": "Beginner",
            "read_minutes": 6,
            "is_featured": False,
            "tags": ["relationships", "consent", "red flags", "green flags", "toxic", "friendship"],
            "summary": "Indian cinema often romanticises jealousy, stalking, and control as 'true love'. Learn what real respect, enthusiastic consent, green flags, and toxic patterns look like.",
            "explanation": (
                "Whether in friendship or romance, healthy connection rests on **mutual respect, safety, honesty, and choice**—never control or fear.\n\n"
                "**Consent:** Must be clear, voluntary, informed, ongoing, and reversible. Silence, fear, pressure, or past consent is NOT consent. 'No' is a complete sentence.\n\n"
                "**Green Flags:** Listens when you express discomfort, respects your friends/family/career, keeps promises, apologises sincerely without shifting blame, celebrates your independence.\n\n"
                "**Red Flags (Watch Early):** Checking your phone/passwords secretly, isolating you from friends/family, constant guilt-tripping ('If you loved me you would...'), explosive anger followed by dramatic apologies, mocking your boundaries, or financial control."
            ),
            "why_it_matters": (
                "Mistaking jealousy or possessiveness for care traps many young people in years of emotional exhaustion and toxic cycles."
            ),
            "indian_example": (
                "When Aman's partner insists on having his Instagram password 'to prove loyalty' and gets angry whenever he talks to female colleagues at work, that isn't devotion—it is a boundary-crossing red flag of insecurity and control."
            ),
            "key_points": [
                "Love never requires you to shrink your dignity, safety, or friendships.",
                "Watch how someone handles **disappointment and 'No'**—that reveals character far better than grand gifts.",
                "In healthy relationships, arguments tackle the problem ('Us vs the issue'), not attack each other's character."
            ],
            "common_mistakes": [
                "Thinking you can 'fix' controlling or abusive behaviour with more patience.",
                "Confusing intense drama/jealousy with deep love."
            ],
            "practical_application": (
                "Reflect quietly on your closest friendships or relationship: do you feel calmer, freer, and respected around them—or constantly anxious and walking on eggshells?"
            ),
            "quiz_questions": [
                {
                    "question": "Which behaviour is a clear relationship RED flag rather than care?",
                    "options": [
                        "Asking how your interview went",
                        "Pressuring you to stop talking to your close friends and demanding your device passwords",
                        "Disagreeing respectfully during a calm conversation"
                    ],
                    "answer_index": 1,
                    "explanation": "Isolation and surveillance are classic controlling red flags, not affection."
                }
            ],
            "references": [
                {"label": "NCW — National Commission for Women (Safety & Rights)", "url": "https://www.ncw.gov.in/"}
            ],
            "related_slugs": ["marriage-finances-family-boundaries", "personal-boundaries-and-digital-identity"]
        },
        {
            "slug": "marriage-finances-family-boundaries",
            "pillar_slug": "relationships-and-partnerships",
            "title": "Marriage, Compatibility, Shared Finances & Family Expectations",
            "subtitle": "Essential honest conversations before committing—whether arranged or love marriage.",
            "format": "deep_learning",
            "difficulty": "Intermediate",
            "read_minutes": 7,
            "is_featured": False,
            "tags": ["marriage", "arranged marriage", "love marriage", "financial compatibility", "family"],
            "summary": "In India, marriage blends two lives and often two extended families. Here are the non-negotiable practical conversations to have BEFORE saying yes.",
            "explanation": (
                "Whether you choose a partner yourself or meet through family (arranged), compatibility is not about liking the same movies—it is about how you align on **values, money, living arrangements, and family boundaries**.\n\n"
                "**5 Honest Conversations Before Marriage:**\n"
                "1. **Money & Debt:** Current income, existing education/personal loans, spending vs saving habits, financial support to parents, and joint vs individual accounts.\n"
                "2. **Career & Chores:** How will career moves, relocation, and household chores actually be shared (not assumed)?\n"
                "3. **Living & Family Boundaries:** Living independently vs joint family, handling disagreements between spouse and parents respectfully.\n"
                "4. **Children & Values:** Whether/when to have children, parenting roles, religious/cultural expectations.\n"
                "5. **Conflict Style & Health:** How you each argue, apologise, and handle stressful periods.\n\n"
                "*Legal reminder:* Dowry is illegal in India under the Dowry Prohibition Act, 1961—and marriage registration provides crucial legal protection for both spouses."
            ),
            "why_it_matters": (
                "Silent assumptions before marriage ('We'll figure it out later') cause the majority of preventable marital stress in India."
            ),
            "indian_example": (
                "Before getting engaged, Neha and Siddharth openly share their real CIBIL/loan status, discuss supporting Siddharth's retired parents with ₹12,000/month, and agree on how domestic chores and joint savings will split cleanly."
            ),
            "key_points": [
                "Never rush into lifelong marriage after two short formal meetings under family pressure.",
                "Financial transparency before marriage prevents deep betrayal later.",
                "Always register your marriage officially with your local Marriage Registrar / SDM."
            ],
            "common_mistakes": [
                "Hiding loans, health conditions, or core dealbreakers until after the wedding.",
                "Spending 5 years of savings or taking debt for a 2-day wedding show."
            ],
            "practical_application": (
                "Write down your 5 non-negotiable partnership values (respect, financial honesty, career equality, etc.) before making any long-term commitment."
            ),
            "quiz_questions": [
                {
                    "question": "Why is discussing existing loans, saving habits, and parent-support expectations critical BEFORE marriage?",
                    "options": [
                        "It isn't; money ruins romance",
                        "Transparent financial alignment prevents hidden shocks and resentment later",
                        "Only banks need to know"
                    ],
                    "answer_index": 1,
                    "explanation": "Clear alignment on money, obligations, and lifestyle prevents recurring conflict after marriage."
                }
            ],
            "references": [
                {"label": "India Code — Dowry Prohibition & Marriage Registration Acts", "url": "https://www.indiacode.nic.in/"}
            ],
            "related_slugs": ["healthy-relationships-consent-red-flags", "renting-flat-pg-agreements-india"]
        },

        # ---------------- PILLAR 11: DAILY LIFE AND INDEPENDENT LIVING ----------------
        {
            "slug": "renting-flat-pg-agreements-india",
            "pillar_slug": "daily-life-independent-living",
            "title": "Renting Your First Flat or PG: Agreements, Deposits & Tenant Rights",
            "subtitle": "How to inspect a room, read an 11-month rent agreement, and get your security deposit back.",
            "format": "practical_guide",
            "difficulty": "Beginner",
            "read_minutes": 7,
            "is_featured": True,
            "tags": ["renting", "flat", "PG", "rental agreement", "security deposit", "landlord"],
            "summary": "Moving out for college or work? Protect yourself from fake broker listings, hidden maintenance charges, and unfair security deposit deductions.",
            "explanation": (
                "**1. Before Paying Any 'Visit' or 'Token' Money:**\n"
                "• **NEVER pay money just to see a flat or get a 'gate pass'!** That is one of India's biggest rental scams.\n"
                "• Physically visit the flat, verify the landlord's ownership (utility bill / society maintenance receipt), check mobile network, water pressure, dampness/leaks, locks, and geyser/AC function.\n\n"
                "**2. The 11-Month Rental Agreement:**\n"
                "Most Indian cities use an **11-month Leave & Licence / Rent Agreement** (to simplify registration rules; leases of 12+ months generally require mandatory registration under the Registration Act). Ensure it clearly states:\n"
                "• Exact monthly rent, maintenance charges, and due date.\n"
                "• Security deposit amount (varies by city: typically 1–3 months in Delhi/Pune/Hyderabad, often 4–6+ months in Bengaluru/Mumbai—negotiate!).\n"
                "• Notice period (usually 1–2 months) and **lock-in period**.\n"
                "• Exact rules on painting/cleaning deductions when leaving.\n\n"
                "**3. Move-In Video Rule:** Take a timestamped video/photos of every wall, scratch, tap, and appliance on Day 1 and email/WhatsApp it to the landlord."
            ),
            "why_it_matters": (
                "Without written agreements and Day-1 photos, tenants regularly lose ₹20,000–₹80,000 of their security deposit on vague excuses when moving out."
            ),
            "indian_example": (
                "On Day 1 in his Pune 1BHK, Karthik records a 2-minute walkthrough video showing two pre-existing wall cracks and a noisy bathroom exhaust fan, and sends it to the landlord on WhatsApp. Two years later, the landlord cannot blame him for those cracks."
            ),
            "key_points": [
                "Pay rent and deposit via **UPI / bank transfer**—never untraceable cash without signed receipts.",
                "If your annual rent exceeds ₹1,00,000 and you claim HRA tax exemption, keep rent receipts + landlord's PAN (mandatory above ₹1 lakh/year under tax rules).",
                "Complete police tenant verification if required in your city."
            ],
            "common_mistakes": [
                "Paying ₹2,000 'visiting card / gate pass fee' online before seeing a flat.",
                "Paying a huge deposit without reading the lock-in period clause."
            ],
            "practical_application": (
                "Before signing your next flat/PG agreement, check these 5 lines: Deposit amount, Lock-in period, Notice period, Brokerage/Maintenance, and Painting deduction clause."
            ),
            "quiz_questions": [
                {
                    "question": "If a broker on a listing site asks you to UPI ₹1,500 for a 'society gate pass' before showing you a flat, what should you do?",
                    "options": [
                        "Pay it quickly so others don't take the flat",
                        "Refuse immediately—that is a classic Indian rental scam",
                        "Pay half now"
                    ],
                    "answer_index": 1,
                    "explanation": "Legitimate landlords and brokers never charge 'gate pass' or 'visit' fees to inspect a rental flat."
                }
            ],
            "references": [
                {"label": "Ministry of Housing & Urban Affairs — Model Tenancy Act Overview", "url": "https://mohua.gov.in/"}
            ],
            "related_slugs": ["managing-utilities-groceries-cooking", "moving-to-new-city-guide"]
        },
        {
            "slug": "managing-utilities-groceries-cooking",
            "pillar_slug": "daily-life-independent-living",
            "title": "Bills, Groceries, Cooking Basics & Food Safety at Home",
            "subtitle": "Running an independent room or flat smoothly without living on expensive delivery food.",
            "format": "quick_knowledge",
            "difficulty": "Beginner",
            "read_minutes": 5,
            "is_featured": False,
            "tags": ["cooking", "groceries", "electricity bill", "food safety", "budgeting"],
            "summary": "Save ₹5,000–₹10,000/month and stay healthier by mastering basic Indian kitchen staples, food storage safety, and utility bill management.",
            "explanation": (
                "**1. Utilities & Bills:** Set calendar reminders or BBPS auto-pay for **Electricity, Water, Broadband/Wi-Fi, and LPG Cylinder** (`myLPG.in` / official gas apps). Verify sub-meter readings if living in a PG/shared flat.\n\n"
                "**2. Smart Grocery Shopping:** Buy dry staples (atta, rice, dal, spices, cooking oil) once a month, and fresh vegetables/milk twice a week so food doesn't rot.\n\n"
                "**3. 4 Essential Skills Every Adult Should Learn:**\n"
                "• Making simple dal/khichdi in a pressure cooker.\n"
                "• Cooking eggs/paneer bhurji or stir-fried vegetables.\n"
                "• Boiling safe drinking water / checking RO filter schedules.\n"
                "• **Food Safety:** Refrigerate cooked food within 2 hours; reheat thoroughly; keep raw meat/eggs separate from ready-to-eat items; wash fruits/veg thoroughly."
            ),
            "why_it_matters": (
                "Ordering ₹250 meals twice daily costs ₹15,000/month and ruins gut health, while basic cooking costs ₹4,000–₹6,000/month and keeps you energetic."
            ),
            "indian_example": (
                "Two flatmates in Bengaluru split groceries (₹3,500 each/month), cook simple khichdi/dal-rice/omelettes on weekdays, and order out just twice a week—saving over ₹7,000 monthly."
            ),
            "key_points": [
                "Always turn off the LPG regulator knob before going to sleep or leaving town.",
                "Check FSSAI license & expiry dates on packaged groceries.",
                "Clean kitchen wet waste daily to avoid cockroaches and ants."
            ],
            "common_mistakes": [
                "Leaving cooked rice/dal outside in Indian summer overnight—bacteria multiply rapidly.",
                "Never cleaning AC filters or water purifier cartridges."
            ],
            "practical_application": (
                "Learn to cook 3 reliable 20-minute meals this month: (1) Dal-rice/khichdi, (2) Paneer/egg scramble + roti, and (3) Vegetable poha/upma."
            ),
            "quiz_questions": [
                {
                    "question": "In warm Indian weather, what is the safest rule for leftover cooked rice or dal?",
                    "options": [
                        "Leave it covered on the kitchen slab until the next afternoon",
                        "Cool briefly and refrigerate within ~2 hours, then reheat thoroughly before eating",
                        "Just smell it before serving"
                    ],
                    "answer_index": 1,
                    "explanation": "Room-temperature cooked food in warm climates rapidly grows bacteria like Bacillus cereus even if it smells normal."
                }
            ],
            "references": [
                {"label": "FSSAI — Eat Right India Food Safety Tips", "url": "https://eatrightindia.gov.in/"}
            ],
            "related_slugs": ["renting-flat-pg-agreements-india", "appliances-maintenance-document-organisation"]
        },
        {
            "slug": "appliances-maintenance-document-organisation",
            "pillar_slug": "daily-life-independent-living",
            "title": "Home Maintenance, Appliances & Life Document Organisation",
            "subtitle": "Where to turn off mains water/electricity in emergencies—and never losing vital certificates again.",
            "format": "practical_guide",
            "difficulty": "Beginner",
            "read_minutes": 5,
            "is_featured": False,
            "tags": ["home maintenance", "documents", "appliances", "MCB", "safety"],
            "summary": "Know your home's MCB box, water shutoff valve, safe appliance care, and build a two-layer (physical + digital) life document system.",
            "explanation": (
                "**1. Know Your Home's Emergency Switches:** On Day 1 in any house/flat, locate: (a) **MCB Distribution Box** (so you can trip power off if an appliance sparks), (b) **Main Water Valve**, and (c) **LPG Gas Regulator**.\n\n"
                "**2. Basic Appliance Awareness:** Never run heavy heaters/geysers on cheap thin extension cords (fire hazard). Clean washing machine lint filters and AC mesh filters regularly to cut electricity bills.\n\n"
                "**3. Your Life Document System (Zero Panic Forever):**\n"
                "• **Physical Waterproof Folder:** Birth certificate, Class 10/12 marksheets, Degree/Provisional certificates, Passport, PAN, Property/Rent agreements.\n"
                "• **Digital Verified Vault:** DigiLocker (`digilocker.gov.in`) + an encrypted/2FA-protected personal cloud folder with clean PDF scans."
            ),
            "why_it_matters": (
                "When a water pipe bursts at midnight or an employer asks for your Class 10 marksheet by 11 AM tomorrow, organisation turns panic into a 2-minute task."
            ),
            "indian_example": (
                "When Priya's bathroom tap handle snapped at 10 PM, knowing where the concealed stop-cock valve was saved her flat from flooding while waiting for the plumber next morning."
            ),
            "key_points": [
                "Never connect an electric iron, microwave, or room heater into a light-duty 6A extension strip.",
                "Never share physical original marksheets unless legally required for verification—keep scans ready.",
                "Write down emergency numbers (Landlord, Local Electrician, Plumber, Society Security) on paper on your fridge."
            ],
            "common_mistakes": [
                "Storing all documents only on one phone without cloud backup—one stolen phone loses everything.",
                "Ignoring burning plastic smells near plug sockets."
            ],
            "practical_application": (
                "Spend 20 minutes this weekend scanning your top 6 life documents (Aadhaar, PAN, Class 10/12, Passport, Degree/College ID) into clear PDFs."
            ),
            "quiz_questions": [
                {
                    "question": "What should you NEVER plug high-power appliances (like a room heater or electric iron) into?",
                    "options": [
                        "A proper 16A heavy-duty wall power socket",
                        "A cheap, thin 6A multi-plug extension board",
                        "An MCB-protected circuit"
                    ],
                    "answer_index": 1,
                    "explanation": "Thin 6A extension cords overheat and melt under 1500W–2000W heating loads, creating electrical fire risk."
                }
            ],
            "references": [
                {"label": "DigiLocker — Official Document Storage", "url": "https://www.digilocker.gov.in/"}
            ],
            "related_slugs": ["renting-flat-pg-agreements-india", "passwords-2fa-and-phishing-scams"]
        },

        # ---------------- PILLAR 12: TECHNOLOGY AND DIGITAL INTELLIGENCE ----------------
        {
            "slug": "passwords-2fa-and-phishing-scams",
            "pillar_slug": "technology-digital-intelligence",
            "title": "Passwords, 2FA & Spotting Phishing, APK & OTP Scams in India",
            "subtitle": "Practical cybersecurity habits that stop 99% of account takeovers and digital arrest frauds.",
            "format": "practical_guide",
            "difficulty": "Beginner",
            "read_minutes": 6,
            "is_featured": True,
            "tags": ["cybersecurity", "passwords", "2FA", "phishing", "digital arrest", "scams"],
            "summary": "From fake WhatsApp `.apk` wedding invites to 'digital arrest' video calls, learn exactly how Indian cyber scams work and how to lock down your digital life.",
            "explanation": (
                "**1. Passwords & 2FA (Two-Factor Authentication):**\n"
                "• Never reuse the same password on your email, bank, and random websites. Use a trusted password manager (like Bitwarden or Apple/Google Passwords) to generate unique 14+ character passwords.\n"
                "• Turn on **2FA** (ideally an Authenticator App rather than SMS alone) on your primary **Email** first—because whoever controls your email can reset everything else!\n\n"
                "**2. Modern Indian Scams to Recognise Instantly:**\n"
                "• **Malicious WhatsApp `.apk` Files:** Never install `.apk` files sent on WhatsApp labelled 'Wedding Invite.apk', 'Challan.apk', or 'Bank KYC.apk'—they steal SMS OTPs!\n"
                "• **'Digital Arrest' Scam:** Fraudsters call claiming to be Police/CBI/Customs/TRAI saying your parcel/Aadhaar has drugs and hold you on Skype/WhatsApp video demanding money. **Truth:** Indian police NEVER conduct 'digital arrests' or demand money transfers over video calls! Hang up immediately.\n"
                "• **Screen-Sharing Apps:** Never install AnyDesk / TeamViewer / QuickSupport when asked by 'customer care'."
            ),
            "why_it_matters": (
                "One carelessly clicked `.apk` file or reused password can empty bank accounts and lock you out of your entire digital identity."
            ),
            "indian_example": (
                "When a caller pretending to be 'FedEx Customs + Mumbai Cyber Police' told Ramesh he was under 'digital arrest' and must transfer ₹1,50,000 for verification, remembering that real Indian authorities NEVER ask for bail/verification transfers over video call saved his life savings."
            ),
            "key_points": [
                "Protect your primary **Email account** with your strongest unique password + 2FA.",
                "If scammed financially, call **1930** and report on `cybercrime.gov.in` immediately.",
                "Lock your Aadhaar biometrics temporarily via `myaadhaar.uidai.gov.in` when not actively doing e-KYC."
            ],
            "common_mistakes": [
                "Using `name@123` or your mobile number as your password everywhere.",
                "Installing `.apk` files from WhatsApp forwards or Telegram groups."
            ],
            "practical_application": (
                "Check your primary email account today: enable 2-Step Verification and review active logged-in devices."
            ),
            "quiz_questions": [
                {
                    "question": "If someone on a video call wearing a police uniform claims you are under 'Digital Arrest' and must transfer money for verification, what should you do?",
                    "options": [
                        "Pay quietly to avoid trouble",
                        "Disconnect immediately—Indian law has no concept of 'digital arrest' over video call; it is 100% a scam",
                        "Share your Aadhaar and bank statement"
                    ],
                    "answer_index": 1,
                    "explanation": "Law enforcement agencies in India do not detain citizens over video calls or ask for money transfers for 'verification'."
                }
            ],
            "references": [
                {"label": "National Cyber Crime Portal (1930)", "url": "https://cybercrime.gov.in/"},
                {"label": "CERT-In — Cyber Swachhta Kendra", "url": "https://www.csk.gov.in/"}
            ],
            "related_slugs": ["upi-neft-rtgs-imps-explained", "ai-literacy-cloud-digital-footprint"]
        },
        {
            "slug": "ai-literacy-cloud-digital-footprint",
            "pillar_slug": "technology-digital-intelligence",
            "title": "Cloud Storage, AI Literacy & Managing Your Digital Footprint",
            "subtitle": "Using modern tools and Artificial Intelligence smartly without getting fooled or dependent.",
            "format": "quick_knowledge",
            "difficulty": "Beginner",
            "read_minutes": 5,
            "is_featured": False,
            "tags": ["AI literacy", "cloud storage", "digital footprint", "privacy", "tech"],
            "summary": "Understand how cloud backups work, what AI tools are actually good (and bad) at, and how to use tech as a multiplier instead of a crutch.",
            "explanation": (
                "• **Cloud Storage:** Saving files only on your phone/laptop means one drop or theft destroys everything. Back up crucial documents/photos cleanly to cloud storage, keep 2FA active, and don't store sensitive plain-text passwords in unencrypted notes.\n"
                "• **AI Literacy (Using AI Wisely):** AI assistants are great for brainstorming, explaining unfamiliar terms from zero, summarising long notes, and drafting outlines. However, AI models **can hallucinate (invent plausible-sounding fake laws, numbers, or links)**! Always verify high-stakes facts (medical, tax, legal, official procedures) against primary `.gov.in` or institutional sources.\n"
                "• **Never Upload Private Secrets to Public AI:** Avoid pasting your Aadhaar number, PAN, bank account details, or confidential employer code into random free AI apps."
            ),
            "why_it_matters": (
                "People who use AI blindly get burned by fabricated facts or leaked confidential data; people who verify AI output gain massive learning speed."
            ),
            "indian_example": (
                "A student uses an AI tool to explain how GST input tax credit works in simple English—then verifies the exact current turnover threshold directly on `gst.gov.in` rather than blindly copying numbers into an assignment."
            ),
            "key_points": [
                "Use AI as a tutor and drafting partner—never as an unverified authority on law, tax, or health.",
                "Never share personal IDs, OTPs, or confidential company documents inside public chatbots.",
                "Keep device operating systems updated to patch security vulnerabilities."
            ],
            "common_mistakes": [
                "Copy-pasting AI answers blindly without understanding or verifying them.",
                "Uploading confidential employer files or personal Aadhaar scans into random third-party apps."
            ],
            "practical_application": (
                "Back up your important phone photos and academic PDFs to one 2FA-protected cloud drive today, and check app permissions on your phone."
            ),
            "quiz_questions": [
                {
                    "question": "Why should you always double-check legal, tax, or medical numbers generated by any AI tool?",
                    "options": [
                        "AI can confidently generate outdated or invented details ('hallucinations')",
                        "AI only works on Tuesdays",
                        "Because websites cannot show numbers"
                    ],
                    "answer_index": 0,
                    "explanation": "Language models predict probable text and can fabricate citations, rules, or outdated thresholds."
                }
            ],
            "references": [
                {"label": "MeitY — Responsible AI & Digital India", "url": "https://www.meity.gov.in/"}
            ],
            "related_slugs": ["passwords-2fa-and-phishing-scams", "personal-boundaries-and-digital-identity"]
        },
        {
            "slug": "social-media-attention-reputation",
            "pillar_slug": "technology-digital-intelligence",
            "title": "Social Media Algorithms, Attention Economy & Online Reputation",
            "subtitle": "Understanding why apps hook your brain—and taking back focus without quitting technology.",
            "format": "quick_knowledge",
            "difficulty": "Beginner",
            "read_minutes": 4,
            "is_featured": False,
            "tags": ["social media", "attention", "algorithms", "reputation", "focus"],
            "summary": "Social platforms make money when your eyes stay glued to rage or envy. Learn how feeds are engineered and how to protect both your attention and reputation.",
            "explanation": (
                "If a social app is free, **your attention is the product sold to advertisers**. Algorithms test what triggers strong emotions—outrage, fear, insecurity, FOMO—because emotional agitation keeps you scrolling longer.\n\n"
                "**Practical Digital Hygiene:**\n"
                "• Turn off all non-human notifications (keep calls/messages from real people; mute likes, reels, and shopping promos).\n"
                "• Curate your feed deliberately—unfollow accounts that leave you feeling inadequate or angry.\n"
                "• Remember employers and colleges increasingly review public profiles—keep private thoughts off public comment wars."
            ),
            "why_it_matters": (
                "Reclaiming just 60 minutes a day from algorithmic scrolling gives you 365 hours a year—enough to learn a real skill or build deep relationships."
            ),
            "indian_example": (
                "Instead of keeping Instagram/YouTube notifications buzzing during exam prep, Tanya disables non-message app notifications and moves short-video apps off her home screen into a folder—cutting screen time from 4.5 hours to 1 hour effortlessly."
            ),
            "key_points": [
                "Design your phone screen intentionally: put useful tools (Notes, Calendar, Reading) on Page 1 and endless feeds off Page 1.",
                "Never argue with trolls or post angry comments under your real identity."
            ],
            "common_mistakes": [
                "Leaving your phone right beside your pillow at night.",
                "Confusing consuming 30-second productivity reels with actually doing real work."
            ],
            "practical_application": (
                "Open your phone Settings → Screen Time / Digital Wellbeing right now, inspect your top 3 time-consuming apps, and turn off promo/badge notifications on them."
            ),
            "quiz_questions": [
                {
                    "question": "Why do short-video and social media algorithms heavily amplify outrage and comparison?",
                    "options": [
                        "They want to improve your sleep",
                        "Strong emotional triggers keep users scrolling longer, increasing ad impressions",
                        "Government rules require it"
                    ],
                    "answer_index": 1,
                    "explanation": "Engagement-maximising algorithms prioritise content that triggers strong reactions to maximise watch time."
                }
            ],
            "references": [],
            "related_slugs": ["habits-dopamine-without-myths", "ai-literacy-cloud-digital-footprint"]
        },
    ]
