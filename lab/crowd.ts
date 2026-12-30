import { spawn } from 'node:child_process';
import { request } from 'node:http';
import { codeOf, newKeys, seal, type Words } from '../packages/wire/src/index.ts';

/** How long does a line need from the laptop to all phones of a full hall? */
const PHONES = Number(process.argv[2] ?? 500);
const LINES = 40;
const PORT = 3977;
const base = `http://127.0.0.1:${PORT}`;
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const server = spawn(process.execPath, ['apps/api/src/main.ts'], {
  env: { ...process.env, PORT: String(PORT), REQUESTS_PER_MINUTE: '100000' },
  stdio: 'ignore',
});
try {
  while (!(await fetch(`${base}/api/health`).catch(() => undefined))?.ok) await wait(50);
  const keys = await newKeys();
  const code = await codeOf(keys.public);
  const sent: number[] = [];
  const delays: number[] = [];
  let open = 0;
  let bytes = 0;
  for (let i = 0; i < PHONES; i++) {
    request(`${base}/api/halls/${code}/stream?lang=en`, { agent: false }, (response) => {
      open++;
      response.setEncoding('utf8').on('data', (chunk: string) => {
        bytes += chunk.length;
        for (const [, id] of chunk.matchAll(/line (\d+) /g))
          delays.push(performance.now() - (sent[Number(id)] as number));
      });
      response.on('error', () => {});
    })
      .on('error', () => {})
      .end();
  }
  while (open < PHONES) await wait(20);
  bytes = 0;
  for (let i = 0; i < LINES; i++) {
    const text = `line ${i} and some more words that somebody says in one breath`;
    const lines = [{ id: i, at: Date.now(), text, done: true }];
    const note: Words = {
      hall: code,
      n: i,
      at: Date.now(),
      kind: 'words',
      lang: 'en',
      by: 'voice',
      whole: false,
      lines,
    };
    const body = JSON.stringify({ notes: [await seal(note, { keys })] });
    sent[i] = performance.now();
    await fetch(`${base}/api/halls/${code}/notes`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body,
    });
    await wait(200);
  }
  await wait(500);
  delays.sort((a, b) => a - b);
  const at = (part: number) => (delays[Math.floor(delays.length * part)] ?? 0).toFixed(0);
  console.log(
    `${PHONES} phones, ${LINES} lines: ${delays.length} of ${PHONES * LINES} arrived,`,
    `half within ${at(0.5)} ms, 99 of 100 within ${at(0.99)} ms,`,
    `${(bytes / PHONES / LINES).toFixed(0)} bytes for each line and phone`,
  );
} finally {
  server.kill();
}
process.exit(0);
