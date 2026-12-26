---
name: schedule-social-media
description: >-
  Schedule and publish content across all configured social media accounts —
  routing business/creator accounts (Facebook Pages and Instagram Business) through
  a zero-dependency Meta Graph API CLI for minimal token usage, and personal profiles
  (Facebook Professional Mode / Creator Dashboard, Personal Instagram, or other web-only
  platforms) through browser automation. Trigger when the user says
  "Schedule my content to all social media accounts", "Schedule this in my social media accounts",
  or asks to schedule, publish, list, or delete social media posts, stories, or reels.
---

# Schedule Social Media Content

When the user says **"Schedule my content to all social media accounts"** (or asks to schedule, publish, list, or delete posts), follow this workflow to route each account to the lowest-token method.

## 1. Load Account Configuration

Before taking action, check for the user's account configuration file in this order:
1. `./accounts.json` (in the current workspace)
2. `accounts.json` in this skill's directory (copied from [accounts.example.json](./accounts.example.json))

If `accounts.json` does not exist yet:
- Check if `.env` is configured by running `node scripts/meta-post.mjs status` (from this skill's directory).
- Ask the user which accounts they want to post to (Business Facebook Page, Instagram Business, Personal Facebook Creator Dashboard, Personal Instagram, etc.) and offer to create `accounts.json` for future runs.

## 2. Confirm Required Details

Review all content the user provided (copy, attached media, or local files). If any required detail is missing, ask **one brief clarifying question** before scheduling:
- **Target accounts:** All configured accounts or specific ones?
- **Post type:** Feed Post, Photo, Carousel, Story, or Reel?
- **Copy / caption:** Exact text to post (never invent captions or hashtags unless asked).
- **Media:** Local file path (for Facebook API / browser) or public `https://` URL (required for Instagram Graph API).
- **Date, time, and timezone:** Exact publish time (or publish immediately).

## 3. Account Routing Strategy

Route each account by its `method` in `accounts.json`:

1. **`meta-cli` (Facebook Pages & Instagram Business)** → Use [scripts/meta-post.mjs](./scripts/meta-post.mjs)
   - Lowest token cost; **never** open the browser for API-supported business accounts unless the user explicitly asks (e.g., to schedule an Instagram post natively via Meta Business Suite, since the IG Graph API only publishes immediately).
2. **`browser` (Personal Facebook Professional Mode / Creator Dashboard, Personal Instagram, etc.)** → Use your agent's **browser automation tool** (e.g., Antigravity's built-in `browser` subagent, Playwright MCP, Chrome DevTools MCP, or Computer Use).
   - Meta's Graph API blocks posting/scheduling to personal profiles even with Professional Mode enabled. Do not attempt API calls for personal accounts.

---

## Workflow A: Business Accounts via CLI (`meta-cli`)

Run [scripts/meta-post.mjs](./scripts/meta-post.mjs) with Node.js 18+ (zero external dependencies). It automatically loads `.env` from the current workspace or the skill root directory (or via `--env /path/to/.env`).

### Commands

```bash
# Verify Meta Graph API token and connected Page / IG account
node scripts/meta-post.mjs status

# List scheduled Facebook Page posts
node scripts/meta-post.mjs fb-list

# Schedule a Facebook Page post (ISO-8601 time, 10 min to 30 days ahead)
node scripts/meta-post.mjs fb-post \
  --message "Post copy" \
  --image "/path/to/image.png" \
  --schedule "2026-12-26T09:00:00+08:00"

# Delete a Facebook Page post (scheduled or published)
node scripts/meta-post.mjs fb-delete --id "<post_id>"

# List recent Instagram Business posts
node scripts/meta-post.mjs ig-list

# Publish an Instagram Business image or carousel immediately (requires public --image-url)
node scripts/meta-post.mjs ig-post \
  --image-url "https://example.com/image.jpg" \
  --caption "Caption copy"
```

### CLI Rules
- For multi-line copy or captions with quotes/emojis, write to a temporary file and pass `--message-file` or `--caption-file` to avoid shell-escaping bugs.
- Use `--dry-run` first whenever the user asks to preview before scheduling/publishing.
- After scheduling on Facebook, confirm the returned `id` and `scheduled_for` timestamp (posts appear in Meta Business Suite → Planner).
- **Security:** Never print, log, or expose `.env` contents or access tokens.
- For credential setup or token errors (e.g., code `190`), consult [references/meta-api-setup.md](./references/meta-api-setup.md).

---

## Workflow B: Personal / Web-Only Accounts via Browser (`browser`)

### Before Starting Browser Automation
Confirm you have:
1. Target platform (e.g., Personal Facebook Creator Dashboard, Personal Instagram)
2. Post type (Post, Story, or Reel)
3. Exact copy / caption
4. Media file (if any) — if your agent's browser runs in a sandbox (such as Antigravity's `browser` subagent), stage the file into its upload directory first; otherwise pass the local file path directly to the file input
5. Exact scheduled date, time, and timezone

### Execution
- Use your agent's available browser automation tool (e.g., Antigravity `browser` subagent, Playwright MCP, Chrome DevTools MCP, or Computer Use). If no browser tool is connected, inform the user and offer to schedule their business accounts via the CLI while giving them ready-to-paste copy for personal accounts.
- **Batch multiple posts** into a single browser session whenever the user provides more than one post.
- Follow these steps in the browser:
  1. Pause and notify the user if login or 2FA is required (never ask for passwords in chat).
  2. Navigate to the platform's scheduling UI (e.g., Facebook Creator Dashboard → **Content Library** → **+ Create** → **Post / Story / Reel** → **Schedule**).
  3. Upload media, enter the exact copy/caption, set the exact scheduled date and time, and submit.
  4. Verify the scheduled post appears in the scheduled queue (e.g., **Content Library → Scheduled**) before finishing.
- Never invent captions, hashtags, or dates if any detail is missing — ask the user first.

## 4. Final Verification Summary

After completing all accounts, report a concise summary table showing:
- Account name & platform
- Method used (`meta-cli` or `browser`)
- Status (Scheduled / Published / Skipped / Needs Login)
- Post ID (when returned by API) and scheduled timestamp
