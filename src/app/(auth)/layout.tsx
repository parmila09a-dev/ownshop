import { BarChart3, Package, Rocket, ShieldCheck, Store, Users } from "lucide-react";

const FEATURES = [
  { icon: BarChart3, label: ["Sales &", "Reports"] },
  { icon: Package, label: ["Inventory", "Management"] },
  { icon: Users, label: ["Customers &", "Suppliers"] },
  { icon: ShieldCheck, label: ["Profit &", "Expenses"] },
];

/** Deep green with two soft curved shapes, as on the brand panel. */
function Backdrop() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      <div className="absolute inset-0 bg-[linear-gradient(160deg,#0f5e48_0%,#0b4b3a_55%,#083a2d_100%)]" />
      <div className="absolute -top-[30%] -right-[25%] size-[80%] rounded-full bg-[radial-gradient(circle_at_30%_70%,rgb(126_214_166/0.22),transparent_62%)]" />
      <div className="absolute -bottom-[38%] -left-[22%] size-[70%] rounded-full bg-[#1f7a58]/45" />
      <div className="absolute -bottom-[48%] -left-[30%] size-[70%] rounded-full bg-[#0b4b3a]/70" />
    </div>
  );
}

function LogoMark({ className = "size-14" }: { className?: string }) {
  return (
    <div className={`grid shrink-0 place-items-center rounded-2xl bg-[linear-gradient(150deg,#1a8a66,#0a6b52)] text-white shadow-[0_10px_24px_-10px_rgb(10_107_82/0.8),inset_0_1px_0_rgb(255_255_255/0.25)] ${className}`}>
      <Store className="size-[55%]" strokeWidth={2} />
    </div>
  );
}

export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="grid min-h-dvh bg-bg lg:grid-cols-[1.05fr_1fr]">
      {/* Desktop: brand panel */}
      <section className="relative hidden overflow-hidden text-white lg:flex">
        <Backdrop />
        <div className="relative flex w-full flex-col p-12 xl:p-16">
          <div className="flex items-center gap-4">
            <LogoMark className="size-14" />
            <span className="text-[32px] font-bold tracking-tight">OwnShop</span>
          </div>

          <div className="my-auto max-w-[560px] py-10">
            <span className="inline-block rounded-full bg-white/12 px-4 py-1.5 text-[15px] font-medium text-[#a8e6c4] ring-1 ring-white/10">
              Your Business. Simplified.
            </span>
            <h2 className="mt-6 text-[44px] leading-[1.12] font-bold tracking-tight xl:text-[54px]">
              Everything you need to <span className="text-[#7fdaa8]">run your shop,</span> in one place.
            </h2>
            <p className="mt-6 max-w-[440px] text-[17px] leading-relaxed text-white/80">
              Track sales, manage inventory, handle customers and suppliers, and grow your business — all with OwnShop.
            </p>
            <ul className="mt-10 grid grid-cols-4 gap-4">
              {FEATURES.map(({ icon: Icon, label }) => (
                <li key={label.join(" ")}>
                  <span className="grid size-12 place-items-center rounded-xl bg-white/10 text-[#8be3b5] ring-1 ring-white/10">
                    <Icon className="size-5" />
                  </span>
                  <span className="mt-3 block text-[14px] leading-snug text-white/90">
                    {label[0]}
                    <br />
                    {label[1]}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[14px] text-white/80">
            <Rocket className="size-4 text-[#8be3b5]" />
            <span>Built for small businesses</span>
            <span aria-hidden>·</span>
            <span>Simple</span>
            <span aria-hidden>·</span>
            <span>Fast</span>
            <span aria-hidden>·</span>
            <span>Reliable</span>
          </p>
        </div>
      </section>

      {/* Form side */}
      <section className="relative flex flex-col overflow-hidden bg-[linear-gradient(180deg,var(--bg),var(--surface-2))]">
        <div aria-hidden className="pointer-events-none absolute -right-40 -bottom-40 hidden size-[420px] rounded-full bg-brand/6 lg:block" />

        {/* Phone: brand header */}
        <div className="relative overflow-hidden text-white lg:hidden">
          <Backdrop />
          <div className="pt-safe relative">
            <div className="px-5 pt-6 pb-14">
              <div className="flex items-center gap-3">
                <LogoMark className="size-11" />
                <span className="text-[24px] font-bold tracking-tight">OwnShop</span>
              </div>
              <p className="mt-6 text-[28px] leading-[1.15] font-bold tracking-tight">
                Everything you need to <span className="text-[#7fdaa8]">run your shop.</span>
              </p>
            </div>
          </div>
        </div>

        <nav aria-hidden className="relative hidden justify-end gap-3 px-12 pt-8 text-[14px] text-ink-3 lg:flex">
          <span>Manage</span>
          <span>·</span>
          <span>Track</span>
          <span>·</span>
          <span>Grow</span>
        </nav>

        <div className="relative -mt-8 flex flex-1 flex-col px-4 pb-10 lg:mt-0 lg:items-center lg:justify-center-safe lg:px-12 lg:pt-6 lg:pb-12">
          <div className="w-full rounded-[28px] border border-line bg-surface p-6 [&_label>span:first-child]:text-[14px] [&_label>span:first-child]:font-semibold [&_label>span:first-child]:text-ink sm:[&_label>span:first-child]:text-[15px] shadow-[0_30px_70px_-35px_rgb(6_40_30/0.35)] sm:mx-auto sm:max-w-[480px] sm:p-9 lg:p-10">
            <LogoMark className="mb-6 hidden size-16 lg:grid lg:[@media(max-height:780px)]:hidden" />
            {children}
          </div>
        </div>
      </section>
    </div>
  );
}
