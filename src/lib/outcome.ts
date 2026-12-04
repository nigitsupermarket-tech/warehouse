/** What to tell the user after an action that goes straight through for admins but waits for approval for everyone else. */
export function outcome(r: any, done: string, queued: string): { applied: boolean; text: string; approvalId?: string } {
  if (r?.status === "PENDING_APPROVAL") return { applied: false, text: `${queued} — an admin has been emailed and can approve it from the Approvals page.`, approvalId: r.approvalId };
  return { applied: true, text: done };
}
export const binCode = (shelf?: string | null, line?: string | null) => (shelf ? (line ? `${shelf}-${line}` : shelf) : "—");
/** Query string from a filter object, leaving out anything empty. */
export const qsOf = (o: Record<string, unknown>) =>
  Object.entries(o).filter(([, v]) => v !== undefined && v !== null && v !== "" && v !== false).map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v === true ? 1 : v))}`).join("&");
