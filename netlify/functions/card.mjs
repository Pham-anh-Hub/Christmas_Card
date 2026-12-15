import { getStore } from '@netlify/blobs';

const ALLOWED_KEYS = ['n', 'ht', 'hl', 's1t', 's1b', 's2t', 's2b', 's3t', 's3b', 'f', 'm'];
const ID_ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789';

function generateShortId(length = 6) {
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  let id = '';
  for (let i = 0; i < length; i++) {
    id += ID_ALPHABET[bytes[i] % ID_ALPHABET.length];
  }
  return id;
}

function sanitizePayload(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const clean = {};
  for (const key of ALLOWED_KEYS) {
    if (typeof raw[key] === 'string') {
      const val = raw[key].trim().slice(0, 600);
      if (val) clean[key] = val;
    }
  }
  return Object.keys(clean).length > 0 ? clean : null;
}

function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

export default async (req) => {
  const store = getStore({ name: 'christmas-cards', consistency: 'strong' });

  if (req.method === 'GET') {
    const url = new URL(req.url);
    const id = (url.searchParams.get('id') || '').trim().toLowerCase();
    if (!/^[a-z0-9]{4,16}$/.test(id)) {
      return jsonResponse({ error: 'Invalid card ID' }, 400);
    }

    const data = await store.get(id, { type: 'json' });
    if (!data) {
      return jsonResponse({ error: 'Card not found' }, 404);
    }
    return jsonResponse({ id, data }, 200);
  }

  if (req.method === 'POST') {
    let body;
    try {
      body = await req.json();
    } catch (_) {
      return jsonResponse({ error: 'Invalid JSON body' }, 400);
    }

    const sanitized = sanitizePayload(body);
    if (!sanitized) {
      return jsonResponse({ error: 'No custom fields provided' }, 400);
    }

    // Generate a unique 6-char ID
    let id = generateShortId(6);
    const existing = await store.get(id);
    if (existing) {
      id = generateShortId(7);
    }

    await store.setJSON(id, sanitized);
    return jsonResponse({ id }, 201);
  }

  return jsonResponse({ error: 'Method not allowed' }, 405);
};
