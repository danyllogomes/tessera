"use client";

/**
 * Sidebar Navigation
 *
 * Grouped navigation on a floating basalt glass rail. The current page is
 * marked by a cinnabar disc behind its icon; collapsed to icons, the disc is
 * the whole button and a label floats beside the icon on hover or focus.
 */

import AccountMenu, { type AccountSummary } from "@/components/account-menu";
import { BrandLogotype, BrandSymbol } from "@/components/brand-mark";
import { useI18n } from "@/lib/i18n/provider";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import type { StaticMessageKey } from "@/lib/i18n";
import {
  ChartIcon,
  FlameIcon,
  SparkIcon,
  CommentIcon,
  HomeIcon,
  InboxIcon,
  ListIcon,
  MegaphoneIcon,
  PulseIcon,
  TargetIcon,
  FunnelIcon,
  BulbIcon,
  GearIcon,
  PlugIcon,
} from "@/components/icons";

type NavGroup = {
  label: StaticMessageKey;
  /** Still being built: the group shows, marked unavailable, and does not open. */
  unavailable?: boolean;
  items: { label: StaticMessageKey; href: string; icon: typeof HomeIcon }[];
};

const navGroups: NavGroup[] = [
  {
    label: "Summary",
    items: [
      { label: "Dashboard", href: "/dashboard", icon: HomeIcon },
      { label: "Overview", href: "/overview", icon: ChartIcon },
    ],
  },
  {
    label: "Results",
    unavailable: true,
    items: [
      { label: "Ads", href: "/ads", icon: TargetIcon },
      { label: "Leads", href: "/leads", icon: FunnelIcon },
      { label: "What works", href: "/learnings", icon: BulbIcon },
    ],
  },
  {
    label: "Automation",
    items: [
      { label: "Campaigns", href: "/campaigns", icon: MegaphoneIcon },
      { label: "SDR Reply", href: "/sdr", icon: SparkIcon },
      { label: "DM Logs", href: "/logs", icon: ListIcon },
    ],
  },
  {
    label: "Conversations",
    items: [
      { label: "Engagement", href: "/engagement", icon: FlameIcon },
      { label: "Inbox", href: "/inbox", icon: InboxIcon },
      { label: "Comments", href: "/comments", icon: CommentIcon },
    ],
  },
  {
    label: "System",
    items: [
      { label: "Diagnostics", href: "/diagnostics", icon: PulseIcon },
      { label: "Settings", href: "/settings", icon: GearIcon },
      { label: "API & MCP", href: "/integrations", icon: PlugIcon },
    ],
  },
] as const;

/**
 * Which menu groups the person opened or closed, kept in the browser. A group
 * nobody touched starts closed, unless the current page is in it.
 */
const GROUPS_KEY = "tessera.nav.groups";
const GROUPS_EVENT = "tessera-nav-groups";

function subscribeGroups(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(GROUPS_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(GROUPS_EVENT, onChange);
  };
}

function readGroups(raw: string): Record<string, boolean> {
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function saveGroup(label: string, open: boolean) {
  const groups = readGroups(window.localStorage.getItem(GROUPS_KEY) ?? "{}");
  window.localStorage.setItem(GROUPS_KEY, JSON.stringify({ ...groups, [label]: open }));
  window.dispatchEvent(new Event(GROUPS_EVENT));
}

interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
  /** On large screens: only the icons, in a narrow rail. */
  collapsed: boolean;
  onToggleCollapsed: () => void;
  account: AccountSummary;
}

export default function Sidebar({
  isOpen,
  onClose,
  collapsed,
  onToggleCollapsed,
  account,
}: SidebarProps) {
  // The rail only exists on large screens; the phone drawer always shows labels.
  const rail = collapsed ? "lg:hidden" : "";
  // "I want to buy" under the unavailable Results group tells the administrators.
  const [interest, setInterest] = useState<"idle" | "sending" | "sent">("idle");
  async function askToBuy() {
    setInterest("sending");
    const res = await fetch("/api/interest", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ feature: "results" }),
    }).catch(() => null);
    setInterest(res?.ok ? "sent" : "idle");
  }
  const { t } = useI18n();
  const pathname = usePathname();
  const groupsRaw = useSyncExternalStore(
    subscribeGroups,
    () => window.localStorage.getItem(GROUPS_KEY) ?? "{}",
    () => "{}",
  );
  const chosen = readGroups(groupsRaw);
  const isCurrent = (href: string) => pathname === href || pathname.startsWith(href + "/");
  // The fade at the foot of the menu shows only while rows are hidden below.
  const navRef = useRef<HTMLElement>(null);
  const [moreBelow, setMoreBelow] = useState(false);
  const measureNav = useCallback(() => {
    const nav = navRef.current;
    if (nav) setMoreBelow(nav.scrollTop + nav.clientHeight < nav.scrollHeight - 4);
  }, []);
  useEffect(() => {
    const nav = navRef.current;
    if (!nav) return;
    measureNav();
    const observer = new ResizeObserver(measureNav);
    observer.observe(nav);
    for (const child of Array.from(nav.children)) observer.observe(child);
    return () => observer.disconnect();
  }, [measureNav, collapsed, groupsRaw]);

  // The label beside a rail icon. It lives in a portal: the menu scrolls, so
  // a label inside it would be cut at its edge.
  const [tip, setTip] = useState<{ text: string; top: number; left: number } | null>(null);
  const [tipHost, setTipHost] = useState<HTMLElement | null>(null);
  const asideRef = useRef<HTMLElement>(null);
  useEffect(() => {
    setTipHost((asideRef.current?.closest(".app-theme") as HTMLElement | null) ?? document.body);
  }, []);
  function showTip(event: React.SyntheticEvent<HTMLElement>, text: string) {
    if (!collapsed || !window.matchMedia("(min-width: 1024px)").matches) return;
    const box = event.currentTarget.getBoundingClientRect();
    setTip({ text, top: box.top + box.height / 2, left: box.right + 14 });
  }
  const hideTip = () => setTip(null);

  // Conversations with a message nobody opened yet.
  const [unread, setUnread] = useState(0);
  useEffect(() => {
    let alive = true;
    const load = () =>
      fetch("/api/inbox/unread")
        .then((response) => response.json())
        .then((json) => alive && setUnread(json?.data?.count ?? 0))
        .catch(() => undefined);
    load();
    const timer = window.setInterval(() => document.visibilityState === "visible" && load(), 10_000);
    const onVisible = () => document.visibilityState === "visible" && load();
    window.addEventListener("inbox-read", load);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      alive = false;
      window.clearInterval(timer);
      window.removeEventListener("inbox-read", load);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [pathname]);

  return (
    <>
      {/* Mobile overlay */}
      {isOpen && (
        <div
          className="fixed inset-0 z-40 bg-[rgb(31_34_38/0.35)] backdrop-blur-[2px] lg:hidden"
          onClick={onClose}
        />
      )}

      <aside
        ref={asideRef}
        onScroll={hideTip}
        className={`
          nav-dark fixed bottom-2 left-2 top-2 z-50 flex w-64 max-w-[85vw] shrink-0 flex-col rounded-[24px]
          transition-[transform,width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${collapsed ? "lg:w-[76px]" : ""}
          lg:relative lg:bottom-auto lg:left-auto lg:top-auto lg:z-40 lg:h-full lg:translate-x-0
          ${isOpen ? "translate-x-0" : "-translate-x-[calc(100%+1rem)]"}
        `}
      >
        {/* Same reason as the top bar: the drawer is full height, so the
            wordmark would otherwise land under the status bar. */}
        <div
          className={`flex h-16 shrink-0 items-center pl-5 pr-3 ${collapsed ? "lg:justify-center lg:px-0" : ""}`}
          style={{ boxSizing: "content-box", paddingTop: "env(safe-area-inset-top)" }}
        >
          {/* The logotype without "by Ergon", as the identity sets for inside
              the product; the symbol alone in the narrow rail. */}
          <Link href="/dashboard" aria-label={t("Tessera, go to the dashboard")} className="inline-flex rounded-md text-foreground">
            <BrandLogotype className={`h-[26px] w-auto ${rail}`} />
            {collapsed && <BrandSymbol className="hidden h-8 w-8 lg:block" />}
          </Link>
          {!collapsed && (
            <button
              type="button"
              onClick={onToggleCollapsed}
              title={t("Collapse menu")}
              aria-label={t("Collapse menu")}
              aria-expanded
              className="ml-auto hidden h-9 w-9 place-items-center rounded-full text-muted hover:bg-surface-hover hover:text-foreground lg:grid"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden className="h-[18px] w-[18px] shrink-0">
              <rect x="3.5" y="4.5" width="17" height="15" rx="2.5" />
              <path d="M9 4.5v15" />
              <path d={collapsed ? "m13 10 2 2-2 2" : "m15 10-2 2 2 2"} className="stroke-accent" />
            </svg>
            </button>
          )}
        </div>

        <nav ref={navRef} onScroll={() => { measureNav(); hideTip(); }} aria-label={t("Main menu")} className={`flex-1 space-y-1 overflow-y-auto overflow-x-hidden px-3 pb-4 pt-2 ${collapsed ? "lg:space-y-2 lg:px-2" : ""}`}>
          {navGroups.map((group, index) => {
            const hasCurrent = group.items.some((item) => isCurrent(item.href));
            const open = chosen[group.label] ?? hasCurrent;
            const groupId = `nav-group-${index}`;
            // A closed group with unread conversations still says so.
            const closedUnread = !open && group.items.some((item) => item.href === "/inbox") && unread > 0;
            if (group.unavailable) {
              return (
                // Hover or focus opens a note on what is coming. It opens in
                // place: the menu scrolls, so a popover beside it would be cut.
                <div key={index} tabIndex={0} aria-disabled="true" aria-describedby={`${groupId}-soon`} className={`group/soon rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-accent/40 ${rail}`}>
                  <div className="flex h-8 cursor-not-allowed items-center gap-2 px-3 text-xs font-medium text-muted/60">
                    <span className="flex-1 text-left">{t(group.label)}</span>
                    <span className="rounded-md bg-stone px-1.5 py-0.5 text-[10px] font-medium text-muted group-hover/soon:bg-accent group-hover/soon:text-on-accent group-focus-within/soon:bg-accent group-focus-within/soon:text-on-accent">{t("Unavailable")}</span>
                  </div>
                  <div className="grid grid-rows-[0fr] transition-[grid-template-rows] duration-200 ease-out group-hover/soon:grid-rows-[1fr] group-focus-within/soon:grid-rows-[1fr]">
                    <div className="overflow-hidden">
                      <div id={`${groupId}-soon`} role="note" className="mx-1 mb-2 mt-1 rounded-[14px] border border-accent/30 bg-accent/5 p-3">
                        <p className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                          <SparkIcon className="h-4 w-4 shrink-0 text-accent" />
                          {t("AI agents, coming soon")}
                        </p>
                        <p className="mt-1 text-xs leading-relaxed text-muted">
                          {t("AI agents that analyse and recalibrate your campaigns on their own.")}
                        </p>
                        {interest === "sent" ? (
                          <p className="mt-2.5 text-xs font-medium text-success" role="status">
                            {t("Request sent. We will get in touch.")}
                          </p>
                        ) : (
                          <button
                            type="button"
                            onClick={askToBuy}
                            disabled={interest === "sending"}
                            className="btn btn-primary mt-2.5 h-8 w-full text-xs"
                          >
                            {interest === "sending" ? t("Sending...") : t("I want to buy")}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              );
            }
            return (
            <div key={index} className={`space-y-0.5 ${open ? "pb-3" : ""}`}>
              <button
                type="button"
                onClick={() => saveGroup(group.label, !open)}
                aria-expanded={open}
                aria-controls={groupId}
                className={`flex h-8 w-full items-center gap-2 rounded-full px-3 text-xs font-medium text-muted hover:bg-surface-hover hover:text-foreground ${rail}`}
              >
                <span className="flex-1 text-left">{t(group.label)}</span>
                {closedUnread && <span aria-label={t("Unread")} className="h-2 w-2 rounded-full bg-accent" />}
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" aria-hidden className={`h-3.5 w-3.5 shrink-0 transition-transform duration-150 ${open ? "rotate-90" : ""}`}>
                  <path d="m9 6 6 6-6 6" />
                </svg>
              </button>
              {collapsed && index > 0 && <div className="mx-4 mb-2 hidden border-t border-border lg:block" />}
              {/* In the icon rail every group shows its icons. */}
              <div id={groupId} className={open ? "space-y-0.5" : collapsed ? "hidden space-y-0.5 lg:block" : "hidden"}>
              {group.items.map((item) => {
                const isActive = isCurrent(item.href);
                const ItemIcon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={onClose}
                    aria-current={isActive ? "page" : undefined}
                    aria-label={collapsed ? t(item.label) : undefined}
                    onMouseEnter={(event) => showTip(event, t(item.label))}
                    onFocus={(event) => showTip(event, t(item.label))}
                    onMouseLeave={hideTip}
                    onBlur={hideTip}
                    className={`relative flex h-10 items-center gap-3 rounded-full pl-1.5 pr-3 text-sm ${collapsed ? "lg:mx-auto lg:h-11 lg:w-11 lg:justify-center lg:p-0" : ""} ${
                      isActive
                        ? `bg-surface-hover font-medium text-foreground ${collapsed ? "lg:bg-accent lg:text-on-accent" : ""}`
                        : "text-muted hover:bg-surface-hover hover:text-foreground"
                    }`}
                  >
                    <span
                      aria-hidden
                      className={`grid h-7 w-7 shrink-0 place-items-center rounded-full transition-colors duration-200 ${
                        isActive ? `bg-accent text-on-accent ${collapsed ? "lg:bg-transparent" : ""}` : ""
                      }`}
                    >
                      <ItemIcon className="h-[18px] w-[18px]" />
                    </span>
                    <span className={rail}>{t(item.label)}</span>
                    {item.href === "/inbox" && unread > 0 && (
                      <span
                        aria-label={t("Unread")}
                        className={`${collapsed ? "lg:absolute lg:-right-0.5 lg:-top-0.5 lg:h-4 lg:min-w-4 lg:px-1 lg:text-[10px] lg:ring-2 lg:ring-[#1f2226]" : ""} ml-auto grid h-5 min-w-5 place-items-center rounded-full bg-accent px-1.5 text-[11px] font-semibold tabular-nums text-on-accent`}
                      >
                        {unread > 99 ? "99+" : unread}
                      </span>
                    )}
                  </Link>
                );
              })}
              </div>
            </div>
            );
          })}
          {/* On a short screen the list scrolls: this fade sits on the last visible
              row, so it reads as "more below" instead of being cut by the footer. */}
          {moreBelow && (
            <div aria-hidden className="pointer-events-none sticky bottom-0 !mt-0 -mx-3 h-6 bg-gradient-to-t from-[rgb(31_34_38/0.9)] to-transparent" />
          )}
        </nav>

        {/* Expanding the rail: the header holds only the symbol there. */}
        {collapsed && (
          <div className="hidden border-t border-border px-2 py-2 lg:block">
            <button
              type="button"
              onClick={onToggleCollapsed}
              title={t("Expand menu")}
              aria-label={t("Expand menu")}
              aria-expanded={false}
              className="mx-auto flex h-11 w-11 items-center justify-center rounded-full text-muted hover:bg-surface-hover hover:text-foreground"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden className="h-[18px] w-[18px] shrink-0">
              <rect x="3.5" y="4.5" width="17" height="15" rx="2.5" />
              <path d="M9 4.5v15" />
              <path d={collapsed ? "m13 10 2 2-2 2" : "m15 10-2 2 2 2"} className="stroke-accent" />
            </svg>
            </button>
          </div>
        )}

        <AccountMenu account={account} compact={collapsed} />
      </aside>

      {tip && tipHost && createPortal(
        <span aria-hidden className="rail-tip" style={{ top: tip.top, left: tip.left }}>
          {tip.text}
        </span>,
        tipHost,
      )}
    </>
  );
}
