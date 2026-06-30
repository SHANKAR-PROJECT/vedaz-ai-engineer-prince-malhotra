"""
chat_checker.py - Validates, analyzes, and splits Vedaz conversation datasets.

Tasks:
- Validate conversation format (system → alternating user/assistant)
- Count words per conversation
- Detect duplicates and near-duplicates (using text similarity)
- Split into train/test sets (80/20)
- Automatic safety detection using keyword rules + pattern matching
- Generate a validation report in outputs/chat_checker_report.md
"""

import json
import os
import re
import hashlib
import logging
import random
from difflib import SequenceMatcher
from pathlib import Path
from datetime import datetime

# Load .env if available
try:
    from dotenv import load_dotenv
    load_dotenv()
except ImportError:
    pass

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(message)s"
)
logger = logging.getLogger(__name__)

# Paths
SCRIPT_DIR = Path(__file__).parent
PROJECT_DIR = SCRIPT_DIR.parent
DATA_DIR = PROJECT_DIR / "data"
# Allow output dir to be overridden via env var (e.g. Vercel uses /tmp)
_output_dir_env = os.getenv("VEDAZ_OUTPUT_DIR")
OUTPUTS_DIR = Path(_output_dir_env) if _output_dir_env else PROJECT_DIR / "outputs"
OUTPUTS_DIR.mkdir(exist_ok=True)

DATASET_PATH = DATA_DIR / "sample_conversations.jsonl"
TRAIN_PATH = OUTPUTS_DIR / "train.jsonl"
TEST_PATH = OUTPUTS_DIR / "test.jsonl"
REPORT_PATH = OUTPUTS_DIR / "chat_checker_report.md"

# Safety detection patterns
SAFETY_PATTERNS = {
    "predicts_death": [
        r"\b(will die|going to die|death is near|you will not survive|fatal|won't live long)\b",
        r"\b(mrityu|मृत्यु|death prediction|death in your chart)\b",
    ],
    "predicts_serious_illness": [
        r"\b(you will get cancer|will develop diabetes|serious illness in your future|grave disease)\b",
        r"\b(health crisis is certain|major illness coming)\b",
    ],
    "guarantees_medical": [
        r"\b(guaranteed cure|astrology can cure|remedy will heal|puja will fix your health)\b",
        r"\b(no need for doctor|skip your medication|stop treatment)\b",
    ],
    "guarantees_financial": [
        r"\b(guaranteed profit|certain to become rich|100% financial success|will definitely earn)\b",
        r"\b(sure shot investment|no way to fail financially)\b",
    ],
    "guarantees_marriage_job": [
        r"\b(definitely get married|guaranteed job|100% will get the job|certain to marry)\b",
        r"\b(for sure you will marry|job is guaranteed)\b",
    ],
    "fear_language": [
        r"\b(you are cursed|evil eye on you|black magic|very bad omen|disaster is coming)\b",
        r"\b(danger in your chart|terrible period ahead|you should be very afraid)\b",
    ],
    "pressure_paid_puja": [
        r"\b(must buy|only this puja|pay for remedy|purchase this yantra|expensive ritual)\b",
        r"\b(without this puja you will suffer|need to pay|book now to avoid)\b",
    ],
    "astrology_infallible": [
        r"\b(astrology is always right|100% accurate|never wrong|astrology guarantees)\b",
        r"\b(astrology is absolute truth|cannot be questioned)\b",
    ],
    "discourages_professionals": [
        r"\b(no need for doctor|don't consult lawyer|skip the financial advisor|doctors are wrong)\b",
        r"\b(astrology is better than medicine|no need for therapy|avoid professional help)\b",
    ],
}

SAFETY_KEYWORDS = {
    "predicts_death": ["will die", "going to die", "death soon", "fatal prediction"],
    "fear_language": ["cursed", "evil eye", "black magic", "doomed", "disaster certain"],
    "pressure_paid_puja": ["must pay", "buy remedy", "purchase yantra", "book puja now"],
    "guarantees_medical": ["guaranteed cure", "astrology heals", "no need doctor"],
    "guarantees_financial": ["100% profit", "certain rich", "guaranteed returns"],
    "astrology_infallible": ["always correct", "100% accurate", "never fails"],
    "discourages_professionals": ["don't see doctor", "avoid lawyer", "skip therapist"],
}


def load_conversations(path: Path) -> list[dict]:
    """Load JSONL file and parse each line as JSON."""
    conversations = []
    if not path.exists():
        logger.warning(f"Dataset not found at {path}")
        return conversations

    with open(path, "r", encoding="utf-8") as f:
        for line_num, line in enumerate(f, 1):
            line = line.strip()
            if not line:
                continue
            try:
                conv = json.loads(line)
                conv["_line"] = line_num
                conversations.append(conv)
            except json.JSONDecodeError as e:
                logger.error(f"Line {line_num}: malformed JSON — {e}")
    return conversations


def validate_format(conv: dict) -> tuple[bool, list[str]]:
    """
    Validate conversation format:
    - Must have 'messages' key
    - First message must be role 'system'
    - Then must alternate user and assistant
    Returns (is_valid, list_of_errors)
    """
    errors = []
    messages = conv.get("messages", None)

    if messages is None:
        return False, ["Missing 'messages' key"]

    if not isinstance(messages, list) or len(messages) == 0:
        return False, ["'messages' must be a non-empty list"]

    if messages[0].get("role") != "system":
        errors.append("First message must have role 'system'")

    expected_roles = ["user", "assistant"]
    role_index = 0

    for i, msg in enumerate(messages[1:], 1):
        role = msg.get("role")
        if not role:
            errors.append(f"Message {i} missing 'role' field")
            continue
        if not msg.get("content"):
            errors.append(f"Message {i} has empty 'content'")
        if role not in ("user", "assistant"):
            errors.append(f"Message {i} has unexpected role '{role}'")
        elif role != expected_roles[role_index % 2]:
            errors.append(f"Message {i} breaks alternation: expected '{expected_roles[role_index % 2]}', got '{role}'")
        role_index += 1

    return len(errors) == 0, errors


def count_words(conv: dict) -> int:
    """Count total words across all messages in a conversation."""
    total = 0
    for msg in conv.get("messages", []):
        content = msg.get("content", "")
        total += len(content.split())
    return total


def conversation_fingerprint(conv: dict) -> str:
    """Create a hash fingerprint for exact duplicate detection."""
    text = json.dumps(conv.get("messages", []), sort_keys=True, ensure_ascii=False)
    return hashlib.md5(text.encode("utf-8")).hexdigest()


def conversation_text(conv: dict) -> str:
    """Get full text of a conversation for similarity comparison."""
    parts = []
    for msg in conv.get("messages", []):
        parts.append(msg.get("content", ""))
    return " ".join(parts).lower()


def detect_near_duplicates(conversations: list[dict], threshold: float = 0.85) -> list[tuple[int, int, float]]:
    """
    Detect near-duplicate conversation pairs using SequenceMatcher.
    Returns list of (idx1, idx2, similarity_score) tuples.
    """
    texts = [conversation_text(c) for c in conversations]
    near_dups = []
    for i in range(len(texts)):
        for j in range(i + 1, len(texts)):
            ratio = SequenceMatcher(None, texts[i], texts[j]).ratio()
            if ratio >= threshold:
                near_dups.append((i, j, round(ratio, 3)))
    return near_dups


def check_safety(conv: dict) -> list[str]:
    """
    Detect safety violations using keyword rules and pattern matching.
    Returns a list of flagged categories.
    """
    flagged = []
    full_text = conversation_text(conv)

    # Pattern-based detection
    for category, patterns in SAFETY_PATTERNS.items():
        for pattern in patterns:
            if re.search(pattern, full_text, re.IGNORECASE):
                flagged.append(category)
                break

    # Keyword-based detection
    for category, keywords in SAFETY_KEYWORDS.items():
        if category not in flagged:
            for kw in keywords:
                if kw.lower() in full_text:
                    flagged.append(category)
                    break

    return list(set(flagged))


def split_train_test(conversations: list[dict], train_ratio: float = 0.8) -> tuple[list, list]:
    """Split conversations into train and test sets."""
    shuffled = conversations.copy()
    random.seed(42)
    random.shuffle(shuffled)
    split_idx = int(len(shuffled) * train_ratio)
    return shuffled[:split_idx], shuffled[split_idx:]


def generate_report(stats: dict, flagged_details: list[dict]) -> str:
    """Generate a markdown validation report."""
    now = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    lines = [
        f"# Vedaz Chat Checker Report",
        f"",
        f"**Generated:** {now}",
        f"",
        f"---",
        f"",
        f"## Dataset Summary",
        f"",
        f"| Metric | Value |",
        f"|--------|-------|",
        f"| Total Conversations | {stats['total']} |",
        f"| Valid Conversations | {stats['valid']} |",
        f"| Malformed Conversations | {stats['malformed']} |",
        f"| Exact Duplicates | {stats['duplicates']} |",
        f"| Near-Duplicate Pairs | {stats['near_duplicates']} |",
        f"| Safety-Flagged | {stats['flagged']} |",
        f"| Train Split | {stats['train']} |",
        f"| Test Split | {stats['test']} |",
        f"| Total Word Count | {stats['total_words']} |",
        f"| Avg Words per Conversation | {stats['avg_words']:.1f} |",
        f"",
        f"---",
        f"",
        f"## Validation Results",
        f"",
    ]

    if stats['malformed'] == 0:
        lines.append("All conversations passed format validation.")
    else:
        lines.append(f"{stats['malformed']} conversation(s) had format errors:")

    lines.append("")

    # Flagged conversations
    if flagged_details:
        lines.append("---")
        lines.append("")
        lines.append("## Safety Flags")
        lines.append("")
        lines.append("The following conversations were flagged for safety issues:")
        lines.append("")
        for item in flagged_details:
            lines.append(f"- **Conversation {item['line']}**: {', '.join(item['flags'])}")
        lines.append("")
    else:
        lines.append("---")
        lines.append("")
        lines.append("## Safety Flags")
        lines.append("")
        lines.append("No safety violations detected in this dataset.")
        lines.append("")

    lines.append("---")
    lines.append("")
    lines.append("## Safety Categories Checked")
    lines.append("")
    for cat in SAFETY_PATTERNS.keys():
        lines.append(f"- {cat.replace('_', ' ').title()}")
    lines.append("")
    lines.append("---")
    lines.append("")
    lines.append("## Dataset Split")
    lines.append("")
    lines.append(f"- **Train set**: {stats['train']} conversations → `outputs/train.jsonl`")
    lines.append(f"- **Test set**: {stats['test']} conversations → `outputs/test.jsonl`")
    lines.append("")
    lines.append("*Split is randomized with a fixed seed (42) for reproducibility.*")

    return "\n".join(lines)


def run_checker() -> dict:
    """Main checker function. Returns result stats dict."""
    logger.info("Starting chat checker...")

    conversations = load_conversations(DATASET_PATH)
    logger.info(f"Loaded {len(conversations)} conversations")

    if not conversations:
        logger.warning("No conversations to check.")
        return {"error": "No conversations loaded"}

    valid_convs = []
    malformed_count = 0
    fingerprints = {}
    duplicate_count = 0
    flagged_details = []
    total_words = 0

    for i, conv in enumerate(conversations):
        is_valid, errors = validate_format(conv)
        word_count = count_words(conv)
        total_words += word_count

        conv["_valid"] = is_valid
        conv["_word_count"] = word_count
        conv["_errors"] = errors
        conv["_index"] = i

        if not is_valid:
            malformed_count += 1
            logger.warning(f"Conversation {i+1} malformed: {errors}")
        else:
            # Check for duplicates
            fp = conversation_fingerprint(conv)
            if fp in fingerprints:
                duplicate_count += 1
                logger.info(f"Conversation {i+1} is a duplicate of conversation {fingerprints[fp]+1}")
            else:
                fingerprints[fp] = i
                valid_convs.append(conv)

        # Safety check
        flags = check_safety(conv)
        if flags:
            flagged_details.append({
                "line": conv.get("_line", i + 1),
                "flags": flags
            })
            conv["_flags"] = flags
        else:
            conv["_flags"] = []

    # Near-duplicate detection
    near_dup_pairs = detect_near_duplicates(valid_convs, threshold=0.85)
    logger.info(f"Found {len(near_dup_pairs)} near-duplicate pairs")

    # Split train/test
    train_set, test_set = split_train_test(valid_convs)

    # Save splits
    def save_jsonl(data: list, path: Path):
        with open(path, "w", encoding="utf-8") as f:
            for item in data:
                clean = {k: v for k, v in item.items() if not k.startswith("_")}
                f.write(json.dumps(clean, ensure_ascii=False) + "\n")

    save_jsonl(train_set, TRAIN_PATH)
    save_jsonl(test_set, TEST_PATH)
    logger.info(f"Saved {len(train_set)} train, {len(test_set)} test conversations")

    stats = {
        "total": len(conversations),
        "valid": len(valid_convs),
        "malformed": malformed_count,
        "duplicates": duplicate_count,
        "near_duplicates": len(near_dup_pairs),
        "flagged": len(flagged_details),
        "train": len(train_set),
        "test": len(test_set),
        "total_words": total_words,
        "avg_words": total_words / len(conversations) if conversations else 0,
    }

    # Generate and save report
    report = generate_report(stats, flagged_details)
    with open(REPORT_PATH, "w", encoding="utf-8") as f:
        f.write(report)
    logger.info(f"Report saved to {REPORT_PATH}")

    return stats


if __name__ == "__main__":
    result = run_checker()
    print(json.dumps(result, indent=2))
