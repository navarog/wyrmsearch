// Browser smoke tests against the production build, served locally under the
// site's real base path. Run "npm run build" first, then "npm run test:e2e".
import { defineConfig } from "@playwright/test";
import { basePath } from "./scripts/serve-build.mjs";

const port = Number(process.env.E2E_PORT || 4220);

// The tests of the window widths in e2e/printings.spec.mjs, by their title. There are
// few of them and each makes a page wider pixel by pixel: most of a minute on GitHub's
// machines, where another test takes a few seconds. The first of them begins at the
// narrowest window the spec visits, 320 px.
const WIDTHS = /the two printings fit their card at every window width from \d+ to \d+ px/;
const FIRST_WIDTHS = /the two printings fit their card at every window width from 320 to \d+ px/;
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
  // Four lists of tests, in this order. The workflow runs the tests as shards, and
  // Playwright deals them as they stand here, as many to each shard, whatever time a
  // test takes; a shard's job then runs its tests two at a time, in this order. While
  // the tests of the widths stood among the desktop's tests all of them were in one
  // shard, whose job took seven and a half minutes (.github/workflows/deploy.yml has
  // the measure).
  //
  // So they are lists of their own. The tests at the two window sizes are as many at
  // one size as at the other, and all the tests of the widths but the first stand
  // between them, where the list is cut after half the shards: with six shards the
  // third ends on half of the tests of the widths or on one fewer, and the fourth
  // begins with the others. The first of them stands at the head of the whole list,
  // and that is what keeps the third shard at half of them. With all of them in the
  // middle it ended on one more than half, an odd number: two at a time, the last of
  // them ran alone, and the job waited most of a minute for it.
  //
  // They run as before: once each, with the desktop's settings. Every other test runs
  // at both sizes, as before. test/width-tests-shards.test.mjs holds the dealing.
  projects: [
    { name: "widths-first", grep: FIRST_WIDTHS, use: DESKTOP },
    { name: "phone", grepInvert: WIDTHS, use: { browserName: "chromium", viewport: { width: 390, height: 844 }, hasTouch: true } },
    { name: "widths-rest", grep: WIDTHS, grepInvert: FIRST_WIDTHS, use: DESKTOP },
    { name: "desktop", grepInvert: WIDTHS, use: DESKTOP },
  ],
  webServer: {
    command: `node scripts/serve-build.mjs build ${port}`,
    url: `http://127.0.0.1:${port}${basePath()}`,
    reuseExistingServer: false,
    timeout: 30_000,
  },
});
