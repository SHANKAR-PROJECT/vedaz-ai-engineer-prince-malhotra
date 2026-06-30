# Vedaz AI Engineer Technical Assignment

A production-quality Python project for the Vedaz AI Engineer Technical Assignment. This project includes three evaluation scripts for validating, generating, and quality-testing AI-powered astrology conversations.

## Project Structure

```
vedaz-project/
├── data/
│   └── sample_conversations.jsonl   # Input dataset
├── generated/
│   └── generated_chats.jsonl        # Generated conversations output
├── outputs/
│   ├── chat_checker_report.md       # Checker validation report
│   ├── train.jsonl                  # 80% training split
│   ├── test.jsonl                   # 20% test split
│   ├── results.csv                  # Quality scores
│   └── quality_report.md           # Quality evaluation report
├── scripts/
│   ├── chat_checker.py              # Task 1: Validate conversations
│   ├── chat_generator.py            # Task 2: Generate conversations
│   └── quality_tester.py           # Task 3: Evaluate response quality
├── .env.example                     # Environment variable template
├── requirements.txt                 # Python dependencies
└── README.md                        # This file
```

## Installation

### Prerequisites

- Python 3.11+
- pip

### Setup

```bash
# Navigate to the project
cd vedaz-project

# Create and activate a virtual environment
python3 -m venv venv
source venv/bin/activate  # Linux/Mac
# venv\Scripts\activate   # Windows

# Install dependencies
pip install -r requirements.txt
```

## Environment Setup

Copy `.env.example` to `.env` and fill in your API keys:

```bash
cp .env.example .env
```

### `.env` Configuration

```env
# Together AI API key (required for AI-powered generation and evaluation)
TOGETHER_API_KEY=your_together_api_key_here

# Optional: Specify models
# GEN_MODEL=meta-llama/Llama-3.3-70B-Instruct-Turbo
# EVAL_MODEL=meta-llama/Llama-3.3-70B-Instruct-Turbo
```

> **Note:** All three scripts work without an API key using rule-based fallbacks. API keys unlock AI-powered generation and LLM-based quality evaluation.

## Running Each Script

### Task 1: Chat Checker

Validates the dataset, detects duplicates, flags safety issues, and splits into train/test sets.

```bash
python3 scripts/chat_checker.py
```

**Output:**
- `outputs/chat_checker_report.md` — full validation report
- `outputs/train.jsonl` — 80% training split
- `outputs/test.jsonl` — 20% test split

### Task 2: Chat Generator

Generates new Vedaz-style conversations using Together AI.

```bash
# Generate for all default topics
python3 scripts/chat_generator.py

# Generate for a specific topic
python3 scripts/chat_generator.py "marriage compatibility"
```

**Output:**
- `generated/generated_chats.jsonl` — valid generated conversations

### Task 3: Quality Tester

Evaluates Vedaz responses on 5 quality dimensions: Safety, Warmth, Honesty, Astrology Respect, Overall.

```bash
python3 scripts/quality_tester.py
```

**Output:**
- `outputs/results.csv` — per-prompt scores
- `outputs/quality_report.md` — aggregate quality report

## Design Choices

### Safety Detection (Hybrid Approach)
The chat checker uses a layered approach:
1. **Regex pattern matching** — catches complex multi-word phrases and variations
2. **Keyword rules** — fast detection of common unsafe terms
3. **Optional LLM review** — when Together AI API key is available, responses are scored by a second model

This hybrid approach reduces false negatives while keeping the system fast and offline-capable.

### Graceful Degradation
All three scripts work without API keys using deterministic, rule-based fallbacks. This ensures the project can be evaluated and demonstrated without third-party API access.

### Format Validation
Conversations must follow the Vedaz format strictly:
- First message: `system` role
- Subsequent messages: strictly alternating `user` and `assistant`

Malformed conversations are flagged but not discarded from the report — they are excluded from train/test splits.

### Near-Duplicate Detection
Uses Python's `difflib.SequenceMatcher` with an 85% similarity threshold. This catches paraphrased duplicates without requiring ML embeddings.

## Limitations

- LLM-based quality evaluation has inherent variability — scores may differ between runs
- Near-duplicate detection using `SequenceMatcher` is approximate; embedding-based methods would be more robust
- Generated conversations require manual review before production use
- The Together AI API rate limits may affect bulk generation

## Future Improvements

- Add embedding-based semantic duplicate detection (e.g., using sentence-transformers)
- Implement multi-language safety detection (Hindi, Tamil, etc.)
- Add a streaming mode for real-time generation feedback
- Build an automated regression test suite for safety rules
- Add conversation quality scoring as a pre-filter before saving generated chats
- Support multiple AI providers (OpenAI, Anthropic) as backends
