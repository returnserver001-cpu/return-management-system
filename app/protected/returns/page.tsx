import NextLink from "next/link";
import { Suspense } from "react";

import ReturnRecordsClient, {
  type ReturnRecordView,
} from "@/components/return-records-client";
import { createClient } from "@/lib/supabase/server";

type PageSearchParams = Promise<{
  status?: string | string[];
  view?: string | string[];
}>;

type ReturnRecordsPageProps = {
  searchParams: PageSearchParams;
};

const VALID_STATUSES = [
  "DRAFT",
  "SUBMITTED",
  "UNDER_REVIEW",
  "APPROVED",
  "REJECTED",
  "ASSIGNED_FOR_COLLECTION",
  "COLLECTED",
  "RECEIVED",
  "COMPLETED",
] as const;

const PENDING_STATUSES = [
  "SUBMITTED",
  "UNDER_REVIEW",
  "ASSIGNED_FOR_COLLECTION",
  "COLLECTED",
  "RECEIVED",
];

export default function ReturnRecordsPage({
  searchParams,
}: ReturnRecordsPageProps) {
  return (
    <main className="p-4 md:p-7">
      <div className="mx-auto max-w-[1500px]">
        <div className="mb-5">
          <p className="text-xs font-bold uppercase tracking-widest text-[#c81a26]">
            Return Request
          </p>

          <h1 className="mt-1 text-2xl font-bold text-[#0b1330]">
            Return Records
          </h1>

          <p className="mt-1 text-sm text-slate-500">
            Search and review return requests, items and
            attachment counts.
          </p>
        </div>

        <Suspense fallback={<ReturnRecordsLoading />}>
          <ReturnRecordsData
            searchParams={searchParams}
          />
        </Suspense>
      </div>
    </main>
  );
}

async function ReturnRecordsData({
  searchParams,
}: {
  searchParams: PageSearchParams;
}) {
  const supabase = await createClient();

  const params = await searchParams;

  const requestedStatus = getFirstParam(
    params.status,
  )
    .trim()
    .toUpperCase();

  const requestedView = getFirstParam(
    params.view,
  )
    .trim()
    .toLowerCase();

  const validStatus =
    VALID_STATUSES.includes(
      requestedStatus as (typeof VALID_STATUSES)[number],
    )
      ? requestedStatus
      : "";

  const isPendingView =
    !validStatus && requestedView === "pending";

  const activeFilterLabel = validStatus
    ? formatStatus(validStatus)
    : isPendingView
      ? "Pending / In Progress"
      : "";

  /*
   * Current logged-in user's role
   */
  const { data: claimsData } =
    await supabase.auth.getClaims();

  const currentUserId =
    typeof claimsData?.claims?.sub === "string"
      ? claimsData.claims.sub
      : "";

  let currentUserRole = "";

  if (currentUserId) {
    const { data: currentProfile } =
      await supabase
        .from("profiles")
        .select("role")
        .eq("id", currentUserId)
        .single();

    currentUserRole =
      currentProfile?.role ?? "";
  }

  /*
   * Base returns query.
   *
   * Supabase RLS automatically ensures:
   * ADMIN / RETURN_OFFICER see permitted returns.
   * RETURN_USER sees their own returns.
   * DELIVERY sees assigned returns only.
   */
  let returnsQuery = supabase
    .from("returns")
    .select(
      `
        id,
        return_number,
        customer_name,
        customer_code,
        invoice_number,
        invoice_date,
        sales_representative,
        branch,
        department,
        return_reason,
        status,
        created_at,
        updated_at,
        return_items (
          id,
          item_code,
          item_name,
          quantity,
          unit,
          item_condition
        ),
        return_attachments (
          id,
          attachment_type,
          original_filename,
          mime_type,
          size_bytes
        )
      `,
    )
    .order("created_at", {
      ascending: false,
    });

  /*
   * URL filter:
   *
   * ?status=COLLECTED
   * ?status=REJECTED
   * ?view=pending
   */
  if (validStatus) {
    returnsQuery = returnsQuery.eq(
      "status",
      validStatus,
    );
  } else if (isPendingView) {
    returnsQuery = returnsQuery.in(
      "status",
      PENDING_STATUSES,
    );
  }

  const {
    data,
    error,
  } = await returnsQuery;

  if (error) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-5 text-sm font-semibold text-red-700">
        Return records could not be loaded:{" "}
        {error.message}
      </div>
    );
  }

  const records =
    (data ?? []) as ReturnRecordView[];

  return (
    <div>
      {activeFilterLabel && (
        <div className="mb-5 flex flex-col justify-between gap-3 rounded-xl border border-blue-200 bg-blue-50 px-5 py-4 sm:flex-row sm:items-center">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-blue-600">
              Active Filter
            </p>

            <p className="mt-1 text-sm font-semibold text-blue-900">
              Showing: {activeFilterLabel}
            </p>
          </div>

          <NextLink
            href="/protected/returns"
            className="w-fit rounded-md border border-blue-300 bg-white px-4 py-2 text-sm font-bold text-blue-700 transition hover:bg-blue-100"
          >
            Clear Filter
          </NextLink>
        </div>
      )}

      <ReturnRecordsClient
        records={records}
        currentUserRole={currentUserRole}
      />
    </div>
  );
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

function ReturnRecordsLoading() {
  return (
    <div className="animate-pulse space-y-5">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[1, 2, 3, 4].map((item) => (
          <div
            key={item}
            className="h-28 rounded-xl bg-white shadow-sm"
          />
        ))}
      </div>

      <div className="h-20 rounded-xl bg-white shadow-sm" />

      <div className="h-80 rounded-xl bg-white shadow-sm" />
    </div>
  );
}