# The voice page contract

`npm test` runs both suites. They are the gate for every edit to a clinic voice
page's prompt: run them before a page goes anywhere.

- `test/prompt.test.js` reads the template page's prompt and checks that every
  rule a caller depends on is still in it, for every clinic in the file.
- `test/page.test.js` reads a whole page rather than only the system prompt, so it
  can check a page that keeps its rules in a separate block:
  `node test/page.test.js path/to/index.html`.

## Before you deploy

The live Negm page is served by a Cloudflare Worker that carries a copy of the page
inside its own script. Editing `negm/index.html` in the demo repo does not change
what a visitor sees. The order is:

1. edit the file
2. `node test/page.test.js <that file>` and report the number
3. redeploy the Worker with the new file embedded

If a check fails, fix the prompt, or tell the owner of the check that the check is
wrong. Do not delete the check to go green.
