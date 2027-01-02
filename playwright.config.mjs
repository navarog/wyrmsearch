// Browser smoke tests against the production build, served locally under the
// site's real base path. Run "npm run build" first, then "npm run test:e2e".
import { defineConfig } from "@playwright/test";
import { basePath } from "./scripts/serve-build.mjs";

const port = Number(process.env.E2E_PORT || 4220);

// The tests of the window widths in e2e/printings.spec.mjs, by their title. There are
// few of them and each makes a page wider pixel by pixel: most of a minute on GitHub's
// machines, where another test takes a few seconds.
const WIDTHS = /the two printings fit their card at every window width from \d+ to \d+ px/;
const DESKTOP = { browserName: "chromium", viewport: { width: 1280, height: 800 } };

export default defineConfig({
  testDir: "e2e",
  testMatch: "**/*.spec.mjs",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: 0,
  reporter: process.env.CI ? [["list"], ["github"]] : "list",
  use: {
    baseURL: `http://127.0.0.1:${port}${basePath()}`,
    reducedMotion: "reduce",
    trace: "retain-on-failure",
  },
  // Three lists of tests, in this order. The workflow runs the tests as shards, and
  // Playwright deals them as they stand here, as many to each shard, whatever time a
  // test takes. So the tests of the widths are a list of their own between the tests at
  // the two window sizes, which are as many at one size as at the other: the middle of
  // the whole list falls among them, and with an even number of shards one shard gets
  // the first of them and the next shard the rest, each beside tests of a few seconds.
  // While they stood among the desktop's tests all of them were in one shard, whose job
  // took seven and a half minutes (.github/workflows/deploy.yml has the measure). They
  // run as before: once, with the desktop's settings. Every other test runs at both
  // sizes, as before. test/width-tests-shards.test.mjs holds the dealing.
  projects: [
    { name: "phone", grepInvert: WIDTHS, use: { browserName: "chromium", viewport: { width: 390, height: 844 }, hasTouch: true } },
    { name: "widths", grep: WIDTHS, use: DESKTOP },
    { name: "desktop", grepInvert: WIDTHS, use: DESKTOP },
  ],
  webServer: {
    command: `node scripts/serve-build.mjs build ${port}`,
    url: `http://127.0.0.1:${port}${basePath()}`,
    reuseExistingServer: false,
    timeout: 30_000,
  },
});
