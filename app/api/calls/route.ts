import { connection } from "next/server";

import { calls } from "../../../lib/data";

export async function GET() {
	await connection();
	return Response.json(calls);
}
