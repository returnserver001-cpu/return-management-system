import NextLink from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { createClient } from "@/lib/supabase/server";

type StatusHistoryRow = {
  id: string;
  return_id: string;
  old_status: string | null;
  new_status: string;
  remarks: string | null;
  changed_by: string | null;
  changed_at: string;
};

type ReturnLookupRow = {
  id: string;
  return_number: string;
  customer_name: string | null;
};

type ProfileLookupRow = {
  id: string;
  employee_id: string | null;
  full_name: string | null;
};

export default function ActivityLogPage() {
  return (
    <main className="p-4 md:p-7">
      <div className="mx-auto max-w-[1500px]">
        <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-[#c81a26]">
              Return Analysis
            </p>

            <h1 className="mt-1 text-2xl font-bold text-[#0b1330]">
              Activity Log
            </h1>

            <p className="mt-1 text-sm text-slate-500">
              Review return request status changes, users and remarks.
            </p>
          </div>

          <NextLink
            href="/protected/returns"
            className="w-fit rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-bold text-[#0b1330] shadow-sm transition hover:bg-slate-50"
          >
            View Return Records
          </NextLink>
        </div>

        <Suspense fallback={<ActivityLogLoading />}>
          <ActivityLogData />
        </Suspense>
      </div>
    </main>
  );
}

async function ActivityLogData() {
  const supabase = await createClient();

  /*
   * Check logged-in user
   */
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

  /*
   * Check user role
   */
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

  const currentUserRole =
    currentProfile.role ?? "";

  const canViewActivityLog =
    currentUserRole === "ADMIN" ||
    currentUserRole === "RETURN_OFFICER";

  if (!canViewActivityLog) {
    redirect("/protected");
  }

  /*
   * Load status history
   */
  const {
    data: historyData,
    error: historyError,
  } = await supabase
    .from("return_status_history")
    .select(
      `
        id,
        return_id,
        old_status,
        new_status,
        remarks,
        changed_by,
        changed_at
      `,
    )
    .order("changed_at", {
      ascending: false,
    })
    .limit(250);

  if (historyError) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-5 text-sm font-semibold text-red-700">
        Activity log could not be loaded:{" "}
        {historyError.message}
      </div>
    );
  }

  const history =
    (historyData ?? []) as StatusHistoryRow[];

  /*
   * Get unique Return IDs
   */
  const returnIds = [
    ...new Set(
      history
        .map((item) => item.return_id)
        .filter(Boolean),
    ),
  ];

  /*
   * Get unique user IDs
   */
  const changedByIds = [
    ...new Set(
      history
        .map((item) => item.changed_by)
        .filter(
          (value): value is string =>
            typeof value === "string" &&
            value.length > 0,
        ),
    ),
  ];

  /*
   * Return number lookup
   */
  const returnMap =
    new Map<string, ReturnLookupRow>();

  if (returnIds.length > 0) {
    const { data: returnsData } =
      await supabase
        .from("returns")
        .select(
          `
            id,
            return_number,
            customer_name
          `,
        )
        .in("id", returnIds);

    for (const record of returnsData ?? []) {
      returnMap.set(
        record.id,
        record as ReturnLookupRow,
      );
    }
  }

  /*
   * User profile lookup
   */
  const userMap =
    new Map<string, ProfileLookupRow>();

  if (changedByIds.length > 0) {
    const { data: profilesData } =
      await supabase
        .from("profiles")
        .select(
          `
            id,
            employee_id,
            full_name
          `,
        )
        .in("id", changedByIds);

    for (const profile of profilesData ?? []) {
      userMap.set(
        profile.id,
        profile as ProfileLookupRow,
      );
    }
  }

  /*
   * Summary calculations
   */
  const totalChanges = history.length;

  const uniqueReturns =
    new Set(
      history.map((item) => item.return_id),
    ).size;

  const completedChanges =
    history.filter(
      (item) =>
        item.new_status === "COMPLETED",
    ).length;

  const last24HoursTime =
    Date.now() - 24 * 60 * 60 * 1000;

  const recentChanges =
    history.filter((item) => {
      const changedTime =
        new Date(item.changed_at).getTime();

      return changedTime >= last24HoursTime;
    }).length;

  if (history.length === 0) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-10 text-center shadow-sm">
        <div className="text-4xl">📋</div>

        <h2 className="mt-4 text-lg font-bold text-[#0b1330]">
          No activity recorded
        </h2>

        <p className="mt-1 text-sm text-slate-500">
          Status changes will appear here when return
          requests are processed.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* SUMMARY CARDS */}
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryCard
          label="Total Changes"
          value={totalChanges}
          note="Latest 250 activities"
        />

        <SummaryCard
          label="Returns Updated"
          value={uniqueReturns}
          note="Unique return requests"
        />

        <SummaryCard
          label="Last 24 Hours"
          value={recentChanges}
          note="Recent status changes"
        />

        <SummaryCard
          label="Completed"
          value={completedChanges}
          note="Completion activities"
        />
      </section>

      {/* DESKTOP TABLE */}
      <section className="hidden overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm lg:block">
        <div className="border-b border-slate-200 px-5 py-4">
          <h2 className="font-bold text-[#0b1330]">
            Return Status History
          </h2>

          <p className="mt-1 text-xs text-slate-500">
            Showing newest activities first
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full border-collapse text-left">
            <thead className="bg-[#0b1330] text-xs uppercase tracking-wide text-white">
              <tr>
                <th className="whitespace-nowrap px-4 py-3">
                  Date &amp; Time
                </th>

                <th className="whitespace-nowrap px-4 py-3">
                  Return Number
                </th>

                <th className="whitespace-nowrap px-4 py-3">
                  Previous Status
                </th>

                <th className="whitespace-nowrap px-4 py-3">
                  New Status
                </th>

                <th className="whitespace-nowrap px-4 py-3">
                  Changed By
                </th>

                <th className="min-w-[250px] px-4 py-3">
                  Remarks
                </th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100">
              {history.map((entry) => {
                const returnInfo =
                  returnMap.get(entry.return_id);

                const changedByProfile =
                  entry.changed_by
                    ? userMap.get(entry.changed_by)
                    : undefined;

                return (
                  <tr
                    key={entry.id}
                    className="transition hover:bg-slate-50"
                  >
                    <td className="whitespace-nowrap px-4 py-4 text-xs text-slate-600">
                      {formatDateTime(
                        entry.changed_at,
                      )}
                    </td>

                    <td className="px-4 py-4">
                      {returnInfo ? (
                        <div>
                          <NextLink
                            href={`/protected/returns/${returnInfo.id}`}
                            className="text-sm font-bold text-blue-700 hover:underline"
                          >
                            {returnInfo.return_number}
                          </NextLink>

                          <p className="mt-1 max-w-[180px] truncate text-xs text-slate-500">
                            {returnInfo.customer_name ||
                              "Customer unavailable"}
                          </p>
                        </div>
                      ) : (
                        <span className="text-sm text-slate-500">
                          Return unavailable
                        </span>
                      )}
                    </td>

                    <td className="px-4 py-4">
                      {entry.old_status ? (
                        <StatusBadge
                          status={entry.old_status}
                        />
                      ) : (
                        <span className="text-xs font-semibold text-slate-400">
                          Initial
                        </span>
                      )}
                    </td>

                    <td className="px-4 py-4">
                      <StatusBadge
                        status={entry.new_status}
                      />
                    </td>

                    <td className="px-4 py-4">
                      <p className="text-sm font-semibold text-[#0b1330]">
                        {changedByProfile?.full_name ||
                          "System"}
                      </p>

                      {changedByProfile?.employee_id && (
                        <p className="mt-1 text-xs text-slate-500">
                          {
                            changedByProfile.employee_id
                          }
                        </p>
                      )}
                    </td>

                    <td className="px-4 py-4 text-sm text-slate-600">
                      {entry.remarks ||
                        "No remarks provided"}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* MOBILE AND TABLET CARDS */}
      <section className="space-y-4 lg:hidden">
        {history.map((entry) => {
          const returnInfo =
            returnMap.get(entry.return_id);

          const changedByProfile =
            entry.changed_by
              ? userMap.get(entry.changed_by)
              : undefined;

          return (
            <article
              key={entry.id}
              className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  {returnInfo ? (
                    <NextLink
                      href={`/protected/returns/${returnInfo.id}`}
                      className="font-bold text-blue-700 hover:underline"
                    >
                      {returnInfo.return_number}
                    </NextLink>
                  ) : (
                    <p className="font-bold text-slate-500">
                      Return unavailable
                    </p>
                  )}

                  <p className="mt-1 text-xs text-slate-500">
                    {formatDateTime(entry.changed_at)}
                  </p>
                </div>

                <StatusBadge
                  status={entry.new_status}
                />
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-2">
                {entry.old_status ? (
                  <StatusBadge
                    status={entry.old_status}
                  />
                ) : (
                  <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-500">
                    Initial
                  </span>
                )}

                <span className="text-slate-400">
                  →
                </span>

                <StatusBadge
                  status={entry.new_status}
                />
              </div>

              <div className="mt-4 border-t border-slate-100 pt-4">
                <p className="text-xs font-bold uppercase tracking-wide text-slate-400">
                  Changed By
                </p>

                <p className="mt-1 text-sm font-semibold text-[#0b1330]">
                  {changedByProfile?.full_name ||
                    "System"}
                </p>

                {changedByProfile?.employee_id && (
                  <p className="text-xs text-slate-500">
                    {
                      changedByProfile.employee_id
                    }
                  </p>
                )}
              </div>

              <div className="mt-4">
                <p className="text-xs font-bold uppercase tracking-wide text-slate-400">
                  Remarks
                </p>

                <p className="mt-1 text-sm text-slate-600">
                  {entry.remarks ||
                    "No remarks provided"}
                </p>
              </div>
            </article>
          );
        })}
      </section>
    </div>
  );
}

function SummaryCard({
  label,
  value,
  note,
}: {
  label: string;
  value: number;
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

function StatusBadge({
  status,
}: {
  status: string;
}) {
  return (
    <span
      className={`inline-flex whitespace-nowrap rounded-full px-3 py-1 text-[11px] font-bold ${getStatusClass(
        status,
      )}`}
    >
      {formatStatus(status)}
    </span>
  );
}

function getStatusClass(status: string) {
  const styles: Record<string, string> = {
    DRAFT:
      "bg-slate-100 text-slate-700",

    SUBMITTED:
      "bg-blue-100 text-blue-700",

    UNDER_REVIEW:
      "bg-amber-100 text-amber-700",

    APPROVED:
      "bg-emerald-100 text-emerald-700",

    REJECTED:
      "bg-red-100 text-red-700",

    ASSIGNED_FOR_COLLECTION:
      "bg-violet-100 text-violet-700",

    COLLECTED:
      "bg-cyan-100 text-cyan-700",

    RECEIVED:
      "bg-indigo-100 text-indigo-700",

    COMPLETED:
      "bg-green-100 text-green-700",
  };

  return (
    styles[status] ??
    "bg-slate-100 text-slate-700"
  );
}

function formatStatus(status: string) {
  return status
    .replaceAll("_", " ")
    .toLowerCase()
    .replace(/\b\w/g, (character) =>
      character.toUpperCase(),
    );
}

function formatDateTime(value: string) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Date unavailable";
  }

  return new Intl.DateTimeFormat("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Colombo",
  }).format(date);
}

function ActivityLogLoading() {
  return (
    <div className="animate-pulse space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[1, 2, 3, 4].map((item) => (
          <div
            key={item}
            className="h-28 rounded-xl bg-white shadow-sm"
          />
        ))}
      </div>

      <div className="h-[450px] rounded-xl bg-white shadow-sm" />
    </div>
  );
}