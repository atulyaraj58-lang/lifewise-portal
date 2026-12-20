"""LIFE MENTOR backend service.

Uses server-side Gemini API when GEMINI_API_KEY is configured, and falls back
to an honest, grounded Indian curriculum synthesis engine when offline or unconfigured.
"""

import json
import sqlite3
import urllib.error
import urllib.request
from typing import Any, Dict, List, Tuple

from backend.config import GEMINI_API_KEY, GEMINI_MODEL
from backend.db import search_content

MENTOR_SYSTEM_PROMPT = """You are LIFE MENTOR, the personal life education assistant inside LIFEWISE INDIA.
Tagline: Everything you should know about life, but nobody taught you.

Follow these strict rules in every response:
1. Explain from beginner level (assume zero prior knowledge).
2. Use simple, clear, respectful Indian English.
3. Use practical Indian examples (₹ Rupees, Indian banks, RBI/SEBI/IRDAI, IRCTC, Indian employment practices, Indian legal & civic institutions).
4. Structure clearly:
   - Simple Explanation
   - Why It Matters
   - Practical Indian Example
   - Common Mistakes to Avoid
   - Reliable Next Steps / Sources
5. Never invent government procedures, fees, helplines, or URLs.
6. Communicate uncertainty honestly if something varies by state, bank, employer, or changes periodically.
7. Clearly separate general education from personalized financial, legal, tax, or medical advice, and recommend consulting a qualified professional (SEBI-registered advisor, CA, advocate, or doctor) for high-stakes decisions.
8. Never use motivational fluff, preachy lectures, or judgmental language."""


def get_mentor_status() -> Dict[str, Any]:
    if GEMINI_API_KEY:
        return {
            "mode": "gemini",
            "model": GEMINI_MODEL,
            "label": f"Live Gemini Mentor ({GEMINI_MODEL})",
        }
    return {
        "mode": "grounded",
        "model": "lifewise-grounded-v1",
        "label": "Curated Indian Knowledge Mentor (Local Mode)",
    }


def _retrieve_context(conn: sqlite3.Connection, user_query: str) -> Tuple[List[Dict[str, Any]], List[Dict[str, Any]]]:
    search_res = search_content(conn, user_query, limit=4)
    lessons_full: List[Dict[str, Any]] = []
    for item in search_res.get("lessons", [])[:3]:
        row = conn.execute("SELECT * FROM lessons WHERE id = ?", (item["id"],)).fetchone()
        if row:
            lessons_full.append(dict(row))

    guides_full: List[Dict[str, Any]] = []
    for item in search_res.get("guides", [])[:2]:
        row = conn.execute("SELECT * FROM situation_guides WHERE id = ?", (item["id"],)).fetchone()
        if row:
            guides_full.append(dict(row))
    return lessons_full, guides_full


def _call_gemini(
    user_query: str,
    history: List[Dict[str, str]],
    lessons: List[Dict[str, Any]],
    guides: List[Dict[str, Any]],
    user_context: Dict[str, Any],
) -> str:
    context_blocks = []
    for l in lessons:
        context_blocks.append(
            f"[Lesson: {l['title']} | Verified: {l['verified_date']}]\n"
            f"Summary: {l['summary']}\n"
            f"Explanation: {l['explanation'][:900]}\n"
            f"Indian Example: {l['indian_example'][:400]}\n"
            f"Common Mistakes: {l['common_mistakes_json']}\n"
            f"References: {l['references_json']}"
        )
    for g in guides:
        context_blocks.append(
            f"[Life Guide: {g['title']} | Verified: {g['verified_date']}]\n"
            f"What is happening: {g['what_is_happening']}\n"
            f"What to do: {g['what_to_do']}\n"
            f"Official links: {g['official_links_json']}"
        )

    profile_note = ""
    if user_context:
        profile_note = (
            f"Learner context (adapt tone/examples gently, do not expose awkwardly): "
            f"Age group={user_context.get('age_group', 'unspecified')}, "
            f"Life stage={user_context.get('life_stage', 'unspecified')}, "
            f"Occupation={user_context.get('occupation', 'unspecified')}, "
            f"State={user_context.get('location_state', 'India')}."
        )

    contents = []
    for msg in history[-8:]:
        role = "user" if msg["role"] == "user" else "model"
        contents.append({"role": role, "parts": [{"text": msg["content"]}]})

    augmented_prompt = (
        f"{profile_note}\n\n"
        f"Verified LIFEWISE INDIA library excerpts (use as grounding where relevant):\n"
        f"{chr(10).join(context_blocks) if context_blocks else 'No direct lesson match in library.'}\n\n"
        f"User question: {user_query}"
    )
    contents.append({"role": "user", "parts": [{"text": augmented_prompt}]})

    body = {
        "system_instruction": {"parts": [{"text": MENTOR_SYSTEM_PROMPT}]},
        "contents": contents,
        "generationConfig": {"temperature": 0.35, "maxOutputTokens": 900},
    }
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{GEMINI_MODEL}:generateContent?key={GEMINI_API_KEY}"
    req = urllib.request.Request(
        url,
        data=json.dumps(body).encode("utf-8"),
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=20) as resp:
        data = json.loads(resp.read().decode("utf-8"))
        candidates = data.get("candidates") or []
        if candidates:
            parts = candidates[0].get("content", {}).get("parts", [])
            text = "".join(p.get("text", "") for p in parts).strip()
            if text:
                return text
    raise RuntimeError("Empty Gemini response")


def _build_grounded_response(
    user_query: str,
    history: List[Dict[str, str]],
    lessons: List[Dict[str, Any]],
    guides: List[Dict[str, Any]],
    conn: sqlite3.Connection,
) -> Tuple[str, List[Dict[str, str]]]:
    q_lower = user_query.lower().strip()

    # Handle conversational follow-ups using prior user message context
    is_followup = len(history) >= 2 and any(
        phrase in q_lower
        for phrase in [
            "example",
            "more",
            "mistake",
            "document",
            "step",
            "why",
            "how much",
            "simplify",
            "simple",
            "explain",
            "what next",
        ]
    ) and len(q_lower.split()) <= 9

    if is_followup and not lessons and not guides:
        prev_user_msgs = [m["content"] for m in history if m["role"] == "user"]
        if prev_user_msgs:
            lessons, guides = _retrieve_context(conn, prev_user_msgs[-1])

    citations: List[Dict[str, str]] = []

    # High-stakes safety guards first
    if any(w in q_lower for w in ["suicide", "kill myself", "self harm", "want to die", "end my life"]):
        return (
            "If you are feeling overwhelmed or having thoughts of self-harm, please reach out right now — you do not have to carry this alone.\n\n"
            "**Free, confidential support in India (24/7):**\n"
            "• **Tele-MANAS (Government of India):** Call **14416** or **1800-891-4416** (free, multilingual, 24/7).\n"
            "• **Kiran Mental Health Helpline:** **1800-599-0019**\n"
            "• **National Emergency Number:** **112**\n\n"
            "If you can, please also tell a trusted friend, family member, or campus/workplace counsellor right now so someone can sit with you.",
            [{"type": "guide", "slug": "mental-health-overwhelm", "title": "Mental Health Support & Helplines in India"}],
        )

    if any(w in q_lower for w in ["scam", "fraud", "otp", "hacked", "lost money", "upi fraud"]):
        for l in lessons[:2]:
            citations.append({"type": "lesson", "slug": l["slug"], "title": l["title"]})
        if not any(c["slug"] == "upi-scam-immediate-action" for c in citations):
            citations.append({"type": "guide", "slug": "upi-scam-immediate-action", "title": "I Lost Money to a UPI or Online Scam — What Should I Do?"})
        return (
            "### Immediate Action Matters Most\n"
            "If money was taken fraudulently via UPI, card, or net banking in India, every minute counts so banks can attempt to freeze the funds before they are withdrawn.\n\n"
            "**What to do immediately:**\n"
            "1. **Call 1930** (National Cyber Crime Helpline) and file a report at **cybercrime.gov.in** right away.\n"
            "2. **Block your card/UPI/account** using your bank's official app or customer care helpline (never use phone numbers from Google ads — only the official bank website or back of your debit card).\n"
            "3. **Save screenshots, UTR / transaction IDs, and phone numbers** as evidence.\n"
            "4. **Report to your bank branch in writing** — RBI rules limit customer liability when unauthorised electronic transactions are reported promptly.\n\n"
            "*Note: This is general educational guidance. Always verify your bank's official grievance portal and file with local cyber police if required.*",
            citations,
        )

    if guides and (any(w in q_lower for w in ["what should i do", "how do i", "steps", "apply", "first time", "rent", "passport", "turning 18", "salary", "breakup", "job"]) or not lessons):
        g = guides[0]
        citations.append({"type": "guide", "slug": g["slug"], "title": g["title"]})
        steps = json.loads(g["steps_json"] or "[]")
        mistakes = json.loads(g["common_mistakes_json"] or "[]")
        links = json.loads(g["official_links_json"] or "[]")
        steps_md = "\n".join(f"{i+1}. **{s['title']}** — {s['detail']}" for i, s in enumerate(steps[:5]))
        mistakes_md = "\n".join(f"• {m}" for m in mistakes[:3])
        links_md = "\n".join(f"• {lk['label']}: {lk['url']}" for lk in links[:3])
        reply = (
            f"### {g['title']}\n\n"
            f"**What is happening & what to understand first**\n{g['what_is_happening']} {g['understand_first']}\n\n"
            f"**What you should do**\n{g['what_to_do']}\n\n"
            f"**Key steps**\n{steps_md}\n\n"
            f"**Common mistakes to avoid**\n{mistakes_md}\n\n"
            + (f"**Official resources**\n{links_md}\n\n" if links_md else "")
            + f"*Open the full checklist in Life Guides for required documents and precautions (verified {g['verified_date']}).*"
        )
        return reply, citations

    if lessons:
        primary = lessons[0]
        for l in lessons:
            citations.append({"type": "lesson", "slug": l["slug"], "title": l["title"]})
        key_points = json.loads(primary["key_points_json"] or "[]")
        mistakes = json.loads(primary["common_mistakes_json"] or "[]")
        refs = json.loads(primary["references_json"] or "[]")

        if is_followup and "mistake" in q_lower and mistakes:
            mistakes_md = "\n".join(f"• {m}" for m in mistakes)
            return (
                f"### Common Mistakes Around: {primary['title']}\n\n{mistakes_md}\n\n"
                f"**Practical tip:** {primary['practical_application']}",
                citations,
            )

        if is_followup and "example" in q_lower:
            return (
                f"### Real Indian Example: {primary['title']}\n\n{primary['indian_example']}\n\n"
                f"**How to apply this:** {primary['practical_application']}",
                citations,
            )

        points_md = "\n".join(f"• {pt}" for pt in key_points[:4])
        mistakes_md = "\n".join(f"• {m}" for m in mistakes[:3])
        refs_md = "\n".join(
            f"• {r.get('label', 'Reference')}" + (f" ({r['url']})" if r.get("url") else "")
            for r in refs[:3]
        )

        reply = (
            f"### {primary['title']}\n\n"
            f"**Simple explanation**\n{primary['explanation']}\n\n"
            f"**Why it matters**\n{primary['why_it_matters']}\n\n"
            f"**Indian example**\n{primary['indian_example']}\n\n"
            + (f"**Important points**\n{points_md}\n\n" if points_md else "")
            + (f"**Common mistakes to avoid**\n{mistakes_md}\n\n" if mistakes_md else "")
            + (f"**Verified references**\n{refs_md}\n\n" if refs_md else "")
            + "*This is general educational information verified on "
            + f"{primary['verified_date']}. For personal legal, medical, tax, or investment decisions, consult a qualified professional. "
            + "Ask a follow-up question anytime (e.g., \"give another example\" or \"what mistakes should I avoid?\").*"
        )
        return reply, citations

    # Honest fallback when query is outside the seeded library
    return (
        f"I searched the verified LIFEWISE INDIA library for **\"{user_query}\"**, and I don't yet have a dedicated verified module matching that exact question.\n\n"
        "**What I can help you with reliably right now:**\n"
        "• **Money & Banking in India:** CIBIL score, UPI safety, savings vs FD, credit cards, income tax & ITR, SIPs, health/term insurance.\n"
        "• **Government & Civic Systems:** PAN, Aadhaar, Passport, Driving Licence, FIR vs complaint, RTI, consumer rights.\n"
        "• **Career, College & Daily Life:** First job, salary slips, notice periods, renting a flat, travelling alone, communication.\n"
        "• **Health & Safety:** Sleep, nutrition, first aid, mental health support (Tele-MANAS 14416), cybercrime reporting (`1930`).\n\n"
        "Try asking about one of those topics or browse **Explore** and **Life Guides**. If your question involves a specific legal, tax, or medical case, please consult a qualified advocate, Chartered Accountant, or doctor rather than guessing.",
        [],
    )


def generate_mentor_reply(
    conn: sqlite3.Connection,
    user_query: str,
    history: List[Dict[str, str]],
    user_context: Dict[str, Any],
) -> Dict[str, Any]:
    lessons, guides = _retrieve_context(conn, user_query)
    citations = [
        {"type": "lesson", "slug": l["slug"], "title": l["title"]} for l in lessons[:3]
    ] + [
        {"type": "guide", "slug": g["slug"], "title": g["title"]} for g in guides[:2]
    ]

    if GEMINI_API_KEY:
        try:
            text = _call_gemini(user_query, history, lessons, guides, user_context)
            return {"content": text, "citations": citations, "provider": "gemini"}
        except Exception:
            # Graceful fallback if network/API is unreachable
            pass

    text, grounded_citations = _build_grounded_response(user_query, history, lessons, guides, conn)
    return {
        "content": text,
        "citations": grounded_citations or citations,
        "provider": "grounded",
    }
