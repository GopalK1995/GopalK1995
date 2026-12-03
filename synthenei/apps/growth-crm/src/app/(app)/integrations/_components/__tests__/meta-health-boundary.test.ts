// Live crash on /integrations/meta-ads (3 Dec 2026, digest 3991833603): a server component passed the translator `t` into a
// "use client" component. jsdom renders that happily, so this pins the boundary itself.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { isValidElement, type ReactElement, type ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";

vi.mock("../../../analytics/social/actions", () => ({ retryMetaWebhook: vi.fn() }));

import { MetaHealthLine } from "../meta-health-line";
import { MetaWebhookRetry } from "../meta-webhook-retry";
import { makeT } from "../../_lib/strings";

const isClient = (file: string) => /^\s*(\/\/[^\n]*\n\s*)*["']use client["']/.test(readFileSync(join(__dirname, "..", file), "utf8"));
function find(node: ReactNode, type: unknown): ReactElement<Record<string, unknown>> | null {
  if (Array.isArray(node)) return node.map((n) => find(n, type)).find(Boolean) ?? null;
  if (!isValidElement<{ children?: ReactNode }>(node)) return null;
  return node.type === type ? (node as ReactElement<Record<string, unknown>>) : find(node.props.children, type);
}

describe("Meta health line server/client boundary", () => {
  it("takes the translator as a server component and hands the client retry button only plain data", () => {
    expect(isClient("meta-health-line.tsx")).toBe(false);
    expect(isClient("meta-webhook-retry.tsx")).toBe(true);
    const tree = MetaHealthLine({ t: makeT("en"), connectionId: "c1", canRetry: true, h: { scopesGranted: 2, scopesRequested: 2, scopesMissing: [], scopesGrantedList: [], scopesRequestedList: [], expiresAt: null, neverExpires: false, daysLeft: null, webhook: "no", lastOkAt: null, attention: true } });
    const button = find(tree, MetaWebhookRetry);
    expect(button).not.toBeNull();
    expect(JSON.parse(JSON.stringify(button!.props))).toEqual(button!.props);
    expect(Object.values(button!.props).every((v) => typeof v === "string")).toBe(true);
  });
});
