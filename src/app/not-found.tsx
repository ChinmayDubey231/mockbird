import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import { currentUser } from "@/lib/auth";
import { appOrigin } from "@/lib/workspace";
import { AppFooter, SiteHeader } from "@/components/AppChrome";
import { LostWorkspace, type LostCandidate } from "@/components/LostWorkspace";

export const metadata: Metadata = { title: "Page not found" };

export default async function NotFound() {
  // Only the viewer's own workspaces are offered as "did you mean", so a near
  // miss can't reveal that someone else's key exists.
  const user = await currentUser().catch(() => null);
  const workspaces = user
    ? await prisma.workspace
        .findMany({
          where: { userId: user.id },
          orderBy: { createdAt: "desc" },
          take: 50,
          select: { key: true, name: true, expiresAt: true, _count: { select: { endpoints: true } } },
        })
        .catch(() => [])
    : [];
  const now = Date.now();
  const candidates: LostCandidate[] = workspaces.map((w) => ({
    key: w.key,
    name: w.name,
    endpoints: w._count.endpoints,
    expired: !!w.expiresAt && w.expiresAt.getTime() <= now,
  }));

  return (
    <div className="ds-page">
      <SiteHeader />
      <LostWorkspace candidates={candidates} origin={appOrigin()} />
      <AppFooter links />
    </div>
  );
}
