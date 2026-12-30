import { requireFeature } from "@/lib/feature-gate";
import { History } from "lucide-react";
import { requireShop } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatDateTime } from "@/lib/dates";
import { PageBody, PageHeader } from "@/components/shell/PageHeader";
import { Card, EmptyState } from "@/components/ui";

export const metadata = { title: "Activity" };

export default async function ActivityPage() {
  requireFeature("activity");
  const { shop } = await requireShop("reports.view");
  const rows = await db.activityLog.findMany({ where: { shopId: shop.id }, orderBy: { createdAt: "desc" }, take: 200 });
  const userIds = [...new Set(rows.map((r) => r.userId).filter((x): x is string => !!x))];
  const users = await db.user.findMany({ where: { id: { in: userIds } }, select: { id: true, name: true } });
  const names = new Map(users.map((u) => [u.id, u.name]));

  return (
    <>
      <PageHeader title="Activity" subtitle="Everything that changed in your shop" />
      <PageBody>
        <Card>
          {rows.length === 0 ? (
            <EmptyState icon={<History className="size-5" />} title="No activity yet" />
          ) : (
            <ul className="divide-y divide-line">
              {rows.map((r) => (
                <li key={r.id} className="flex items-start gap-3 px-4 py-3 lg:px-5">
                  <div className="mt-1.5 size-2 shrink-0 rounded-full bg-brand" />
                  <div className="min-w-0 flex-1">
                    <div className="text-sm">{r.summary}</div>
                    <div className="text-[12px] text-ink-3">
                      {r.userId ? names.get(r.userId) ?? "Someone" : "System"}, {formatDateTime(r.createdAt, shop.timezone)}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </PageBody>
    </>
  );
}
