/** @type {import('next').NextConfig} */
export default {
	// "use cache" without Cache Components, so the ISR page can keep `revalidate`.
	// `cacheComponents: true` gives the same results for the "use cache" page.
	experimental: { useCache: true },
};
