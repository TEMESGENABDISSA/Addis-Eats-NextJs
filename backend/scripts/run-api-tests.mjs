// Newman runner for the Postman collection.
// The password comes from TEST_PASSWORD (CI secret) or falls back to the
// documented seed password — it is never stored in the committed files.
import newman from "newman";

const password = process.env.TEST_PASSWORD ?? "password123";

newman.run(
  {
    collection: "postman/addis-eats.postman_collection.json",
    environment: "postman/local.postman_environment.json",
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
    const { failures } = summary.run.stats;
    console.log(
      `\n${summary.run.stats.requests.total} requests, ` +
        `${summary.run.stats.assertions.total} assertions, ` +
        `${failures} failed`,
    );
    process.exit(failures ? 1 : 0);
  },
);
