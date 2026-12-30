import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/admin";
import { formatDateTime } from "@/lib/dates";
import { Badge } from "@/components/ui";
import { PageTitle, Panel, TZ } from "../../_components/bits";
import { AddAdminForm, PasswordForm, ToggleAdmin } from "../../_components/AdminForms";

export const metadata = { title: "Admins" };

export default async function AdminsPage() {
  const me = await requireAdmin();
  const admins = await db.adminUser.findMany({
    orderBy: { createdAt: "asc" },
    select: { id: true, name: true, email: true, active: true, lastLoginAt: true, _count: { select: { sessions: { where: { expiresAt: { gt: new Date() } } } } } },
  });
  return (
    <>
      <PageTitle title="Admins" sub="People who can open this panel" />
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3 lg:gap-6">
        <div className="min-w-0 space-y-4 lg:col-span-2">
          <Panel title="Admin accounts">
            <ul className="divide-y divide-line">
              {admins.map((a) => (
                <li key={a.id} className="flex items-center gap-3 px-4 py-3 lg:px-5">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 truncate text-[14px] font-medium">
                      {a.name}
                      {a.id === me.id && <Badge tone="brand">You</Badge>}
                      {!a.active && <Badge tone="bad">Off</Badge>}
                    </div>
                    <div className="truncate text-[12px] text-ink-3">
                      {a.email}. Last login {a.lastLoginAt ? formatDateTime(a.lastLoginAt, TZ) : "never"}, {a._count.sessions} signed-in {a._count.sessions === 1 ? "device" : "devices"}
                    </div>
                  </div>
                  {a.id !== me.id && <ToggleAdmin id={a.id} active={a.active} />}
                </li>
              ))}
            </ul>
          </Panel>
          <Panel title="Add an admin" sub="They get full access: payments, shops and other admins.">
            <AddAdminForm />
          </Panel>
        </div>
        <Panel title="Your password" sub={me.email}>
          <PasswordForm />
        </Panel>
      </div>
    </>
  );
}
