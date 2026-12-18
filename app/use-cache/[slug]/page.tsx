import { cacheTag } from "next/cache";
import { connection } from "next/server";

import { getData } from "../../../lib/data";

async function getCachedData(slug: string) {
	"use cache";
	cacheTag(slug);
	return getData(`use-cache/${slug}`);
}

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
	// Keeps the page itself dynamic, so only the "use cache" function is cached (not the page, as ISR).
	await connection();
	const { slug } = await params;
	return <p>{await getCachedData(slug)}</p>;
}
