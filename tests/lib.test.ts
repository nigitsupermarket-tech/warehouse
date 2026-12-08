// Run: npx tsx tests/lib.test.ts
import assert from "node:assert/strict";
import { naira, money, qty, daysLeft, expiryBand, elapsedPct } from "../src/lib/format";
import { CURRENCIES, symbolFor, currencyInfo } from "../src/lib/currencies";
import { groupLines } from "../src/lib/docGroups";
import { friendlyError } from "../src/lib/errors";
import { makeCache } from "../src/lib/cache";
import { outcome, binCode, qsOf } from "../src/lib/outcome";
import { siteFrom, DEFAULT_SITE } from "../src/lib/site";
import { GUIDES, guideFor, guidesFor, stepsFor, welcome, markSeen, readSeen, shouldAutoStart, isMuted, setMuted, roleLabel, text } from "../src/lib/guide/content";
import { jwtExpiry, needsRefresh, safeRedirect, isAuthFailure } from "../src/lib/session";

// money / quantity
assert.equal(naira(1234567.5), "₦1,234,567.50");
assert.equal(naira(1000), "₦1,000");
assert.equal(naira(undefined), "—");
assert.equal(money(1200, "EUR"), "€1,200.00", "a currency shows its sign");
assert.equal(money(1200, "EUR", "Eur"), "Eur 1,200.00", "a saved sign with letters gets a space");
assert.equal(money(5000, "XOF"), "CFA 5,000.00");
assert.equal(money(5, "GHS"), "GH₵ 5.00");
assert.equal(money(5, "QQQ"), "QQQ 5.00", "no sign known → the code");
assert.equal(money(1000, "NGN"), "₦1,000", "naira keeps its own format");
assert.equal(money(null, "EUR"), "—");
assert.equal(symbolFor("USD"), "$"); assert.equal(symbolFor("USD", "US$"), "US$"); assert.equal(currencyInfo("gbp")?.name, "British Pound");
assert.ok(CURRENCIES.length >= 25 && new Set(CURRENCIES.map((c) => c.code)).size === CURRENCIES.length);
assert.equal(qty(1200), "1,200");
assert.equal(qty(2.5), "2.5");

// expiry bands follow the design (critical <30, 31–90, 91–180, fresh >180)
const day = 86400000, now = new Date("2026-12-02T00:00:00Z");
const inDays = (n: number) => new Date(now.getTime() + n * day).toISOString();
assert.equal(daysLeft(inDays(18), now), 18);
assert.equal(daysLeft(inDays(-3), now), -3);
assert.equal(expiryBand(-3), "expired");
assert.equal(expiryBand(29), "critical");
assert.equal(expiryBand(30), "soon");
assert.equal(expiryBand(90), "soon");
assert.equal(expiryBand(91), "moderate");
assert.equal(expiryBand(181), "fresh");
assert.equal(expiryBand(null), "none");
assert.ok(elapsedPct(inDays(18), inDays(-342)) > 94 && elapsedPct(inDays(18), inDays(-342), now) < 96);
assert.equal(elapsedPct(inDays(10), inDays(-10), new Date(now.getTime() + 100 * day)), 100);

// documents: per-item vs grouped-by-unit
const items = [
  { name: "Foam", unitName: "Carton", unitQty: 3, piecesPerUnit: 24, pieces: 72, unitPrice: 100, lineTotal: 7200 },
  { name: "Spray", unitName: "Carton", unitQty: 2, piecesPerUnit: 12, pieces: 24, unitPrice: 300, lineTotal: 7200 },
  { name: "Soap", unitName: "Pack", unitQty: 5, piecesPerUnit: 6, pieces: 30, unitPrice: 50, lineTotal: 1500 },
];
const byItem = groupLines(items, "ITEM");
assert.equal(byItem.length, 1); assert.equal(byItem[0].title, null); assert.equal(byItem[0].rows.length, 3);
const grouped = groupLines(items, "GROUP");
assert.deepEqual(grouped.map((g) => g.title), ["Carton", "Pack"]);
assert.equal(grouped[0].rows.length, 2);
assert.equal(grouped[0].unitQty, 5); assert.equal(grouped[0].pieces, 96); assert.equal(grouped[0].total, 14400);
assert.equal(grouped[1].total, 1500);
assert.deepEqual(groupLines([], "GROUP"), []);

// server errors become readable text
assert.equal(friendlyError({ response: { data: { message: "Insufficient stock" } } }), "Insufficient stock");
assert.equal(friendlyError({ code: "ERR_NETWORK" }), "Can't reach the server. Check your connection.");
assert.equal(friendlyError(new Error("boom")), "boom");
assert.equal(friendlyError(null), "Something went wrong");
// ── localStorage cache: saves server round-trips, scoped per user, emptied by any change ──
const mem = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k), key: (i: number) => [...m.keys()][i] ?? null, get length() { return m.size; } }; };
let t = 1_000_000; const store = mem();
const c = makeCache(store, "u1", () => t);
assert.equal(c.get("a", 60_000), undefined);
c.set("a", { x: 1 });
assert.deepEqual(c.get("a", 60_000), { x: 1 });
t += 59_000; assert.deepEqual(c.get("a", 60_000), { x: 1 }, "still fresh");
t += 2_000; assert.equal(c.get("a", 60_000), undefined, "expired entries are ignored");
assert.deepEqual(c.getStale("a"), { x: 1 }, "but can be shown instantly while refreshing");
c.set("b", [1]); store.setItem("unrelated", "keep");
const other = makeCache(store, "u2", () => t); other.set("a", "theirs");
assert.equal(c.get("a", 60_000), undefined, "another user's cache is never read");
c.bustAll();
assert.equal(c.getStale("b"), undefined); assert.equal(other.getStale("a"), "theirs", "bust is per user");
assert.equal(store.getItem("unrelated"), "keep");
store.setItem("wh:c:u1:bad", "{not json"); assert.equal(c.getStale("bad"), undefined, "a corrupt entry is just a miss");
const full = { ...store, setItem: () => { throw new Error("QuotaExceededError"); } };
assert.doesNotThrow(() => makeCache(full as any, "u1").set("a", 1), "a full disk never breaks the app");

// ── session helpers ──
const jwt = (exp: number) => `h.${Buffer.from(JSON.stringify({ exp })).toString("base64url")}.s`;
assert.equal(jwtExpiry(jwt(2000)), 2_000_000);
assert.equal(jwtExpiry("garbage"), null);
assert.equal(needsRefresh(jwt(2000), 1_900_000, 300_000), true, "inside the 5 minute margin");
assert.equal(needsRefresh(jwt(2000), 1_000_000, 300_000), false);
assert.equal(needsRefresh("garbage", 0, 1), false, "unreadable tokens are left for the server to judge");
assert.equal(safeRedirect("/stock/?shelf=A"), "/stock/?shelf=A");
for (const bad of ["https://evil.com", "//evil.com", "/login/", "/login", "javascript:alert(1)", "", null, undefined, "stock"]) assert.equal(safeRedirect(bad as any), null, String(bad));
assert.equal(isAuthFailure({ response: { status: 401 } }), true);
assert.equal(isAuthFailure({ response: { status: 403 } }), true);
assert.equal(isAuthFailure({ response: { status: 500 } }), false, "a server error is not a logout");
assert.equal(isAuthFailure({ code: "ERR_NETWORK" }), false, "being offline is not a logout");
// ── branding comes from the same public settings the supermarket uses ──
assert.deepEqual(siteFrom(undefined), DEFAULT_SITE);
assert.equal(DEFAULT_SITE.name, "NigitTriple");
const site = siteFrom({ data: { settings: { siteName: "Nigit Mart", logo: "https://x/logo.png", favicon: "https://x/f.ico", primaryColor: "#15803d" } } });
assert.deepEqual(site, { name: "Nigit Mart", logo: "https://x/logo.png", favicon: "https://x/f.ico", primary: "#15803d" });
assert.equal(siteFrom({ data: { settings: { siteName: "  ", primaryColor: "red; background:url(x)" } } }).name, "NigitTriple", "blank names fall back");
assert.equal(siteFrom({ data: { settings: { primaryColor: "red; background:url(x)" } } }).primary, null, "only real hex colours are applied");
assert.equal(siteFrom({ data: { settings: { logo: "javascript:alert(1)" } } }).logo, null, "only http(s) images");
// ── what to tell the user after an action that may need an admin ──
assert.equal(outcome({ status: "APPLIED" }, "Saved", "Sent to admin").text, "Saved");
assert.deepEqual(outcome({ status: "PENDING_APPROVAL", approvalId: "a1" }, "Saved", "Sent to admin"), { applied: false, text: "Sent to admin — an admin has been emailed and can approve it from the Approvals page.", approvalId: "a1" });
assert.equal(outcome(undefined, "Saved", "x").applied, true);
assert.equal(binCode("A", "3"), "A-3"); assert.equal(binCode(null, null), "—"); assert.equal(binCode("B", ""), "B");
assert.equal(qsOf({ q: "milk", shelf: "", page: 2, unplaced: false, x: undefined }), "q=milk&page=2", "empty filters are left out of the URL");

// ── in-app guide: role-sensitive text, per-page lookup, remembered progress ──
const P = (o: Record<string, boolean>) => ({ canView: true, ...o });
const ROLES: Record<string, any> = {
  ADMIN: { role: "ADMIN", shelving: true, policy: P({ canApprove: true, canMoveStock: true, canEditPOs: true, canEditMasterData: true, canManageRates: true, canSeeCosts: true, canEditProducts: true, canManagePricing: true, canViewPricing: true, canImport: true, canManageOutlets: true, canDeleteRecords: true, canViewActivity: true, canViewReports: true, canVerify: true, canStocktake: true, canCount: true }) },
  MANAGER: { role: "MANAGER", shelving: false, policy: P({ canMoveStock: true, canEditPOs: true, canSeeCosts: true, canEditProducts: true, canImport: true, canDeleteRecords: true, canViewActivity: true, canViewReports: true, canVerify: true, canStocktake: true, canCount: true }) },
  WAREHOUSE: { role: "WAREHOUSE", shelving: false, policy: P({ canMoveStock: true, canEditPOs: true, canEditProducts: true, canCount: true }) },
  ACCOUNTANT: { role: "ACCOUNTANT", shelving: false, policy: P({ canManageRates: true, canSeeCosts: true, canViewPricing: true, canViewReports: true }) },
};
// every guide is well-formed for every role: unique step ids, no empty text, a title for each step
const ids = new Set<string>();
for (const g of GUIDES) for (const s of g.steps) { assert.ok(!ids.has(s.id), `duplicate step id ${s.id}`); ids.add(s.id); }
for (const [name, c] of Object.entries(ROLES)) for (const g of guidesFor(c)) for (const s of stepsFor(g, c)) {
  assert.ok(s.title.trim().length > 2 && s.body.trim().length > 10, `${name}: ${g.route}/${s.id} has empty text`);
  assert.ok(!/undefined|\[object|NaN/.test(s.title + s.body), `${name}: ${g.route}/${s.id} has broken text`);
}
// a guide is not offered for a page the role cannot open
assert.equal(guideFor("/deliveries", ROLES.WAREHOUSE), null, "storekeeper has no Deliveries page");
assert.ok(guideFor("/deliveries", ROLES.MANAGER));
assert.equal(guideFor("/settings", ROLES.MANAGER), null);
assert.ok(guideFor("/settings/", ROLES.ADMIN), "trailing slash and query are ignored");
assert.equal(guideFor("/control", ROLES.ACCOUNTANT)?.route, "/control", "accountant may view reports");
assert.equal(guideFor("/shelves", ROLES.MANAGER), null, "shelf guide only exists while shelving is on");
assert.ok(guideFor("/shelves", ROLES.ADMIN));
assert.equal(guideFor("/purchase-orders/view/", ROLES.WAREHOUSE)?.route, "/purchase-orders/view");
assert.equal(guideFor("/nonexistent", ROLES.ADMIN), null);
assert.equal(guideFor("/stock/anything-deeper", ROLES.ADMIN)?.route, "/stock", "falls back to the parent page");
// the words change with the role
const approvals = (r: string) => stepsFor(guideFor("/approvals", ROLES[r])!, ROLES[r]).map((s) => s.body).join(" ");
assert.match(approvals("ADMIN"), /need your decision|without logging in/);
assert.match(approvals("WAREHOUSE"), /asked for|owner/);
assert.doesNotMatch(approvals("WAREHOUSE"), /Open Details on a request/, "staff are not told they decide");
const stockSteps = (r: string) => stepsFor(guideFor("/stock", ROLES[r])!, ROLES[r]);
assert.equal(stockSteps("ACCOUNTANT").length, 2, "the move/correct step is hidden from read-only roles");
assert.equal(stockSteps("ADMIN").length, 3);
assert.match(stockSteps("ADMIN")[1].body, /Shelf and line|shelf/i);
assert.match(stepsFor(guideFor("/stock", ROLES.MANAGER)!, ROLES.MANAGER)[1].body, /switches shelving on in Settings/, "shelving hint when it is off");
assert.match(stepsFor(guideFor("/stock", ROLES.ADMIN)!, ROLES.ADMIN)[1].body, /shelf and line to find exactly/, "shelf filter described only when on");
assert.match(roleLabel(ROLES.ADMIN), /owner/); assert.match(roleLabel(ROLES.MANAGER), /manager/); assert.match(roleLabel(ROLES.ACCOUNTANT), /read-only/); assert.match(roleLabel(ROLES.WAREHOUSE), /warehouse staff/);
assert.match(text((GUIDES.find((g) => g.route === "/purchase-orders/view")!.steps[1]).body, ROLES.MANAGER), /after you or another manager has counted/);
assert.doesNotMatch(text((GUIDES.find((g) => g.route === "/purchase-orders/view")!.steps[1]).body, ROLES.WAREHOUSE), /you or another manager/);
// remembering what was seen
const guideStore = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) }; };
const gst = guideStore(); const dash = GUIDES.find((g) => g.route === "/dashboard")!;
assert.equal(shouldAutoStart(readSeen(gst, "u1"), dash, false), true, "first visit opens the guide");
markSeen(gst, "u1", dash);
assert.equal(shouldAutoStart(readSeen(gst, "u1"), dash, false), false, "closing it means it does not return");
assert.equal(shouldAutoStart(readSeen(gst, "u2"), dash, false), true, "another person still sees it");
assert.equal(shouldAutoStart(readSeen(gst, "u1"), { ...dash, version: dash.version + 1 }, false), true, "a newer version is shown again");
assert.equal(shouldAutoStart({}, dash, true), false, "muted people are never interrupted");
setMuted(gst, "u1", true); assert.equal(isMuted(gst, "u1"), true); setMuted(gst, "u1", false); assert.equal(isMuted(gst, "u1"), false);
assert.deepEqual(readSeen({ getItem: () => "{broken", setItem() {} }, "u"), {}, "a corrupt store is ignored");
markSeen({ getItem: () => null, setItem() { throw new Error("quota"); } }, "u", dash); // must not throw
assert.equal(welcome().route, "/welcome");
console.log("warehouse lib: all tests passed");
