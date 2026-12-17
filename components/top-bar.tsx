"use client";

/**
 * Top Bar
 *
 * Page title, mobile hamburger, and connection status.
 */

import { ConnectInstagramButton } from "@/components/connect-instagram";
import type { StaticMessageKey } from "@/lib/i18n";
import { useI18n } from "@/lib/i18n/provider";
import { usePathname } from "next/navigation";
import { BackIcon, MenuIcon } from "@/components/icons";
import Link from "next/link";
import { AccountSyncBadge } from "@/components/account-sync-badge";
import { AdminNotifications } from "@/components/admin-notifications";

const pageTitles: Record<string, StaticMessageKey> = {
  "/dashboard": "Dashboard",
  "/overview": "Overview",
  "/inbox": "Inbox",
  "/comments": "Comments",
  "/engagement": "Engagement",
  "/sdr": "SDR Reply",
  "/ads": "Ads",
  "/leads": "Leads",
  "/learnings": "What works",
  "/campaigns/import": "Import campaigns",
  "/campaigns": "Campaigns",
  "/campaigns/new": "New Campaign",
  "/automations": "Campaigns",
  "/automations/new": "New Campaign",
  "/logs": "DM Logs",
  "/settings": "Settings",
  "/diagnostics": "Diagnostics",
  "/integrations": "API & MCP",
};

/**
 * Where a page inside a section goes back to: a campaign to the campaign list,
 * a campaign's editor to the campaign. Top-level pages have none.
 */
function parentOf(pathname: string): { href: string; section: StaticMessageKey } | null {
  const parts = pathname.split("/").filter(Boolean);
  if (parts.length < 2) return null;
  const section: StaticMessageKey = parts[0] === "automations" || parts[0] === "campaigns" ? "Campaigns" : pageTitles[`/${parts[0]}`] ?? "Dashboard";
  return { href: `/${parts.slice(0, -1).join("/")}`, section };
}

interface TopBarProps {
  onMenuClick: () => void;
  instagramUsername: string | null;
  instagramAccountCount: number;
  isAgency: boolean;
  /** Instance administrator: sees the notifications bell. */
  isAdmin: boolean;
}

export default function TopBar({
  onMenuClick,
  instagramUsername,
  instagramAccountCount,
  isAgency,
  isAdmin,
}: TopBarProps) {
  const { t } = useI18n();
  const pathname = usePathname();
  const parent = parentOf(pathname);
  const title: StaticMessageKey = pageTitles[pathname] ?? (
    pathname.endsWith("/edit") ? "Edit campaign"
      : pathname.startsWith("/campaigns/") ? "Campaign details" : "Dashboard"
  );

  return (
    <header
      className="sticky top-0 z-30 shrink-0 px-2 pt-2 lg:px-0 lg:pt-0"
      // Installed to the home screen the app starts at the very top of the
      // display, so without this the title sits under the clock and battery.
      // The inset is 0 in a browser tab and on desktop.
      style={{ paddingTop: "max(0.5rem, env(safe-area-inset-top))" }}
    >
      <div className="glass-bar flex h-14 items-center justify-between gap-3 rounded-[20px] pl-2.5 pr-2 sm:h-16 sm:pl-4 sm:pr-3 lg:pl-5">
      <div className="flex min-w-0 items-center gap-3 sm:gap-4">
        <button
          onClick={onMenuClick}
          className="lg:hidden shrink-0 grid h-10 w-10 place-items-center rounded-full bg-foreground text-background"
          aria-label={t("Toggle sidebar")}
        >
          <MenuIcon />
        </button>
        {parent && (
          <Link
            href={parent.href}
            aria-label={t("Back")}
            title={t("Back")}
            className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-border-hover bg-surface/70 text-muted transition-colors hover:border-foreground hover:text-foreground"
          >
            <BackIcon />
          </Link>
        )}
        <div className="flex min-w-0 items-center gap-2 text-base sm:text-lg">
          {parent && (
            <>
              <Link
                href={`/${pathname.split("/")[1]}`}
                className="hidden shrink-0 font-medium tracking-tight text-muted hover:text-foreground sm:inline"
              >
                {t(parent.section)}
              </Link>
              <span aria-hidden className="hidden text-border-hover sm:inline">/</span>
            </>
          )}
          <h1 className="truncate font-semibold tracking-[-0.015em]">{t(title)}</h1>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        {isAdmin && <AdminNotifications />}
        {instagramAccountCount > 0 ? (
          <AccountSyncBadge key={`${instagramUsername}:${instagramAccountCount}`} canAddAccount={isAgency} />
        ) : (
          <ConnectInstagramButton className="btn btn-primary h-9 shrink-0">
            {/* Full label needs more room than a 360px header has to spare. */}
            <span className="sm:hidden">{t("Connect")}</span>
            <span className="hidden sm:inline">{t("Connect Instagram")}</span>
          </ConnectInstagramButton>
        )}
      </div>
      </div>
    </header>
  );
}
