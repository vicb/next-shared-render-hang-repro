// Usage: start the app (`npm run build && npm start`), then `npm run repro:use-cache [base URL]`.
import { calls, printTable, sleep, step } from "./repro-helpers.mjs";

const fill = "use-cache/hang-on-call-1";
await step(`GET /${fill}`, `/${fill}`, "no response", "Fills the cache entry. Its `getData()` call #1 hangs.");
await step(`GET /${fill}`, `/${fill}`, `${fill} (call #2)`, "**Bug**: waits for the hung fill instead of filling again.");
await step("revalidateTag('hang-on-call-1', 'max')", "/api/revalidate?tag=hang-on-call-1", "revalidated hang-on-call-1", "");
await step(`GET /${fill}`, `/${fill}`, `${fill} (call #2 or later)`, "**Bug**: `revalidateTag()` has no effect.");
await calls(fill, "2 or more", "**Bug**: `getData()` is never called again.");
await step("GET /use-cache/ok (control)", "/use-cache/ok", "use-cache/ok (call #1)", "Other entries are not affected.");
printTable("1. The first fill hangs");

const swr = "use-cache/hang-on-call-2";
await step(`GET /${swr}`, `/${swr}`, `${swr} (call #1)`, "Fills the cache entry.");
await step("revalidateTag('hang-on-call-2', 'max')", "/api/revalidate?tag=hang-on-call-2", "revalidated hang-on-call-2", "Marks the entry stale.");
await step(`GET /${swr}`, `/${swr}`, `${swr} (call #1)`, "Stale: served from the cache, and starts a background revalidation. Its `getData()` call #2 hangs.");
await step(`GET /${swr}`, `/${swr}`, `${swr} (call #1)`, "Still stale: should start a new revalidation (call #3).");
await sleep(1);
await step(`GET /${swr} 1s later`, `/${swr}`, `${swr} (call #3)`, "**Bug**: no new revalidation was started.");
await step("revalidateTag('hang-on-call-2', 'max')", "/api/revalidate?tag=hang-on-call-2", "revalidated hang-on-call-2", "");
await step(`GET /${swr}`, `/${swr}`, "stale value", "Should start a new revalidation.");
await sleep(1);
await step(`GET /${swr} 1s later`, `/${swr}`, `${swr} (call #3 or later)`, "**Bug**: `revalidateTag()` has no effect.");
await calls(swr, "3 or more", "**Bug**: `getData()` is never called again.");
await step("revalidateTag('ok', 'max') (control)", "/api/revalidate?tag=ok", "revalidated ok", "");
await step("GET /use-cache/ok (control)", "/use-cache/ok", "use-cache/ok (call #1)", "Stale: served from the cache, and starts a background revalidation.");
await sleep(1);
await step("GET /use-cache/ok 1s later (control)", "/use-cache/ok", "use-cache/ok (call #2)", "The revalidation worked.");
printTable("2. The background revalidation hangs");
