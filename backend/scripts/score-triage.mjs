// Prompt-evaluation run: scores the triage prompt against triage.cases.json.
// Uses the fake by default (free, offline); set AI_PROVIDER=openai and
// OPENAI_API_KEY to score the real model — a deliberate run, not CI.
// Usage: npm run build && node scripts/score-triage.mjs
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const root = join(dirname(fileURLToPath(import.meta.url)), "..");

const { FakeAiService } = require(join(root, "dist/ai/fake-ai.service.js"));
const { OpenAiService } = require(join(root, "dist/ai/openai-ai.service.js"));
const { ConfigService } = require(join(root, "node_modules/@nestjs/config"));
const { loadPrompt } = require(join(root, "dist/ai/prompts.js"));

const cases = JSON.parse(
  readFileSync(join(root, "src/ai/prompts/triage.cases.json"), "utf8"),
);

const ai =
  process.env.AI_PROVIDER === "openai"
    ? new OpenAiService(new ConfigService())
    : new FakeAiService();

const system = loadPrompt("triage.system.md");
let pass = 0;
const misses = [];

for (const c of cases) {
  const res = await ai.complete({
    system,
    user: c.text,
    maxTokens: 40,
    temperature: 0,
  });
  let got;
  try {
    got = JSON.parse(res.text);
  } catch {
    got = null;
  }
  const ok =
    got &&
    got.category === c.expect.category &&
    (c.expect.urgency === undefined || got.urgency === c.expect.urgency);
  if (ok) pass++;
  else misses.push({ text: c.text, expect: c.expect, got });
}

const score = Math.round((pass / cases.length) * 100);
console.log(`triage score: ${pass}/${cases.length} (${score}%)`);
for (const m of misses) {
  console.log(`  MISS  "${m.text}"  expect ${JSON.stringify(m.expect)} got ${JSON.stringify(m.got)}`);
}
process.exit(score >= 80 ? 0 : 1);
