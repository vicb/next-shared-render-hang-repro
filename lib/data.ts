// Stands in for a data source. A key ending in `hang-on-call-<n>` hangs on its n-th call, like a
// `fetch` or a database query without a timeout. Every other call returns immediately.
const g = globalThis as typeof globalThis & { calls?: Record<string, number> };
export const calls = (g.calls ??= {});

export async function getData(key: string): Promise<string> {
	const call = (calls[key] = (calls[key] ?? 0) + 1);
	const hangOnCall = Number(key.match(/hang-on-call-(\d+)$/)?.[1]);
	if (call === hangOnCall) {
		await new Promise(() => {}); // never resolves
	}
	return `${key} (call #${call})`;
}
