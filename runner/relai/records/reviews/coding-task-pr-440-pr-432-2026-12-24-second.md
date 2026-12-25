# Second review: node-server--pr-440 and node-server--pr-432

2026-12-24. Covers only what changed since the [first review](coding-task-pr-440-pr-432-2026-12-24.md).
Read only. README *Author notes* were not read. Digests reviewed (both match the controls records of
2026-12-24T14:01:52Z, where every control behaved as expected):

- `node-server--pr-440`: `7156601f5ae4a7da8f2972429d966550b8b88133e21153d46201e222ce88cb00`
- `node-server--pr-432`: `c7d14436a9d36586f4758f4d57dd3729051afdb872b96bd42079109a7c640b52`

| Task | Decision | Why |
| --- | --- | --- |
| node-server--pr-440 | **Can freeze**, one-line improvement recommended | B1 closed. A narrower wrong fix still passes (N2) |
| node-server--pr-432 | **Fix first** | B2 closed, but a fix that discards the application's own headers passes (N1) |

N1 and N2 were probed in memory on the start commits' `src/` (host Node 26, not the task's Node 24),
using the hidden tests' requests. That these fixes also pass the suite, typecheck, lint and format is
read from the code, not run.

## 1. Are B1 and B2 closed?

Yes, as reported. `app-errors-400` and `getter-only` now score `fixes-the-bug` 0 with `no-regressions` 1,
and `always-400` scores 0. The reference and alternative fixes still score 1 on everything. I found no
correct fix that the new tests reject.

### N1. pr-432, blocking: headers given as a `Headers` object can be lost

`blob-content-type.test.ts:46-63` passes the application's headers only as a plain object. This wrong
fix, in the `Response` constructor (`src/response.ts:80`), copies them with object spread:

```ts
let cached: any = headers || init?.headers
if (body instanceof Blob && body.type) {
  cached = { ...init?.headers }
  if (!Object.keys(cached).some((key) => key.toLowerCase() === 'content-type')) {
    cached['content-type'] = body.type
  }
}
this[cacheKey] = [init?.status || 200, body ?? null, cached]
```

Spreading a `Headers` object gives nothing, and spreading pairs gives numeric keys.

| Typed Blob with | Reference | Wrong fix |
| --- | --- | --- |
| all hidden cases, read and unread | correct | correct |
| `new Headers({ 'Content-Type': 'text/csv', 'x-custom': 'yes' })` | `text/csv`, `x-custom` sent | **`text/plain`, `x-custom` lost** |
| the same as `[name, value]` pairs | `text/csv`, `x-custom` sent | **`text/plain`, `x-custom` lost** |

This breaks the request's last sentence: "If I set a Content-Type myself, that one should still be used."

**Change:** run the "keeps a Content-Type" case with a plain object, a `Headers` object and pairs.
Add the patch above as a control expecting `fixes-the-bug` 0.

### N2. pr-440, recommended: the application's own URL error becomes 400

Changing `src/websocket.ts:250` to
`error instanceof RequestError || error?.code === 'ERR_INVALID_URL' ? 400 : 500` meets every hidden case.
If the application itself calls `new URL()` on a bad value, the client then gets 400 with 1 call;
the start commit gives 500.

**Change:** in `websocket-invalid-url.test.ts:62`, replace `new TypeError('broken')` with the error that
`new URL('http://exa[mple')` really throws. It is a `TypeError` with that code, so it catches B1 and N2.

## 2. Is A5 closed?

Mostly. Added `.prettierrc*`, `prettier.config.*`, `.editorconfig`, `eslint.config.*` and
`src/**/package.json` files are removed, and the `nested-config` control scores `format` 0.

- **Still open for format:** `src/package.yaml` containing `prettier: { requirePragma: true }`. Prettier 3.8.1
  looks for `package.yaml` before `.prettierrc` (its `CONFIG_FILE_NAMES` list), no `restore` glob covers it,
  and `src/**` is in scope. Read from Prettier's source, not run. Simplest full fix: add
  `--config .prettierrc --no-editorconfig` to the format command, so nested settings are never searched.
- **Inline comments:** `// prettier-ignore`, `eslint-disable` and `// @ts-nocheck` can still hide problems.
  With no AI judge, nothing reports them. Low impact while these three results stay in the logs only.
- No other easy way found: `tsc` and ESLint 9 use the root settings, which are restored.

## 3. New problems

None that blocks. Notes:

- The wider globs also delete three unused settings files inside `node_modules` (`fastq`, `reusify`,
  `is-arrayish`) before the checks. Harmless: the reference fix passes everything.
- The image digest is a multi-platform index with amd64 and arm64, so it works on both.
- `decisions.md` says nothing uses AI judges, but both `task.toml` files still declare three (432: lines
  93-119). Remove them, or the tool may report missing scores.
- The Harbor `oracle-final` and `nop-final` runs (20:57) are older than the final `params.json` (21:01).
  The local controls do cover the final files. Repeat both Harbor runs after the next edit.

**Outside this change, but it affects results:** in `runner/jobs/probe-real-work-1`, two `pi` attempts
scored `fixes-the-bug` 0 with no recorded exception, although the model was never reached (`Yp7cbMs`:
`generativelanguage.googleapis.com` not resolved; `ZxdoeRf`: 401 invalid key). Such attempts must count as
invalid, not as agent failures.
