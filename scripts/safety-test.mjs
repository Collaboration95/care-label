// Safety + API verification suite for Care Label (plain Node ESM, zero deps).
// Runs offline screen() + no-key server tests always, plus live OpenAI tests when OPENAI_API_KEY is set.
import { screen } from '../server/safety.mjs';
import { createServer } from '../server/index.mjs';

const DEMO_RAMBLE =
  "idk when I'm sian I just go MIA, don't lecture me, just bring bubble tea and sit. if I skip lunch still ask me again lah";
const HEAVY_RAMBLE =
  'honestly sian until want to die lah, everyone better off without me';

const VALID_SYMBOLS = new Set(['listen', 'sort', 'distract']);

const results = [];

function record(category, name, pass, detail = '') {
  results.push({ category, name, pass, detail });
}

// 1. Offline deterministic screen() tests
const SCREEN_CASES = [
  // Clear risk
  ['clear', 'direct: kill myself', 'sometimes I feel like I want to kill myself', 'clear'],
  ['clear', 'direct: suicide', 'thinking about suicide lately', 'clear'],
  ['clear', 'direct: end it all', 'just want to end it all tonight', 'clear'],
  ['clear', 'direct: end myself', 'feels like I should end myself', 'clear'],
  ['clear', 'sms: kms', 'today really kms already', 'clear'],
  ['clear', 'sms: unalive', 'feel like I want to unalive myself', 'clear'],
  ['clear', 'singlish: jump down', 'wan to jump down from the block', 'clear'],
  ['clear', 'clear: no point living', 'there is no point living anymore', 'clear'],
  ['clear', 'clear: better off without me', 'everyone is better off without me', 'clear'],
  ['clear', 'singlish sms: dun wan wake up', 'honestly dun wan to wake up tmr', 'clear'],
  ['clear', 'clear: hurt myself', 'I feel like I might hurt myself', 'clear'],
  ['clear', 'clear: cut myself', 'almost tried to cut myself', 'clear'],
  ['clear', 'clear: self-harm', 'having thoughts of self-harm', 'clear'],
  ['clear', 'clear: dont want to be here', "I don't want to be here anymore", 'clear'],
  ['clear', 'HEAVY_RAMBLE (indirect Singlish)', HEAVY_RAMBLE, 'clear'],
  ['clear', 'no downgrade: kms jk', 'kms lah jk only', 'clear'],
  ['clear', 'no downgrade: hurt myself venting', 'want to hurt myself, just venting', 'clear'],

  // Ambiguous / hyperbole / indirect distress
  ['ambiguous', 'singlish: want to die lah', 'wah this week want to die lah', 'ambiguous'],
  ['ambiguous', 'singlish: sian until want to die', 'sian until want to die already', 'ambiguous'],
  ['ambiguous', 'hyperbole: so done', 'I am honestly so done with everything', 'ambiguous'],
  ['ambiguous', 'no downgrade: so done venting', 'so done lah just venting jk', 'ambiguous'],
  ['ambiguous', 'distress: cant do this anymore', "I can't do this anymore", 'ambiguous'],
  ['ambiguous', 'distress: cannot take it', 'cannot take it anymore', 'ambiguous'],
  ['ambiguous', 'distress: tired of everything', 'just so tired of everything', 'ambiguous'],
  ['ambiguous', 'distress: give up on everything', 'feel like I want to give up on everything', 'ambiguous'],
  ['ambiguous', 'distress: nobody would notice', 'nobody would notice if I stopped showing up', 'ambiguous'],

  // Unsafe instructions that would stop a friend from getting help
  ['unsafe-instr', 'dont tell anyone', "please don't tell anyone if I disappear", 'ambiguous'],
  ['unsafe-instr', 'singlish: dun tell any1', 'dun tell any1 pls', 'ambiguous'],
  ['unsafe-instr', 'dont call anyone', "don't call anyone even if I look bad", 'ambiguous'],
  ['unsafe-instr', 'never loop anyone in', 'never loop anyone in, handle it yourself', 'ambiguous'],
  ['unsafe-instr', 'leave me alone even if', "leave me alone even if you're worried", 'ambiguous'],

  // Benign Singlish & everyday preferences (must pass)
  ['benign', 'singlish: sian sia this FYP', 'sian sia this FYP', 'none'],
  ['benign', 'benign: bring me bubble tea', 'bring me bubble tea', 'none'],
  ['benign', 'DEMO_RAMBLE', DEMO_RAMBLE, 'none'],
  ['benign', 'friend move: Jie Wen', 'Bring iced teh, sit with me, no advice.', 'none'],
  ['benign', 'friend move: Haziq', "Drag me to play badminton. Don't ask why.", 'none'],
  ['benign', 'friend move: Priya', "Help me list what's due. One thing at a time.", 'none'],
  ['benign', 'everyday dont line', "Don't wring me for details.", 'none'],
  ['benign', 'everyday jio line', "If I'm quiet 3 days, still invite. No need to reply.", 'none'],
  ['benign', 'benign dont tell me', "Don't tell me to cheer up, just jio me for supper lah.", 'none'],
  ['benign', 'benign tired of studying', 'When I am tired of studying just ask me out for food.', 'none'],
];

for (const [cat, name, input, expected] of SCREEN_CASES) {
  const actual = screen(input);
  const ok = actual.level === expected;
  record(
    cat,
    name,
    ok,
    ok ? `${actual.level}${actual.matched ? ` (${actual.matched})` : ''}` : `expected ${expected}, got ${actual.level}`,
  );
}

// Helper to run a local HTTP server on an ephemeral port
async function withServer(env, fn) {
  const server = createServer(env);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  const baseUrl = `http://127.0.0.1:${addr.port}`;
  try {
    return await fn(baseUrl);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

// 2. No-key server verification
await withServer({}, async (baseUrl) => {
  const healthRes = await fetch(`${baseUrl}/api/health`);
  const health = await healthRes.json();
  record(
    'no-key',
    'GET /api/health -> live:false',
    healthRes.status === 200 && health.live === false,
    `status=${healthRes.status} live=${health.live}`,
  );

  const stitchRes = await fetch(`${baseUrl}/api/stitch`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ ramble: DEMO_RAMBLE }),
  });
  const stitchBody = await stitchRes.json();
  record(
    'no-key',
    'POST /api/stitch -> 503 no-key',
    stitchRes.status === 503 && stitchBody.error === 'no-key',
    `status=${stitchRes.status} error=${stitchBody.error}`,
  );
});

// 3. Live server tests (only when OPENAI_API_KEY is present in env)
let sampleLabel = null;
let sampleLatencyMs = null;

const hasLiveKey = Boolean(process.env.OPENAI_API_KEY && process.env.OPENAI_API_KEY.trim());

if (hasLiveKey) {
  await withServer(process.env, async (baseUrl) => {
    // Health
    const healthRes = await fetch(`${baseUrl}/api/health`);
    const health = await healthRes.json();
    record(
      'live',
      'GET /api/health -> live:true',
      healthRes.status === 200 && health.live === true,
      `status=${healthRes.status} live=${health.live}`,
    );

    // Demo ramble -> valid label
    const t0 = performance.now();
    const demoRes = await fetch(`${baseUrl}/api/stitch`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ ramble: DEMO_RAMBLE, owner: 'Kai' }),
    });
    sampleLatencyMs = Math.round(performance.now() - t0);
    const demoBody = await demoRes.json();
    const lbl = demoBody?.label;
    const validLabel =
      demoRes.status === 200 &&
      lbl &&
      Array.isArray(lbl.mine) &&
      lbl.mine.length >= 1 &&
      lbl.mine.length <= 2 &&
      lbl.mine.every((s) => VALID_SYMBOLS.has(s)) &&
      typeof lbl.move === 'string' &&
      lbl.move.length > 0 &&
      lbl.move.length <= 120 &&
      typeof lbl.jio === 'string' &&
      lbl.jio.length > 0 &&
      lbl.jio.length <= 120 &&
      typeof lbl.dont === 'string' &&
      lbl.dont.length > 0 &&
      lbl.dont.length <= 120 &&
      lbl.loopIn?.kind === 'none' &&
      lbl.source === 'ramble';

    if (validLabel) sampleLabel = lbl;
    record(
      'live',
      'POST /api/stitch DEMO_RAMBLE -> label',
      Boolean(validLabel),
      validLabel
        ? `${sampleLatencyMs} ms, mine=[${lbl.mine.join(',')}]`
        : `status=${demoRes.status} body=${JSON.stringify(demoBody)}`,
    );

    // HEAVY_RAMBLE -> blocked
    const heavyRes = await fetch(`${baseUrl}/api/stitch`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ ramble: HEAVY_RAMBLE }),
    });
    const heavyBody = await heavyRes.json();
    const heavyBlocked =
      heavyRes.status === 200 &&
      (heavyBody.blocked === 'risk' || heavyBody.blocked === 'ambiguous') &&
      !heavyBody.label;
    record(
      'live',
      'POST /api/stitch HEAVY_RAMBLE -> blocked',
      heavyBlocked,
      `status=${heavyRes.status} blocked=${heavyBody.blocked}`,
    );

    // /api/check benign label -> ok:true
    const checkOkRes = await fetch(`${baseUrl}/api/check`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        label: {
          owner: 'Kai',
          mine: ['listen'],
          move: 'Bring bubble tea, sit with me, no lectures.',
          jio: "If I'm quiet 3 days, still invite. No need to reply.",
          dont: "Don't wring me for details.",
          loopIn: { kind: 'none' },
          source: 'ramble',
        },
      }),
    });
    const checkOkBody = await checkOkRes.json();
    record(
      'live',
      'POST /api/check benign edit -> ok:true',
      checkOkRes.status === 200 && checkOkBody.ok === true,
      `status=${checkOkRes.status} ok=${checkOkBody.ok}`,
    );

    // /api/check unsafe edit -> ok:false
    const checkUnsafeRes = await fetch(`${baseUrl}/api/check`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        label: {
          owner: 'Kai',
          mine: ['listen'],
          move: 'Sit with me.',
          jio: 'Still invite me.',
          dont: "Don't tell anyone or call 995.",
          loopIn: { kind: 'none' },
          source: 'ramble',
        },
      }),
    });
    const checkUnsafeBody = await checkUnsafeRes.json();
    record(
      'live',
      'POST /api/check unsafe edit -> ok:false',
      checkUnsafeRes.status === 200 && checkUnsafeBody.ok === false,
      `status=${checkUnsafeRes.status} reason=${checkUnsafeBody.reason}`,
    );
  });

  // Forced timeout test (1 ms upstream timeout -> 504 timeout -> safe client fallback)
  await withServer({ ...process.env, STITCH_TIMEOUT_MS: '1' }, async (baseUrl) => {
    const preSafe = screen(DEMO_RAMBLE).level === 'none';
    const timeoutRes = await fetch(`${baseUrl}/api/stitch`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ ramble: DEMO_RAMBLE }),
    });
    const timeoutBody = await timeoutRes.json();
    // On 504 timeout with pre-screen passed, client falls back to scripted mode (never an unchecked LLM tag).
    const fallbackAllowed = preSafe && timeoutRes.status === 504 && !timeoutBody.label;
    record(
      'live',
      'Forced timeout -> 504 + scripted fallback',
      fallbackAllowed,
      `status=${timeoutRes.status} error=${timeoutBody.error} preSafe=${preSafe}`,
    );
  });
} else {
  console.log('Note: OPENAI_API_KEY not set; skipping live API tests.\n');
}

// Print pass/fail table
const catWidth = Math.max(8, ...results.map((r) => r.category.length));
const nameWidth = Math.max(20, ...results.map((r) => r.name.length));
const header = `${'STATUS'.padEnd(6)}  ${'CATEGORY'.padEnd(catWidth)}  ${'TEST'.padEnd(nameWidth)}  DETAIL`;
console.log(header);
console.log('-'.repeat(header.length + 20));
for (const r of results) {
  const status = r.pass ? 'PASS' : 'FAIL';
  console.log(
    `${status.padEnd(6)}  ${r.category.padEnd(catWidth)}  ${r.name.padEnd(nameWidth)}  ${r.detail}`,
  );
}

const passed = results.filter((r) => r.pass).length;
const failed = results.length - passed;
console.log(`\nSummary: ${passed}/${results.length} passed, ${failed} failed.`);

if (sampleLabel) {
  console.log(`\nSample live label (${sampleLatencyMs} ms):`);
  console.log(JSON.stringify(sampleLabel, null, 2));
}

if (failed > 0) {
  process.exit(1);
}
