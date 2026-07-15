import NextLink from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { createClient } from "@/lib/supabase/server";

type PageSearchParams = Promise<{
  year?: string | string[];
}>;

type MonthlyAnalysisPageProps = {
  searchParams: PageSearchParams;
};

type ReturnItemRow = {
  quantity: number | string | null;
};

type MonthlyReturnRow = {
  id: string;
  status: string;
  branch: string | null;
  department: string | null;
  created_at: string;
  updated_at: string;
  return_items: ReturnItemRow[] | null;
};

type MonthSummary = {
  monthIndex: number;
  monthName: string;
  total: number;
  completed: number;
  rejected: number;
  active: number;
  draft: number;
  quantity: number;
  completionRate: number;
};

type CountGroup = {
  label: string;
  count: number;
};

const ACTIVE_STATUSES = [
  "SUBMITTED",
  "UNDER_REVIEW",
  "APPROVED",
  "ASSIGNED_FOR_COLLECTION",
  "COLLECTED",
  "RECEIVED",
];

const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

export default function MonthlyAnalysisPage({
  searchParams,
}: MonthlyAnalysisPageProps) {
  return (
    <main className="p-4 md:p-7">
      <div className="mx-auto max-w-[1500px]">
        <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-[#c81a26]">
              Return Analysis
            </p>

            <h1 className="mt-1 text-2xl font-bold text-[#0b1330]">
              Monthly Analysis
            </h1>

            <p className="mt-1 text-sm text-slate-500">
              Compare monthly return volume, completion, rejection and item quantity.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <NextLink
              href="/protected/return-report"
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-bold text-[#0b1330] shadow-sm transition hover:bg-slate-50"
            >
              Return Report
            </NextLink>

            <NextLink
              href="/protected/activity-log"
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-bold text-[#0b1330] shadow-sm transition hover:bg-slate-50"
            >
              Activity Log
            </NextLink>
          </div>
        </div>

        <Suspense fallback={<MonthlyAnalysisLoading />}>
          <MonthlyAnalysisData searchParams={searchParams} />
        </Suspense>
      </div>
    </main>
  );
}

async function MonthlyAnalysisData({
  searchParams,
}: {
  searchParams: PageSearchParams;
}) {
  const supabase = await createClient();

  const {
    data: claimsData,
    error: claimsError,
  } = await supabase.auth.getClaims();

  const currentUserId =
    typeof claimsData?.claims?.sub === "string"
      ? claimsData.claims.sub
      : "";

  if (claimsError || !currentUserId) {
    redirect("/auth/login");
  }

  const {
    data: currentProfile,
    error: profileError,
  } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", currentUserId)
    .maybeSingle();

  if (profileError || !currentProfile) {
    redirect("/protected");
  }

  const currentUserRole = currentProfile.role ?? "";

  const canViewMonthlyAnalysis =
    currentUserRole === "ADMIN" ||
    currentUserRole === "RETURN_OFFICER";

  if (!canViewMonthlyAnalysis) {
    redirect("/protected");
  }

  const params = await searchParams;

  const currentColomboYear = Number(
    new Intl.DateTimeFormat("en-GB", {
      year: "numeric",
      timeZone: "Asia/Colombo",
    }).format(new Date()),
  );

  const requestedYear = Number(
    getFirstParam(params.year),
  );

  const selectedYear =
    Number.isInteger(requestedYear) &&
    requestedYear >= 2020 &&
    requestedYear <= currentColomboYear + 1
      ? requestedYear
      : currentColomboYear;

  const rangeStart =
    `${selectedYear}-01-01T00:00:00+05:30`;

  const rangeEnd =
    `${selectedYear + 1}-01-01T00:00:00+05:30`;

  const {
    data,
    error,
  } = await supabase
    .from("returns")
    .select(
      `
        id,
        status,
        branch,
        department,
        created_at,
        updated_at,
        return_items (
          quantity
        )
      `,
    )
    .gte("created_at", rangeStart)
    .lt("created_at", rangeEnd)
    .order("created_at", {
      ascending: true,
    });

  if (error) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-5 text-sm font-semibold text-red-700">
        Monthly analysis could not be loaded:{" "}
        {error.message}
      </div>
    );
  }

  const rows =
    (data ?? []) as MonthlyReturnRow[];

  const monthSummaries = buildMonthSummaries(
    rows,
    selectedYear,
  );

  const totalReturns = rows.length;

  const totalCompleted = rows.filter(
    (record) =>
      record.status === "COMPLETED",
  ).length;

  const totalRejected = rows.filter(
    (record) =>
      record.status === "REJECTED",
  ).length;

  const totalActive = rows.filter(
    (record) =>
      ACTIVE_STATUSES.includes(record.status),
  ).length;

  const totalQuantity = rows.reduce(
    (total, record) =>
      total + getRecordQuantity(record),
    0,
  );

  const overallCompletionRate =
    totalReturns > 0
      ? Math.round(
          (totalCompleted / totalReturns) * 100,
        )
      : 0;

  const busiestMonth = [...monthSummaries]
    .sort(
      (first, second) =>
        second.total - first.total,
    )[0];

  const statusGroups = createCountGroups(
    rows.map((record) =>
      formatStatus(record.status),
    ),
  );

  const branchGroups = createCountGroups(
    rows.map(
      (record) =>
        record.branch?.trim() ||
        "Unspecified",
    ),
  );

  const departmentGroups = createCountGroups(
    rows.map(
      (record) =>
        record.department?.trim() ||
        "Unspecified",
    ),
  );

  const availableYears = Array.from(
    {
      length:
        Math.max(1, currentColomboYear - 2020 + 1),
    },
    (_, index) =>
      currentColomboYear - index,
  );

  const maximumMonthlyTotal = Math.max(
    1,
    ...monthSummaries.map(
      (summary) => summary.total,
    ),
  );

  return (
    <div className="space-y-6">
      {/* YEAR FILTER */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <form
          method="GET"
          className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end"
        >
          <label className="block w-full sm:max-w-xs">
            <span className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-slate-500">
              Analysis Year
            </span>

            <select
              name="year"
              defaultValue={String(selectedYear)}
              className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-[#0b1330] outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            >
              {availableYears.map((year) => (
                <option
                  key={year}
                  value={year}
                >
                  {year}
                </option>
              ))}
            </select>
          </label>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="submit"
              className="rounded-lg bg-[#c81a26] px-5 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-[#a9141e]"
            >
              Load Analysis
            </button>

            <p className="text-xs text-slate-500">
              Showing January–December {selectedYear}
            </p>
          </div>
        </form>
      </section>

      {/* SUMMARY CARDS */}
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-6">
        <SummaryCard
          label="Total Returns"
          value={totalReturns}
          note={`Year ${selectedYear}`}
        />

        <SummaryCard
          label="Completed"
          value={totalCompleted}
          note="Completed requests"
        />

        <SummaryCard
          label="Active"
          value={totalActive}
          note="Currently in progress"
        />

        <SummaryCard
          label="Rejected"
          value={totalRejected}
          note="Rejected requests"
        />

        <SummaryCard
          label="Total Quantity"
          value={formatNumber(totalQuantity)}
          note="All return items"
        />

        <SummaryCard
          label="Completion Rate"
          value={`${overallCompletionRate}%`}
          note={
            busiestMonth && busiestMonth.total > 0
              ? `Busiest: ${busiestMonth.monthName}`
              : "No activity yet"
          }
        />
      </section>

      {/* MONTHLY VOLUME CHART */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
          <div>
            <h2 className="font-bold text-[#0b1330]">
              Monthly Return Volume
            </h2>

            <p className="mt-1 text-xs text-slate-500">
              Number of return requests created each month
            </p>
          </div>

          <p className="text-xs font-semibold text-slate-500">
            Maximum month: {maximumMonthlyTotal} return(s)
          </p>
        </div>

        <div className="mt-8 overflow-x-auto pb-2">
          <div className="flex min-w-[900px] items-end gap-3">
            {monthSummaries.map((summary) => {
              const heightPercentage =
                summary.total === 0
                  ? 3
                  : Math.max(
                      8,
                      (summary.total /
                        maximumMonthlyTotal) *
                        100,
                    );

              return (
                <div
                  key={summary.monthIndex}
                  className="flex min-w-0 flex-1 flex-col items-center"
                >
                  <p className="mb-2 text-xs font-bold text-[#0b1330]">
                    {summary.total}
                  </p>

                  <div className="flex h-52 w-full items-end rounded-t-lg bg-slate-50 px-2">
                    <div
                      className="w-full rounded-t-md bg-[#c81a26] transition-all"
                      style={{
                        height: `${heightPercentage}%`,
                      }}
                      title={`${summary.monthName}: ${summary.total} returns`}
                    />
                  </div>

                  <p className="mt-2 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                    {summary.monthName.slice(0, 3)}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* BREAKDOWNS */}
      <section className="grid gap-5 xl:grid-cols-3">
        <BreakdownCard
          title="Status Breakdown"
          groups={statusGroups}
          emptyText="No status data"
        />

        <BreakdownCard
          title="Top Branches"
          groups={branchGroups}
          emptyText="No branch data"
        />

        <BreakdownCard
          title="Top Departments"
          groups={departmentGroups}
          emptyText="No department data"
        />
      </section>

      {/* MONTHLY TABLE */}
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-200 px-5 py-4">
          <h2 className="font-bold text-[#0b1330]">
            Monthly Summary
          </h2>

          <p className="mt-1 text-xs text-slate-500">
            Detailed monthly performance for {selectedYear}
          </p>
        </div>

        <div className="hidden overflow-x-auto md:block">
          <table className="min-w-full border-collapse text-left">
            <thead className="bg-[#0b1330] text-xs uppercase tracking-wide text-white">
              <tr>
                <th className="px-4 py-3">
                  Month
                </th>

                <th className="px-4 py-3">
                  Total
                </th>

                <th className="px-4 py-3">
                  Completed
                </th>

                <th className="px-4 py-3">
                  Active
                </th>

                <th className="px-4 py-3">
                  Rejected
                </th>

                <th className="px-4 py-3">
                  Draft
                </th>

                <th className="px-4 py-3">
                  Quantity
                </th>

                <th className="px-4 py-3">
                  Completion Rate
                </th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100">
              {monthSummaries.map((summary) => (
                <tr
                  key={summary.monthIndex}
                  className="transition hover:bg-slate-50"
                >
                  <td className="px-4 py-4 text-sm font-bold text-[#0b1330]">
                    {summary.monthName}
                  </td>

                  <td className="px-4 py-4 text-sm text-slate-700">
                    {summary.total}
                  </td>

                  <td className="px-4 py-4 text-sm font-semibold text-emerald-700">
                    {summary.completed}
                  </td>

                  <td className="px-4 py-4 text-sm font-semibold text-blue-700">
                    {summary.active}
                  </td>

                  <td className="px-4 py-4 text-sm font-semibold text-red-700">
                    {summary.rejected}
                  </td>

                  <td className="px-4 py-4 text-sm text-slate-600">
                    {summary.draft}
                  </td>

                  <td className="px-4 py-4 text-sm text-slate-700">
                    {formatNumber(summary.quantity)}
                  </td>

                  <td className="px-4 py-4">
                    <span className="inline-flex rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-[#0b1330]">
                      {summary.completionRate}%
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="space-y-4 p-4 md:hidden">
          {monthSummaries.map((summary) => (
            <article
              key={summary.monthIndex}
              className="rounded-xl border border-slate-200 p-4"
            >
              <div className="flex items-center justify-between gap-3">
                <h3 className="font-bold text-[#0b1330]">
                  {summary.monthName}
                </h3>

                <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-[#0b1330]">
                  {summary.total} total
                </span>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-4 text-sm">
                <MobileValue
                  label="Completed"
                  value={String(summary.completed)}
                />

                <MobileValue
                  label="Active"
                  value={String(summary.active)}
                />

                <MobileValue
                  label="Rejected"
                  value={String(summary.rejected)}
                />

                <MobileValue
                  label="Quantity"
                  value={formatNumber(summary.quantity)}
                />

                <MobileValue
                  label="Draft"
                  value={String(summary.draft)}
                />

                <MobileValue
                  label="Completion"
                  value={`${summary.completionRate}%`}
                />
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}

function buildMonthSummaries(
  rows: MonthlyReturnRow[],
  selectedYear: number,
): MonthSummary[] {
  return MONTH_NAMES.map(
    (monthName, monthIndex) => {
      const monthRows = rows.filter(
        (record) => {
          const date = new Date(
            record.created_at,
          );

          if (
            Number.isNaN(date.getTime())
          ) {
            return false;
          }

          const parts =
            new Intl.DateTimeFormat(
              "en-GB",
              {
                year: "numeric",
                month: "numeric",
                timeZone: "Asia/Colombo",
              },
            ).formatToParts(date);

          const values =
            Object.fromEntries(
              parts.map((part) => [
                part.type,
                part.value,
              ]),
            );

          return (
            Number(values.year) ===
              selectedYear &&
            Number(values.month) ===
              monthIndex + 1
          );
        },
      );

      const total = monthRows.length;

      const completed = monthRows.filter(
        (record) =>
          record.status === "COMPLETED",
      ).length;

      const rejected = monthRows.filter(
        (record) =>
          record.status === "REJECTED",
      ).length;

      const active = monthRows.filter(
        (record) =>
          ACTIVE_STATUSES.includes(
            record.status,
          ),
      ).length;

      const draft = monthRows.filter(
        (record) =>
          record.status === "DRAFT",
      ).length;

      const quantity = monthRows.reduce(
        (sum, record) =>
          sum + getRecordQuantity(record),
        0,
      );

      const completionRate =
        total > 0
          ? Math.round(
              (completed / total) * 100,
            )
          : 0;

      return {
        monthIndex,
        monthName,
        total,
        completed,
        rejected,
        active,
        draft,
        quantity,
        completionRate,
      };
    },
  );
}

function SummaryCard({
  label,
  value,
  note,
}: {
  label: string;
  value: number | string;
  note: string;
}) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
        {label}
      </p>

      <p className="mt-2 text-3xl font-bold text-[#0b1330]">
        {value}
      </p>

      <p className="mt-1 text-xs text-slate-400">
        {note}
      </p>
    </div>
  );
}

function BreakdownCard({
  title,
  groups,
  emptyText,
}: {
  title: string;
  groups: CountGroup[];
  emptyText: string;
}) {
  const visibleGroups = groups.slice(0, 7);

  const maximum = Math.max(
    1,
    ...visibleGroups.map(
      (group) => group.count,
    ),
  );

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <h2 className="font-bold text-[#0b1330]">
        {title}
      </h2>

      <div className="mt-5 space-y-4">
        {visibleGroups.length === 0 ? (
          <p className="text-sm text-slate-500">
            {emptyText}
          </p>
        ) : (
          visibleGroups.map((group) => (
            <div key={group.label}>
              <div className="mb-1.5 flex items-center justify-between gap-3">
                <p className="truncate text-xs font-semibold text-slate-600">
                  {group.label}
                </p>

                <p className="text-xs font-bold text-[#0b1330]">
                  {group.count}
                </p>
              </div>

              <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-[#c81a26]"
                  style={{
                    width: `${Math.max(
                      4,
                      (group.count /
                        maximum) *
                        100,
                    )}%`,
                  }}
                />
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

function MobileValue({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <div>
      <p className="text-[11px] font-bold uppercase tracking-wide text-slate-400">
        {label}
      </p>

      <p className="mt-1 font-semibold text-slate-700">
        {value}
      </p>
    </div>
  );
}

function createCountGroups(
  values: string[],
): CountGroup[] {
  const counts =
    new Map<string, number>();

  for (const value of values) {
    counts.set(
      value,
      (counts.get(value) ?? 0) + 1,
    );
  }

  return [...counts.entries()]
    .map(([label, count]) => ({
      label,
      count,
    }))
    .sort(
      (first, second) =>
        second.count - first.count ||
        first.label.localeCompare(
          second.label,
        ),
    );
}

function getRecordQuantity(
  record: MonthlyReturnRow,
) {
  return (record.return_items ?? []).reduce(
    (total, item) =>
      total + toNumber(item.quantity),
    0,
  );
}

function toNumber(
  value: number | string | null,
) {
  const parsed = Number(value ?? 0);

  return Number.isFinite(parsed)
    ? parsed
    : 0;
}

function getFirstParam(
  value: string | string[] | undefined,
) {
  if (Array.isArray(value)) {
    return value[0] ?? "";
  }

  return value ?? "";
}

function formatStatus(status: string) {
  return status
    .replaceAll("_", " ")
    .toLowerCase()
    .replace(/\b\w/g, (character) =>
      character.toUpperCase(),
    );
}

function formatNumber(value: number) {
  return new Intl.NumberFormat("en-LK", {
    maximumFractionDigits: 2,
  }).format(value);
}

function MonthlyAnalysisLoading() {
  return (
    <div className="animate-pulse space-y-6">
      <div className="h-28 rounded-xl bg-white shadow-sm" />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-6">
        {[1, 2, 3, 4, 5, 6].map((item) => (
          <div
            key={item}
            className="h-28 rounded-xl bg-white shadow-sm"
          />
        ))}
      </div>

      <div className="h-[360px] rounded-xl bg-white shadow-sm" />

      <div className="grid gap-5 xl:grid-cols-3">
        {[1, 2, 3].map((item) => (
          <div
            key={item}
            className="h-72 rounded-xl bg-white shadow-sm"
          />
        ))}
      </div>

      <div className="h-[460px] rounded-xl bg-white shadow-sm" />
    </div>
  );
}
