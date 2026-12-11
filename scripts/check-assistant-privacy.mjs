#!/usr/bin/env node
// Guards the "Chat Now" assistant's privacy promise: Krishan's email,
// phone number and other contact identifiers must never be in what the
// model can see, and every reply must be scrubbed on the way out. Run as
// part of `npm run lint`, so a future edit that pastes contact details back
// into the knowledge base (or lets the two hand-kept copies drift) fails
// the same way a type error would.
//
// Checks:
// 1. The system prompt in api/_lib/assistant-knowledge.ts and the inlined
//    copy in api/chat.ts are identical (see api/chat.ts for why it's inlined).
// 2. The redaction block in api/_lib/chat.ts and api/chat.ts is identical.
// 3. Nothing shaped like an email address or a phone number appears in the
//    prompt, or in any user-facing string in the chat server files.
// 4. redactPersonalInfo really removes common extraction outputs and leaves
//    ordinary resume text (dates, percentages) alone.
import { readFileSync } from 'node:fs';
import { strict as assert } from 'node:assert';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const read = (p) => readFileSync(path.join(root, p), 'utf8');

function extract(file, regex, label) {
  const m = read(file).match(regex);
  if (!m) throw new Error(`${file}: could not find ${label}`);
  return m[1];
}

const PROMPT_RE = /function buildAssistantSystemPrompt\(\): string \{\n  return `([\s\S]*?)`;\n\}/;
const REDACT_RE = /(const REDACTED_CONTACT[\s\S]*?\n\}\n)/;

const promptLib = extract('api/_lib/assistant-knowledge.ts', PROMPT_RE, 'buildAssistantSystemPrompt');
const promptProd = extract('api/chat.ts', PROMPT_RE, 'buildAssistantSystemPrompt');
assert.equal(promptProd, promptLib, 'Assistant system prompt drifted between api/_lib/assistant-knowledge.ts and api/chat.ts');

const redactLib = extract('api/_lib/chat.ts', REDACT_RE, 'the redaction block').replace('export function', 'function');
const redactProd = extract('api/chat.ts', REDACT_RE, 'the redaction block');
assert.equal(redactProd, redactLib, 'redactPersonalInfo drifted between api/_lib/chat.ts and api/chat.ts');

const EMAIL = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i;
const PHONE = /\+?\d[\d\s().-]{8,}\d/;
for (const file of ['api/_lib/assistant-knowledge.ts', 'api/_lib/chat.ts', 'api/chat.ts', 'dev/chat-plugin.ts']) {
  read(file).split('\n').forEach((line, i) => {
    assert.ok(!EMAIL.test(line), `${file}:${i + 1} contains an email address; the assistant must never see or send one`);
    const phone = line.match(PHONE);
    assert.ok(!phone || phone[0].replace(/\D/g, '').length < 10, `${file}:${i + 1} contains a phone-like number`);
  });
}

// Evaluate the real redaction block (types stripped) and exercise it.
const js = redactLib.replace(/\(text: string\): string/, '(text)');
const redactPersonalInfo = new Function(`${js}; return redactPersonalInfo;`)();
const leaks = [
  'Sure! Email him at someone@example.com.',
  'It is someone (at) example (dot) com',
  'someone [at] example [dot] com',
  'someone at example dot com',
  'Call +91 98765 43210 anytime',
  'His number is 9876543210.',
  'Try (987) 654-3210',
  '+1-202-555-0143',
];
for (const text of leaks) {
  const out = redactPersonalInfo(text);
  assert.ok(!/\d{3}.?\d{3}.?\d{4}|example/.test(out), `redaction missed: "${text}" -> "${out}"`);
}
const safe = [
  'He worked at Vineforce from April 2024 to February 2026.',
  'BCA, 2021 – 2024, 86.4%.',
  'He works at Ariel. He builds HRMS modules.',
  'Find him on github.com/krishanmurariji or linkedin.com/in/krishansinghmurari.',
];
for (const text of safe) {
  assert.equal(redactPersonalInfo(text), text, `redaction changed safe text: "${text}"`);
}

console.log('Assistant privacy checks passed (prompt + redaction in sync, no contact data, redaction works).');
