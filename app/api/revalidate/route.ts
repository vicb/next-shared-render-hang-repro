import { revalidatePath, revalidateTag } from "next/cache";

// `?path=/isr/hang-on-call-1` or `?tag=hang-on-call-1`
export async function GET(request: Request) {
	const { searchParams } = new URL(request.url);
	const path = searchParams.get("path");
	const tag = searchParams.get("tag");
	if (path) revalidatePath(path);
	if (tag) revalidateTag(tag, "max");
	return new Response(`revalidated ${path ?? tag}`);
}
