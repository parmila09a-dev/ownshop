import { requireShop } from "@/lib/auth";
import { PageBody, PageHeader } from "@/components/shell/PageHeader";
import { PartyForm } from "@/components/parties/PartyForm";

export const metadata = { title: "Add customer" };

export default async function NewCustomerPage() {
  await requireShop("parties.manage");
  return (
    <>
      <PageHeader title="Add customer" back="/udhaar" />
      <PageBody>
        <PartyForm kind="customer" />
      </PageBody>
    </>
  );
}
