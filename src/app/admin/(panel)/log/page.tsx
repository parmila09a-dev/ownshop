import Link from "next/link";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/admin";
import { formatDateTime } from "@/lib/dates";
import { EmptyState } from "@/components/ui";
import { PageTitle, Panel, TZ } from "../../_components/bits";

export const metadata = { title: "Activity" };

export default async function AdminLogPage() {
  await requireAdmin();
  const logs = await db.adminLog.findMany({
    orderBy: { createdAt: "desc" },
    take: 200,
    include: { admin: { select: { name: true } } },
  });
  return (
    <>
      <PageTitle title="Activity" sub="Every sign-in and change made in the admin panel (latest 200)" />
      <Panel title="Admin activity">
        {logs.length === 0 ? (
          <EmptyState title="Nothing yet" />
        ) : (
          <ul className="divide-y divide-line">
            {logs.map((l) => (
              <li key={l.id} className="flex items-start gap-3 px-4 py-2.5 lg:px-5">
                <div className="min-w-0 flex-1 text-[13px]">
                  <div>{l.summary}</div>
                  <div className="text-[12px] text-ink-3">
                    {l.admin?.name ?? "Admin"}, {formatDateTime(l.createdAt, TZ)}
                    {l.shopId && (
                      <>
                        {". "}
                        <Link href={`/admin/shops/${l.shopId}`} className="font-medium text-brand">
                          Open shop
                        </Link>
                      </>
                    )}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </>
  );
}
