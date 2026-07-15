import NextLink from "next/link";
import { redirect } from "next/navigation";

import { createClient } from "@/lib/supabase/server";

type ReturnRow = {
  status: string;
};

export default async function ProtectedPage() {
  const supabase = await createClient();

  // Check whether the user is logged in.
  const { data: claimsData, error: claimsError } =
    await supabase.auth.getClaims();

  if (claimsError || !claimsData?.claims) {
    redirect("/auth/login");
  }

  const userId = claimsData.claims.sub as string;

  // Load logged-in user's profile.
  const { data: profile, error: profileError } =
    await supabase
      .from("profiles")
      .select(
        `
          employee_id,
          full_name,
          email,
          role,
          branch,
          department,
          active
        `,
      )
      .eq("id", userId)
      .single();

  // RLS automatically controls which returns this user can see.
  const { data: returnRows, error: returnsError } =
    await supabase
      .from("returns")
      .select("status");

  const returns = (returnRows ?? []) as ReturnRow[];

  const totalReturns = returns.length;

  const draftReturns = returns.filter(
    (item) => item.status === "DRAFT",
  ).length;

  const pendingReturns = returns.filter((item) =>
    [
      "SUBMITTED",
      "UNDER_REVIEW",
      "ASSIGNED_FOR_COLLECTION",
      "COLLECTED",
      "RECEIVED",
    ].includes(item.status),
  ).length;

  const approvedReturns = returns.filter(
    (item) => item.status === "APPROVED",
  ).length;

  const completedReturns = returns.filter(
    (item) => item.status === "COMPLETED",
  ).length;

  const rejectedReturns = returns.filter(
    (item) => item.status === "REJECTED",
  ).length;

  const isDeliveryUser =
    profile?.role === "DELIVERY";

  return (
    <main className="min-h-screen bg-slate-100 p-4 md:p-8">
      <div className="mx-auto max-w-7xl">
        {/* Page heading */}
        <section className="mb-8 rounded-2xl bg-slate-900 p-6 text-white shadow-lg">
          <p className="mb-2 text-sm font-medium uppercase tracking-widest text-emerald-400">
            Return Department
          </p>

          <h1 className="text-2xl font-bold md:text-4xl">
            Return Management Dashboard
          </h1>

          <p className="mt-3 text-sm text-slate-300 md:text-base">
            Manage return requests, item evidence, receipt photos
            and voice recordings.
          </p>
        </section>

        {/* Error messages */}
        {profileError && (
          <div className="mb-5 rounded-xl border border-red-200 bg-red-50 p-4 text-red-700">
            Profile could not be loaded:{" "}
            {profileError.message}
          </div>
        )}

        {returnsError && (
          <div className="mb-5 rounded-xl border border-red-200 bg-red-50 p-4 text-red-700">
            Return records could not be loaded:{" "}
            {returnsError.message}
          </div>
        )}

        {/* User information */}
        <section className="mb-8 rounded-2xl bg-white p-6 shadow-sm">
          <div className="mb-5 flex flex-col justify-between gap-3 md:flex-row md:items-center">
            <div>
              <p className="text-sm text-slate-500">
                Welcome
              </p>

              <h2 className="text-2xl font-bold text-slate-900">
                {profile?.full_name ?? "System User"}
              </h2>
            </div>

            <span className="w-fit rounded-full bg-emerald-100 px-4 py-2 text-sm font-semibold text-emerald-700">
              {profile?.role ?? "USER"}
            </span>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <ProfileItem
              label="Employee ID"
              value={profile?.employee_id ?? "-"}
            />

            <ProfileItem
              label="Email"
              value={profile?.email ?? "-"}
            />

            <ProfileItem
              label="Branch"
              value={profile?.branch ?? "-"}
            />

            <ProfileItem
              label="Department"
              value={profile?.department ?? "-"}
            />
          </div>
        </section>

        {/* Summary cards */}
        <section>
          <h2 className="mb-4 text-xl font-bold text-slate-900">
            Return Summary
          </h2>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
            <SummaryCard
              title="Total Returns"
              value={totalReturns}
              description="All requests"
            />

            <SummaryCard
              title="Draft"
              value={draftReturns}
              description="Not submitted"
            />

            <SummaryCard
              title="Pending"
              value={pendingReturns}
              description="In progress"
            />

            <SummaryCard
              title="Approved"
              value={approvedReturns}
              description="Approved requests"
            />

            <SummaryCard
              title="Completed"
              value={completedReturns}
              description="Process completed"
            />

            <SummaryCard
              title="Rejected"
              value={rejectedReturns}
              description="Rejected requests"
            />
          </div>
        </section>

        {/* Main actions */}
        <section
          className={`mt-8 grid gap-5 ${
            isDeliveryUser
              ? "md:grid-cols-1"
              : "md:grid-cols-2"
          }`}
        >
          {/* Delivery users cannot create returns. */}
          {!isDeliveryUser && (
            <div className="rounded-2xl bg-white p-6 shadow-sm">
              <h3 className="text-lg font-bold text-slate-900">
                Create Return Request
              </h3>

              <p className="mt-2 text-sm text-slate-500">
                Create a request and generate an automatic RTN
                number.
              </p>

              <NextLink
                href="/protected/returns/new"
                className="mt-5 inline-flex rounded-md bg-emerald-600 px-5 py-3 font-bold text-white transition hover:bg-emerald-700"
              >
                Add New Return
              </NextLink>
            </div>
          )}

          {/* This card is available for every permitted user. */}
          <div className="rounded-2xl bg-white p-6 shadow-sm">
            <h3 className="text-lg font-bold text-slate-900">
              Return Records
            </h3>

            <p className="mt-2 text-sm text-slate-500">
              Search and review existing return requests.
            </p>

            <NextLink
              href="/protected/returns"
              className="mt-5 inline-flex rounded-md bg-[#0b1330] px-5 py-3 font-bold text-white transition hover:bg-[#152350]"
            >
              View Return Records
            </NextLink>
          </div>
        </section>
      </div>
    </main>
  );
}

function ProfileItem({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
        {label}
      </p>

      <p className="mt-2 break-words font-semibold text-slate-900">
        {value}
      </p>
    </div>
  );
}

function SummaryCard({
  title,
  value,
  description,
}: {
  title: string;
  value: number;
  description: string;
}) {
  return (
    <div className="rounded-2xl bg-white p-5 shadow-sm">
      <p className="text-sm font-medium text-slate-500">
        {title}
      </p>

      <p className="mt-3 text-3xl font-bold text-slate-900">
        {value}
      </p>

      <p className="mt-2 text-xs text-slate-400">
        {description}
      </p>
    </div>
  );
}