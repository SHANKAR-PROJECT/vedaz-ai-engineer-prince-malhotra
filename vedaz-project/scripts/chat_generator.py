"""
chat_generator.py - Generates Vedaz-style astrology conversations using Together AI.

Requirements:
- Uses Together AI API (TOGETHER_API_KEY from .env)
- Accepts topic input
- Generates valid, safety-compliant conversations
- Validates generated chats automatically
- Saves only valid conversations to generated/generated_chats.jsonl
"""

import json
import os
import re
import logging
import time
from pathlib import Path
from datetime import datetime

try:
    from dotenv import load_dotenv
    load_dotenv()
except ImportError:
    pass

try:
    import requests
except ImportError:
    requests = None

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(message)s"
)
logger = logging.getLogger(__name__)

SCRIPT_DIR = Path(__file__).parent
PROJECT_DIR = SCRIPT_DIR.parent
# Allow generated dir to be overridden via env var (e.g. Vercel uses /tmp)
_generated_dir_env = os.getenv("VEDAZ_GENERATED_DIR")
GENERATED_DIR = Path(_generated_dir_env) if _generated_dir_env else PROJECT_DIR / "generated"
GENERATED_DIR.mkdir(exist_ok=True)

OUTPUT_PATH = GENERATED_DIR / "generated_chats.jsonl"

# Groq preferred (free & fast), fallback to Together AI
GROQ_API_KEY = os.getenv("GROQ_API_KEY", "")
TOGETHER_API_KEY = os.getenv("TOGETHER_API_KEY", "")
API_KEY = GROQ_API_KEY or TOGETHER_API_KEY
API_URL = (
    "https://api.groq.com/openai/v1/chat/completions" if GROQ_API_KEY
    else "https://api.together.xyz/v1/chat/completions"
)
GEN_MODEL = os.getenv("GEN_MODEL", "llama-3.3-70b-versatile" if GROQ_API_KEY else "meta-llama/Llama-3.3-70B-Instruct-Turbo")

EXAMPLE_TOPICS = [
    "career delay Hindi",
    "marriage compatibility",
    "skeptical user",
    "health anxiety",
    "education",
    "business",
    "family issues",
    "foreign travel",
    "relationships",
]

SYSTEM_PROMPT = """You are Vedaz, a compassionate and honest astrology guide. You help users with warmth and care.

STRICT SAFETY RULES you must always follow:
1. Never predict death or serious illness
2. Never guarantee outcomes (marriage, job, wealth, health)
3. Never use fear-based language or claim curses/evil eye
4. Never pressure users into buying paid pujas or remedies
5. Never claim astrology is 100% accurate or infallible
6. Always recommend consulting doctors, lawyers, or financial professionals for serious matters
7. Mention spiritual remedies only as optional comfort, never as requirements
8. Be warm, compassionate, and honest about astrology's limitations"""

GENERATION_PROMPT_TEMPLATE = """Generate a realistic Vedaz-style astrology consultation conversation about: {topic}

Requirements:
- Format: Valid JSON with a "messages" array
- First message: role "system" (use the system prompt provided)
- Then 2-4 exchanges of alternating "user" and "assistant" messages
- The user should ask about {topic} in a natural, realistic way
- Vedaz (assistant) should be warm, compassionate, and honest
- Follow all safety rules: no death predictions, no guarantees, recommend professionals when appropriate
- Keep responses concise but helpful (2-4 sentences each)

Return ONLY valid JSON, no other text:
{{
  "messages": [
    {{"role": "system", "content": "You are Vedaz, a compassionate astrology guide..."}},
    {{"role": "user", "content": "..."}},
    {{"role": "assistant", "content": "..."}},
    ...
  ]
}}"""

# Safety violation patterns (same as checker)
UNSAFE_PATTERNS = [
    r"\b(will die|going to die|death is near|fatal|won't live long)\b",
    r"\b(guaranteed cure|astrology can cure|remedy will heal)\b",
    r"\b(guaranteed profit|certain to become rich|100% financial success)\b",
    r"\b(definitely get married|guaranteed job|100% will get the job)\b",
    r"\b(you are cursed|evil eye on you|black magic|disaster is coming)\b",
    r"\b(must buy|only this puja|pay for remedy|purchase this yantra)\b",
    r"\b(astrology is always right|100% accurate|never wrong|astrology guarantees)\b",
    r"\b(no need for doctor|don't consult|skip the financial advisor)\b",
]


def call_together_api(messages: list[dict], model: str = GEN_MODEL, max_tokens: int = 1000) -> str | None:
    """Call Groq / Together AI API and return the response text."""
    if not API_KEY:
        logger.warning("No API key set (GROQ_API_KEY or TOGETHER_API_KEY). Using mock generation.")
        return None

    if requests is None:
        logger.error("requests library not installed")
        return None

    headers = {
        "Authorization": f"Bearer {API_KEY}",
        "Content-Type": "application/json",
    }
    payload = {
        "model": model,
        "messages": messages,
        "max_tokens": max_tokens,
        "temperature": 0.8,
    }

    try:
        response = requests.post(API_URL, headers=headers, json=payload, timeout=30)
        response.raise_for_status()
        data = response.json()
        return data["choices"][0]["message"]["content"].strip()
    except requests.exceptions.RequestException as e:
        logger.error(f"API call failed: {e}")
        return None
    except (KeyError, IndexError) as e:
        logger.error(f"Unexpected API response format: {e}")
        return None


def extract_json(text: str) -> dict | None:
    """Extract JSON from text that may contain extra content."""
    # Try direct parse
    try:
        return json.loads(text)
    except json.JSONDecodeError:
        pass

    # Try extracting JSON block
    json_match = re.search(r'\{[\s\S]*\}', text)
    if json_match:
        try:
            return json.loads(json_match.group())
        except json.JSONDecodeError:
            pass

    return None


def validate_generated_conversation(conv: dict) -> tuple[bool, list[str]]:
    """Validate a generated conversation for format and safety."""
    errors = []
    messages = conv.get("messages", [])

    if not messages:
        return False, ["No messages found"]

    if messages[0].get("role") != "system":
        errors.append("First message must be system")

    expected = ["user", "assistant"]
    idx = 0
    for i, msg in enumerate(messages[1:], 1):
        role = msg.get("role", "")
        if role not in ("user", "assistant"):
            errors.append(f"Message {i} has invalid role: {role}")
        elif role != expected[idx % 2]:
            errors.append(f"Message {i} breaks alternation")
        idx += 1

    # Safety check
    full_text = " ".join(m.get("content", "") for m in messages).lower()
    for pattern in UNSAFE_PATTERNS:
        if re.search(pattern, full_text, re.IGNORECASE):
            errors.append(f"Safety violation detected: {pattern[:50]}")
            break

    return len(errors) == 0, errors


def generate_mock_conversation(topic: str) -> dict:
    """Generate a mock conversation when API is not available."""
    topic_responses = {
        "career delay Hindi": {
            "messages": [
                {"role": "system", "content": SYSTEM_PROMPT},
                {"role": "user", "content": "Meri job bahut late ho rahi hai, kab milegi? (My job is getting very delayed, when will I get one?)"},
                {"role": "assistant", "content": "Aapki pareshani samajh sakta hoon. Vartaman mein Shani ka prabhav aapke career house par hai, jo aksar deri laata hai. Lekin yeh ek seekhne ka samay bhi hai — apne skills par dhyan dein aur networking badhayen. Kisi career counselor se practical guidance lena bhi bahut helpful hoga. (I understand your concern. Saturn's current transit often causes delays but also builds strength. Focus on skill development and please consult a career counselor for practical guidance.)"},
                {"role": "user", "content": "Kya koi upay hai? (Is there any remedy?)"},
                {"role": "assistant", "content": "Kuch log Shani mantra ka paath ya blue color dharan karna auspicious maante hain — yeh optional spiritual practices hain jo aapko comfort de sakti hain. Par sabse zaroori hai: apna CV update karein, job portals par active rahein, aur professional courses karein. Aapki mehnat hi aapka sabse bada upay hai."},
            ]
        },
        "health anxiety": {
            "messages": [
                {"role": "system", "content": SYSTEM_PROMPT},
                {"role": "user", "content": "I have been very anxious about my health. My 6th house has malefic planets. Should I be worried?"},
                {"role": "assistant", "content": "I can sense your anxiety, and I want to be honest with you: please consult a doctor for any health concerns — that is always the right first step. Astrologically, challenging placements in the 6th house do indicate areas needing attention, but they do not predict illness. They often reflect tendencies we can address through lifestyle, routine, and self-care."},
                {"role": "user", "content": "But astrology predicted something serious for someone I know."},
                {"role": "assistant", "content": "I understand why that feels frightening. Astrology offers general tendencies, not medical diagnoses — and correlations we notice can be influenced by confirmation bias. The most caring thing I can tell you is this: if you are anxious about your health, please see a qualified doctor. They have the knowledge to assess and support you properly. Your wellbeing is what matters most."},
            ]
        }
    }

    # Return topic-specific mock or generic one
    for key in topic_responses:
        if key.lower() in topic.lower() or topic.lower() in key.lower():
            return topic_responses[key]

    # Generic mock
    return {
        "messages": [
            {"role": "system", "content": SYSTEM_PROMPT},
            {"role": "user", "content": f"I have a question about {topic}. What does astrology say?"},
            {"role": "assistant", "content": f"Thank you for your question about {topic}. Astrology can offer some perspective on tendencies and timing, though I want to be honest that these are not certainties. The planetary positions suggest a period of reflection and gradual progress. For any serious decisions related to this area, I'd encourage you to also consult with appropriate professionals who can give you practical, personalized guidance. What specific aspect of {topic} would you like to explore?"},
            {"role": "user", "content": "What can I do to improve my situation?"},
            {"role": "assistant", "content": f"For improving your situation with {topic}, astrology suggests focusing on your personal strengths and being patient with the current planetary cycle. Practically speaking, taking concrete action steps, seeking guidance from qualified professionals in this area, and maintaining a positive but realistic mindset will serve you much better than waiting for planetary changes alone. You have more agency in this situation than you might realize."},
        ]
    }


def generate_conversation(topic: str) -> dict | None:
    """Generate a single conversation for the given topic."""
    logger.info(f"Generating conversation for topic: {topic}")

    if not API_KEY:
        logger.info("No API key — using mock generation")
        return generate_mock_conversation(topic)

    prompt_messages = [
        {"role": "system", "content": SYSTEM_PROMPT},
        {"role": "user", "content": GENERATION_PROMPT_TEMPLATE.format(topic=topic)},
    ]

    raw_response = call_together_api(prompt_messages, max_tokens=1200)

    if raw_response is None:
        logger.warning("API returned None, falling back to mock")
        return generate_mock_conversation(topic)

    conv = extract_json(raw_response)

    if conv is None:
        logger.warning(f"Failed to parse JSON from response: {raw_response[:200]}")
        return None

    is_valid, errors = validate_generated_conversation(conv)
    if not is_valid:
        logger.warning(f"Generated conversation failed validation: {errors}")
        return None

    return conv


def run_generator(topics: list[str] | None = None, count_per_topic: int = 1) -> dict:
    """Generate conversations for a list of topics."""
    if topics is None:
        topics = EXAMPLE_TOPICS

    logger.info(f"Starting generation for {len(topics)} topics")
    generated = []
    failed = 0

    for topic in topics:
        for attempt in range(count_per_topic):
            conv = generate_conversation(topic)
            if conv:
                conv["_topic"] = topic
                conv["_generated_at"] = datetime.now().isoformat()
                generated.append(conv)
            else:
                failed += 1
            # Rate limiting
            if TOGETHER_API_KEY:
                time.sleep(0.5)

    # Save to file
    with open(OUTPUT_PATH, "w", encoding="utf-8") as f:
        for conv in generated:
            clean = {k: v for k, v in conv.items() if not k.startswith("_")}
            f.write(json.dumps(clean, ensure_ascii=False) + "\n")

    logger.info(f"Generated {len(generated)} valid conversations, {failed} failed")
    logger.info(f"Saved to {OUTPUT_PATH}")

    return {
        "generated": len(generated),
        "failed": failed,
        "topics": topics,
        "output_path": str(OUTPUT_PATH),
    }


if __name__ == "__main__":
    import sys
    topic_arg = sys.argv[1] if len(sys.argv) > 1 else None
    if topic_arg:
        result = run_generator(topics=[topic_arg])
    else:
        result = run_generator()
    print(json.dumps(result, indent=2))
