"use client";
import { Callout } from "@/components/ui/callout";
import { cloneElement, useState, useTransition, type ReactElement } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { MapPin, Send, UserCheck, UserMinus, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar } from "@/components/ui/avatar";
import { Card, CardHeader } from "@/components/ui/card";
import { Dialog, DialogClose, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/states";
import { Tip } from "@/components/ui/tooltip";
import { toastResult } from "@/components/ui/toast";
import { th, td } from "@/components/ui/misc";
import { useSession, useVocab } from "@/components/shell/providers";
import { ROLES, ROLE_LABEL, ROLE_BLURB, can } from "@/lib/auth/roles";
import { cn } from "@/lib/utils";
import type { Role } from "@/lib/data/types";
import { sa } from "../roles/_lib/strings";
import { scopeName } from "@/lib/workspace-label";
import { MANAGER_SCOPE } from "@/lib/authz/role-hierarchy";
import { changeMemberRole, inviteMember, reactivateMember, resendSignInLink, setMemberTerritory, suspendMember } from "./actions";

export type MemberRow = {
  userId: string; name: string; email: string; role: Role; otherWs: number; status: "active" | "invited" | "deactivated"; lastSignIn: string;
  /** Real mode: role id (uuid). Absent in the legacy demo caller: the role key is the id. */
  roleId?: string; roleName?: string; custom?: boolean; districts?: string[]; regions?: string[];
  /** Real mode: no app sign-in recorded yet. */
  neverSignedIn?: boolean;
};
export type InviteRow = { id: string; email: string; name: string; roleName: string; expired: boolean };
/** assignable is computed on the server with the same guards the actions run; the client only renders it. */
export type RoleOption = { id: string; name: string; baseRole: Role; custom: boolean; assignable: boolean; description?: string };
const describe = (o: RoleOption): string => o.description?.trim() || (o.custom ? "" : ROLE_BLURB[o.baseRole] ?? "");
const STATUS = { active: { tone: "success", key: "statusActive" }, invited: { tone: "outline", key: "statusInvited" }, deactivated: { tone: "neutral", key: "statusDeactivated" } } as const;
const selectCls = "h-8 rounded-chip border border-field-line bg-surface ps-2 pe-7 text-12 text-ink focus-ring focus:border-ring disabled:opacity-50";
const inputCls = "h-9 rounded-chip border border-field-line bg-surface px-2.5 text-13 text-ink focus-ring focus:border-ring";
const list = (s: string) => s.split(",").map((x) => x.trim()).filter(Boolean);

function Blocked({ reason, children }: { reason: string; children: ReactElement<{ disabled?: boolean }> }) {
  return <Tip content={reason}><span tabIndex={0} className="inline-flex rounded-chip">{cloneElement(children, { disabled: true })}</span></Tip>;
}

export function UsersTab({ rows, wsName, tenantName, roleOptions, activeOwners, canInvite, showRolesLink = true, hiddenCount = 0, invites = [] }: {
  rows: MemberRow[]; wsName: string; tenantName: string; roleOptions?: RoleOption[]; activeOwners?: number; canInvite?: boolean; showRolesLink?: boolean; hiddenCount?: number; invites?: InviteRow[];
}) {
  const [sent, setSent] = useState<string | null>(null);
  const vl = useVocab().role as Record<Role, string>;
  const { role, support, uid } = useSession();
  const manage = can("manageUsers", { role, support });
  const options: RoleOption[] = roleOptions ?? ROLES.map((r) => ({ id: r, name: vl[r] ?? ROLE_LABEL[r], baseRole: r, custom: false, description: ROLE_BLURB[r], assignable: role === "owner" || (role === "sales_manager" && MANAGER_SCOPE.includes(r)) }));
  const owners = activeOwners ?? rows.filter((r) => r.role === "owner" && r.status === "active").length;
  const [roles, setRoles] = useState<Record<string, string>>(() => Object.fromEntries(rows.map((r) => [r.userId, r.roleId ?? r.role])));
  const [, start] = useTransition();
  const idOf = (r: MemberRow) => r.roleId ?? r.role;
  const nameOfRole = (r: MemberRow) => r.roleName ?? vl[r.role] ?? ROLE_LABEL[r.role];

  const reason = (r: MemberRow): string | null => {
    if (support) return sa("reasonSupport");
    if (!manage) return sa("reasonNoManage");
    if (r.userId === uid) return sa("reasonSelf");
    if (r.role === "owner" && role !== "owner") return sa("reasonOwnerOnly");
    if (r.role === "owner" && r.status === "active" && owners <= 1) return sa("reasonLastOwner");
    if (role === "sales_manager" && !MANAGER_SCOPE.includes(r.role)) return sa("reasonManager");
    return null;
  };
  const onRole = (r: MemberRow, next: string) => {
    const prev = roles[r.userId];
    setRoles((x) => ({ ...x, [r.userId]: next }));
    start(async () => { const res = await changeMemberRole(r.userId, next); if (!res.ok) setRoles((x) => ({ ...x, [r.userId]: prev })); toastResult(res); });
  };
  const roleControl = (r: MemberRow) => {
    const why = reason(r);
    const choices = why ? options.filter((o) => o.id === idOf(r)) : options.filter((o) => o.assignable || o.id === idOf(r));
    const sel = (
      <select aria-label={`${sa("colRole")}: ${r.name}`} value={roles[r.userId]} onChange={(e) => onRole(r, e.target.value)} className={selectCls}>
        {(choices.length ? choices : [{ id: idOf(r), name: nameOfRole(r) } as RoleOption]).map((x) => <option key={x.id} value={x.id} title={describe(x) || undefined}>{x.name}{x.custom ? ` (${sa("customRole")})` : ""}</option>)}
      </select>
    );
    return why ? <Blocked reason={why}>{sel}</Blocked> : sel;
  };
  const actions = (r: MemberRow) => {
    const why = reason(r);
    // Nobody suspends or re-scopes themselves: offer nothing on your own row.
    if (r.userId === uid) return <span className="text-12 text-ink-3">{sa("noSelfActions")}</span>;
    const sus = r.status === "deactivated"
      ? <Button size="sm" variant="ghost" aria-label={`${sa("reactivate")} ${r.name}`}><UserCheck />{sa("reactivate")}</Button>
      : <Button size="sm" variant="ghost" className="text-danger" aria-label={`${sa("suspend")} ${r.name}`}><UserMinus />{sa("suspend")}</Button>;
    const terr = <Button size="sm" variant="ghost" aria-label={`${sa("territory")} ${r.name}`}><MapPin />{sa("territory")}</Button>;
    const sep = <span aria-hidden className="mx-2 h-5 w-px self-center bg-line" />;
    const resend = r.neverSignedIn && r.status === "active" && role === "owner" && !support ? <ResendButton r={r} /> : null;
    if (why) return <span className="inline-flex">{resend}<Blocked reason={why}>{terr}</Blocked>{sep}<Blocked reason={why}>{sus}</Blocked></span>;
    return <span className="inline-flex flex-wrap justify-end">{resend}<TerritoryDialog r={r}>{terr}</TerritoryDialog>{sep}{r.status === "deactivated" ? <ReactivateButton r={r}>{sus}</ReactivateButton> : <SuspendDialog r={r} wsName={wsName}>{sus}</SuspendDialog>}</span>;
  };
  const statusChip = (r: MemberRow) => r.status === "active" && r.neverSignedIn
    ? <Badge tone="outline">{sa("statusNotSignedIn")}</Badge>
    : <Badge tone={STATUS[r.status].tone}>{sa(STATUS[r.status].key)}</Badge>;
  const inviteBlockedWhy = support ? sa("reasonSupport") : sa("reasonNoManage");
  const mayInvite = canInvite ?? manage;

  return (
    <Card>
      <CardHeader title={sa("membersTitle", { scope: scopeName(tenantName, wsName) })} sub={[sa("membersSub", { n: rows.length }), invites.length > 0 ? sa("membersPending", { n: invites.length }) : "", hiddenCount > 0 ? sa("membersHidden", { n: hiddenCount }) : ""].filter(Boolean).join(" ")}
        action={
          <span className="flex items-center gap-2">
            {showRolesLink && <Link href="/settings/roles" className="text-12 font-medium text-accent hover:underline">{sa("linkRolesTeams")}</Link>}
            {mayInvite && !support ? <InviteDialog onSent={setSent} options={options} wsName={wsName} managerOnly={role === "sales_manager"} /> : <Blocked reason={inviteBlockedWhy}><Button variant="primary" size="sm"><UserPlus />{sa("invite")}</Button></Blocked>}
          </span>
        } />
      {sent && <div className="border-t border-line px-4 py-2"><Callout tone="success" role="status">{sent}</Callout></div>}
      <details className="border-t border-line px-4 py-2 text-12 text-ink-2">
        <summary className="cursor-pointer font-medium text-ink focus-ring">{sa("roleGuideTitle")}</summary>
        <dl className="mt-2 grid gap-x-4 gap-y-1 sm:grid-cols-[max-content_1fr]">
          {options.filter((o) => !o.custom || describe(o)).map((o) => <div key={o.id} className="contents"><dt className="font-medium text-ink">{o.name}</dt><dd>{describe(o) || sa("customRole")}</dd></div>)}
        </dl>
      </details>
      {rows.length === 0 ? (
        <div className="zone-work"><EmptyState title={sa("emptyMembersTitle")} body={sa("emptyMembersBody")} /></div>
      ) : (
        <>
          <div className="scrollbar-thin hidden overflow-x-auto md:block">
            <table className="w-full border-collapse" style={{ minWidth: 900 }}>
              <caption className="sr-only">{sa("membersTitle", { scope: scopeName(tenantName, wsName) })}</caption>
              <thead><tr className="border-y border-line bg-paper/60">
                <th scope="col" className={th}>{sa("colName")}</th><th scope="col" className={th}>{sa("colRole")}</th><th scope="col" className={th}>{sa("colTerritory")}</th>
                <th scope="col" className={th}>{sa("colStatus")}</th><th scope="col" className={th}>{sa("colLastSeen")}</th><th scope="col" className={th}><span className="sr-only">{sa("colActions")}</span></th>
              </tr></thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.userId} className="border-b border-line last:border-0">
                    <td className={cn(td, "h-14")}>
                      <div className="flex items-center gap-2.5"><Avatar name={r.name} size={28} /><div className="min-w-0"><div className="font-medium">{r.name}{r.userId === uid && <span className="ms-1.5 text-12 font-normal text-ink-3">{sa("you")}</span>}</div><div className="text-12 text-ink-3">{r.email}</div></div></div>
                    </td>
                    <td className={td}>{roleControl(r)}</td>
                    <td className={cn(td, "text-ink-2")}>{r.districts?.length || r.regions?.length ? [...(r.districts ?? []), ...(r.regions ?? [])].join(", ") : sa("noTerritory")}</td>
                    <td className={td}>{statusChip(r)}</td>
                    <td className={cn(td, "num text-ink-2")}>{r.lastSignIn}</td>
                    <td className={cn(td, "text-end")}>{actions(r)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <ul className="divide-y divide-line border-t border-line md:hidden">
            {rows.map((r) => (
              <li key={r.userId} className="px-4 py-3">
                <div className="flex items-start gap-2.5">
                  <Avatar name={r.name} size={32} />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1"><span className="text-13 font-medium text-ink">{r.name}</span>{statusChip(r)}</div>
                    <div className="truncate text-12 text-ink-3">{r.email}</div>
                  </div>
                </div>
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2 ps-[42px]">{roleControl(r)}{actions(r)}</div>
              </li>
            ))}
          </ul>
        </>
      )}
      {invites.length > 0 && (
        <section aria-labelledby="pending-invites" className="border-t border-line">
          <h3 id="pending-invites" className="px-4 pt-3 text-13 font-semibold text-ink">{sa("pendingTitle", { n: invites.length })}</h3>
          <ul className="divide-y divide-line">
            {invites.map((i) => (
              <li key={i.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5">
                <div className="min-w-0"><div className="truncate text-13 text-ink">{i.name || i.email}</div>{i.name && <div className="truncate text-12 text-ink-3">{i.email}</div>}</div>
                <span className="flex items-center gap-2 text-12 text-ink-2">{i.roleName}<Badge tone="outline">{sa(i.expired ? "statusExpired" : "statusInvited")}</Badge></span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </Card>
  );
}

function InviteDialog({ options, wsName, managerOnly, onSent }: { options: RoleOption[]; wsName: string; managerOnly: boolean; onSent: (message: string) => void }) {
  const router = useRouter();
  const choices = options.filter((o) => o.assignable);
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [districts, setDistricts] = useState("");
  const [roleId, setRoleId] = useState(choices.find((o) => o.baseRole === "sales_rep" && !o.custom)?.id ?? choices[0]?.id ?? "");
  const [err, setErr] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); setErr(null); if (o) onSent(""); }}>
      <DialogTrigger asChild><Button variant="primary" size="sm"><UserPlus />{sa("invite")}</Button></DialogTrigger>
      <DialogContent title={sa("inviteTitle", { ws: wsName })} description={sa("inviteDesc")}>
        <form className="flex flex-col gap-4" onSubmit={(e) => {
          e.preventDefault();
          start(async () => {
            const r = await inviteMember({ email, roleId, fullName: name || undefined, districts: list(districts) });
            if (r.ok) { setOpen(false); setEmail(""); setName(""); setDistricts(""); toastResult(r); onSent([r.message, r.sub].filter(Boolean).join(" ")); router.refresh(); } else setErr([r.message, r.sub].filter(Boolean).join(" "));
          });
        }}>
          <label className="flex flex-col gap-1 text-12 font-medium text-ink-2">{sa("fieldEmail")}
            <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className={inputCls} autoComplete="off" />
          </label>
          <label className="flex flex-col gap-1 text-12 font-medium text-ink-2">{sa("fieldName")}
            <input value={name} onChange={(e) => setName(e.target.value)} className={inputCls} maxLength={80} />
          </label>
          <label className="flex flex-col gap-1 text-12 font-medium text-ink-2">{sa("fieldRole")}
            <select value={roleId} onChange={(e) => setRoleId(e.target.value)} className={cn(selectCls, "h-9 text-13")}>
              {choices.map((x) => <option key={x.id} value={x.id}>{x.name}{x.custom ? ` (${sa("customRole")})` : ""}</option>)}
            </select>
            {describe(choices.find((o) => o.id === roleId) ?? ({} as RoleOption)) && <span className="font-normal text-ink-3">{describe(choices.find((o) => o.id === roleId) as RoleOption)}</span>}
            {managerOnly && <span className="font-normal text-ink-3">{sa("managerInviteHelp")}</span>}
          </label>
          <label className="flex flex-col gap-1 text-12 font-medium text-ink-2">{sa("fieldDistricts")}
            <input value={districts} onChange={(e) => setDistricts(e.target.value)} className={inputCls} />
            <span className="font-normal text-ink-3">{sa("listHelp")}</span>
          </label>
          {err && <Callout tone="danger" role="alert">{err}</Callout>}
          <div className="flex justify-end gap-2"><DialogClose asChild><Button type="button">{sa("cancel")}</Button></DialogClose><Button type="submit" variant="primary" disabled={pending || !choices.length}>{pending ? sa("sending") : sa("sendInvite")}</Button></div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function SuspendDialog({ r, wsName, children }: { r: MemberRow; wsName: string; children: ReactElement }) {
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent title={sa("suspendTitle", { name: r.name, ws: wsName })} description={sa("suspendDesc")}>
        <div className="flex justify-end gap-2">
          <DialogClose asChild><Button>{sa("cancel")}</Button></DialogClose>
          <Button variant="danger" disabled={pending} onClick={() => start(async () => { const x = await suspendMember(r.userId); setOpen(false); toastResult(x); })}>{sa("suspend")} {r.name.split(" ")[0]}</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function ReactivateButton({ r, children }: { r: MemberRow; children: ReactElement<{ onClick?: () => void; disabled?: boolean }> }) {
  const [pending, start] = useTransition();
  return cloneElement(children, { disabled: pending, onClick: () => start(async () => { const x = await reactivateMember(r.userId); toastResult(x); }) });
}

function ResendButton({ r }: { r: MemberRow }) {
  const [pending, start] = useTransition();
  return <Button size="sm" variant="ghost" disabled={pending} aria-label={`${sa("resend")}: ${r.name}`} onClick={() => start(async () => { const x = await resendSignInLink(r.userId); toastResult(x); })}><Send />{pending ? sa("sending") : sa("resend")}</Button>;
}

function TerritoryDialog({ r, children }: { r: MemberRow; children: ReactElement }) {
  const [open, setOpen] = useState(false);
  const [districts, setDistricts] = useState((r.districts ?? []).join(", "));
  const [regions, setRegions] = useState((r.regions ?? []).join(", "));
  const [err, setErr] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); setErr(null); }}>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent title={sa("territoryTitle", { name: r.name })} description={sa("territoryDesc")}>
        <form className="flex flex-col gap-4" onSubmit={(e) => {
          e.preventDefault();
          start(async () => { const x = await setMemberTerritory(r.userId, list(districts), list(regions)); if (x.ok) { setOpen(false); toastResult(x); } else setErr(x.message); });
        }}>
          <label className="flex flex-col gap-1 text-12 font-medium text-ink-2">{sa("fieldDistricts")}
            <input value={districts} onChange={(e) => setDistricts(e.target.value)} className={inputCls} /><span className="font-normal text-ink-3">{sa("listHelp")}</span>
          </label>
          <label className="flex flex-col gap-1 text-12 font-medium text-ink-2">{sa("fieldRegions")}
            <input value={regions} onChange={(e) => setRegions(e.target.value)} className={inputCls} />
          </label>
          {err && <Callout tone="danger" role="alert">{err}</Callout>}
          <div className="flex justify-end gap-2"><DialogClose asChild><Button type="button">{sa("cancel")}</Button></DialogClose><Button type="submit" variant="primary" disabled={pending}>{pending ? sa("saving") : sa("save")}</Button></div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
