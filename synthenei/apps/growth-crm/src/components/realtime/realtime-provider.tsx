"use client";
// Mount once inside the authenticated shell (src/components/shell/providers.tsx, integrator/T059):
//   <RealtimeProvider wsId={active.ws.id} me={{ id: session.userId, name: session.name }} demo={session.demo}>{children}</RealtimeProvider>
// Demo sessions get a hub with no transport (cannot open a socket). Real sessions get one RealtimeManager per tab.
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { RealtimeContext } from "@/lib/realtime/context";
import { DemoHub } from "@/lib/realtime/demo";
import type { ConnectionState, Identity, RealtimeHub } from "@/lib/realtime/types";

export function RealtimeProvider({ wsId, me, demo, hub: injected, children }: {
  wsId: string; me: Identity; demo: boolean; children: ReactNode;
  /** Tests inject a hub. */
  hub?: RealtimeHub;
}) {
  const [hub, setHub] = useState<RealtimeHub | null>(null);
  const [state, setState] = useState<ConnectionState>("live");
  const meId = me.id, meName = me.name;

  useEffect(() => {
    let off = false, dispose: (() => void) | undefined;
    const attach = (h: RealtimeHub | null) => {
      setHub(h);
      if (!h) return;
      setState(h.getState());
      const offState = h.onState(setState);
      dispose = () => { offState(); h.dispose(); }; // no leaked channels or listeners on unmount or workspace switch
    };
    if (injected || demo) attach(injected ?? new DemoHub());
    else {
      // AUD-106: the Supabase browser client loads in its own chunk after first paint; the hub connects as soon as it arrives.
      void import("@/lib/realtime/client").then((c) => { if (!off) attach(c.createRealtimeHub({ wsId, me: { id: meId, name: meName } })); });
    }
    return () => { off = true; dispose?.(); setHub(null); };
  }, [wsId, meId, meName, demo, injected]);

  const value = useMemo(() => ({ hub, wsId, me: { id: meId, name: meName }, demo, state }), [hub, wsId, meId, meName, demo, state]);
  return <RealtimeContext.Provider value={value}>{children}</RealtimeContext.Provider>;
}
