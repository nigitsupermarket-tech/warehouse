"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { PlayCircle } from "lucide-react";
import { useAuth } from "@/store/auth";
import { useGuide } from "@/store/guide";
import { useSettings } from "@/lib/useSettings";
import { GuideCtx, guidesFor, isMuted, roleLabel, setMuted, stepsFor, welcome } from "@/lib/guide/content";
import { Button, Card, PageHeader } from "@/components/ui";

/** Every guide this person's role may use, with a Start button. Guides for pages that need a record open from that page's ? button. */
export default function GuideCentre() {
  const me = useAuth((s) => s.me)!; const router = useRouter(); const ask = useGuide((s) => s.ask);
  const { shelving } = useSettings(true);
  const ctx: GuideCtx = { role: me.role, policy: me.policy as any, shelving };
  const [off, setOff] = useState(() => { try { return isMuted(localStorage, me.id); } catch { return false; } });
  const list = guidesFor(ctx).filter((g) => g.route !== "/welcome");
  const needsRecord = (r: string) => r.endsWith("/view") || r.endsWith("/edit");
  const toggle = (v: boolean) => { setOff(v); try { setMuted(localStorage, me.id, v); } catch { /* ignore */ } };
  return (
    <>
      <PageHeader crumb="Help" title="Guide centre" sub={`You are signed in as ${roleLabel(ctx)}. Guides only describe what your role can do.`}
        actions={<><Button variant="ghost" onClick={() => router.push("/guide/dashboard/")}>Dashboard explained</Button><Button onClick={() => ask("/welcome")}><PlayCircle className="h-4 w-4" />Start the welcome tour</Button></>} />
      <Card className="mb-4 p-4">
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={off} onChange={(e) => toggle(e.target.checked)} />Don’t open guides automatically on a page’s first visit (the ? button still works)</label>
      </Card>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {list.map((g) => (
          <Card key={g.route} className="flex flex-col p-4">
            <h2 className="font-semibold">{g.title}</h2>
            <p className="mt-1 flex-1 text-sm text-ink-variant">{g.summary}</p>
            <p className="mt-2 text-xs text-outline">{stepsFor(g, ctx).length} steps</p>
            {needsRecord(g.route) ? <p className="mt-3 text-xs text-outline">Open a record, then press ? at the top.</p>
              : <Button size="sm" variant="ghost" className="mt-3 self-start" onClick={() => router.push(`${g.route}/?tour=1`)}>Show me</Button>}
          </Card>
        ))}
      </div>
    </>
  );
}
