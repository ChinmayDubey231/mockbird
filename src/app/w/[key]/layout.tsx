import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { AppFooter, Rail, WorkspaceHeader } from "@/components/AppChrome";
import { WorkspaceTabs } from "@/components/WorkspaceTabs";
import { KeepDemo } from "@/components/KeepDemo";
import { mockUrl, workspaceForViewer } from "@/lib/workspace";

export async function generateMetadata({ params }: { params: { key: string } }): Promise<Metadata> {
  const workspace = await workspaceForViewer(params.key);
  if (!workspace) return {};
  return { title: { template: `%s · ${workspace.name}`, default: workspace.name } };
}

export default async function WorkspaceLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: { key: string };
}) {
  // The count filters by the workspace's key, so it needn't wait for the
  // ownership check; it is only shown once that check has passed.
  const [workspace, recent, endpoints] = await Promise.all([
    workspaceForViewer(params.key),
    prisma.requestLog.count({
      where: { workspace: { key: params.key }, createdAt: { gte: new Date(Date.now() - 24 * 3600e3) } },
    }),
    prisma.endpoint.count({ where: { workspace: { key: params.key } } }),
  ]);
  if (!workspace) notFound();
  // A demo that's still running gets the keep prompt; an expired one is
  // swept, and the 404 covers it.
  const demoEndsAt =
    workspace.expiresAt && workspace.expiresAt.getTime() > Date.now() ? workspace.expiresAt.toISOString() : null;

  return (
    <div className="ds-page">
      <WorkspaceHeader
        name={workspace.name}
        base={mockUrl(workspace.key)}
        workspaceKey={workspace.key}
        demo={!!demoEndsAt}
      />

      {/* The rail: the workspace's sections, and how busy it has been. */}
      <Rail
        end={
          <span className="ds-hide-sm">
            {recent.toLocaleString("en-US")} {recent === 1 ? "request" : "requests"} in the last 24 hours
          </span>
        }
      >
        <WorkspaceTabs workspaceKey={workspace.key} />
      </Rail>

      <main id="main" className="ds-shell ws-main">
        {demoEndsAt && <KeepDemo workspaceId={workspace.id} endsAt={demoEndsAt} endpoints={endpoints} />}
        {children}
      </main>

      <AppFooter />
    </div>
  );
}
