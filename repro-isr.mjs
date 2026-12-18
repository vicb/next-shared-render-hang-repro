// Usage: start the app (`npm run build && npm start`), then `npm run repro:isr [base URL]`.
import { calls, printTable, sleep, step } from "./repro-helpers.mjs";

const page = "isr/hang-on-call-1";
await step(`GET /${page}`, `/${page}`, "no response", "Renders the page. Its `getData()` call #1 hangs.");
await step(`GET /${page}`, `/${page}`, `${page} (call #2)`, "**Bug**: waits for the hung render instead of rendering again.");
await step(`revalidatePath('/${page}')`, `/api/revalidate?path=/${page}`, `revalidated /${page}`, "");
await step(`GET /${page}`, `/${page}`, `${page} (call #2 or later)`, "**Bug**: `revalidatePath()` has no effect.");
await calls(page, "2 or more", "**Bug**: `getData()` is never called again.");
await step("GET /isr/ok (control)", "/isr/ok", "isr/ok (call #1)", "Other pages are not affected.");
printTable("1. The first render hangs");

const swr = "isr/hang-on-call-2";
await step(`GET /${swr}`, `/${swr}`, `${swr} (call #1)`, "Renders and caches the page.");
await sleep(3);
await step(`GET /${swr} 3s later`, `/${swr}`, `${swr} (call #1)`, "Stale: served from the cache, and starts a background revalidation. Its `getData()` call #2 hangs.");
await step(`GET /${swr}`, `/${swr}`, `${swr} (call #1)`, "Still stale: should start a new revalidation (call #3).");
await sleep(1);
await step(`GET /${swr} 1s later`, `/${swr}`, `${swr} (call #3)`, "**Bug**: no new revalidation was started.");
await step(`revalidatePath('/${swr}')`, `/api/revalidate?path=/${swr}`, `revalidated /${swr}`, "");
await sleep(1);
await step(`GET /${swr} 1s later`, `/${swr}`, `${swr} (call #3 or later)`, "**Bug**: `revalidatePath()` has no effect.");
await calls(swr, "3 or more", "**Bug**: `getData()` is never called again.");
await step("GET /isr/ok (control)", "/isr/ok", "isr/ok (call #1)", "Stale: served from the cache, and starts a background revalidation.");
await sleep(1);
await step("GET /isr/ok 1s later (control)", "/isr/ok", "isr/ok (call #2)", "The revalidation worked.");
printTable("2. The first background revalidation hangs (revalidate = 2)");
