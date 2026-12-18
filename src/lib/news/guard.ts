import { createHash, timingSafeEqual } from "crypto";

export const DESK_COOKIE = "brief_desk";

export function collectSecret(): string {
    return process.env.COLLECT_SECRET?.trim() ?? "";
}

function same(left: string, right: string): boolean {
    const a = Buffer.from(left);
    const b = Buffer.from(right);
    if (a.length === 0 || a.length !== b.length) return false;
    return timingSafeEqual(a, b);
}

export function secretToken(secret: string): string {
    return createHash("sha256").update(secret).digest("hex");
}

export function authorized(request: Request): boolean {
    const secret = collectSecret();
    if (!secret) return false;
    const header = request.headers.get("authorization") ?? "";
    if (header.startsWith("Bearer ") && same(header.slice(7), secret)) return true;
    const cookie = request.headers.get("cookie") ?? "";
    const match = cookie.match(/(?:^|;\s*)brief_desk=([^;]+)/);
    if (!match) return false;
    try {
          return same(decodeURIComponent(match[1]), secretToken(secret));
        } catch {
          return false;
    }
}
