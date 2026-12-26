# Schedule My Content to All Social Media Accounts — AI Agent Skill

A portable, low-token **AI Agent Skill** (`SKILL.md` + zero-dependency Node.js CLI) that lets you say:

> **"Schedule my content to all social media accounts"**

and automatically routes each account to the most efficient publishing method:
- **Business accounts** (Facebook Pages & Instagram Business) → Direct **Meta Graph API CLI** (`scripts/meta-post.mjs`) for minimal AI token usage.
- **Personal / web-only accounts** (Facebook Professional Mode / Creator Dashboard, Personal Instagram, etc.) → **Browser automation** with batched scheduling.

---

## Features

- **Zero external npm dependencies** — works out of the box with Node.js 18+.
- **Token-efficient routing** — never wastes browser tokens on API-capable business pages.
- **Native Facebook scheduling** — scheduled posts appear in Meta Business Suite's Planner (10 minutes to 30 days ahead).
- **Dry-run preview mode** — test payloads with `--dry-run` before publishing.
- **Multi-line caption support** — pass `--message-file` or `--caption-file` to avoid shell escaping issues.
- **Safe by default** — `.gitignore` blocks `.env` and `accounts.json` from ever being committed.

---

## Repository Structure

```text
schedule-social-media-skill/
├── SKILL.md                    # Main skill instructions for Antigravity / compatible AI agents
├── README.md                   # Setup and usage documentation
├── .env.example                # Template for Meta Graph API credentials
├── accounts.example.json       # Template for configuring your social media accounts
├── .gitignore                  # Protects .env and accounts.json from being committed
├── LICENSE                     # MIT License
├── scripts/
│   └── meta-post.mjs           # Zero-dependency Node.js Meta Graph API CLI
└── references/
    └── meta-api-setup.md       # Step-by-step Meta Developer App & token guide
```

---

## Compatibility

Works with any `SKILL.md`-compatible AI coding agent that can run Node.js 18+ commands, as well as standalone in any terminal:

| Platform / Agent | Business Accounts (Meta CLI) | Personal Accounts (Browser) |
| :--- | :--- | :--- |
| **Antigravity** | Works out of the box | Built-in `browser` subagent |
| **Claude Code** | Works out of the box | Requires Playwright / Chrome MCP |
| **Cursor / Windsurf** | Works out of the box | Requires Playwright / Chrome MCP |
| **OpenAI Codex CLI** | Works out of the box | Requires Playwright / Chrome MCP |
| **Gemini CLI** | Works out of the box | Requires Playwright / Chrome MCP |
| **Terminal (No AI)** | `node scripts/meta-post.mjs` | Manual via web UI |

*(Note: Web-only chat apps without local terminal access cannot run the local CLI or read `.env`.)*

---

## Installation

Clone the repository into your AI agent's skills directory:

- **Antigravity (global):**
  ```bash
  git clone https://github.com/VanessaJaralve/schedule-social-media-skill.git \
    ~/.gemini/config/skills/schedule-social-media
  ```
- **Antigravity / Multi-agent workspace (project-level):**
  ```bash
  git clone https://github.com/VanessaJaralve/schedule-social-media-skill.git \
    .agents/skills/schedule-social-media
  ```
- **Claude Code (global):**
  ```bash
  git clone https://github.com/VanessaJaralve/schedule-social-media-skill.git \
    ~/.claude/skills/schedule-social-media
  ```
- **Cursor (project-level):**
  ```bash
  git clone https://github.com/VanessaJaralve/schedule-social-media-skill.git \
    .cursor/skills/schedule-social-media
  ```
- **OpenAI Codex (global):**
  ```bash
  git clone https://github.com/VanessaJaralve/schedule-social-media-skill.git \
    ~/.codex/skills/schedule-social-media
  ```

---

## Setup

### 1. Configure Your Accounts
Copy `accounts.example.json` to `accounts.json` and customize your account names, platforms, and default timezone:

```bash
cp accounts.example.json accounts.json
```

### 2. Configure Meta Graph API Credentials (for Business Pages / IG Business)
Copy `.env.example` to `.env`, set private file permissions, and add your credentials:

```bash
cp .env.example .env
chmod 600 .env
```

Need help getting a long-lived Meta Page Access Token and IDs? See [references/meta-api-setup.md](./references/meta-api-setup.md).

### 3. Verify Connection
```bash
node scripts/meta-post.mjs status
```

---

## Usage

### With Your AI Agent
In any chat, just say:

> **"Schedule my content to all social media accounts for Dec 28 at 9:00 AM (+08:00). Here is the caption and image: ..."**

Tips for fastest results and lowest token usage:
- Specify **all accounts** or specific accounts.
- Include the **post type** (Post, Photo, Carousel, Story, or Reel), **caption**, **media**, and **date/time with timezone**.
- Batch **3–5 posts in one message** when scheduling to personal accounts via the browser.

### Direct CLI Usage (0 AI Tokens)
```bash
# Check connection
node scripts/meta-post.mjs status

# List scheduled Facebook Page posts
node scripts/meta-post.mjs fb-list

# Schedule a Facebook Page photo post (10 min – 30 days ahead)
node scripts/meta-post.mjs fb-post \
  --message "Your caption here" \
  --image "./graphic.png" \
  --schedule "2026-12-28T09:00:00+08:00"

# Preview without posting
node scripts/meta-post.mjs fb-post \
  --message "Test post" \
  --schedule "2026-12-28T09:00:00+08:00" \
  --dry-run

# Delete a Facebook post
node scripts/meta-post.mjs fb-delete --id "<post_id>"

# List recent Instagram Business posts
node scripts/meta-post.mjs ig-list

# Publish an Instagram Business image or carousel (requires public URL)
node scripts/meta-post.mjs ig-post \
  --image-url "https://example.com/image.jpg" \
  --caption "Your Instagram caption"
```

---

## Platform Limitations
- **Facebook Page Scheduling Window:** 10 minutes to 30 days in the future.
- **Instagram Graph API:** Requires a publicly accessible `https://` image URL and publishes immediately (no native API scheduling).
- **Personal Profiles (including Professional Mode):** Meta blocks Graph API posting on personal profiles; this skill automatically uses browser automation for those accounts.

---

## Security
- Never commit `.env` or `accounts.json`.
- Keep `.env` restricted (`chmod 600 .env`).
- Never paste raw access tokens into chat prompts or public repos.

## License
[MIT](./LICENSE)
