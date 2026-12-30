export type PartyKind = "customer" | "supplier";

export const PARTY = {
  customer: {
    base: "/customers",
    title: "Customers",
    one: "customer",
    One: "Customer",
    owesLabel: "To collect",
    owes: "owes you",
    advance: "advance with you",
    docs: "bills",
    payVerb: "Take payment",
    paidVerb: "Received",
  },
  supplier: {
    base: "/suppliers",
    title: "Suppliers",
    one: "supplier",
    One: "Supplier",
    owesLabel: "To pay",
    owes: "you owe",
    advance: "you paid in advance",
    docs: "purchases",
    payVerb: "Pay supplier",
    paidVerb: "Paid",
  },
} as const;
