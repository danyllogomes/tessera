"use client";

/**
 * Dashboard Home Page
 *
 * A bento on the mosaic ground: a basalt slab that greets and leads to the
 * next action, who is waiting, this month's deliveries, the last seven days,
 * campaigns and clicks on the left; the keywords that matched most and the
 * latest deliveries in a rail on the right.
 */

import { useI18n } from "@/lib/i18n/provider";
import { Suspense, useEffect, useState } from "react";
import { InstagramConnectNotice } from "@/components/instagram-connect-notice";
import AccountSelect, { type AccountOption } from "@/components/account-select";
import RollingNumber from "@/components/rolling-number";
import StatusBadge from "@/components/status-badge";
import LeadsWaiting from "@/components/leads-waiting";
import Link from "next/link";

interface DashboardStats {
  userName: string | null;
  contactsCount: number;
  totalAutomations: number;
  activeAutomations: number;
  dmsSentToday: number;
  dmsSentWeek: number;
  dmsSentMonth: number;
  dmsSkippedMonth: number;
  dmsFailedMonth: number;
  totalDMs: number;
  clicksThisMonth: number;
  totalClicks: number;
  ctrThisMonth: number;
  instagramAccounts: AccountOption[];
  selectedInstagramAccountId: string | null;
  topKeywords: { keyword: string; count: number }[];
  dailyDMs: { date: string; count: number }[];
  recentLogs: Array<{
    id: string;
    commenterName: string | null;
    commentText: string;
    status: string;
    createdAt: string;
    automation: { name: string };
    instagramAccount?: { username: string };
  }>;
}


/** A day's bar, a keyword row: the share of the largest, never below a sliver. */
function share(value: number, max: number, floor = 4) {
  return Math.max((value / Math.max(max, 1)) * 100, floor);
}

export default function DashboardPage() {
  const { t, label, locale } = useI18n();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  // When the figures arrived: "5 minutes ago" counts from here.
  const [loadedAt, setLoadedAt] = useState(0);
  const [selectedAccountId, setSelectedAccountId] = useState("all");

  useEffect(() => {
    const params = new URLSearchParams();
    if (selectedAccountId !== "all") {
      params.set("instagramAccountId", selectedAccountId);
    }

    fetch(`/api/dashboard/stats${params.size ? `?${params}` : ""}`)
      .then((r) => r.json())
      .then((data) => {
        if (data.success) {
          setStats(data.data);
          setLoadedAt(Date.now());
          setFailed(false);
        } else {
          setFailed(true);
        }
      })
      .catch((error) => {
        console.error(error);
        setFailed(true);
      })
      .finally(() => setLoading(false));
  }, [selectedAccountId, attempt]);

  function handleAccountChange(accountId: string) {
    setLoading(true);
    setSelectedAccountId(accountId);
  }

  function retry() {
    setLoading(true);
    setAttempt((n) => n + 1);
  }

  if (loading) return <DashboardSkeleton label={t("Loading")} />;

  if (failed && !stats) {
    return (
      <div className="panel mx-auto mt-6 max-w-md p-6 text-center rise" role="alert">
        <p className="text-sm text-foreground">{t("Could not load the dashboard. Try again in a moment.")}</p>
        <button type="button" onClick={retry} className="btn btn-primary mt-5">
          {t("Try again")}
        </button>
      </div>
    );
  }

  const number = (n: number) => Math.round(n).toLocaleString(locale);
  const days = stats?.dailyDMs ?? [];
  const maxDM = Math.max(...days.map((d) => d.count), 1);
  const topCount = Math.max(stats?.topKeywords[0]?.count ?? 1, 1);
  const accounts = stats?.instagramAccounts ?? [];
  const connectedCount = accounts.length;
  const contacts = (stats?.contactsCount ?? 0).toLocaleString(locale);

  // This month's deliveries, split by what happened to each.
  const sent = stats?.dmsSentMonth ?? 0;
  const skipped = stats?.dmsSkippedMonth ?? 0;
  const failedDMs = stats?.dmsFailedMonth ?? 0;
  const handled = sent + skipped + failedDMs;
  const parts = [
    { key: "sent", name: t("Sent"), value: sent, bar: "bg-foreground" },
    { key: "skipped", name: t("Skipped"), value: skipped, bar: "bg-control" },
    { key: "failed", name: t("Failed"), value: failedDMs, bar: "bg-error" },
  ];
  const percent = (value: number) => (handled ? Math.round((value / handled) * 100) : 0);

  // Campaigns as a row of ticks: one per campaign, filled when it runs. Over
  // 24 campaigns the row keeps 24 ticks and fills the active share.
  const total = stats?.totalAutomations ?? 0;
  const active = stats?.activeAutomations ?? 0;
  const ticks = Math.min(Math.max(total, 1), 24);
  const filled = total <= 24 ? active : Math.round((active / total) * 24);

  const relative = new Intl.RelativeTimeFormat(locale, { numeric: "auto" });
  function when(iso: string) {
    const minutes = Math.round((new Date(iso).getTime() - loadedAt) / 60_000);
    if (Math.abs(minutes) < 60) return relative.format(minutes, "minute");
    const hours = Math.round(minutes / 60);
    if (Math.abs(hours) < 48) return relative.format(hours, "hour");
    return relative.format(Math.round(hours / 24), "day");
  }

  return (
    <div className="space-y-4">
      {/* The result of a connection that has just finished. */}
      <Suspense fallback={null}>
        <InstagramConnectNotice />
      </Suspense>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        {/* Left: the slab and the figures. */}
        <div className="grid grid-cols-1 content-start gap-4 sm:grid-cols-6 xl:col-span-8 rise-children">
          <section className="slab dark-tokens p-6 sm:col-span-6 sm:p-7">
            <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
              <div className="min-w-0">
                <h2 className="text-[1.75rem] font-semibold leading-tight tracking-[-0.025em] sm:text-[2rem]">
                  {t("Hello, {name}!", { name: stats?.userName ?? t("there") })}
                </h2>
                <p className="mt-2 text-[15px] text-muted">
                  {t(connectedCount === 1 ? "{count} connected account" : "{count} connected accounts", { count: connectedCount })}
                  {", "}
                  {t(stats?.contactsCount === 1 ? "{count} contact" : "{count} contacts", { count: contacts })}
                </p>
                <div className="mt-5 flex flex-wrap gap-2">
                  <Link href="/campaigns/new" className="btn btn-primary">
                    {t("New campaign")}
                  </Link>
                  <Link href="/logs" className="btn border-border-hover text-foreground hover:border-foreground">
                    {t("See DM logs")}
                  </Link>
                </div>
              </div>

              {connectedCount > 0 && (
                <div className="flex shrink-0 flex-col items-start gap-3 md:items-end">
                  <ul className="flex -space-x-2" aria-label={t("Connected accounts")}>
                    {accounts.slice(0, 4).map((account) => (
                      <li
                        key={account.id}
                        title={`@${account.username}`}
                        className="grid h-10 w-10 place-items-center rounded-full bg-[#f3f3f1] text-sm font-semibold uppercase text-[#1f2226] ring-2 ring-[#1f2226]"
                      >
                        <span aria-hidden>{account.username.charAt(0)}</span>
                        <span className="sr-only">@{account.username}</span>
                      </li>
                    ))}
                    {connectedCount > 4 && (
                      <li className="grid h-10 min-w-10 place-items-center rounded-full bg-stone px-2 text-xs font-semibold text-foreground ring-2 ring-[#1f2226]">
                        +{connectedCount - 4}
                      </li>
                    )}
                  </ul>
                  {connectedCount > 1 && (
                    <AccountSelect
                      accounts={accounts}
                      value={selectedAccountId}
                      onChange={handleAccountChange}
                    />
                  )}
                </div>
              )}
            </div>
          </section>

          <div className="empty:hidden sm:col-span-6">
            <LeadsWaiting accountId={selectedAccountId} />
          </div>

          {/* This month's DMs, split into what was sent, skipped and failed. */}
          <section className="panel flex flex-col p-5 sm:col-span-3">
            <h2 className="panel-title">{t("This month's DMs")}</h2>
            <p className="figure-display mt-4 text-[2.5rem] font-semibold leading-none">
              <RollingNumber value={handled} format={number} />
            </p>
            <div className="mt-6 flex h-2.5 gap-1" aria-hidden>
              {handled === 0 ? (
                <span className="flex-1 rounded-full bg-stone" />
              ) : (
                parts.filter((part) => part.value > 0).map((part) => (
                  <span
                    key={part.key}
                    className={`grow-x rounded-full ${part.bar}`}
                    style={{ flexGrow: part.value, flexBasis: 0, minWidth: 8 }}
                  />
                ))
              )}
            </div>
            <dl className="mt-4 grid grid-cols-3 gap-2 text-sm">
              {parts.map((part) => (
                <div key={part.key} className="min-w-0">
                  <dt className="flex items-center gap-1.5 truncate text-xs text-muted">
                    <span aria-hidden className={`h-2 w-2 shrink-0 rounded-full ${part.bar}`} />
                    {part.name}
                  </dt>
                  <dd className={`mt-1 font-semibold ${part.key === "failed" && part.value > 0 ? "text-error" : "text-foreground"}`}>
                    {number(part.value)}
                    <span className="ml-1 text-xs font-normal text-muted">{percent(part.value)}%</span>
                  </dd>
                </div>
              ))}
            </dl>
          </section>

          {/* Last seven days as capsules; today in the accent. */}
          <section className="panel flex flex-col p-5 sm:col-span-3">
            <div className="flex items-baseline justify-between gap-3">
              <h2 className="panel-title">{t("DMs in the last 7 days")}</h2>
              <span className="figure-display text-xl font-semibold">
                <RollingNumber value={stats?.dmsSentWeek ?? 0} format={number} />
              </span>
            </div>
            <ol className="mt-5 flex flex-1 items-end justify-between gap-1.5 sm:gap-2">
              {days.map((day, index) => {
                const today = index === days.length - 1;
                return (
                  <li key={day.date} className="group flex min-w-0 flex-1 flex-col items-center gap-2">
                    <span className={`figure text-[11px] ${today ? "font-semibold text-foreground" : "text-muted group-hover:text-foreground"}`}>
                      {day.count}
                    </span>
                    <div className="capsule h-28 w-full max-w-9">
                      <span
                        className={`capsule-fill ${today ? "bg-accent" : "bg-muted group-hover:bg-foreground"}`}
                        style={{ height: `${share(day.count, maxDM, 12)}%`, animationDelay: `${index * 40}ms` }}
                      />
                    </div>
                    <span className={`w-full truncate text-center text-[11px] ${today ? "font-medium text-foreground" : "text-muted"}`}>
                      {label(day.date)}
                    </span>
                  </li>
                );
              })}
            </ol>
          </section>

          {/* Campaigns: how many run, out of how many. */}
          <Link href="/campaigns" className="panel lift flex flex-col p-5 sm:col-span-2">
            <h2 className="panel-title">{t("Active Campaigns")}</h2>
            <p className="figure-display mt-4 text-[2.5rem] font-semibold leading-none">
              <RollingNumber value={active} format={number} />
            </p>
            <p className="mt-1.5 text-xs text-muted">{t("{count} in total", { count: total })}</p>
            <div aria-hidden className="mt-auto flex gap-[3px] pt-5">
              {Array.from({ length: ticks }, (_, i) => (
                <span key={i} className={`h-5 flex-1 rounded-full ${i < filled ? "bg-foreground" : "bg-stone"}`} />
              ))}
            </div>
          </Link>

          {/* Clicks on tracked links, and what share of DMs they come to. */}
          <section aria-label={t("Clicks")} className="grid grid-cols-2 gap-4 sm:col-span-4">
            <div className="panel flex flex-col p-5">
              <h2 className="panel-title">{t("Clicks")}</h2>
              <p className="figure-display mt-4 text-[2.5rem] font-semibold leading-none">
                <RollingNumber value={stats?.clicksThisMonth ?? 0} format={number} />
              </p>
              <p className="mt-auto pt-3 text-xs text-muted">
                {t("This month")}
                <span className="mx-1.5 text-border-hover">/</span>
                {t("All time")} {number(stats?.totalClicks ?? 0)}
              </p>
            </div>
            <div className="panel flex flex-col p-5">
              <h2 className="panel-title">{t("CTR")}</h2>
              <p className="figure-display mt-4 text-[2.5rem] font-semibold leading-none">
                <RollingNumber
                  value={stats?.ctrThisMonth ?? 0}
                  format={(n) => `${n.toLocaleString(locale, { maximumFractionDigits: 1 })}%`}
                />
              </p>
              <p className="mt-auto pt-3 text-xs text-muted">{t("Clicks per DM sent")}</p>
            </div>
          </section>
        </div>

        {/* Right rail: keywords and the latest deliveries. */}
        <div className="grid grid-cols-1 content-start gap-4 xl:col-span-4 rise-children">
          <section className="panel p-5">
            <h2 className="panel-title mb-4">{t("Top Keywords")}</h2>
            {stats?.topKeywords.length === 0 ? (
              <p className="rounded-[14px] bg-stone/60 px-4 py-6 text-center text-sm text-muted">{t("No keyword matches yet")}</p>
            ) : (
              <ol className="space-y-3">
                {stats?.topKeywords.map((keyword) => (
                  <li key={keyword.keyword}>
                    <div className="flex items-center justify-between gap-3">
                      <span className="keyword truncate text-[13px]">{keyword.keyword}</span>
                      <span className="figure text-sm text-muted">{keyword.count.toLocaleString(locale)}</span>
                    </div>
                    <div aria-hidden className="mt-2 h-1.5 overflow-hidden rounded-full">
                      <div className="grow-x h-full rounded-full bg-foreground/75" style={{ width: `${share(keyword.count, topCount)}%` }} />
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </section>

          <section className="panel overflow-hidden">
            <div className="flex items-baseline justify-between gap-3 px-5 pb-3 pt-5">
              <h2 className="panel-title">{t("Recent Activity")}</h2>
              <Link href="/logs" className="text-sm font-medium text-accent underline-offset-4 hover:underline">
                {t("See DM logs")}
              </Link>
            </div>
            {stats?.recentLogs.length === 0 ? (
              <p className="mx-3 mb-3 rounded-[14px] bg-stone/60 px-4 py-8 text-center text-sm text-muted">{t("No activity yet")}</p>
            ) : (
              <ul className="space-y-2 px-3 pb-3">
                {stats?.recentLogs.map((log) => (
                  <li key={log.id} className="panel flex gap-3 p-3">
                    <span aria-hidden className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-foreground text-xs font-semibold uppercase text-background">
                      {(log.commenterName ?? "?").charAt(0)}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <p className="truncate text-sm font-medium text-foreground">@{log.commenterName ?? "unknown"}</p>
                        <StatusBadge status={log.status} />
                      </div>
                      <p className="mt-0.5 line-clamp-2 text-[13px] leading-snug text-foreground/85">{log.commentText}</p>
                      <p className="mt-1.5 flex min-w-0 items-center gap-1.5 text-xs text-muted">
                        <span className="truncate">{log.automation.name}</span>
                        <span aria-hidden>/</span>
                        <time dateTime={log.createdAt} className="shrink-0">{when(log.createdAt)}</time>
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}

/** The dashboard's shape while it loads: the same blocks, breathing. */
function DashboardSkeleton({ label }: { label: string }) {
  return (
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-12" aria-busy="true" aria-label={label}>
      <div className="grid grid-cols-1 content-start gap-4 sm:grid-cols-6 xl:col-span-8">
        <div className="slab h-[188px] p-7 sm:col-span-6">
          <div className="loading-block h-8 w-64 max-w-full rounded-full bg-white/10" />
          <div className="loading-block mt-3 h-4 w-80 max-w-full rounded-full bg-white/10" />
          <div className="loading-block mt-6 h-9 w-40 rounded-full bg-white/10" />
        </div>
        {["sm:col-span-3", "sm:col-span-3", "sm:col-span-2", "sm:col-span-2", "sm:col-span-2"].map((span, i) => (
          <div key={i} className={`panel h-[212px] p-5 ${span}`}>
            <div className="loading-block h-4 w-32 rounded-full bg-stone" />
            <div className="loading-block mt-5 h-9 w-20 rounded-full bg-stone" />
          </div>
        ))}
      </div>
      <div className="grid grid-cols-1 content-start gap-4 xl:col-span-4">
        <div className="panel h-[220px] p-5">
          <div className="loading-block h-4 w-28 rounded-full bg-stone" />
        </div>
        <div className="panel h-[320px] p-5">
          <div className="loading-block h-4 w-36 rounded-full bg-stone" />
        </div>
      </div>
    </div>
  );
}
