import NextLink from "next/link";
import { redirect } from "next/navigation";
import {
  Suspense,
  type ReactNode,
} from "react";

import { AuthButton } from "@/components/auth-button";
import { createClient } from "@/lib/supabase/server";

type LayoutProps = {
  children: ReactNode;
};

export default function ProtectedLayout({
  children,
}: LayoutProps) {
  return (
    <Suspense
      fallback={<ProtectedLayoutLoading />}
    >
      <ProtectedLayoutContent>
        {children}
      </ProtectedLayoutContent>
    </Suspense>
  );
}

async function ProtectedLayoutContent({
  children,
}: LayoutProps) {
  const supabase = await createClient();

  const {
    data: claimsData,
    error: claimsError,
  } = await supabase.auth.getClaims();

  if (
    claimsError ||
    !claimsData?.claims
  ) {
    redirect("/auth/login");
  }

  const userId =
    claimsData.claims.sub as string;

  const [
    profileResult,
    settingsResult,
  ] = await Promise.all([
    supabase
      .from("profiles")
      .select("role")
      .eq("id", userId)
      .single(),

    supabase
      .from("portal_settings")
      .select(
        `
          brand_name,
          brand_subtitle,
          logo_url,
          accent_color
        `,
      )
      .eq("id", 1)
      .maybeSingle(),
  ]);

  const profile =
    profileResult.data;

  const settings =
    settingsResult.data;

  const currentUserRole =
    profile?.role ?? "";

  const brandName =
    settings?.brand_name?.trim() ||
    "DELIVERY & COLLECTIONS";

  const brandSubtitle =
    settings?.brand_subtitle?.trim() ||
    "FINE GROUP";

  const logoUrl =
    settings?.logo_url?.trim() || "";

  const accentColor =
    /^#[0-9a-fA-F]{6}$/.test(
      settings?.accent_color ?? "",
    )
      ? settings?.accent_color
      : "#c81e2c";

  const isAdmin =
    currentUserRole === "ADMIN";

  const isReturnOfficer =
    currentUserRole ===
    "RETURN_OFFICER";

  const isReturnUser =
    currentUserRole ===
    "RETURN_USER";

  const isDelivery =
    currentUserRole ===
    "DELIVERY";

  const canSeeReturnRequest =
    isAdmin ||
    isReturnOfficer ||
    isReturnUser;

  const canSeeReturnAnalysis =
    isAdmin ||
    isReturnOfficer;

  const canSeeDeliveryManagement =
    isAdmin ||
    isReturnOfficer ||
    isDelivery;

  const canSeeDatabase =
    isAdmin;

  const canSeeAdministration =
    isAdmin;

  return (
    <div className="min-h-screen bg-[#eef1f6]">
      <div className="flex min-h-screen">
        <aside className="sticky top-0 hidden h-screen w-[225px] shrink-0 flex-col overflow-y-auto bg-gradient-to-b from-[#0b1330] via-[#0f1a3d] to-[#152350] text-[#c9cfe6] md:flex">
          <div className="border-b border-white/10 px-4 py-5">
            <div className="flex items-center gap-3">
              {logoUrl ? (
                <img
                  src={logoUrl}
                  alt={`${brandName} logo`}
                  className="h-10 w-10 shrink-0 rounded-md bg-white object-contain p-1"
                />
              ) : null}

              <div className="min-w-0">
                <p className="break-words text-sm font-bold tracking-wide text-white">
                  {brandName}
                </p>

                <p
                  className="mt-1 break-words text-xs font-semibold tracking-widest"
                  style={{
                    color: accentColor,
                  }}
                >
                  {brandSubtitle}
                </p>
              </div>
            </div>
          </div>

          <nav className="flex-1 py-3">
            <SidebarLink
              href="/protected"
              label="Dashboard"
            />

            {canSeeReturnRequest && (
              <SidebarGroup title="Return Request">
                <SidebarLink
                  href="/protected/returns/new"
                  label="Add New Request"
                  subLink
                />

                <SidebarLink
                  href="/protected/returns?view=pending"
                  label="Pending Requests"
                  subLink
                />

                <SidebarLink
                  href="/protected/returns?status=APPROVED"
                  label="Approved Requests"
                  subLink
                />

                <SidebarLink
                  href="/protected/returns?status=ASSIGNED_FOR_COLLECTION"
                  label="Requests Assigned for Collection"
                  subLink
                />

                <SidebarLink
                  href="/protected/returns?status=COLLECTED"
                  label="Collected Requests"
                  subLink
                />

                <SidebarLink
                  href="/protected/returns?status=RECEIVED"
                  label="Received Requests"
                  subLink
                />

                <SidebarLink
                  href="/protected/returns?status=COMPLETED"
                  label="Completed Requests"
                  subLink
                />

                <SidebarLink
                  href="/protected/returns?status=REJECTED"
                  label="Rejected Requests"
                  subLink
                />

                <SidebarLink
                  href="/protected/returns"
                  label="All Return Records"
                  subLink
                />
              </SidebarGroup>
            )}

            {canSeeReturnAnalysis && (
              <SidebarGroup title="Return Analysis">
                <SidebarLink
                  href="/protected/return-report"
                  label="Return Report"
                  subLink
                />

                <SidebarLink
                  href="/protected/activity-log"
                  label="Activity Log"
                  subLink
                />

                <SidebarLink
                  href="/protected/monthly-analysis"
                  label="Monthly Analysis"
                  subLink
                />
              </SidebarGroup>
            )}

            {canSeeDeliveryManagement && (
              <SidebarGroup title="Delivery Management">
                <SidebarLink
                  href="/protected/returns"
                  label={
                    isDelivery
                      ? "Assigned Returns"
                      : "All Delivery Returns"
                  }
                  subLink
                />

                <SidebarLink
                  href="/protected/returns?status=ASSIGNED_FOR_COLLECTION"
                  label="Assigned for Collection"
                  subLink
                />

                <SidebarLink
                  href="/protected/delivery-management/collected-requests"
                  label="Collected Requests"
                  subLink
                />

                <SidebarLink
                  href="/protected/delivery-management/received-requests"
                  label="Received Requests"
                  subLink
                />

                <SidebarLink
                  href="/protected/delivery-management/submitted-requests"
                  label="Submitted Requests"
                  subLink
                />

                <SidebarLink
                  href="/protected/delivery-management/route-schedule"
                  label="Route Schedule"
                  subLink
                />

                <SidebarLink
                  href="/protected/delivery-management/rescheduled-requests"
                  label="Rescheduled Requests"
                  subLink
                />

                <SidebarLink
                  href="/protected/delivery-management/cancelled-requests"
                  label="Cancelled Requests"
                  subLink
                />
              </SidebarGroup>
            )}

            {canSeeDatabase && (
              <SidebarGroup title="Database">
                <SidebarLink
                  href="/protected/database/staff"
                  label="Staff Database"
                  subLink
                />

                <SidebarLink
                  href="/protected/database/customers"
                  label="Customer Database"
                  subLink
                />

                <SidebarLink
                  href="/protected/database/vehicles"
                  label="Vehicle Database"
                  subLink
                />

                <SidebarLink
                  href="/protected/database/return-data"
                  label="Return Data"
                  subLink
                />
              </SidebarGroup>
            )}

            {canSeeAdministration && (
              <SidebarGroup title="Administration">
                <SidebarLink
                  href="/protected/user-management"
                  label="User Management"
                  subLink
                />

                <SidebarLink
                  href="/protected/settings"
                  label="Settings"
                  subLink
                />
              </SidebarGroup>
            )}
          </nav>

          <div className="border-t border-white/10 px-4 py-4">
            <p className="text-xs text-slate-400">
              Return Management System
            </p>

            <p className="mt-1 text-[10px] font-semibold uppercase tracking-wide text-slate-500">
              {currentUserRole ||
                "User"}
            </p>
          </div>
        </aside>

        <div className="min-w-0 flex-1">
          <header className="sticky top-0 z-30 flex min-h-[68px] items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 shadow-sm md:px-7">
            <div className="flex items-center gap-3">
              <button
                type="button"
                className="flex h-9 w-9 items-center justify-center rounded-md border border-slate-300 bg-white text-lg text-[#0b1330] md:hidden"
                aria-label="Open navigation menu"
              >
                ☰
              </button>

              <div>
                <h1 className="text-lg font-bold text-[#0b1330] md:text-xl">
                  Return Management System
                </h1>

                <p className="text-xs text-slate-500">
                  Delivery &amp;
                  Collections Department
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <div className="hidden items-center gap-2 text-xs text-slate-500 lg:flex">
                <span className="h-2 w-2 rounded-full bg-emerald-500" />

                Connected
              </div>

              <Suspense
                fallback={
                  <div className="h-9 w-24 animate-pulse rounded-md bg-slate-200" />
                }
              >
                <AuthButton />
              </Suspense>
            </div>
          </header>

          <div className="min-h-[calc(100vh-68px)]">
            {children}
          </div>
        </div>
      </div>
    </div>
  );
}

function ProtectedLayoutLoading() {
  return (
    <div className="flex min-h-screen bg-[#eef1f6]">
      <aside className="hidden w-[225px] shrink-0 bg-[#0b1330] md:block">
        <div className="border-b border-white/10 p-5">
          <div className="h-4 w-40 animate-pulse rounded bg-white/20" />

          <div className="mt-3 h-3 w-20 animate-pulse rounded bg-white/10" />
        </div>

        <div className="space-y-4 p-4">
          {[1, 2, 3, 4].map(
            (item) => (
              <div
                key={item}
                className="h-10 animate-pulse rounded bg-white/10"
              />
            ),
          )}
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        <header className="h-[68px] border-b border-slate-200 bg-white" />

        <div className="p-6">
          <div className="h-40 animate-pulse rounded-2xl bg-white shadow-sm" />

          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[1, 2, 3, 4].map(
              (item) => (
                <div
                  key={item}
                  className="h-28 animate-pulse rounded-2xl bg-white shadow-sm"
                />
              ),
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function SidebarLink({
  href,
  label,
  subLink = false,
}: {
  href: string;
  label: string;
  subLink?: boolean;
}) {
  return (
    <NextLink
      href={href}
      className={
        subLink
          ? "flex items-center gap-3 border-l-4 border-transparent py-2 pl-10 pr-4 text-xs text-[#aeb6d2] transition hover:bg-white/5 hover:text-white"
          : "flex items-center gap-3 border-l-4 border-transparent px-4 py-3 text-sm text-[#b7bfdc] transition hover:bg-white/5 hover:text-white"
      }
    >
      <span
        className={
          subLink
            ? "h-1 w-1 rounded-full bg-current opacity-60"
            : "h-1.5 w-1.5 rounded-full bg-current opacity-70"
        }
      />

      {label}
    </NextLink>
  );
}

function SidebarGroup({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <details className="group">
      <summary className="flex cursor-pointer list-none items-center justify-between border-l-4 border-transparent px-4 py-3 text-sm text-[#b7bfdc] transition hover:bg-white/5 hover:text-white">
        <span className="flex items-center gap-3">
          <span className="h-1.5 w-1.5 rounded-full bg-current opacity-70" />

          {title}
        </span>

        <span className="text-xs transition-transform group-open:rotate-180">
          ▼
        </span>
      </summary>

      <div className="bg-black/10 py-1">
        {children}
      </div>
    </details>
  );
}