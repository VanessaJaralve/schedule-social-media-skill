# Meta Graph API Setup Guide

This guide explains how to generate the credentials needed in `.env` for `scripts/meta-post.mjs`.

## Prerequisites
- A **Facebook Page** you manage.
- An **Instagram Business** (or Creator) account linked to that Facebook Page *(optional, only needed for `ig-list` and `ig-post`)*.
- A free [Meta for Developers](https://developers.facebook.com/) account.

---

## Step 1: Create a Meta App
1. Go to [developers.facebook.com/apps](https://developers.facebook.com/apps/) and click **Create App**.
2. Choose **Other** → **Business** (or **Manage everything on your Page**).
3. Give your app a name and create it.

## Step 2: Generate a Page Access Token
1. Open the [Meta Graph API Explorer](https://developers.facebook.com/tools/explorer/).
2. Select your Meta App in the top-right dropdown.
3. Under **Permissions**, add:
   - `pages_show_list`
   - `pages_read_engagement`
   - `pages_manage_posts`
   - `instagram_basic` *(for Instagram Business)*
   - `instagram_content_publish` *(for Instagram Business)*
4. Click **Generate Access Token**, approve the prompt for your Facebook Page & Instagram account.
5. In the **User or Page** dropdown, switch from *User Token* to your **Facebook Page**.

## Step 3: Extend the Token (Long-Lived Token)
Short-lived tokens expire in ~1 hour. To get a long-lived Page Access Token:
1. Open the [Access Token Debugger](https://developers.facebook.com/tools/debug/accesstoken/).
2. Paste your token and click **Debug** → **Extend Access Token**.
3. Copy the extended Page Access Token into `.env` as `META_ACCESS_TOKEN`.

## Step 4: Find Your Page ID and Instagram Account ID
1. In Graph API Explorer, run `GET /me/accounts` to find your Facebook Page's numeric `id` → set as `FACEBOOK_PAGE_ID`.
2. Run `GET /<FACEBOOK_PAGE_ID>?fields=instagram_business_account` to find your linked Instagram Business account's numeric `id` → set as `INSTAGRAM_ACCOUNT_ID`.

## Step 5: Verify Your Setup
Run:
```bash
node scripts/meta-post.mjs status
```
If configured properly, it prints `{"ok": true, "facebook_page": {...}, "instagram": {...}}`.

---

## Common Errors

| Error | Cause | Fix |
| :--- | :--- | :--- |
| `code 190: Error validating access token` | Token expired or revoked | Generate a fresh long-lived Page Access Token and update `.env` |
| `scheduled_publish_time must be at least 10 minutes in the future` | Timestamp is too soon or >30 days out | Choose an ISO-8601 timestamp between 10 minutes and 30 days ahead |
| `Instagram Graph API requires at least one public --image-url` | Local file passed to `ig-post` | Host the image at a public `https://` URL (or schedule via browser) |
