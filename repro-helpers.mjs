const base = process.argv[2] ?? "http://localhost:3000";
const timeoutS = 5;
let rows = [];

export const sleep = (s) => new Promise((resolve) => setTimeout(resolve, s * 1000));

/**
 * Requests `path` and records a row with the result.
 *
 * @param {string} label Step label (first column).
 * @param {string} path Path to request.
 * @param {string} expected Expected result.
 * @param {string} comment What the step shows.
 */
export async function step(label, path, expected, comment) {
	let current;
	try {
		const res = await fetch(base + path, { signal: AbortSignal.timeout(timeoutS * 1000) });
		const text = await res.text();
		current = text.match(/<p>(.*?)<\/p>/)?.[1] ?? text;
	} catch (e) {
		if (e.name !== "TimeoutError") throw e;
		current = `no response after ${timeoutS}s`;
	}
	rows.push([label, current, expected, comment]);
}

/**
 * Records a row with how many times `getData(key)` was called.
 *
 * @param {string} key Key passed to `getData()`.
 * @param {string} expected Expected number of calls.
 * @param {string} comment What the count shows.
 */
export async function calls(key, expected, comment) {
	const all = await (await fetch(`${base}/api/calls`)).json();
	rows.push([`\`getData("${key}")\` calls`, String(all[key] ?? 0), expected, comment]);
}

/**
 * Prints the recorded rows as a markdown table under `title`, then clears them.
 *
 * @param {string} title Title of the case.
 */
export function printTable(title) {
	const table = [["Step", "Current", "Expected", "Comment"], ...rows];
	const widths = table[0].map((_, i) => Math.max(...table.map((row) => row[i].length)));
	const line = (row) => `| ${row.map((cell, i) => cell.padEnd(widths[i])).join(" | ")} |`;
	console.log(`#### ${title}\n`);
	console.log(line(table[0]));
	console.log(line(widths.map((w) => "-".repeat(w))));
	table.slice(1).forEach((row) => console.log(line(row)));
	console.log();
	rows = [];
}
