#!/usr/bin/env node
/**
 * Lightweight Meta Graph API CLI for Facebook Pages & Instagram Business.
 * Zero external dependencies (requires Node.js 18+).
 *
 * Loads .env automatically from:
 *   1. --env <path> (if provided)
 *   2. Current working directory (.env)
 *   3. Skill root directory (../.env)
 *   4. Script directory (./.env)
 * Never overrides variables already set in process.env.
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const GRAPH_VERSION = process.env.META_GRAPH_VERSION || "v22.0";
const GRAPH_BASE = `https://graph.facebook.com/${GRAPH_VERSION}`;

function parseArgs(argv) {
  const [command = "help", ...rest] = argv;
  const flags = {};
  for (let i = 0; i < rest.length; i++) {
    const arg = rest[i];
    if (!arg.startsWith("--")) continue;
    const key = arg.slice(2);
    const next = rest[i + 1];
    if (!next || next.startsWith("--")) {
      flags[key] = true;
    } else {
      if (flags[key] === undefined) {
        flags[key] = next;
      } else if (Array.isArray(flags[key])) {
        flags[key].push(next);
      } else {
        flags[key] = [flags[key], next];
      }
      i++;
    }
  }
  return { command, flags };
}

function loadEnvFile(envPath) {
  if (!envPath || !fs.existsSync(envPath)) return false;
  const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);
  for (const raw of lines) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq === -1) continue;
    const key = line.slice(0, eq).trim();
    let val = line.slice(eq + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) process.env[key] = val;
  }
  return true;
}

function loadEnv(explicitEnvPath) {
  const candidates = [
    explicitEnvPath ? path.resolve(explicitEnvPath) : null,
    path.join(process.cwd(), ".env"),
    path.join(__dirname, "..", ".env"),
    path.join(__dirname, ".env"),
  ].filter(Boolean);

  for (const candidate of candidates) {
    if (loadEnvFile(candidate)) break;
  }
}

function getConfig() {
  return {
    TOKEN: process.env.META_ACCESS_TOKEN || process.env.FACEBOOK_ACCESS_TOKEN,
    PAGE_ID: process.env.FACEBOOK_PAGE_ID,
    IG_ID: process.env.INSTAGRAM_ACCOUNT_ID,
  };
}

function requireConfig(...keys) {
  const cfg = getConfig();
  const missing = keys.filter((k) => !cfg[k]);
  if (missing.length) {
    const envNames = {
      TOKEN: "META_ACCESS_TOKEN",
      PAGE_ID: "FACEBOOK_PAGE_ID",
      IG_ID: "INSTAGRAM_ACCOUNT_ID",
    };
    console.error(
      `Missing required config in .env: ${missing.map((k) => envNames[k] || k).join(", ")}`
    );
    process.exit(1);
  }
  return cfg;
}

function readTextFlag(flags, textKey, fileKey) {
  if (flags[fileKey]) {
    return fs.readFileSync(path.resolve(flags[fileKey]), "utf8").trim();
  }
  return typeof flags[textKey] === "string" ? flags[textKey] : "";
}

function parseScheduleTimestamp(isoString) {
  const ms = Date.parse(isoString);
  if (Number.isNaN(ms)) {
    throw new Error(
      `Invalid --schedule date "${isoString}". Use ISO-8601 format, e.g. "2026-12-26T09:00:00+08:00".`
    );
  }
  const unix = Math.floor(ms / 1000);
  const now = Math.floor(Date.now() / 1000);
  const minAhead = 10 * 60; // 10 minutes
  const maxAhead = 30 * 24 * 60 * 60; // 30 days
  if (unix < now + minAhead) {
    throw new Error(
      "Meta requires scheduled_publish_time to be at least 10 minutes in the future."
    );
  }
  if (unix > now + maxAhead) {
    throw new Error("Meta requires scheduled_publish_time to be within 30 days.");
  }
  return unix;
}

async function graphRequest(endpoint, { method = "GET", params, body } = {}) {
  const { TOKEN } = requireConfig("TOKEN");
  const url = new URL(`${GRAPH_BASE}${endpoint}`);
  if (params) {
    for (const [k, v] of Object.entries(params)) {
      if (v !== undefined && v !== null && v !== "") {
        url.searchParams.set(k, String(v));
      }
    }
  }
  const res = await fetch(url, {
    method,
    headers: { Authorization: `Bearer ${TOKEN}` },
    body,
  });
  const data = await res.json();
  if (!res.ok || data.error) {
    const errMsg = data?.error?.message || `HTTP ${res.status}`;
    const errCode = data?.error?.code ? ` (code ${data.error.code})` : "";
    throw new Error(`Meta Graph API error${errCode}: ${errMsg}`);
  }
  return data;
}

async function cmdStatus() {
  const { PAGE_ID, IG_ID } = requireConfig("TOKEN", "PAGE_ID");
  const page = await graphRequest(`/${PAGE_ID}`, {
    params: { fields: "id,name,instagram_business_account" },
  });
  let ig = null;
  if (IG_ID) {
    ig = await graphRequest(`/${IG_ID}`, {
      params: { fields: "id,username,name" },
    });
  }
  console.log(JSON.stringify({ ok: true, facebook_page: page, instagram: ig }, null, 2));
}

async function cmdFbList(flags) {
  const { PAGE_ID } = requireConfig("TOKEN", "PAGE_ID");
  const limit = Number(flags.limit) || 10;
  const data = await graphRequest(`/${PAGE_ID}/scheduled_posts`, {
    params: {
      fields: "id,message,scheduled_publish_time,created_time",
      limit,
    },
  });
  const posts = (data.data || []).map((p) => ({
    id: p.id,
    scheduled_for: p.scheduled_publish_time
      ? new Date(p.scheduled_publish_time * 1000).toISOString()
      : null,
    message: p.message || "",
  }));
  console.log(JSON.stringify({ count: posts.length, scheduled_posts: posts }, null, 2));
}

async function cmdFbPost(flags) {
  const { PAGE_ID } = requireConfig("TOKEN", "PAGE_ID");
  const message = readTextFlag(flags, "message", "message-file");
  const link = typeof flags.link === "string" ? flags.link : undefined;
  const imagePath = typeof flags.image === "string" ? flags.image : undefined;
  const imageUrl = typeof flags["image-url"] === "string" ? flags["image-url"] : undefined;
  const schedule = typeof flags.schedule === "string" ? flags.schedule : undefined;
  const dryRun = Boolean(flags["dry-run"]);

  if (!message && !imagePath && !imageUrl && !link) {
    throw new Error(
      "Provide at least --message, --message-file, --image, --image-url, or --link."
    );
  }

  let scheduledPublishTime;
  if (schedule) {
    scheduledPublishTime = parseScheduleTimestamp(schedule);
  }

  // Case 1: Photo post (local file or public URL)
  if (imagePath || imageUrl) {
    const form = new FormData();
    if (message) form.append("caption", message);
    if (scheduledPublishTime) {
      form.append("published", "false");
      form.append("scheduled_publish_time", String(scheduledPublishTime));
      form.append("unpublished_content_type", "SCHEDULED");
    } else {
      form.append("published", "true");
    }

    if (imagePath) {
      const resolved = path.resolve(imagePath);
      if (!fs.existsSync(resolved)) {
        throw new Error(`Image file not found: ${resolved}`);
      }
      const bytes = fs.readFileSync(resolved);
      const ext = path.extname(resolved).toLowerCase();
      const mime =
        ext === ".png" ? "image/png" : ext === ".webp" ? "image/webp" : "image/jpeg";
      form.append("source", new Blob([bytes], { type: mime }), path.basename(resolved));
    } else if (imageUrl) {
      form.append("url", imageUrl);
    }

    if (dryRun) {
      console.log(
        JSON.stringify(
          {
            dry_run: true,
            endpoint: `/${PAGE_ID}/photos`,
            caption: message,
            image: imagePath || imageUrl,
            scheduled_publish_time: scheduledPublishTime || null,
          },
          null,
          2
        )
      );
      return;
    }

    const res = await graphRequest(`/${PAGE_ID}/photos`, { method: "POST", body: form });
    console.log(
      JSON.stringify(
        {
          ok: true,
          platform: "facebook",
          type: "photo",
          scheduled: Boolean(scheduledPublishTime),
          scheduled_for: scheduledPublishTime
            ? new Date(scheduledPublishTime * 1000).toISOString()
            : null,
          ...res,
        },
        null,
        2
      )
    );
    return;
  }

  // Case 2: Text / link feed post
  const body = new URLSearchParams();
  if (message) body.set("message", message);
  if (link) body.set("link", link);
  if (scheduledPublishTime) {
    body.set("published", "false");
    body.set("scheduled_publish_time", String(scheduledPublishTime));
    body.set("unpublished_content_type", "SCHEDULED");
  }

  if (dryRun) {
    console.log(
      JSON.stringify(
        {
          dry_run: true,
          endpoint: `/${PAGE_ID}/feed`,
          params: Object.fromEntries(body.entries()),
        },
        null,
        2
      )
    );
    return;
  }

  const res = await graphRequest(`/${PAGE_ID}/feed`, { method: "POST", body });
  console.log(
    JSON.stringify(
      {
        ok: true,
        platform: "facebook",
        type: "feed",
        scheduled: Boolean(scheduledPublishTime),
        scheduled_for: scheduledPublishTime
          ? new Date(scheduledPublishTime * 1000).toISOString()
          : null,
        ...res,
      },
      null,
      2
    )
  );
}

async function cmdFbDelete(flags) {
  requireConfig("TOKEN");
  const id = flags.id;
  if (!id || typeof id !== "string") {
    throw new Error("Provide --id <post_id>");
  }
  const res = await graphRequest(`/${id}`, { method: "DELETE" });
  console.log(JSON.stringify({ ok: true, deleted_id: id, ...res }, null, 2));
}

async function cmdIgList(flags) {
  const { IG_ID } = requireConfig("TOKEN", "IG_ID");
  const limit = Number(flags.limit) || 5;
  const data = await graphRequest(`/${IG_ID}/media`, {
    params: { fields: "id,caption,media_type,timestamp,permalink", limit },
  });
  console.log(
    JSON.stringify({ count: (data.data || []).length, media: data.data || [] }, null, 2)
  );
}

async function cmdIgPost(flags) {
  const { IG_ID } = requireConfig("TOKEN", "IG_ID");
  const caption = readTextFlag(flags, "caption", "caption-file");
  const rawUrls = flags["image-url"];
  const imageUrls = Array.isArray(rawUrls)
    ? rawUrls
    : typeof rawUrls === "string"
      ? [rawUrls]
      : [];
  const dryRun = Boolean(flags["dry-run"]);

  if (imageUrls.length === 0) {
    throw new Error(
      "Instagram Graph API requires at least one public --image-url (repeat --image-url for carousels)."
    );
  }

  if (dryRun) {
    console.log(
      JSON.stringify(
        {
          dry_run: true,
          platform: "instagram",
          type: imageUrls.length > 1 ? "carousel" : "image",
          image_urls: imageUrls,
          caption,
        },
        null,
        2
      )
    );
    return;
  }

  let creationId;

  if (imageUrls.length === 1) {
    const body = new URLSearchParams({
      image_url: imageUrls[0],
      caption,
    });
    const container = await graphRequest(`/${IG_ID}/media`, { method: "POST", body });
    creationId = container.id;
  } else {
    const childIds = [];
    for (const url of imageUrls) {
      const childBody = new URLSearchParams({
        image_url: url,
        is_carousel_item: "true",
      });
      const child = await graphRequest(`/${IG_ID}/media`, { method: "POST", body: childBody });
      childIds.push(child.id);
    }
    const carouselBody = new URLSearchParams({
      media_type: "CAROUSEL",
      children: childIds.join(","),
      caption,
    });
    const carousel = await graphRequest(`/${IG_ID}/media`, {
      method: "POST",
      body: carouselBody,
    });
    creationId = carousel.id;
  }

  const publishBody = new URLSearchParams({ creation_id: creationId });
  const published = await graphRequest(`/${IG_ID}/media_publish`, {
    method: "POST",
    body: publishBody,
  });

  console.log(
    JSON.stringify(
      {
        ok: true,
        platform: "instagram",
        type: imageUrls.length > 1 ? "carousel" : "image",
        creation_id: creationId,
        ...published,
      },
      null,
      2
    )
  );
}

function printHelp() {
  console.log(`Usage: node scripts/meta-post.mjs <command> [options]

Global Options:
  --env <path>                   Optional path to a .env file

Commands:
  status                         Verify token and show connected Facebook Page & IG account
  fb-list [--limit 10]           List scheduled Facebook Page posts
  fb-post                        Publish or schedule a Facebook Page post
    --message "text"             Post text (or --message-file path.txt)
    --link "https://..."         Optional link (text/link posts)
    --image "./photo.jpg"        Optional local image file
    --image-url "https://..."    Optional public image URL
    --schedule "ISO-8601"        Schedule time (10 min to 30 days ahead), e.g. 2026-12-26T09:00:00+08:00
    --dry-run                    Preview payload without posting
  fb-delete --id <post_id>       Delete a Facebook post (scheduled or published)
  ig-list [--limit 5]            List recent Instagram posts
  ig-post                        Publish an Instagram image or carousel (immediate)
    --image-url "https://..."    Public image URL (repeat for carousels)
    --caption "text"             Caption text (or --caption-file path.txt)
    --dry-run                    Preview payload without posting
`);
}

(async () => {
  try {
    const { command, flags } = parseArgs(process.argv.slice(2));
    if (command === "help" || command === "--help" || command === "-h") {
      printHelp();
      return;
    }
    loadEnv(typeof flags.env === "string" ? flags.env : undefined);
    switch (command) {
      case "status":
        await cmdStatus();
        break;
      case "fb-list":
        await cmdFbList(flags);
        break;
      case "fb-post":
        await cmdFbPost(flags);
        break;
      case "fb-delete":
        await cmdFbDelete(flags);
        break;
      case "ig-list":
        await cmdIgList(flags);
        break;
      case "ig-post":
        await cmdIgPost(flags);
        break;
      default:
        printHelp();
    }
  } catch (err) {
    console.error(JSON.stringify({ ok: false, error: err.message }, null, 2));
    process.exit(1);
  }
})();
