import Handlebars from "handlebars";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

// santim → "Br 240.00" style, matching the Day 52 frontend helper.
export function formatEtb(santim: number): string {
  return new Intl.NumberFormat("en-ET", {
    style: "currency",
    currency: "ETB",
  }).format(santim / 100);
}

// Compiled once per process. Handlebars escapes {{var}} by default —
// a customer named O'Brien or a restaurant with a bracket must not be
// able to break the markup.
const compiled = new Map<string, HandlebarsTemplateDelegate>();
type HandlebarsTemplateDelegate = Handlebars.TemplateDelegate;

function templatesDir(): string {
  const candidates = [
    join(__dirname, "templates"), // dist/notifications/templates
    join(process.cwd(), "dist", "notifications", "templates"),
    join(process.cwd(), "src", "notifications", "templates"),
  ];
  const dir = candidates.find((d) => existsSync(join(d, "order-confirmed.hbs")));
  if (!dir) throw new Error("notification templates not found");
  return dir;
}

let partialsRegistered = false;

function ensurePartials(dir: string): void {
  if (partialsRegistered) return;
  const partialDir = join(dir, "partials");
  for (const name of ["header", "footer"]) {
    Handlebars.registerPartial(
      name,
      readFileSync(join(partialDir, `${name}.hbs`), "utf8"),
    );
  }
  Handlebars.registerHelper("formatEtb", formatEtb);
  partialsRegistered = true;
}

export function renderTemplate(name: string, context: object): string {
  const dir = templatesDir();
  ensurePartials(dir);

  let tpl = compiled.get(name);
  if (!tpl) {
    tpl = Handlebars.compile(readFileSync(join(dir, name), "utf8"));
    compiled.set(name, tpl);
  }
  return tpl(context);
}
