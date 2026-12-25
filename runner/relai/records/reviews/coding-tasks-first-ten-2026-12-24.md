# Review of the eight tasks added on 2026-12-24

By a second agent that did not write the tasks. It ran its own wrong solutions in the offline containers. Nothing was locked at that time.

| # | Task | What it found | What changed |
|---|---|---|---|
| 1 | hono--pr-5637 | A fix that only skips a row's pending update passed. One row updating after the reorder still broke the order | New test, new sentence in the request, control `skip-child-update` |
| 2 | hono--pr-5637 | Clearing the last row's next node passed, but put a row that appears later in the wrong place | New test, control `last-undefined` |
| 3 | node-server--pr-438 | Calling `onFound` a little too early, or copying headers one by one, passed but lost `Last-Modified` or a second cookie | Both headers are tested, controls `before-last-modified` and `merge-set` |
| 4 | hono--pr-5639 | With `typ` set, a token with a `crit` header was accepted. So was `text/at+jwt` | Both are tested, controls `skips-crit` and `last-part` |
| 5 | All five Hono tasks | One of Hono's own tests ("Time in seconds") fails by chance, in 1 of 17 full runs | Left out of the suite, listed in the profile |
| 6 | hono--pr-5790 | Joining the parts into one text passed, but a `Suspense` inside the async part never finished | New test, control `joined` |
| 7 | node-server--pr-420 | A 500 with the application's own headers passed, but the client got a cut-off answer | The 500 must be complete, control `app-headers` |
| 8 | node-server--pr-441 | The request said "disconnects". The real fix only notices a reset connection | The request now says so |
| 9 | hono--pr-5639 | The request named the error only for a missing `typ`, not for a wrong one | The request names it for both |
| 10 | node-server--pr-438 | Each server test took about 4 of its 5 seconds, because a connection stayed open | The connection is closed, so the file takes under a second |

Also added: an error response without a body, and two more invalid bodies on a successful response (hono--pr-5809, control `always-body`).

Left as it is:
- hono--pr-5634: `X-Powered-By` is still removed with `overwrite: false`. The request doesn't mention it and the tests don't check it, so no solution is punished.
- node-server--pr-441: what happens to the signal when the application itself crashes isn't tested. Hono normally handles its own errors.

It found no leaks of the real fix, and no test that depends on internal code. Five of the reference fixes were repeated under heavy load and passed every time.
