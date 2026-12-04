"use client";
import { useEffect, useState } from "react";
import { Send } from "lucide-react";
import { get, put, post } from "@/lib/api";
import { friendlyError } from "@/lib/errors";
import { useLoad } from "@/lib/useLoad";
import { toast } from "@/store/toast";
import { Badge, Button, Card, ErrorBox, Field, Input, Select, Spinner } from "@/components/ui";

/** The email setting shared by the store, warehouse and restaurant (admin only). Resend is the default. */
export function EmailCard() {
  const { data, error, reload } = useLoad(() => get<any>("/email-settings"), []);
  const [f, setF] = useState<any>({}); const [key, setKey] = useState(""); const [to, setTo] = useState(""); const [busy, setBusy] = useState("");
  useEffect(() => { if (data) setF(data); }, [data]);
  const save = async (extra: any = {}) => { setBusy("save"); try { await put("/email-settings", { provider: f.chosen ?? "RESEND", fromName: f.fromName, fromEmail: f.fromEmail, ...(key ? { resendApiKey: key } : {}), ...extra }); setKey(""); toast.ok("Email settings saved"); reload(); } catch (e) { toast.err(friendlyError(e)); } finally { setBusy(""); } };
  const test = async () => { setBusy("test"); try { const r = await post<any>("/email-settings/test", { to }); toast.ok(`Test email sent to ${r.to} using ${r.provider === "RESEND" ? "Resend" : "SMTP"}`); } catch (e) { toast.err(friendlyError(e)); } finally { setBusy(""); } };
  if (error) return <ErrorBox text={error} retry={reload} />;
  if (!data) return <Spinner />;
  return (
    <Card className="space-y-4 p-5 lg:col-span-2">
      <div className="flex items-center justify-between"><h2 className="font-semibold">Email (shared by the store, warehouse and restaurant)</h2><Badge tone={data.hasKey || data.provider === "SMTP" ? "green" : "amber"}>{data.provider === "RESEND" ? "Resend" : "SMTP"}{data.provider === "RESEND" && !data.hasKey ? " · key needed" : ""}</Badge></div>
      <p className="text-sm text-ink-variant">Resend is the default. Create a key at resend.com, verify your sending domain, then paste the key here.</p>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Provider"><Select value={f.chosen ?? "RESEND"} onChange={(e) => setF({ ...f, chosen: e.target.value })}><option value="RESEND">Resend (default)</option><option value="SMTP">SMTP (server settings)</option></Select></Field>
        <Field label="Resend API key" hint={data.keyHint ? `Saved: ${data.keyHint} (${data.keyFrom}). Leave empty to keep it.` : "Starts with re_"}><Input type="password" autoComplete="off" value={key} onChange={(e) => setKey(e.target.value)} placeholder={data.keyHint ?? "re_…"} /></Field>
        <Field label="From name"><Input value={f.fromName ?? ""} onChange={(e) => setF({ ...f, fromName: e.target.value })} /></Field>
        <Field label="From email" hint="Must be on a domain verified in Resend"><Input type="email" value={f.fromEmail ?? ""} onChange={(e) => setF({ ...f, fromEmail: e.target.value })} /></Field>
      </div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex items-end gap-2"><Field label="Send a test to"><Input type="email" value={to} onChange={(e) => setTo(e.target.value)} placeholder="you@company.com" /></Field><Button variant="ghost" loading={busy === "test"} disabled={!to} onClick={test}><Send className="h-4 w-4" />Send test</Button></div>
        <div className="flex gap-2">{data.keyFrom === "settings" && <Button variant="ghost" onClick={() => { if (confirm("Remove the saved key?")) save({ clearKey: true }); }}>Remove saved key</Button>}<Button loading={busy === "save"} onClick={() => save()}>Save email settings</Button></div>
      </div>
    </Card>
  );
}
