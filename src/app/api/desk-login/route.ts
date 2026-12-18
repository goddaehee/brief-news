import { authorized, collectSecret, DESK_COOKIE, secretToken } from "@/lib/news/guard";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (!collectSecret()) {
    return Response.json({ error: "COLLECT_SECRET is not configured" }, { status: 503 });
  }
  const body = (await request.json().catch(() => null)) as { secret?: unknown } | null;
  const secret = body && typeof body.secret === "string" ? body.secret : "";
  const probe = new Request(request.url, {
    headers: { authorization: `Bearer ${secret}` },
  });
  if (!authorized(probe)) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }
  const token = secretToken(collectSecret());
  return new Response(JSON.stringify({ ok: true }), {
    status: 200,
    headers: {
      "content-type": "application/json",
      "set-cookie": `${DESK_COOKIE}=${token}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=43200`,
    },
  });
}
