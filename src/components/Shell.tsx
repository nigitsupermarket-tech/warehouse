"use client";
import { Credit } from "./Credit";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ReactNode, useEffect, useState } from "react";
import { PackageCheck, ScanLine, ShieldAlert, LayoutDashboard, ShoppingCart, Boxes, CalendarClock, ArrowLeftRight, FileText, ClipboardCheck, MapPin, Truck, Ruler, Percent, Coins, Settings, LogOut, Menu, X, Bell, ChevronDown, Route, Store, LayoutGrid, Package, Calculator, FileSpreadsheet, MessageSquarePlus, History, BarChart3, Trash2 } from "lucide-react";
import { LogoMark } from "@/components/Logo";
import { saveLastPage } from "@/lib/lastPage";
import { startSessionKeeper } from "@/lib/api";
import { useAuth } from "@/store/auth";
import { get, wh } from "@/lib/api";
import { Spinner, cx } from "@/components/ui";
import { useSettings } from "@/lib/useSettings";
import { GuideRoot, HelpButton } from "@/components/Guide";

const STORE_URL = process.env.NEXT_PUBLIC_STORE_URL || "/";

type Policy = NonNullable<ReturnType<typeof useAuth.getState>["me"]>["policy"];
/** `show` gets the policy and whether shelving is switched on (it is off until an admin enables it). */
type Item = { href: string; label: string; icon: any; show?: (p: Policy, shelving: boolean) => boolean };
const GROUPS: { title: string; items: Item[] }[] = [
  { title: "Overview", items: [{ href: "/dashboard", label: "Dashboard", icon: LayoutDashboard }] },
  { title: "Insight", items: [
    { href: "/reports", label: "Reports", icon: BarChart3, show: (p) => !!p.canViewReports },
    { href: "/control", label: "Owner Controls", icon: ShieldAlert, show: (p) => !!p.canViewReports },
    { href: "/activity", label: "Activity Log", icon: History, show: (p) => !!p.canViewActivity },
  ] },
  { title: "Purchasing", items: [
    { href: "/purchase-orders", label: "Purchase Orders & Costs", icon: ShoppingCart },
    { href: "/price-proposals", label: "Pricing & Store Sync", icon: Calculator, show: (p) => p.canViewPricing },
  ] },
  { title: "Warehouse & Stock", items: [
    { href: "/stock", label: "Stock on hand", icon: Boxes },
    { href: "/batches", label: "Batch & Expiry", icon: CalendarClock },
    { href: "/movements", label: "Stock Movements", icon: ArrowLeftRight },
    { href: "/deliveries", label: "Deliveries", icon: PackageCheck, show: (p) => !!p.canVerify },
    { href: "/stocktakes", label: "Stocktakes", icon: ScanLine, show: (p) => !!p.canStocktake || !!p.canCount },
    { href: "/products", label: "Products", icon: Package, show: (p) => p.canEditProducts },
  ] },
  { title: "To the Store", items: [
    { href: "/invoices", label: "Stock Invoices", icon: FileText },
    { href: "/transfers", label: "Restaurant Transfers", icon: Truck },
    { href: "/customer-requests", label: "Store Requests", icon: MessageSquarePlus },
    { href: "/approvals", label: "Approvals", icon: ClipboardCheck },
  ] },
  { title: "Setup", items: [
    { href: "/locations", label: "Locations", icon: MapPin },
    { href: "/shelves", label: "Shelves & Lines", icon: LayoutGrid, show: (_p, shelving) => shelving },
    { href: "/suppliers", label: "Suppliers", icon: Truck, show: (p) => p.canEditPOs },
    { href: "/routes", label: "Routes & Consignments", icon: Route },
    { href: "/outlets", label: "Outlets & Customers", icon: Store, show: (p) => p.canManageOutlets || p.canMoveStock },
    { href: "/units", label: "Unit Types", icon: Ruler },
    { href: "/surcharge-rules", label: "Surcharge Rules", icon: Percent },
    { href: "/pricing-rules", label: "Pricing Rules", icon: Calculator, show: (p) => p.canViewPricing },
    { href: "/rates", label: "Exchange Rates", icon: Coins, show: (p) => p.canManageRates || p.canEditPOs },
    { href: "/import", label: "Import & Export", icon: FileSpreadsheet, show: (p) => p.canImport || p.canSeeCosts },
    { href: "/deleted", label: "Deleted Records", icon: Trash2, show: (p) => !!p.canDeleteRecords },
    { href: "/settings", label: "Settings", icon: Settings, show: (p) => p.canEditMasterData },
  ] },
];

export default function Shell({ children }: { children: ReactNode }) {
  const { me, ready, boot, logout } = useAuth();
  const path = usePathname(); const router = useRouter();
  const [open, setOpen] = useState(false);
  const [menu, setMenu] = useState(false);
  const [pending, setPending] = useState(0);
  const isLogin = path.startsWith("/login");
  const { shelving } = useSettings(!!me && !isLogin);

  useEffect(() => { boot(); }, [boot]);
  useEffect(() => (me ? startSessionKeeper() : undefined), [me]);
  // Remember the page so signing back in (or opening on another device) returns here.
  useEffect(() => { if (me && !isLogin) saveLastPage(path + (typeof location !== "undefined" ? location.search : "")); }, [me, path, isLogin]);
  useEffect(() => {
    if (!(ready && !me && !isLogin)) return;
    const back = path + location.search;
    router.replace(`/login/?redirect=${encodeURIComponent(back)}`);
  }, [ready, me, isLogin, router, path]);
  useEffect(() => { setOpen(false); }, [path]);
  useEffect(() => {
    if (!me) return;
    let alive = true;
    const load = () => get<{ count: number }>(wh("/approvals/pending-count")).then((d) => alive && setPending(d.count)).catch(() => {});
    load(); const t = setInterval(load, 60000);
    return () => { alive = false; clearInterval(t); };
  }, [me, path]);

  if (isLogin) return <>{children}</>;
  if (!ready || !me) return <div className="min-h-screen bg-surface"><Spinner /></div>;

  const nav = (
    <nav data-guide="nav" className="flex-1 overflow-y-auto px-3 py-4">
      {GROUPS.map((g) => {
        const items = g.items.filter((i) => !i.show || i.show(me.policy, shelving));
        if (!items.length) return null;
        return (
          <div key={g.title} className="mb-5">
            <p className="label px-3 pb-1">{g.title}</p>
            {items.map((i) => {
              const active = path === i.href || path.startsWith(i.href + "/");
              return (
                <Link key={i.href} href={i.href} data-guide={`nav:${i.href}`} className={cx("flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition", active ? "bg-brand-50 text-brand-700" : "text-gray-600 hover:bg-gray-50")}>
                  <i.icon className="h-4 w-4 shrink-0" />
                  <span className="flex-1">{i.label}</span>
                  {i.href === "/approvals" && pending > 0 && <span className="rounded-full bg-error px-2 py-0.5 text-[10px] font-bold text-white">{pending}</span>}
                </Link>
              );
            })}
          </div>
        );
      })}
    </nav>
  );

  return (
    <div className="min-h-screen lg:flex">
      <aside className="no-print hidden w-64 shrink-0 flex-col border-r border-gray-100 bg-white lg:flex lg:sticky lg:top-0 lg:h-screen">
        <Brand />{nav}
        <a href={STORE_URL} className="border-t border-gray-100 px-6 py-4 text-sm text-gray-600 hover:text-brand-700">← Back to store</a>
      </aside>
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden no-print" onClick={() => setOpen(false)}>
          <div className="absolute inset-0 bg-ink/40" />
          <aside className="relative flex h-full w-72 flex-col bg-card" onClick={(e) => e.stopPropagation()}><Brand />{nav}</aside>
        </div>
      )}
      <div className="min-w-0 flex-1">
        <header className="no-print sticky top-0 z-30 flex h-14 items-center justify-between border-b border-gray-100 bg-white px-4 lg:px-6">
          <button className="rounded-lg p-2 text-gray-600 hover:bg-gray-100 lg:hidden" onClick={() => setOpen(!open)} aria-label="Menu">{open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}</button>
          <div className="hidden lg:block" />
          <div className="flex items-center gap-2">
            <HelpButton shelving={shelving} />
            <Link href="/approvals/" data-guide="bell" className="relative rounded-lg p-2 text-gray-500 hover:bg-gray-100" aria-label={pending ? `${pending} approvals waiting` : "Approvals"}>
              <Bell className="h-5 w-5" />
              {pending > 0 && <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white">{pending > 9 ? "9+" : pending}</span>}
            </Link>
            <div className="relative" data-guide="usermenu">
              <button onClick={() => setMenu(!menu)} className="flex items-center gap-2 rounded-xl px-2 py-1.5 hover:bg-gray-100" aria-haspopup="menu" aria-expanded={menu}>
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-100 text-sm font-bold text-brand-700">{me.name.charAt(0).toUpperCase()}</span>
                <span className="hidden text-left leading-tight sm:block"><span className="block text-sm font-medium text-gray-900">{me.name.split(" ")[0]}</span><span className="block text-[11px] text-gray-500">{me.role}</span></span>
                <ChevronDown className="hidden h-4 w-4 text-gray-400 sm:block" />
              </button>
              {menu && (
                <>
                  <div className="fixed inset-0 z-10" onClick={() => setMenu(false)} />
                  <div role="menu" className="absolute right-0 z-20 mt-2 w-52 rounded-xl border border-gray-100 bg-white py-1 shadow-lg">
                    <div className="border-b border-gray-100 px-4 py-2"><p className="truncate text-sm font-semibold text-gray-900">{me.name}</p><p className="text-xs text-gray-500">{me.role}</p></div>
                    <Link href="/guide/" onClick={() => setMenu(false)} className="block px-4 py-2 text-sm text-gray-700 hover:bg-gray-50">Guide centre</Link>
                    <a href={STORE_URL} className="block px-4 py-2 text-sm text-gray-700 hover:bg-gray-50">Back to store</a>
                    <button onClick={async () => { setMenu(false); await logout(); router.replace("/login/"); }} className="flex w-full items-center gap-2 px-4 py-2 text-left text-sm text-red-600 hover:bg-red-50"><LogOut className="h-4 w-4" />Sign out</button>
                  </div>
                </>
              )}
            </div>
          </div>
        </header>
        <main data-guide="page-content" className="mx-auto max-w-[1400px] px-4 py-6 sm:px-8">{children}<Credit className="no-print" /></main>
        <GuideRoot shelving={shelving} />
      </div>
    </div>
  );
}

function Brand() {
  return <div className="flex h-14 items-center border-b border-gray-100 px-5"><LogoMark /></div>;
}
