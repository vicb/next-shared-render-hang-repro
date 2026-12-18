import { getData } from "../../../lib/data";

export const revalidate = 2;

export function generateStaticParams() {
	return [];
}

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
	const { slug } = await params;
	return <p>{await getData(`isr/${slug}`)}</p>;
}
