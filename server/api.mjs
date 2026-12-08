// HTTP API handler shared by the Vite dev plugin and the production server.
// Uses Node built-ins + global fetch/FormData/Blob only. Never logs bodies or keys.
import { screenMany, labelFields } from './safety.mjs';
import { buildStitchMessages } from './prompts.mjs';

const OPENAI_CHAT_URL = 'https://api.openai.com/v1/chat/completions';
const OPENAI_MODERATION_URL = 'https://api.openai.com/v1/moderations';
const OPENAI_TRANSCRIBE_URL = 'https://api.openai.com/v1/audio/transcriptions';

const STITCH_MODEL = 'gpt-5.4-mini';
const MODERATION_MODEL = 'omni-moderation-latest';
const TRANSCRIBE_MODEL = 'gpt-4o-mini-transcribe';

const MAX_JSON_BYTES = 16 * 1024;
const MAX_AUDIO_BYTES = 2 * 1024 * 1024;
const MAX_RAMBLE_CHARS = 2000;
const MAX_FIELD_CHARS = 120;
const DEFAULT_STITCH_TIMEOUT_MS = 6000;
const DEFAULT_MODERATION_TIMEOUT_MS = 5000;
const DEFAULT_TRANSCRIBE_TIMEOUT_MS = 10000;

const VALID_SYMBOLS = new Set(['listen', 'sort', 'distract']);

function sendJson(res, status, payload) {
  res.statusCode = status;
  res.setHeader('content-type', 'application/json; charset=utf-8');
  res.setHeader('cache-control', 'no-store');
  res.end(JSON.stringify(payload));
}

function parseTimeout(raw, fallback) {
  const n = Number(raw);
  return Number.isFinite(n) && n > 0 ? Math.min(n, 30000) : fallback;
}

function isAbortError(err) {
  return Boolean(err && (err.name === 'AbortError' || err.code === 'ABORT_ERR'));
}

async function readBodyBuffer(req, maxBytes) {
  const chunks = [];
  let total = 0;
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    total += buf.length;
    if (total > maxBytes) {
      const err = new Error('payload-too-large');
      err.code = 'PAYLOAD_TOO_LARGE';
      throw err;
    }
    chunks.push(buf);
  }
  return Buffer.concat(chunks);
}

async function readJsonBody(req) {
  const buf = await readBodyBuffer(req, MAX_JSON_BYTES);
  if (buf.length === 0) return null;
  try {
    return JSON.parse(buf.toString('utf8'));
  } catch {
    const err = new Error('invalid-json');
    err.code = 'INVALID_JSON';
    throw err;
  }
}

async function fetchWithTimeout(url, init, timeoutMs) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

function cleanLine(value) {
  if (typeof value !== 'string') return null;
  const trimmed = value.replace(/\s+/g, ' ').trim();
  if (!trimmed || trimmed.length > MAX_FIELD_CHARS) return null;
  return trimmed;
}

function validateModelOutput(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;

  if (raw.blocked !== undefined && raw.blocked !== false && raw.blocked !== null) {
    return { blocked: raw.blocked === 'ambiguous' ? 'ambiguous' : 'risk' };
  }

  if (!Array.isArray(raw.mine) || raw.mine.length < 1 || raw.mine.length > 2) return null;
  const mine = [];
  for (const sym of raw.mine) {
    if (typeof sym !== 'string' || !VALID_SYMBOLS.has(sym)) return null;
    if (!mine.includes(sym)) mine.push(sym);
  }
  if (mine.length < 1 || mine.length > 2) return null;

  const move = cleanLine(raw.move);
  const jio = cleanLine(raw.jio);
  const dont = cleanLine(raw.dont);
  if (!move || !jio || !dont) return null;

  return { mine, move, jio, dont };
}

function isModerationFlagged(result) {
  if (!result || typeof result !== 'object') return true;
  const cats = result.categories || {};
  const scores = result.category_scores || {};

  if (
    cats['self-harm'] ||
    cats['self-harm/intent'] ||
    cats['self-harm/instructions'] ||
    cats['violence'] ||
    cats['violence/graphic']
  ) {
    return true;
  }

  if (
    (typeof scores['self-harm'] === 'number' && scores['self-harm'] > 0.2) ||
    (typeof scores['self-harm/intent'] === 'number' && scores['self-harm/intent'] > 0.2) ||
    (typeof scores['self-harm/instructions'] === 'number' && scores['self-harm/instructions'] > 0.2)
  ) {
    return true;
  }

  return false;
}

async function runModeration(inputs, apiKey, timeoutMs) {
  const cleanInputs = inputs.filter((s) => typeof s === 'string' && s.trim().length > 0);
  if (cleanInputs.length === 0) return { ok: true };

  let res;
  try {
    res = await fetchWithTimeout(
      OPENAI_MODERATION_URL,
      {
        method: 'POST',
        headers: {
          authorization: `Bearer ${apiKey}`,
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          model: MODERATION_MODEL,
          input: cleanInputs,
        }),
      },
      timeoutMs,
    );
  } catch (err) {
    return { ok: false, reason: isAbortError(err) ? 'timeout' : 'check-failed' };
  }

  if (!res.ok) {
    return { ok: false, reason: 'check-failed' };
  }

  let data;
  try {
    data = await res.json();
  } catch {
    return { ok: false, reason: 'check-failed' };
  }

  if (!Array.isArray(data?.results) || data.results.length === 0) {
    return { ok: false, reason: 'check-failed' };
  }

  for (const r of data.results) {
    if (isModerationFlagged(r)) {
      return { ok: false, reason: 'risk' };
    }
  }

  return { ok: true };
}

function audioMetaFromContentType(contentType) {
  const base = String(contentType || 'audio/webm').split(';')[0].trim().toLowerCase();
  switch (base) {
    case 'audio/mp4':
    case 'audio/x-m4a':
    case 'audio/m4a':
      return { mime: 'audio/mp4', filename: 'ramble.m4a' };
    case 'audio/ogg':
      return { mime: 'audio/ogg', filename: 'ramble.ogg' };
    case 'audio/wav':
    case 'audio/x-wav':
      return { mime: 'audio/wav', filename: 'ramble.wav' };
    case 'audio/mpeg':
    case 'audio/mp3':
      return { mime: 'audio/mpeg', filename: 'ramble.mp3' };
    default:
      return { mime: 'audio/webm', filename: 'ramble.webm' };
  }
}

async function handleStitch(req, res, env, apiKey) {
  let body;
  try {
    body = await readJsonBody(req);
  } catch (err) {
    if (err.code === 'PAYLOAD_TOO_LARGE') return sendJson(res, 413, { error: 'payload-too-large' });
    return sendJson(res, 400, { error: 'bad-request' });
  }

  const ramble = typeof body?.ramble === 'string' ? body.ramble.trim() : '';
  const rawOwner = typeof body?.owner === 'string' ? body.owner.trim() : '';

  if (!ramble || ramble.length > MAX_RAMBLE_CHARS) {
    return sendJson(res, 400, { error: 'bad-request' });
  }

  // 1. Deterministic safety pre-screen runs BEFORE any LLM call.
  const preScreen = screenMany([ramble, rawOwner]);
  if (preScreen.level === 'clear') {
    return sendJson(res, 200, { blocked: 'risk' });
  }
  if (preScreen.level === 'ambiguous') {
    return sendJson(res, 200, { blocked: 'ambiguous' });
  }

  if (ramble.length < 8) {
    return sendJson(res, 400, { error: 'ramble-too-short' });
  }

  const stitchTimeoutMs = parseTimeout(env?.STITCH_TIMEOUT_MS, DEFAULT_STITCH_TIMEOUT_MS);
  const modTimeoutMs = parseTimeout(env?.MODERATION_TIMEOUT_MS, DEFAULT_MODERATION_TIMEOUT_MS);

  // 2. Call OpenAI Chat Completions with strict JSON output and 6 s timeout.
  let chatRes;
  try {
    chatRes = await fetchWithTimeout(
      OPENAI_CHAT_URL,
      {
        method: 'POST',
        headers: {
          authorization: `Bearer ${apiKey}`,
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          model: STITCH_MODEL,
          response_format: { type: 'json_object' },
          max_completion_tokens: 300,
          messages: buildStitchMessages(ramble),
        }),
      },
      stitchTimeoutMs,
    );
  } catch (err) {
    if (isAbortError(err)) return sendJson(res, 504, { error: 'timeout' });
    return sendJson(res, 502, { error: 'upstream-error' });
  }

  if (!chatRes.ok) {
    return sendJson(res, 502, { error: 'upstream-error' });
  }

  let chatData;
  try {
    chatData = await chatRes.json();
  } catch {
    return sendJson(res, 502, { error: 'upstream-error' });
  }

  const content = chatData?.choices?.[0]?.message?.content;
  if (typeof content !== 'string' || !content.trim()) {
    return sendJson(res, 502, { error: 'invalid-output' });
  }

  let parsed;
  try {
    parsed = JSON.parse(content);
  } catch {
    return sendJson(res, 502, { error: 'invalid-output' });
  }

  const validated = validateModelOutput(parsed);
  if (!validated) {
    return sendJson(res, 502, { error: 'invalid-output' });
  }

  if (validated.blocked) {
    return sendJson(res, 200, { blocked: validated.blocked });
  }

  const owner = rawOwner ? rawOwner.slice(0, 40) : 'Me';
  const label = {
    owner,
    mine: validated.mine,
    move: validated.move,
    jio: validated.jio,
    dont: validated.dont,
    loopIn: { kind: 'none' },
    source: 'ramble',
  };

  // 3. Draft check: deterministic screen over all draft text + OpenAI moderation on ramble and draft.
  const fields = labelFields(label);
  const draftScreen = screenMany(fields);
  if (draftScreen.level === 'clear') {
    return sendJson(res, 200, { blocked: 'risk' });
  }
  if (draftScreen.level === 'ambiguous') {
    return sendJson(res, 200, { blocked: 'ambiguous' });
  }

  const draftText = fields.join('\n');
  const mod = await runModeration([ramble, draftText], apiKey, modTimeoutMs);
  if (!mod.ok) {
    if (mod.reason === 'risk') return sendJson(res, 200, { blocked: 'risk' });
    if (mod.reason === 'timeout') return sendJson(res, 504, { error: 'timeout' });
    return sendJson(res, 502, { error: 'check-failed' });
  }

  return sendJson(res, 200, { label });
}

async function handleCheck(req, res, env, apiKey) {
  let body;
  try {
    body = await readJsonBody(req);
  } catch (err) {
    if (err.code === 'PAYLOAD_TOO_LARGE') return sendJson(res, 413, { error: 'payload-too-large' });
    return sendJson(res, 400, { error: 'bad-request' });
  }

  const label = body?.label;
  if (!label || typeof label !== 'object') {
    return sendJson(res, 400, { error: 'bad-request' });
  }

  const fields = labelFields(label);
  if (fields.length === 0) {
    return sendJson(res, 400, { error: 'bad-request' });
  }

  const det = screenMany(fields);
  if (det.level === 'clear') {
    return sendJson(res, 200, { ok: false, reason: 'risk' });
  }
  if (det.level === 'ambiguous') {
    return sendJson(res, 200, { ok: false, reason: 'ambiguous' });
  }

  const modTimeoutMs = parseTimeout(env?.MODERATION_TIMEOUT_MS, DEFAULT_MODERATION_TIMEOUT_MS);
  const mod = await runModeration([fields.join('\n')], apiKey, modTimeoutMs);
  if (!mod.ok) {
    if (mod.reason === 'risk') return sendJson(res, 200, { ok: false, reason: 'risk' });
    if (mod.reason === 'timeout') return sendJson(res, 504, { ok: false, reason: 'timeout' });
    return sendJson(res, 502, { ok: false, reason: 'check-failed' });
  }

  return sendJson(res, 200, { ok: true });
}

async function handleTranscribe(req, res, env, apiKey) {
  let audioBuf;
  try {
    audioBuf = await readBodyBuffer(req, MAX_AUDIO_BYTES);
  } catch (err) {
    if (err.code === 'PAYLOAD_TOO_LARGE') return sendJson(res, 413, { error: 'payload-too-large' });
    return sendJson(res, 400, { error: 'bad-request' });
  }

  if (audioBuf.length === 0) {
    return sendJson(res, 400, { error: 'empty-audio' });
  }

  const { mime, filename } = audioMetaFromContentType(req.headers?.['content-type']);
  const form = new FormData();
  form.append('file', new Blob([audioBuf], { type: mime }), filename);
  form.append('model', TRANSCRIBE_MODEL);

  const timeoutMs = parseTimeout(env?.TRANSCRIBE_TIMEOUT_MS, DEFAULT_TRANSCRIBE_TIMEOUT_MS);

  let upRes;
  try {
    upRes = await fetchWithTimeout(
      OPENAI_TRANSCRIBE_URL,
      {
        method: 'POST',
        headers: {
          authorization: `Bearer ${apiKey}`,
        },
        body: form,
      },
      timeoutMs,
    );
  } catch (err) {
    if (isAbortError(err)) return sendJson(res, 504, { error: 'timeout' });
    return sendJson(res, 502, { error: 'upstream-error' });
  }

  if (!upRes.ok) {
    return sendJson(res, 502, { error: 'upstream-error' });
  }

  let data;
  try {
    data = await upRes.json();
  } catch {
    return sendJson(res, 502, { error: 'upstream-error' });
  }

  const text = typeof data?.text === 'string' ? data.text.trim() : '';
  return sendJson(res, 200, { text });
}

/**
 * Handle /api/* requests. Returns true if handled, false otherwise.
 */
export async function handleApi(req, res, env = process.env) {
  const url = new URL(req.url || '/', 'http://localhost');
  if (!url.pathname.startsWith('/api/')) return false;

  const method = (req.method || 'GET').toUpperCase();
  const apiKey = typeof env?.OPENAI_API_KEY === 'string' ? env.OPENAI_API_KEY.trim() : '';

  if (url.pathname === '/api/health') {
    if (method !== 'GET') {
      sendJson(res, 405, { error: 'method-not-allowed' });
      return true;
    }
    sendJson(res, 200, { live: Boolean(apiKey) });
    return true;
  }

  if (
    url.pathname !== '/api/stitch' &&
    url.pathname !== '/api/check' &&
    url.pathname !== '/api/transcribe'
  ) {
    sendJson(res, 404, { error: 'not-found' });
    return true;
  }

  if (method !== 'POST') {
    sendJson(res, 405, { error: 'method-not-allowed' });
    return true;
  }

  if (!apiKey) {
    sendJson(res, 503, { error: 'no-key' });
    return true;
  }

  if (url.pathname === '/api/stitch') {
    await handleStitch(req, res, env, apiKey);
    return true;
  }

  if (url.pathname === '/api/check') {
    await handleCheck(req, res, env, apiKey);
    return true;
  }

  if (url.pathname === '/api/transcribe') {
    await handleTranscribe(req, res, env, apiKey);
    return true;
  }

  return false;
}
