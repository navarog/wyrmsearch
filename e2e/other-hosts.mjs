// For a browser context that a test makes by hand (`browser.newContext()`),
// to open an address a second time in a fresh browser. The contexts of the
// fixtures stop every request to a host that is not the site's own
// (e2e/fixtures.mjs); one made by hand has none of their routes.
// `stopOtherHosts` gives it the same stop, so that nothing can leave from it:
// no hit to Google, no count (src/count/count.mjs) and no request to anyone
// else. e2e/other-hosts.spec.mjs holds it.

/**
 * Stops every request of `context` to a host that is not the one of `own`
 * (an address of the build under test) before it leaves, and keeps its
 * address in `context.elsewhere`.
 */
export async function stopOtherHosts(context, own) {
  const { origin } = new URL(own);
  context.elsewhere = [];
  await context.route(
    (url) => url.origin !== origin,
    (route) => {
      context.elsewhere.push(route.request().url());
      return route.abort("blockedbyclient");
    }
  );
}
