import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import { currentUser } from "@/lib/auth";
import { appOrigin } from "@/lib/workspace";
import { AppFooter, Rail, SiteHeader } from "@/components/AppChrome";
import { WorkspaceList, type WorkspaceRow } from "@/components/WorkspaceList";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Workspaces" };

export default async function WorkspaceIndex() {
  const user = await currentUser();
  const workspaces = user
    ? await prisma.workspace.findMany({
        where: { userId: user.id },
        orderBy: { createdAt: "desc" },
        include: { _count: { select: { endpoints: true } } },
      })
    : [];

  // Calls in the last 24 hours, in twelve two-hour buckets per workspace, for
  // the activity column. One grouped query covers every workspace in the list.
  const ids = workspaces.map((w) => w.id);
  const buckets = ids.length
    ? await prisma.$queryRaw<{ workspaceId: string; bucket: number; calls: number }[]>`
        SELECT "workspaceId",
               floor(extract(epoch FROM (now() - "createdAt")) / 7200)::int AS bucket,
               count(*)::int AS calls
        FROM "RequestLog"
        WHERE "workspaceId" = ANY(${ids}) AND "createdAt" >= now() - interval '24 hours'
        GROUP BY 1, 2`
    : [];
  const activity = new Map<string, number[]>();
  for (const b of buckets) {
    const bars = activity.get(b.workspaceId) ?? Array<number>(12).fill(0);
    // Oldest on the left, the last two hours on the right.
    const i = 11 - Math.min(11, Math.max(0, b.bucket));
    bars[i] += b.calls;
    activity.set(b.workspaceId, bars);
  }

  const rows: WorkspaceRow[] = workspaces.map((w) => ({
    id: w.id,
    key: w.key,
    name: w.name,
    endpoints: w._count.endpoints,
    createdAt: w.createdAt.toISOString(),
    expiresAt: w.expiresAt?.toISOString() ?? null,
    activity: activity.get(w.id) ?? Array<number>(12).fill(0),
  }));

  return (
    <div className="ds-page">
      <SiteHeader current="workspaces" />
      <Rail end={<span className="ds-hide-sm">Demo workspaces expire 24 hours after they&apos;re created</span>}>
        <span style={{ fontWeight: 600 }}>Your workspaces</span>
      </Rail>

      <main id="main" className="ds-shell ws-main">
        <WorkspaceList rows={rows} origin={appOrigin()} now={Date.now()} />
      </main>

      <AppFooter links />
    </div>
  );
}
