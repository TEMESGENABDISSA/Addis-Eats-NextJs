// Newman runner for the Postman collection.
// The password comes from TEST_PASSWORD (CI secret) or falls back to the
// documented seed password — it is never stored in the committed files.
import newman from "newman";
import { existsSync, mkdirSync } from "node:fs";

const password = process.env.TEST_PASSWORD ?? "password123";

// The real environment file is gitignored. Fall back to the committed
// example so a clean clone runs the suite with zero setup.
const environment = existsSync("postman/local.postman_environment.json")
  ? "postman/local.postman_environment.json"
  : "postman/local.postman_environment.example.json";

mkdirSync("reports", { recursive: true });

newman.run(
  {
    collection: "postman/addis-eats.postman_collection.json",
    environment,
    envVar: [{ key: "password", value: password }],
    reporters: ["cli", "htmlextra"],
    reporter: {
      htmlextra: { export: "reports/api-tests.html" },
    },
    timeout: 30_000,
  },
  (err, summary) => {
    if (err) {
      console.error(err);
      process.exit(1);
    }
    const failed = summary.run.stats.assertions.failures;
    console.log(
      `\n${summary.run.stats.requests.total} requests, ` +
        `${summary.run.stats.assertions.total} assertions, ` +
        `${failed} failed`,
    );
    process.exit(failed ? 1 : 0);
  },
);
