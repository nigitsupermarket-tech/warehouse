// The in-app guide: what each page is for and how this person uses it. Pure data + helpers (no React),
// so it can be tested. Every sentence is chosen by the person's role/permissions: an owner is told they decide,
// a storekeeper is told their request goes to the owner, an accountant is told the page is read-only.

export interface GuideCtx {
  role: string;
  policy: Record<string, boolean | undefined>;
  shelving: boolean;
}
type Text = string | ((c: GuideCtx) => string);
export interface Step {
  id: string;
  /** value of a data-guide attribute on the page; missing → the step is shown centred instead of pointing */
  target?: string;
  title: string;
  body: Text;
  /** hide the step for people it does not apply to */
  show?: (c: GuideCtx) => boolean;
}
export interface Guide {
  /** route without the trailing slash, e.g. "/purchase-orders/view" */
  route: string;
  title: string;
  /** one line shown in the Guide Centre */
  summary: string;
  /** bump to show the guide again to everyone after a real change */
  version: number;
  /** the guide is only offered to people this returns true for (the page itself is hidden from others) */
  show?: (c: GuideCtx) => boolean;
  steps: Step[];
}

export const text = (t: Text, c: GuideCtx) => (typeof t === "function" ? t(c) : t);
export const owner = (c: GuideCtx) => !!c.policy.canApprove;
const moves = (c: GuideCtx) => !!c.policy.canMoveStock;
const manager = (c: GuideCtx) => !!c.policy.canVerify && !c.policy.canApprove;
/** Who is reading: one phrase used in the welcome. */
export const roleLabel = (c: GuideCtx): string =>
  owner(c) ? "owner (you approve everything)" : manager(c) ? "manager (you check and prepare; the owner approves)" : c.role === "ACCOUNTANT" ? "accountant (read-only on stock; you manage rates and costs)" : "warehouse staff (you prepare; the owner approves)";
const asks = (c: GuideCtx, direct: string, request: string) => (owner(c) ? direct : request);

const T = {
  title: "page-title", actions: "page-actions", content: "page-content",
};

export const GUIDES: Guide[] = [
  {
    route: "/welcome", title: "Getting around", summary: "The menu, approvals, your account and where to find help.", version: 1,
    steps: [
      { id: "w1", title: "Welcome to the warehouse", body: (c) => `You are signed in as ${roleLabel(c)}. This short tour shows the parts of the app you will use. You can close it at any time and open it again from the ? button.` },
      { id: "w2", target: "nav", title: "Your menu", body: (c) => `The menu only lists pages you may use${owner(c) ? "" : ", so a missing page means your role does not have it"}. Stock, purchasing, deliveries, invoices and setup are grouped by job.` },
      { id: "w3", target: "bell", title: "Approvals waiting", body: (c) => owner(c) ? "The red number is how many requests are waiting for your decision. You can also decide straight from the email each request sends you — it opens a page showing the details, with no login." : "Anything you prepare that changes stock goes to the owner. This bell shows what is still waiting. The owner is emailed and can approve from the app or from the email." },
      { id: "w4", target: "help", title: "Help is always here", body: "Press ? on any page for that page's guide. The Guide Centre lists every guide that applies to your role." },
      { id: "w5", target: "usermenu", title: "Your account", body: "Sign out here, or go back to the store." },
    ],
  },
  {
    route: "/dashboard", title: "Dashboard", summary: "What needs attention today, block by block.", version: 2,
    steps: [
      { id: "d1", target: T.title, title: "Your day at a glance", body: (c) => owner(c) ? "Start here each morning: what needs attention, requests waiting for you, stock that is expiring, and recent activity." : "A summary of stock and what is happening. Numbers are read-only; go to the page named on each block to act." },
      { id: "d2", target: "block:attention", title: "Needs attention", body: "Coloured lines appear here when something needs action: expired or expiring stock, low stock, approvals waiting. Click one to open the page that fixes it. When nothing needs action this strip is not shown.", show: () => true },
      { id: "d3", target: "block:tiles", title: "Headline numbers", body: (c) => `Pieces in the warehouse${c.policy.canSeeCosts ? ", their landed value (supplier cost plus freight, duty and other charges)" : ""}, how much is expiring soon, and how many requests are waiting for approval.` },
      { id: "d4", target: "block:move", title: "Stock movement", body: "Goods in and goods out per day for the last 30 days. Tall out-bars with short in-bars mean stock is being drawn down." },
      { id: "d5", target: "block:expiry", title: "Expiry outlook", body: "How much stock expires in the coming weeks, split by how soon. The nearest band is what to sell, send or write off first; the oldest expiry always leaves first." },
      { id: "d6", target: "block:loc", title: "Where stock sits", body: "Stock by location, by category and the top products. A location with a very large share is a risk; a top product that barely moves may be over-bought." },
      { id: "d7", target: "block:sent", title: "Sent to outlets", body: "What left the warehouse for the store and the restaurant, month by month. Restaurant goods count when you confirm dispatch, not when the invoice is approved." },
      { id: "d8", target: "block:po", title: "Purchase orders", body: "Orders to suppliers by stage. An order stuck at “ordered” is a late delivery." },
      { id: "d9", target: "block:approvals", title: "Waiting for approval", body: (c) => owner(c) ? "What needs your decision, by type. Open Approvals when the number shows; every request lists exactly what will change before you accept." : "What is waiting for the owner, by type. Open Approvals to see where your own requests stand: waiting, applied, failed or rejected." },
      { id: "d10", target: "block:activity", title: "Recent activity", body: "The latest changes: who, what and when. The Activity log has the full history.", show: (c) => !!c.policy.canViewActivity },
      { id: "d11", target: "nav:/approvals", title: "Approvals", body: (c) => owner(c) ? "Open this when the number shows." : "Open this to see the state of your own requests." },
    ],
  },
  {
    route: "/purchase-orders", title: "Purchase orders", summary: "Orders to suppliers, with landed cost.", version: 1,
    steps: [
      { id: "p1", target: T.title, title: "Purchase orders", body: "Every order to a supplier, from draft to received. The status tells you the next step." },
      { id: "p2", target: T.actions, title: "Start an order", body: (c) => c.policy.canEditPOs ? asks(c, "Create a PO, add items and surcharges, then submit. As owner, your own submission is approved straight away.", "Create a PO and submit it. The owner approves it before it counts.") : "You can read orders and see their cost, but not create them.", show: (c) => !!c.policy.canEditPOs },
      { id: "p3", target: T.content, title: "Landed cost", body: (c) => c.policy.canSeeCosts ? "Open an order to see supplier cost plus freight, customs and other charges spread over each piece. This is the cost price used for stock." : "Open an order to follow what has been received." },
    ],
  },
  {
    route: "/purchase-orders/edit", title: "Writing a purchase order", summary: "Items, currency per item, charges and attachments.", version: 2,
    show: (c) => !!c.policy.canEditPOs,
    steps: [
      { id: "pe1", target: T.title, title: "Build the order", body: "Choose the supplier and currency, then add items by name, SKU or barcode. Cost is per piece; units (cartons etc.) convert to pieces automatically." },
      { id: "pe1b", target: T.content, title: "Currency per item", body: "Each item and each charge has its own currency, chosen from the currencies in Exchange Rates. The naira figure is worked out from that currency's rate, locked when you save, and the true cost at the bottom adds everything up in naira. If a currency has no rate yet, add it under Exchange Rates first." },
      { id: "pe1c", target: T.actions, title: "Import an invoice or spreadsheet", show: (c) => !!c.policy.canImportInvoice, body: "Only the owner sees Import invoice. Upload a supplier PDF (with real text, not a scan) or any spreadsheet. Lines are matched to products you already have, and the supplier is recognised, so nothing is duplicated. Check each line, set a category for new products (their SKU is made automatically), then add the lines to the order. New product creates a single product without leaving the order." },
      { id: "pe2", target: T.content, title: "Charges and documents", body: "Add freight, customs and similar charges and attach the supplier invoice or receipts. If an admin made a document mandatory in Settings you cannot submit without it." },
      { id: "pe3", target: T.actions, title: "Submit", body: (c) => asks(c, "Saving as a draft keeps it private. Submitting makes it approved immediately because you are the owner.", "Save as draft while you are still working. Submit sends it to the owner, who approves it from the app or from their email.") },
    ],
  },
  {
    route: "/purchase-orders/view", title: "A purchase order", summary: "Receiving goods, delivery notes and cancelling.", version: 1,
    steps: [
      { id: "pv1", target: T.title, title: "One order, its whole story", body: "Status, items ordered and received, costs, documents and delivery notes." },
      { id: "pv2", target: T.actions, title: "Receiving goods", body: (c) => !moves(c) ? "Receiving is done by warehouse staff." : `Each physical delivery gets its own delivery note — enter the supplier's waybill number so the same delivery cannot be booked twice. ${owner(c) ? "As owner the stock is booked immediately." : "Stock is booked once the owner approves" + (c.policy.canVerify ? ", after you or another manager has counted it." : ".")}` },
      { id: "pv3", target: T.content, title: "Outstanding vs waiting", body: "Outstanding is what is still to arrive. Quantities already on a delivery note that is waiting are counted separately, so you can never receive more than was ordered." },
      { id: "pv4", target: T.actions, title: "Cancelling", body: (c) => c.policy.canVerify || owner(c) ? asks(c, "Cancel or close the order short. A reason is required, and anything still waiting on it is cancelled with it.", "Ask to cancel or close short. A reason is required and the owner decides.") : "Only a manager or the owner can cancel an order.", show: (c) => !!(c.policy.canVerify || owner(c)) },
    ],
  },
  {
    route: "/stock", title: "Stock on hand", summary: "What is in the warehouse, by product and place.", version: 1,
    steps: [
      { id: "s1", target: T.title, title: "Live stock", body: "Pieces on hand per product, by location. Only stock you are allowed to see is listed." },
      { id: "s2", target: T.content, title: "Search and filter", body: (c) => c.shelving ? "Filter by location, shelf and line to find exactly where something is." : "Filter by location or search by name, SKU or barcode. Shelf and line columns appear when an admin switches shelving on in Settings." },
      { id: "s3", target: T.actions, title: "Move or correct stock", body: (c) => moves(c) ? asks(c, "Use the transfer and adjust actions. As owner they apply at once and are still recorded in the ledger.", "Transfers and corrections are requests: the owner approves before stock moves.") : "This page is read-only for your role.", show: (c) => moves(c) },
    ],
  },
  {
    route: "/batches", title: "Batches & expiry", summary: "Batches, expiry dates, damage and corrections.", version: 1,
    steps: [
      { id: "b1", target: T.title, title: "Every batch", body: "Stock is tracked in batches with a cost and an expiry date. The earliest expiry leaves first when goods are sent to the store." },
      { id: "b2", target: T.content, title: "Colour bands", body: "Red is expired or about to expire, amber is soon. Act on these before the stock is lost." },
      { id: "b3", target: T.actions, title: "Damage, expiry and corrections", body: (c) => moves(c) ? `Pick the right reason — damage, expiry, count correction or other. High-value removals (above the limit the owner sets in Settings) need a photo or document and a confirmation. ${owner(c) ? "You approve your own entries, and they stay in the ledger." : "The owner approves before stock changes."}` : "Corrections are made by warehouse staff and approved by the owner.", show: (c) => moves(c) },
    ],
  },
  {
    route: "/movements", title: "Stock movements", summary: "The permanent record of every change.", version: 1,
    steps: [
      { id: "m1", target: T.title, title: "The ledger", body: "Every change to stock is listed here with who asked, who approved and the quantity before and after. Entries are never edited or deleted." },
      { id: "m2", target: T.content, title: "Open a line", body: "Click a movement to see its full trail and any photos." },
      { id: "m3", target: T.actions, title: "Mistakes are reversed, not erased", body: (c) => c.policy.canVerify || owner(c) ? asks(c, "Reverse a movement with a reason. A new linked entry is added; the original stays.", "Request a reversal with a reason. The owner decides, and a new linked entry is added.") : "Ask a manager to reverse a wrong entry.", show: (c) => !!(c.policy.canVerify || owner(c)) },
    ],
  },
  {
    route: "/deliveries", title: "Deliveries", summary: "Check what really arrived before the owner approves.", version: 1,
    show: (c) => !!c.policy.canVerify,
    steps: [
      { id: "dl1", target: T.title, title: "Delivery notes", body: "One per physical delivery. When checking is switched on in Settings, a manager counts what arrived before the owner is asked to approve." },
      { id: "dl2", target: T.content, title: "Count it yourself", body: "Choose Check delivery, count the pallet and enter your number beside what was recorded. If it differs you must say why. You cannot check a delivery you recorded yourself." },
      { id: "dl3", target: T.content, title: "Your check is not an approval", body: (c) => owner(c) ? "A checked delivery then comes to you in Approvals, with the checker's name and note." : "After your check the owner still has to approve before any stock is booked." },
    ],
  },
  {
    route: "/stocktakes", title: "Stocktakes", summary: "Count the shelves and reconcile with the books.", version: 1,
    show: (c) => !!(c.policy.canStocktake || c.policy.canCount),
    steps: [
      { id: "st1", target: T.title, title: "Stocktakes", body: "A stocktake compares what is on the shelves with what the system says. Counting never changes stock by itself." },
      { id: "st2", target: T.actions, title: "Start one", body: (c) => c.policy.canStocktake ? `Choose the location${c.shelving ? " (and optionally one shelf)" : ""}, who will count, and whether the count is blind so counters cannot see the system quantity.` : "Managers start stocktakes. Open one you are assigned to and enter your counts.", show: (c) => !!c.policy.canStocktake || !!c.policy.canCount },
      { id: "st3", target: T.content, title: "Your counts", body: (c) => c.policy.canStocktake ? "Open a stocktake to review differences, explain each one and send the corrections for approval." : "Open the stocktake you were assigned and enter what you physically count. Enter 0 for anything you cannot find." },
    ],
  },
  {
    route: "/stocktakes/view", title: "Counting and reviewing", summary: "Enter counts, explain differences, request approval.", version: 1,
    show: (c) => !!(c.policy.canStocktake || c.policy.canCount),
    steps: [
      { id: "sv1", target: T.title, title: "This count", body: "The status shows where it is: counting, handed in, waiting for approval or completed." },
      { id: "sv2", target: T.content, title: "Enter what you see", body: (c) => c.policy.canStocktake ? "While counting, the system quantity is hidden from counters. After hand-in you see differences, and stock that moved during the count is flagged." : "Type the quantity you physically count; it saves as you leave the box. If you find something not listed, use “Found something not on the list”." },
      { id: "sv3", target: T.actions, title: "Hand in / send for approval", body: (c) => c.policy.canStocktake ? asks(c, "Every difference needs an explanation. Sending for approval applies the corrections once approved; as owner this is immediate.", "Every difference needs an explanation before you send it. The owner approves, then one correction is posted per line.") : "When you have counted everything, press Hand in count. A manager reviews it.", show: (c) => !!c.policy.canStocktake || !!c.policy.canCount },
    ],
  },
  {
    route: "/invoices", title: "Stock invoices", summary: "Sending stock to the supermarket or restaurant.", version: 2,
    steps: [
      { id: "i1", target: T.title, title: "Dispatches to outlets", body: "A stock invoice moves goods out of the warehouse to a customer or outlet." },
      { id: "i2", target: T.content, title: "Where the stock goes", body: "Supermarket invoices deduct warehouse stock and add to the store’s own stock when approved. Restaurant invoices work in steps: approved, then you confirm dispatch when the goods physically leave (that is when warehouse stock goes down), then the restaurant counts them in. The two stock records stay separate." },
      { id: "i3", target: T.actions, title: "Create one", body: (c) => moves(c) ? asks(c, "Create and approve in one step. Stock is taken earliest-expiry first and never goes below zero.", "Create the invoice and submit. The owner approves before warehouse stock is deducted.") : "You can view invoices; creating them is for warehouse staff.", show: (c) => moves(c) },
    ],
  },
  {
    route: "/transfers", title: "Restaurant transfers", summary: "What is out with the restaurant and what did not match.", version: 1,
    steps: [
      { id: "t1", target: T.title, title: "Goods on the way to the restaurant", body: "This page follows every invoice sent to the restaurant from dispatch to the restaurant counting it in." },
      { id: "t2", target: T.content, title: "Three views", body: "On the way: dispatched but not fully counted in, with how many days it has been out. Differences: shortages, damage and wrong items the restaurant reported. All transfers: every restaurant invoice and who prepared, approved and dispatched it." },
      { id: "t3", target: T.content, title: "Settling a difference", body: (c) => owner(c) ? "Open a difference and choose how it ended: accepted, credit due, resend, written off or returned, with a note. Nothing moves stock by itself." : "Differences are settled by the owner. You can see their status here." },
    ],
  },
  {
    route: "/approvals", title: "Approvals", summary: "Decide, or follow the state of your requests.", version: 1,
    steps: [
      { id: "a1", target: T.title, title: "One queue for every request", body: (c) => owner(c) ? "Anything that needs your decision is here, in plain words with the quantities, location, value and evidence. The same details appear in the email, and you can decide there without logging in." : "Everything you asked for is here with its state. Waiting means the owner has not decided yet." },
      { id: "a2", target: T.content, title: "Read before you decide", body: (c) => owner(c) ? "Open Details on a request to see exactly what will happen. Checked by shows who verified it. A request that failed halfway can be retried and will not apply twice." : "Applied means stock has changed. Failed means something stopped it — the reason is shown and the owner can retry. Rejected shows the owner's note." },
      { id: "a3", target: T.actions, title: "Filter", body: "Switch between waiting, applied and rejected to find an older request." },
    ],
  },
  {
    route: "/customer-requests", title: "Store requests", summary: "What shoppers asked the store for.", version: 1,
    steps: [
      { id: "cr1", target: T.title, title: "What customers want", body: "Requests raised in the store for out-of-stock or larger quantities. Use them to decide what to order." },
      { id: "cr2", target: T.content, title: "Follow up", body: "Mark a request handled once you have ordered or declined it." },
    ],
  },
  {
    route: "/products", title: "Products", summary: "The warehouse's own product list.", version: 2,
    show: (c) => !!c.policy.canEditProducts,
    steps: [
      { id: "pr1", target: T.title, title: "Products", body: (c) => `This is the warehouse's own list: names, pack sizes, barcodes and descriptions. It is separate from the store, which can only pick these as suggestions. ${c.policy.canManagePricing ? "You set prices from Pricing & Store Sync." : "Prices are never changed here."}` },
      { id: "pr2", target: T.content, title: "Edit carefully", body: "Changes to details are recorded. Stock changes only through orders, movements and receipts, and prices only through approved price proposals." },
    ],
  },
  {
    route: "/price-proposals", title: "Pricing & store sync", summary: "Propose selling prices and push them to the store.", version: 1,
    show: (c) => !!c.policy.canViewPricing,
    steps: [
      { id: "pp1", target: T.title, title: "Prices from cost", body: "A price proposal turns landed cost into selling prices using the pricing rules." },
      { id: "pp2", target: T.content, title: "Always approved", body: (c) => c.policy.canManagePricing ? "Pushing prices to the store always needs a separate approval, even for you, so a wrong price cannot slip through." : "You can see proposals and margins. Only the owner can create and approve them." },
    ],
  },
  {
    route: "/locations", title: "Locations", summary: "Warehouses and holding places.", version: 1,
    steps: [
      { id: "l1", target: T.title, title: "Where stock lives", body: "Each location has a code and a type. Stock is always held in a location." },
      { id: "l2", target: T.actions, title: "Add or remove", body: (c) => c.policy.canEditMasterData ? "Add a location, or deactivate one that is no longer used. A deleted record is kept so it can be restored." : "You can view locations. Only the owner changes them.", show: (c) => !!c.policy.canEditMasterData },
    ],
  },
  {
    route: "/shelves", title: "Shelves & lines", summary: "Exact places inside a location.", version: 1,
    show: (c) => c.shelving,
    steps: [
      { id: "sh1", target: T.title, title: "Shelf and line", body: "Shelves and lines let you say exactly where stock sits. They are only active because the owner switched shelving on in Settings." },
      { id: "sh2", target: T.content, title: "Delete only when empty", body: "A shelf with stock on it cannot be removed. Move the stock first." },
    ],
  },
  {
    route: "/suppliers", title: "Suppliers", summary: "Who you buy from.", version: 1,
    steps: [{ id: "su1", target: T.title, title: "Suppliers", body: "Only the owner sees and manages suppliers. Name, currency (from Exchange Rates) and contact. A supplier's default currency is pre-selected on new orders." }, { id: "su2", target: T.actions, title: "Add a supplier", body: (c) => c.policy.canEditPOs ? "Add one here or while writing an order." : "You can view suppliers.", show: (c) => !!c.policy.canEditPOs }],
  },
  {
    route: "/routes", title: "Routes & consignments", summary: "Where each order ships from and to.", version: 1,
    steps: [{ id: "ro1", target: T.title, title: "Routes", body: "A route names the origin, destination and mode (sea, air, road). Pick one on a PO to print it on the order." }],
  },
  {
    route: "/outlets", title: "Outlets & customers", summary: "Who stock invoices go to.", version: 1,
    show: (c) => !!(c.policy.canManageOutlets || c.policy.canMoveStock),
    steps: [{ id: "o1", target: T.title, title: "Outlets", body: "The supermarket, the restaurant and other customers. The type decides whether the store's own stock is increased on delivery: only supermarket stock is." }],
  },
  {
    route: "/units", title: "Unit types", summary: "Cartons, packs and pieces.", version: 1,
    steps: [{ id: "u1", target: T.title, title: "Units", body: "A unit type says how many pieces are in a carton, pack or similar. Orders use units; stock is always counted in pieces." }],
  },
  {
    route: "/surcharge-rules", title: "Surcharge rules", summary: "Reusable freight, customs and storage charges.", version: 1,
    steps: [{ id: "sr1", target: T.title, title: "Charges", body: "Define how a charge is spread over items: by value, weight, volume, per piece, per pack or evenly. A PO copies the rule so later edits never change old orders." }],
  },
  {
    route: "/pricing-rules", title: "Pricing rules", summary: "Markup or margin per outlet.", version: 1,
    show: (c) => !!c.policy.canViewPricing,
    steps: [{ id: "pr3", target: T.title, title: "Profit rules", body: (c) => c.policy.canManagePricing ? "Choose markup, margin or a fixed amount, and where it applies. Price proposals use these rules." : "These rules decide proposed prices. Only the owner changes them." }],
  },
  {
    route: "/rates", title: "Exchange rates", summary: "Currency rates used on orders.", version: 1,
    show: (c) => !!(c.policy.canManageRates || c.policy.canEditPOs),
    steps: [{ id: "ra1", target: T.title, title: "Rates", body: (c) => c.policy.canManageRates ? "Set the default rate per currency, or refresh from the rate service. A PO freezes the rate when created, so later changes do not rewrite it." : "You can see the rates used on orders." }],
  },
  {
    route: "/import", title: "Import & export", summary: "Load opening stock or catalogues from a spreadsheet.", version: 1,
    show: (c) => !!(c.policy.canImport || c.policy.canSeeCosts),
    steps: [
      { id: "im1", target: T.title, title: "Spreadsheet loads", body: "Download the template, fill it in and upload. You see a preview before anything is applied." },
      { id: "im2", target: T.content, title: "Always approved", body: (c) => owner(c) ? "Imports never apply until you approve them. A load that is interrupted can be approved again safely; lines already loaded are not duplicated." : "The owner must approve an import before any stock is added. It is safe to retry if it stops part-way." },
    ],
  },
  {
    route: "/reports", title: "Reports", summary: "Stock, value and movement reports.", version: 1,
    show: (c) => !!c.policy.canViewReports,
    steps: [{ id: "re1", target: T.title, title: "Reports", body: "Choose a report and a date range. Costs are shown only to people allowed to see them." }],
  },
  {
    route: "/control", title: "Owner controls", summary: "Where stock goes missing and who did what.", version: 1,
    show: (c) => !!c.policy.canViewReports,
    steps: [
      { id: "c1", target: T.title, title: "Control panel", body: "What needs your attention, unusual activity, stock loss, and whether the store and warehouse agree." },
      { id: "c2", target: T.content, title: "Alerts are leads", body: "An alert means look here, not that anyone did wrong. Open the records listed to see the story." },
      { id: "c3", target: T.content, title: "Reconciliation never edits", body: "The store reconciliation only shows differences. Correct them with a stocktake or a reversal so there is always a trail." },
      { id: "c4", target: T.content, title: "Location access", body: (c) => c.policy.canEditMasterData ? "Tick which locations each person may work in. This applies only when you switch on “Limit people to their own locations” in Settings." : "Location access is set by the owner.", show: (c) => !!c.policy.canEditMasterData },
    ],
  },
  {
    route: "/activity", title: "Activity log", summary: "Who did what in the app.", version: 1,
    show: (c) => !!c.policy.canViewActivity,
    steps: [{ id: "ac1", target: T.title, title: "Activity", body: "A line for every change, approval, export and refused attempt, including those made from an emailed link." }],
  },
  {
    route: "/deleted", title: "Deleted records", summary: "Restore something removed by mistake.", version: 1,
    show: (c) => !!c.policy.canDeleteRecords,
    steps: [{ id: "de1", target: T.title, title: "Nothing is lost", body: "Every set-up record is copied here before it is deleted. Restore it with one click." }],
  },
  {
    route: "/settings", title: "Settings", summary: "Switches, thresholds and rules.", version: 1,
    show: (c) => !!c.policy.canEditMasterData,
    steps: [
      { id: "se1", target: T.title, title: "Your rules", body: "These switches change how the whole warehouse behaves. Everything optional starts off." },
      { id: "se2", target: T.content, title: "Shelving", body: "Turn on shelf and line tracking only when you want it. All shelf and bin screens appear then and disappear when it is off." },
      { id: "se3", target: T.content, title: "Controls & theft prevention", body: "Require a manager to check deliveries, limit people to their locations, require photos for certain corrections, and set the high-value limit." },
    ],
  },
];

const clean = (p: string) => (p.length > 1 ? p.replace(/\/+$/, "") : p);
/** The guide for a page: exact route, otherwise the closest parent. */
export function guideFor(path: string, c: GuideCtx): Guide | null {
  let p = clean(path.split("?")[0]);
  while (p) {
    const g = GUIDES.find((x) => x.route === p);
    if (g) return !g.show || g.show(c) ? g : null;
    const i = p.lastIndexOf("/");
    if (i <= 0) break;
    p = p.slice(0, i);
  }
  return null;
}
export const welcome = (): Guide => GUIDES[0];
/** The steps this person actually sees, with text already resolved for their role. */
export function stepsFor(g: Guide, c: GuideCtx): { id: string; target?: string; title: string; body: string }[] {
  return g.steps.filter((s) => !s.show || s.show(c)).map((s) => ({ id: s.id, target: s.target, title: s.title, body: text(s.body, c) }));
}
/** Every guide offered to this role, for the Guide Centre. */
export const guidesFor = (c: GuideCtx): Guide[] => GUIDES.filter((g) => !g.show || g.show(c));

// ── remembering what a person has seen ──────────────────────────────────────────────────────────────
export interface Store { getItem(k: string): string | null; setItem(k: string, v: string): void }
const keyOf = (uid: string) => `wh_guide:${uid}`;
export type Seen = Record<string, number>;
export function readSeen(s: Store, uid: string): Seen {
  try { const v = JSON.parse(s.getItem(keyOf(uid)) || "{}"); return v && typeof v === "object" ? v : {}; } catch { return {}; }
}
export function markSeen(s: Store, uid: string, g: Guide) {
  try { const seen = readSeen(s, uid); seen[g.route] = g.version; s.setItem(keyOf(uid), JSON.stringify(seen)); } catch { /* storage unavailable: the guide simply shows again */ }
}
/** First visit (or a newer version) → show automatically. `muted` is the person's "stop showing guides" switch. */
export const shouldAutoStart = (seen: Seen, g: Guide, muted: boolean) => !muted && (seen[g.route] ?? 0) < g.version;
const MUTE = (uid: string) => `wh_guide_off:${uid}`;
export const isMuted = (s: Store, uid: string) => { try { return s.getItem(MUTE(uid)) === "1"; } catch { return false; } };
export const setMuted = (s: Store, uid: string, v: boolean) => { try { s.setItem(MUTE(uid), v ? "1" : "0"); } catch { /* ignore */ } };
