import { cookies } from "next/headers";
import { DeskClient } from "@/components/desk-client";
import { DeskGate } from "@/components/desk-gate";
import { authorized } from "@/lib/news/guard";
import { getDesk } from "@/lib/news/queries";

export const dynamic = "force-dynamic";

export default async function DeskPage() {
    const jar = await cookies();
    const value = jar.get("brief_desk")?.value;
    const probe = new Request("https://brief.local/desk", {
          headers: value ? { cookie: `brief_desk=${value}` } : {},
        });
    if (!authorized(probe)) return <DeskGate />;
    const data = await getDesk();
    return <DeskClient data={data} />;
}
