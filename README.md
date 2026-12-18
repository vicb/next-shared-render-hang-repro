# A hung render or revalidation blocks a page until the server restarts

Next.js shares pending ISR renders and `"use cache"` fills across requests, and removes them only when they settle. If one never settles, every later request for the same page joins it, so the page hangs or stays stale until the process restarts. Retrying would succeed, but Next never retries.

The app has two pages, both rendering the result of `getData()` (`lib/data.ts`):

- `app/isr/[slug]`: an ISR page (`revalidate = 2`).
- `app/use-cache/[slug]`: a page that calls `getData()` from a `"use cache"` function.

`getData()` stands in for a data source. A slug ending in `hang-on-call-<n>` hangs on its n-th call, like a `fetch` or a database query that never times out. Every other call returns immediately, so a retry would succeed:

- `hang-on-call-1`: the first render or fill hangs.
- `hang-on-call-2`: the first background revalidation hangs.

`repro-isr.mjs` and `repro-use-cache.mjs` request the pages, give up on each request after a few seconds, and print what they got. They also print how many times `getData()` was called for each page.

## Run

```sh
npm install
npm run build && npm start
npm run repro:isr          # in another terminal
npm run repro:use-cache
```

## Output (next 16.5.3)

### `npm run repro:isr`

#### 1. The first render hangs

| Step                                  | Current                         | Expected                              | Comment                                                        |
| ------------------------------------- | ------------------------------- | ------------------------------------- | -------------------------------------------------------------- |
| GET /isr/hang-on-call-1               | no response after 5s            | no response                           | Renders the page. Its `getData()` call #1 hangs.               |
| GET /isr/hang-on-call-1               | no response after 5s            | isr/hang-on-call-1 (call #2)          | **Bug**: waits for the hung render instead of rendering again. |
| revalidatePath('/isr/hang-on-call-1') | revalidated /isr/hang-on-call-1 | revalidated /isr/hang-on-call-1       |                                                                |
| GET /isr/hang-on-call-1               | no response after 5s            | isr/hang-on-call-1 (call #2 or later) | **Bug**: `revalidatePath()` has no effect.                     |
| `getData("isr/hang-on-call-1")` calls | 1                               | 2 or more                             | **Bug**: `getData()` is never called again.                    |
| GET /isr/ok (control)                 | isr/ok (call #1)                | isr/ok (call #1)                      | Other pages are not affected.                                  |

#### 2. The first background revalidation hangs (revalidate = 2)

| Step                                  | Current                         | Expected                              | Comment                                                                                            |
| ------------------------------------- | ------------------------------- | ------------------------------------- | -------------------------------------------------------------------------------------------------- |
| GET /isr/hang-on-call-2               | isr/hang-on-call-2 (call #1)    | isr/hang-on-call-2 (call #1)          | Renders and caches the page.                                                                       |
| GET /isr/hang-on-call-2 3s later      | isr/hang-on-call-2 (call #1)    | isr/hang-on-call-2 (call #1)          | Stale: served from the cache, and starts a background revalidation. Its `getData()` call #2 hangs. |
| GET /isr/hang-on-call-2               | isr/hang-on-call-2 (call #1)    | isr/hang-on-call-2 (call #1)          | Still stale: should start a new revalidation (call #3).                                            |
| GET /isr/hang-on-call-2 1s later      | isr/hang-on-call-2 (call #1)    | isr/hang-on-call-2 (call #3)          | **Bug**: no new revalidation was started.                                                          |
| revalidatePath('/isr/hang-on-call-2') | revalidated /isr/hang-on-call-2 | revalidated /isr/hang-on-call-2       |                                                                                                    |
| GET /isr/hang-on-call-2 1s later      | isr/hang-on-call-2 (call #1)    | isr/hang-on-call-2 (call #3 or later) | **Bug**: `revalidatePath()` has no effect.                                                         |
| `getData("isr/hang-on-call-2")` calls | 2                               | 3 or more                             | **Bug**: `getData()` is never called again.                                                        |
| GET /isr/ok (control)                 | isr/ok (call #1)                | isr/ok (call #1)                      | Stale: served from the cache, and starts a background revalidation.                                |
| GET /isr/ok 1s later (control)        | isr/ok (call #2)                | isr/ok (call #2)                      | The revalidation worked.                                                                           |

### `npm run repro:use-cache`

#### 1. The first fill hangs

| Step                                        | Current                    | Expected                                    | Comment                                                    |
| ------------------------------------------- | -------------------------- | ------------------------------------------- | ---------------------------------------------------------- |
| GET /use-cache/hang-on-call-1               | no response after 5s       | no response                                 | Fills the cache entry. Its `getData()` call #1 hangs.      |
| GET /use-cache/hang-on-call-1               | no response after 5s       | use-cache/hang-on-call-1 (call #2)          | **Bug**: waits for the hung fill instead of filling again. |
| revalidateTag('hang-on-call-1', 'max')      | revalidated hang-on-call-1 | revalidated hang-on-call-1                  |                                                            |
| GET /use-cache/hang-on-call-1               | no response after 5s       | use-cache/hang-on-call-1 (call #2 or later) | **Bug**: `revalidateTag()` has no effect.                  |
| `getData("use-cache/hang-on-call-1")` calls | 1                          | 2 or more                                   | **Bug**: `getData()` is never called again.                |
| GET /use-cache/ok (control)                 | use-cache/ok (call #1)     | use-cache/ok (call #1)                      | Other entries are not affected.                            |

#### 2. The background revalidation hangs

| Step                                        | Current                            | Expected                                    | Comment                                                                                            |
| ------------------------------------------- | ---------------------------------- | ------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| GET /use-cache/hang-on-call-2               | use-cache/hang-on-call-2 (call #1) | use-cache/hang-on-call-2 (call #1)          | Fills the cache entry.                                                                             |
| revalidateTag('hang-on-call-2', 'max')      | revalidated hang-on-call-2         | revalidated hang-on-call-2                  | Marks the entry stale.                                                                             |
| GET /use-cache/hang-on-call-2               | use-cache/hang-on-call-2 (call #1) | use-cache/hang-on-call-2 (call #1)          | Stale: served from the cache, and starts a background revalidation. Its `getData()` call #2 hangs. |
| GET /use-cache/hang-on-call-2               | use-cache/hang-on-call-2 (call #1) | use-cache/hang-on-call-2 (call #1)          | Still stale: should start a new revalidation (call #3).                                            |
| GET /use-cache/hang-on-call-2 1s later      | use-cache/hang-on-call-2 (call #1) | use-cache/hang-on-call-2 (call #3)          | **Bug**: no new revalidation was started.                                                          |
| revalidateTag('hang-on-call-2', 'max')      | revalidated hang-on-call-2         | revalidated hang-on-call-2                  |                                                                                                    |
| GET /use-cache/hang-on-call-2               | use-cache/hang-on-call-2 (call #1) | stale value                                 | Should start a new revalidation.                                                                   |
| GET /use-cache/hang-on-call-2 1s later      | use-cache/hang-on-call-2 (call #1) | use-cache/hang-on-call-2 (call #3 or later) | **Bug**: `revalidateTag()` has no effect.                                                          |
| `getData("use-cache/hang-on-call-2")` calls | 2                                  | 3 or more                                   | **Bug**: `getData()` is never called again.                                                        |
| revalidateTag('ok', 'max') (control)        | revalidated ok                     | revalidated ok                              |                                                                                                    |
| GET /use-cache/ok (control)                 | use-cache/ok (call #1)             | use-cache/ok (call #1)                      | Stale: served from the cache, and starts a background revalidation.                                |
| GET /use-cache/ok 1s later (control)        | use-cache/ok (call #2)             | use-cache/ok (call #2)                      | The revalidation worked.                                                                           |

The Expected column assumes Next stops waiting for the hung work, right away or after a time limit.

With `npm run dev`, ISR is not affected, because dev renders every request. `"use cache"` behaves the same as with `next start`.

## Prototype fix

`prototype/` has a possible fix as git patches against the Next.js source:

- `next-16.5.3.patch` for `v16.5.3`;
- `next-16.6.0-canary.25.patch` for `v16.6.0-canary.25`, the latest canary when it was written. canary's `Batcher` already drops work once every caller waiting on it has aborted (#102405), but only the image optimizer passes an abort signal, so pages are still affected.

The fix:

- a request that finds pending work older than a limit doesn't join it: it does the work itself and replaces the entry;
- the cleanup only removes its own entry, so the hung work can't remove its replacement;
- requests already waiting on pending work stop waiting when it reaches the limit, and do the work or join its replacement;
- when pending work that a request joined fails while it is still registered (its request was cancelled), it is evicted and marked as abandoned: every request waiting on it retries.

It applies to `Batcher` (ISR `ResponseCache`) and to `use-cache-wrapper` (pending fills and background revalidations), with unit tests for `Batcher`. The limit is `SHARED_WORK_LIMIT_MS` (default: 60000); a real fix would take it from the config.

To try it, build Next.js with the patch, then install it in the repro:

```sh
# in a clone of vercel/next.js
git checkout v16.5.3
git apply /path/to/repro/prototype/next-16.5.3.patch
pnpm install && pnpm build --filter=next
cd packages/next && npm pack   # creates next-16.5.3.tgz

# in the repro
rm -rf node_modules/next && mkdir node_modules/next
tar xzf /path/to/next-16.5.3.tgz -C node_modules/next --strip-components 1
npm run build && SHARED_WORK_LIMIT_MS=500 npm start
npm run repro:isr            # in another terminal
npm run repro:use-cache
```

With the fix, on both versions, every case recovers once the limit has passed, and 5 concurrent requests for healthy work still make a single call (with a limit longer than the work).
