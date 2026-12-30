// Demo data for local development: `npm run db:seed`.
// Creates a demo owner (see README for the login) with one shop and ~45 days
// of realistic activity, using the same stock/ledger helpers as the app.
import "dotenv/config";
import { randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { db } from "../src/lib/db";
import { computeBill, payStatus } from "../src/lib/calc";
import { moveStock, averageCost } from "../src/lib/stock";
import { reallocateCustomer, reallocateSupplier } from "../src/lib/ledger";
import { dayKey, dayStart, addDays } from "../src/lib/dates";
import { num, round2 } from "../src/lib/money";

const DEMO_PHONE = "9000000001";
const DEMO_LOGIN_ID = "sharmageneralstore";
const DEMO_PASSWORD = "demo-shop-2026";
const TZ = "Asia/Kolkata";

// Deterministic pseudo-random so every seed looks the same.
let seed = 42;
const rand = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const pick = <T,>(a: T[]) => a[Math.floor(rand() * a.length)];
const int = (lo: number, hi: number) => lo + Math.floor(rand() * (hi - lo + 1));

const PRODUCTS = [
  { name: "Tata Salt 1kg", cat: "Grocery", unit: "pcs", cost: 22, price: 28, tax: 0, sku: "TS1", barcode: "8901058000017" },
  { name: "Aashirvaad Atta 5kg", cat: "Grocery", unit: "pcs", cost: 215, price: 255, tax: 5, sku: "AA5" },
  { name: "Fortune Sunflower Oil 1L", cat: "Grocery", unit: "pcs", cost: 128, price: 150, tax: 5, sku: "FSO1" },
  { name: "Toor Dal", cat: "Grocery", unit: "kg", cost: 118, price: 145, tax: 0, sku: "TD" },
  { name: "Basmati Rice", cat: "Grocery", unit: "kg", cost: 78, price: 98, tax: 0, sku: "BR" },
  { name: "Sugar", cat: "Grocery", unit: "kg", cost: 41, price: 48, tax: 0, sku: "SG" },
  { name: "Tata Tea Gold 500g", cat: "Beverages", unit: "pcs", cost: 265, price: 310, tax: 5, sku: "TTG" },
  { name: "Nescafé Classic 50g", cat: "Beverages", unit: "pcs", cost: 150, price: 185, tax: 18, sku: "NC50" },
  { name: "Coca-Cola 750ml", cat: "Beverages", unit: "bottle", cost: 32, price: 40, tax: 28, sku: "CC750" },
  { name: "Amul Butter 100g", cat: "Grocery", unit: "pcs", cost: 50, price: 58, tax: 12, sku: "AB100" },
  { name: "Parle-G 800g", cat: "Grocery", unit: "pack", cost: 72, price: 85, tax: 18, sku: "PG800" },
  { name: "Maggi Noodles 12-pack", cat: "Grocery", unit: "pack", cost: 150, price: 168, tax: 12, sku: "MG12" },
  { name: "Colgate Strong Teeth 200g", cat: "Personal care", unit: "pcs", cost: 98, price: 120, tax: 18, sku: "CST" },
  { name: "Dove Soap 3-pack", cat: "Personal care", unit: "pack", cost: 150, price: 185, tax: 18, sku: "DS3" },
  { name: "Head & Shoulders 340ml", cat: "Personal care", unit: "pcs", cost: 330, price: 399, tax: 18, sku: "HS340" },
  { name: "Surf Excel 1kg", cat: "Household", unit: "pcs", cost: 118, price: 140, tax: 18, sku: "SE1" },
  { name: "Vim Bar 3-pack", cat: "Household", unit: "pack", cost: 48, price: 60, tax: 18, sku: "VB3" },
  { name: "Harpic 1L", cat: "Household", unit: "pcs", cost: 175, price: 210, tax: 18, sku: "HP1" },
  { name: "Good Knight Refill", cat: "Household", unit: "pcs", cost: 68, price: 85, tax: 18, sku: "GKR" },
  { name: "Amul Taaza Milk 1L", cat: "Beverages", unit: "pcs", cost: 62, price: 68, tax: 0, sku: "ATM1" },
];

const CUSTOMERS = [
  { name: "Ramesh Kumar", phone: "9811000001", opening: 450 },
  { name: "Sunita Sharma", phone: "9811000002", opening: 0 },
  { name: "Mohammed Irfan", phone: "9811000003", opening: 0 },
  { name: "Priya Verma", phone: "9811000004", opening: 1200 },
  { name: "Gupta Tiffin Service", phone: "9811000005", opening: 0 },
  { name: "Anil Yadav", phone: "9811000006", opening: 0 },
];

const SUPPLIERS = [
  { name: "Shree Balaji Traders", phone: "9822000001" },
  { name: "Metro Wholesale", phone: "9822000002" },
  { name: "Sai FMCG Distributors", phone: "9822000003" },
];

async function main() {
  const existing = await db.user.findUnique({ where: { phone: DEMO_PHONE } });
  if (existing) {
    console.log(`Demo user ${DEMO_PHONE} already exists — nothing to do.`);
    return;
  }

  const user = await db.user.create({
    data: { name: "Demo Owner", loginId: DEMO_LOGIN_ID, phone: DEMO_PHONE, passwordHash: await bcrypt.hash(DEMO_PASSWORD, 10) },
  });
  const shop = await db.shop.create({
    data: {
      ownerId: user.id,
      name: "Sharma General Store",
      businessType: "Kirana / General store",
      phone: "9000000001",
      address: "12, Main Bazaar Road",
      city: "Jaipur",
      state: "Rajasthan",
      pincode: "302001",
      gstin: "08ABCDE1234F1Z5",
      upiId: "sharmastore@okicici",
      timezone: TZ,
      invoiceTerms: "Goods once sold will not be taken back or exchanged.",
      members: { create: { userId: user.id, role: "OWNER" } },
    },
  });

  const cats = new Map<string, string>();
  for (const name of ["Grocery", "Beverages", "Personal care", "Household"]) {
    cats.set(name, (await db.category.create({ data: { shopId: shop.id, name } })).id);
  }

  const today = dayKey(new Date(), TZ);
  const start = addDays(today, -45);
  const at = (key: string, hour: number) => new Date(dayStart(key, TZ).getTime() + hour * 3600000 + int(0, 59) * 60000);

  const products = [];
  for (const p of PRODUCTS) {
    const prod = await db.product.create({
      data: {
        shopId: shop.id,
        name: p.name,
        categoryId: cats.get(p.cat),
        unit: p.unit,
        sku: p.sku,
        barcode: p.barcode,
        costPrice: p.cost,
        sellingPrice: p.price,
        taxRate: p.tax,
        lowStockAt: p.unit === "kg" ? 10 : 6,
        expiryDate: p.name.includes("Milk") ? new Date(addDays(today, 3)) : p.name.includes("Butter") ? new Date(addDays(today, 20)) : null,
      },
    });
    await db.$transaction((tx) =>
      moveStock(tx, { shopId: shop.id, productId: prod.id, type: "OPENING", quantity: int(8, 30), note: "Opening stock", userId: user.id }),
    );
    products.push({ ...prod, def: p });
  }

  const customers = [];
  for (const c of CUSTOMERS) {
    customers.push(
      await db.customer.create({
        data: { shopId: shop.id, name: c.name, phone: c.phone, openingBalance: c.opening, shareToken: randomBytes(16).toString("base64url") },
      }),
    );
  }
  const suppliers = [];
  for (const s of SUPPLIERS) suppliers.push(await db.supplier.create({ data: { shopId: shop.id, ...s } }));

  let invoiceNo = 1;
  for (let day = start; day <= today; day = addDays(day, 1)) {
    // Restock whatever is running low (plus a top-up on the first day)
    const levels = await db.product.findMany({ where: { shopId: shop.id }, select: { id: true, stock: true } });
    const low = new Set(levels.filter((l) => num(l.stock) < 15).map((l) => l.id));
    if (day === start || low.size >= 3) {
      const supplier = pick(suppliers);
      const lines = products.filter((p) => low.has(p.id) || day === start);
      const items = lines.map((p) => ({ p, quantity: int(30, 60), rate: round2(p.def.cost * (0.95 + rand() * 0.1)), taxRate: p.def.tax }));
      const bill = computeBill(items, { roundOff: false });
      const paid = int(0, 2) === 0 ? round2(bill.total * 0.5) : bill.total;
      const date = at(day, 10);
      await db.$transaction(async (tx) => {
        const purchase = await tx.purchase.create({
          data: {
            shopId: shop.id,
            supplierId: supplier.id,
            billNo: `SB-${int(1000, 9999)}`,
            date,
            subtotal: bill.itemsTotal,
            taxTotal: bill.taxTotal,
            total: bill.total,
            paid,
            due: round2(bill.total - paid),
            status: payStatus(bill.total, paid),
            createdById: user.id,
            items: {
              create: items.map((it, i) => ({
                productId: it.p.id,
                name: it.p.name,
                unit: it.p.unit,
                quantity: it.quantity,
                rate: it.rate,
                taxRate: it.taxRate,
                taxAmount: bill.lines[i].taxAmount,
                total: round2(bill.lines[i].taxable + bill.lines[i].taxAmount),
              })),
            },
          },
        });
        if (paid > 0) {
          await tx.payment.create({
            data: { shopId: shop.id, direction: "OUT", amount: paid, method: pick(["CASH", "BANK", "UPI"]), date, supplierId: supplier.id, purchaseId: purchase.id },
          });
        }
        for (const it of items) {
          const cur = await tx.product.findUniqueOrThrow({ where: { id: it.p.id } });
          await tx.product.update({ where: { id: it.p.id }, data: { costPrice: averageCost(num(cur.stock), num(cur.costPrice), it.quantity, it.rate) } });
          await moveStock(tx, { shopId: shop.id, productId: it.p.id, type: "PURCHASE", quantity: it.quantity, unitCost: it.rate, purchaseId: purchase.id, userId: user.id });
        }
        await reallocateSupplier(tx, supplier.id);
      });
    }

    // Sales: busier on weekends
    const dow = new Date(day).getUTCDay();
    const billsToday = int(4, 9) + (dow === 0 || dow === 6 ? 4 : 0);
    for (let b = 0; b < billsToday; b++) {
      const lines = [...products].sort(() => rand() - 0.5).slice(0, int(1, 5));
      const stockNow = new Map(
        (await db.product.findMany({ where: { id: { in: lines.map((l) => l.id) } }, select: { id: true, stock: true } })).map((x) => [x.id, num(x.stock)]),
      );
      const items = lines
        .map((p) => ({ p, quantity: p.unit === "kg" ? int(1, 4) / (rand() < 0.3 ? 2 : 1) : int(1, 3), rate: p.def.price, taxRate: p.def.tax }))
        .filter((it) => (stockNow.get(it.p.id) ?? 0) >= it.quantity);
      if (!items.length) continue;
      const bill = computeBill(items, { pricesIncludeTax: false });
      const credit = rand() < 0.15;
      const customer = credit || rand() < 0.35 ? pick(customers) : null;
      const paid = credit && customer ? (rand() < 0.5 ? 0 : Math.round(bill.total / 2)) : bill.total;
      const date = at(day, int(9, 20));
      const method = pick(["CASH", "CASH", "UPI", "UPI", "UPI", "CARD"] as const);
      await db.$transaction(async (tx) => {
        let cogs = 0;
        const rows = [];
        for (let i = 0; i < items.length; i++) {
          const cur = await tx.product.findUniqueOrThrow({ where: { id: items[i].p.id } });
          const unitCost = num(cur.costPrice);
          cogs += unitCost * items[i].quantity;
          rows.push({
            productId: items[i].p.id,
            name: items[i].p.name,
            unit: items[i].p.unit,
            quantity: items[i].quantity,
            rate: items[i].rate,
            taxRate: items[i].taxRate,
            taxable: bill.lines[i].taxable,
            taxAmount: bill.lines[i].taxAmount,
            total: bill.lines[i].net,
            unitCost,
          });
        }
        const no = `INV-${String(invoiceNo++).padStart(4, "0")}`;
        const sale = await tx.sale.create({
          data: {
            shopId: shop.id,
            invoiceNo: no,
            date,
            customerId: customer?.id,
            customerName: customer?.name,
            customerPhone: customer?.phone,
            subtotal: bill.subtotal,
            taxTotal: bill.taxTotal,
            roundOff: bill.roundOff,
            total: bill.total,
            paid,
            due: round2(bill.total - paid),
            status: payStatus(bill.total, paid),
            cogs: round2(cogs),
            shareToken: randomBytes(12).toString("base64url"),
            createdById: user.id,
            items: { create: rows },
          },
        });
        if (paid > 0) {
          await tx.payment.create({
            data: { shopId: shop.id, direction: "IN", amount: paid, method, date, customerId: customer?.id, saleId: sale.id },
          });
        }
        for (const r of rows) {
          await moveStock(tx, { shopId: shop.id, productId: r.productId, type: "SALE", quantity: -r.quantity, unitCost: r.unitCost, saleId: sale.id, note: no, userId: user.id });
        }
        if (customer) await reallocateCustomer(tx, customer.id);
      });
    }

    // Occasional udhaar collection
    if (rand() < 0.25) {
      const c = pick(customers);
      await db.$transaction(async (tx) => {
        await tx.payment.create({
          data: { shopId: shop.id, direction: "IN", amount: int(2, 10) * 100, method: pick(["CASH", "UPI"]), date: at(day, 18), customerId: c.id },
        });
        await reallocateCustomer(tx, c.id);
      });
    }

    // Expenses
    const dom = Number(day.slice(8));
    if (dom === 1) {
      await db.expense.create({ data: { shopId: shop.id, category: "Rent", amount: 15000, method: "BANK", date: at(day, 11) } });
      await db.expense.create({ data: { shopId: shop.id, category: "Salary & wages", amount: 12000, method: "CASH", date: at(day, 19) } });
    }
    if (dom === 7) await db.expense.create({ data: { shopId: shop.id, category: "Electricity", amount: int(2400, 3600), method: "UPI", date: at(day, 12) } });
    if (rand() < 0.5) await db.expense.create({ data: { shopId: shop.id, category: "Tea & refreshments", amount: int(40, 120), method: "CASH", date: at(day, 16) } });
    if (rand() < 0.15) await db.expense.create({ data: { shopId: shop.id, category: "Transport", amount: int(150, 600), method: "CASH", date: at(day, 14) } });
  }

  await db.shop.update({ where: { id: shop.id }, data: { nextInvoiceNo: invoiceNo } });

  // Fast movers get a higher alert level so the demo shows low-stock alerts
  await db.product.updateMany({ where: { shopId: shop.id, stock: { lt: 22 } }, data: { lowStockAt: 22 } });

  // A damaged item for the P&L "stock loss" line
  const oil = products.find((p) => p.name.startsWith("Fortune"))!;
  await db.$transaction((tx) => moveStock(tx, { shopId: shop.id, productId: oil.id, type: "DAMAGED", quantity: -1, note: "Bottle leaked", userId: user.id }));

  console.log(`Seeded demo shop "${shop.name}" with ${invoiceNo - 1} bills.`);
  console.log(`Log in with Shop ID ${DEMO_LOGIN_ID} / password ${DEMO_PASSWORD}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
