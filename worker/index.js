// Cloudflare Worker for Olive Intel. Serves purpose-built /api/* endpoints;
// everything else is static assets (see run_worker_first in wrangler.jsonc).
//
// Security model:
// - No generic model proxy. The browser never chooses a model, prompt or token limit.
// - Same-origin only: no CORS headers are sent, so browsers block cross-origin reads,
//   and requests carrying a foreign Origin header are rejected. This does not stop
//   non-browser clients; the rate limiter and server-side caching handle those.
// - Errors returned to the browser are generic; details go to Worker logs only.

import { getOutlook } from './outlook.js';
import { makeGenerate } from './claude.js';

const SECURITY_HEADERS = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
};

function json(body, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...SECURITY_HEADERS, ...extraHeaders },
  });
}

function isForeignOrigin(request, url) {
  const origin = request.headers.get('Origin');
  return origin !== null && origin !== url.origin;
}

async function isRateLimited(request, env) {
  // Binding is optional so local tooling without it still works.
  if (!env.API_RATE_LIMITER) return false;
  // Cloudflare advises that IP keys can over-throttle users behind shared IPs and
  // that limits are approximate and per location. For an anonymous public page the
  // IP is the only identifier available; the real cost controls are caching and caps.
  const ip = request.headers.get('CF-Connecting-IP') ?? 'unknown';
  const { success } = await env.API_RATE_LIMITER.limit({ key: ip });
  return !success;
}

function intVar(value, fallback) {
  const n = Number.parseInt(value, 10);
  return Number.isFinite(n) && n >= 0 ? n : fallback;
}

// GET /api/outlook
// Response shape is versioned so fields can be added later without breaking clients:
//   { version, status: 'ok' | 'stale' | 'unavailable', outlook, generated_at, model, model_label,
//     data_as_of, message }
// Reads from KV; generates at most once per (market data, prompt version, model) hash.
async function handleOutlook(request, env, ctx) {
  const body = await getOutlook({
    kv: env.OLIVE_INTEL_KV,
    waitUntil: ctx?.waitUntil ? (p) => ctx.waitUntil(p) : undefined,
    // "true" lets a visit generate a new outlook; anything else serves reviewed records only.
    autoGenerate: String(env.OUTLOOK_AUTO_GENERATE).toLowerCase() === 'true',
    generate: env.ANTHROPIC_API_KEY
      ? makeGenerate(env.ANTHROPIC_API_KEY)
      : async () => { throw new Error('not_configured'); },
    dailyCap: intVar(env.OUTLOOK_DAILY_CAP, 20),
    cooldownSeconds: intVar(env.OUTLOOK_FAILURE_COOLDOWN_SECONDS, 900),
    log: (event, details) => console.log(JSON.stringify({ at: 'outlook', event, ...details })),
  });
  return json(body);
}

const ROUTES = {
  'GET /api/outlook': handleOutlook,
};

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);

    if (isForeignOrigin(request, url)) {
      return json({ error: 'Forbidden' }, 403);
    }

    const handler = ROUTES[`${request.method} ${url.pathname}`];
    if (!handler) {
      const knownPath = Object.keys(ROUTES).some((r) => r.endsWith(` ${url.pathname}`));
      return knownPath
        ? json({ error: 'Method not allowed' }, 405)
        : json({ error: 'Not found' }, 404);
    }

    if (await isRateLimited(request, env)) {
      return json({ error: 'Too many requests' }, 429, { 'Retry-After': '60' });
    }

    try {
      return await handler(request, env, ctx);
    } catch (err) {
      console.error('[worker] unhandled error', url.pathname, err);
      return json({ error: 'Something went wrong' }, 500);
    }
  },
};
