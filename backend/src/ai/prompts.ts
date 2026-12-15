import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

// Prompts are code: files under version control, diffable in review,
// testable against a fixture set — never string literals in a service.
function promptsDir(): string {
  const candidates = [
    join(__dirname, "prompts"), // dist/ai/prompts
    join(process.cwd(), "dist", "ai", "prompts"),
    join(process.cwd(), "src", "ai", "prompts"),
  ];
  const dir = candidates.find((d) => existsSync(join(d, "triage.system.md")));
  if (!dir) throw new Error("AI prompt files not found");
  return dir;
}

const cache = new Map<string, string>();

export function loadPrompt(name: string): string {
  let text = cache.get(name);
  if (!text) {
    text = readFileSync(join(promptsDir(), name), "utf8");
    cache.set(name, text);
  }
  return text;
}
