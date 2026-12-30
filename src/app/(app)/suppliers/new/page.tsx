import { requireShop } from "@/lib/auth";
import { PageBody, PageHeader } from "@/components/shell/PageHeader";
import { PartyForm } from "@/components/parties/PartyForm";

export const metadata = { title: "Add supplier" };

export default async function NewSupplierPage() {
  await requireShop("parties.manage");
  return (
    <>
      <PageHeader title="Add supplier" back="/suppliers" />
      <PageBody>
        <PartyForm kind="supplier" />
      </PageBody>
    </>
  );
}
