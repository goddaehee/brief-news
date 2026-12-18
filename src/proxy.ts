import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { authorized, collectSecret } from "./lib/news/guard";

export function proxy(request: NextRequest) {
  if (!collectSecret()) {
    return NextResponse.json(
      { ok: false, status: "error", note: "COLLECT_SECRET is not configured" },
      { status: 503 },
    );
  }
  if (!authorized(request)) {
    return NextResponse.json(
      { ok: false, status: "error", note: "unauthorized" },
      { status: 401 },
    );
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/api/collect", "/api/collect/:path*", "/api/ingest", "/api/ingest/:path*"],
};
