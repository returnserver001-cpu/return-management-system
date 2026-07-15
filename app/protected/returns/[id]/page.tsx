import Link from "next/link";
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import ReturnDetailFiles from "@/components/return-detail-files";
import SubmitReturnButton from "@/components/submit-return-button";
import StartReviewButton from "@/components/start-review-button";
import ReviewDecisionPanel from "@/components/review-decision-panel";
import AssignCollectionPanel from "@/components/assign-collection-panel";
import MarkCollectedPanel from "@/components/mark-collected-panel";
import MarkReceivedPanel from "@/components/mark-received-panel";
import MarkCompletedPanel from "@/components/mark-completed-panel";

type ReturnItem = {
  id: string;
  item_code: string | null;
  item_name: string;
  quantity: number | string | null;
  unit: string | null;
  serial_number: string | null;
  batch_number: string | null;
  item_condition: string | null;
  return_reason: string | null;
  remarks: string | null;
};

type ReturnAttachment = {
  id: string;
  return_item_id: string | null;
  attachment_type:
    | "ITEM_PHOTO"
    | "RECEIPT_PHOTO"
    | "VOICE_RECORDING"
    | "OTHER";
  original_filename: string;
  mime_type: string;
  size_bytes: number | null;
  duration_seconds: number | null;
  created_at: string;
};

type StatusHistoryRow = {
  id: string;
  old_status: string | null;
  new_status: string;
  remarks: string | null;
  changed_by: string | null;
  changed_at: string;
};

type HistoryUser = {
  id: string;
  employee_id: string | null;
  full_name: string;
};

type ReturnRecord = {
  id: string;
  return_number: string;
  customer_name: string;
  customer_code: string | null;
  invoice_number: string | null;
  invoice_date: string | null;
  receipt_number: string | null;
  sales_representative: string | null;
  branch: string | null;
  department: string | null;
  return_reason: string;
  requester_remarks: string | null;
  status: string;
  assigned_to: string | null;
  requester_id: string | null;
  submitted_at: string | null;
  approved_at: string | null;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
  return_items: ReturnItem[] | null;
  return_attachments: ReturnAttachment[] | null;
};

type DeliveryOfficer = {
  id: string;
  employee_id: string | null;
  full_name: string;
  branch: string | null;
};

type PageProps = {
  params: Promise<{
    id: string;
  }>;
};

export default function ReturnDetailsPage({
  params,
}: PageProps) {
  return (
    <main className="p-4 md:p-7">
      <div className="mx-auto max-w-7xl">
        <Suspense fallback={<DetailsLoading />}>
          <ReturnDetailsData params={params} />
        </Suspense>
      </div>
    </main>
  );
}

async function ReturnDetailsData({
  params,
}: PageProps) {
  const { id } = await params;
  const supabase = await createClient();

  const { data: claimsData } =
  await supabase.auth.getClaims();

const currentUserId =
  typeof claimsData?.claims?.sub === "string"
    ? claimsData.claims.sub
    : "";

let currentUserRole = "";

if (currentUserId) {
  const { data: currentProfile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", currentUserId)
    .single();

  currentUserRole = currentProfile?.role ?? "";
}

  const { data, error } = await supabase
    .from("returns")
    .select(
      `
        id,
        return_number,
        customer_name,
        customer_code,
        invoice_number,
        invoice_date,
        receipt_number,
        sales_representative,
        branch,
        department,
        return_reason,
        requester_remarks,
        status,
        assigned_to,
        requester_id,
        submitted_at,
        approved_at,
        completed_at,
        created_at,
        updated_at,
        return_items (
          id,
          item_code,
          item_name,
          quantity,
          unit,
          serial_number,
          batch_number,
          item_condition,
          return_reason,
          remarks
        ),
        return_attachments (
          id,
          return_item_id,
          attachment_type,
          original_filename,
          mime_type,
          size_bytes,
          duration_seconds,
          created_at
        )
      `,
    )
    .eq("id", id)
    .single();

  if (error) {
    console.error("Return detail query failed:", error);

    return (
      <ErrorPanel
        title="Return details could not be loaded."
        message={error.message}
      />
    );
  }

  if (!data) {
    return (
      <ErrorPanel
        title="Return record was not found."
        message="The selected return request is unavailable."
      />
    );
  }

  const record = data as ReturnRecord;
  const items = record.return_items ?? [];
  const attachments = record.return_attachments ?? [];

  const supportingFiles = attachments.filter(
    (attachment) =>
      attachment.attachment_type !== "ITEM_PHOTO",
  );

  let deliveryOfficers: DeliveryOfficer[] = [];

if (record.status === "APPROVED") {
  const {
    data: officerData,
    error: officerError,
  } = await supabase
    .from("profiles")
    .select(
      `
        id,
        employee_id,
        full_name,
        branch
      `,
    )
    .eq("role", "DELIVERY")
    .order("full_name");

  if (officerError) {
    console.error(
      "Delivery officers query failed:",
      officerError,
    );
  } else {
    deliveryOfficers =
      (officerData ?? []) as DeliveryOfficer[];
  }
}

const {
  data: historyData,
  error: historyError,
} = await supabase
  .from("return_status_history")
  .select(
    `
      id,
      old_status,
      new_status,
      remarks,
      changed_by,
      changed_at
    `,
  )
  .eq("return_id", record.id)
  .order("changed_at", {
    ascending: false,
  });

if (historyError) {
  console.error(
    "Status history query failed:",
    historyError,
  );
}

const statusHistory =
  (historyData ?? []) as StatusHistoryRow[];

const changedByIds = Array.from(
  new Set(
    statusHistory
      .map((history) => history.changed_by)
      .filter(
        (userId): userId is string =>
          typeof userId === "string",
      ),
  ),
);

let historyUsers: HistoryUser[] = [];

if (changedByIds.length > 0) {
  const {
    data: historyUserData,
    error: historyUserError,
  } = await supabase
    .from("profiles")
    .select(
      `
        id,
        employee_id,
        full_name
      `,
    )
    .in("id", changedByIds);

  if (historyUserError) {
    console.error(
      "History users query failed:",
      historyUserError,
    );
  } else {
    historyUsers =
      (historyUserData ?? []) as HistoryUser[];
  }
}

const historyUserMap = new Map(
  historyUsers.map((user) => [
    user.id,
    user,
  ]),
);

  return (
    <>
      <div className="mb-5 flex flex-col justify-between gap-3 md:flex-row md:items-center">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-[#c81a26]">
            Return Details
          </p>

          <div className="mt-1 flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-bold text-[#0b1330]">
              {record.return_number}
            </h1>

            <StatusBadge status={record.status} />
          </div>

          <p className="mt-1 text-sm text-slate-500">
            Created {formatDateTime(record.created_at)}
          </p>
        </div>

        <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center">
  <SubmitReturnButton
  returnId={record.id}
  returnNumber={record.return_number}
  currentStatus={record.status}
  requesterId={record.requester_id}
  currentUserId={currentUserId}
/>

  <StartReviewButton
    returnId={record.id}
    returnNumber={record.return_number}
    currentStatus={record.status}
  />

  <Link
    href="/protected/returns"
    className="w-fit rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
  >
    Back to Return Records
  </Link>
</div>
      </div>

<ReviewDecisionPanel
  returnId={record.id}
  returnNumber={record.return_number}
  currentStatus={record.status}
/>

<AssignCollectionPanel
  returnId={record.id}
  returnNumber={record.return_number}
  currentStatus={record.status}
  officers={deliveryOfficers}
/>

<MarkCollectedPanel
  returnId={record.id}
  returnNumber={record.return_number}
  currentStatus={record.status}
  assignedTo={record.assigned_to}
  currentUserId={currentUserId}
  currentUserRole={currentUserRole}
/>

<MarkReceivedPanel
  returnId={record.id}
  returnNumber={record.return_number}
  currentStatus={record.status}
  currentUserRole={currentUserRole}
/>

<MarkCompletedPanel
  returnId={record.id}
  returnNumber={record.return_number}
  currentStatus={record.status}
  currentUserRole={currentUserRole}
/>

      <section className="mb-6 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <SectionHeader title="Return Information" />

        <div className="grid gap-4 p-5 sm:grid-cols-2 lg:grid-cols-4">
          <InformationBox
            label="Customer Name"
            value={record.customer_name}
          />

          <InformationBox
            label="Customer Code"
            value={record.customer_code}
          />

          <InformationBox
            label="Invoice Number"
            value={record.invoice_number}
          />

          <InformationBox
            label="Invoice Date"
            value={formatDate(record.invoice_date)}
          />

          <InformationBox
            label="Receipt Number"
            value={record.receipt_number}
          />

          <InformationBox
            label="Sales Representative"
            value={record.sales_representative}
          />

          <InformationBox
            label="Branch"
            value={record.branch}
          />

          <InformationBox
            label="Department"
            value={record.department}
          />
        </div>

        <div className="grid gap-5 border-t border-slate-200 p-5 md:grid-cols-2">
          <LongInformation
            label="Overall Return Reason"
            value={record.return_reason}
          />

          <LongInformation
            label="Requester Remarks"
            value={record.requester_remarks}
          />
        </div>
      </section>

      <section className="mb-6 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <SectionHeader
          title={`Return Items (${items.length})`}
        />

        <div className="space-y-4 p-5">
          {items.map((item, index) => {
            const itemPhotos = attachments.filter(
              (attachment) =>
                attachment.return_item_id === item.id &&
                attachment.attachment_type === "ITEM_PHOTO",
            );

            return (
              <article
                key={item.id}
                className="overflow-hidden rounded-lg border border-slate-200"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50 px-4 py-3">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
                      Item {index + 1}
                    </p>

                    <h3 className="mt-1 font-bold text-[#0b1330]">
                      {item.item_name}
                    </h3>
                  </div>

                  <p className="rounded-full bg-slate-200 px-3 py-1 text-xs font-bold text-slate-700">
                    {formatQuantity(item.quantity)}{" "}
                    {item.unit || "PCS"}
                  </p>
                </div>

                <div className="grid gap-4 p-4 sm:grid-cols-2 lg:grid-cols-4">
                  <InformationBox
                    label="Item Code"
                    value={item.item_code}
                  />

                  <InformationBox
                    label="Condition"
                    value={formatStatus(
                      item.item_condition || "",
                    )}
                  />

                  <InformationBox
                    label="Serial Number"
                    value={item.serial_number}
                  />

                  <InformationBox
                    label="Batch Number"
                    value={item.batch_number}
                  />
                </div>

                <div className="grid gap-5 border-t border-slate-200 p-4 md:grid-cols-2">
                  <LongInformation
                    label="Item Return Reason"
                    value={item.return_reason}
                  />

                  <LongInformation
                    label="Item Remarks"
                    value={item.remarks}
                  />
                </div>

                <div className="border-t border-slate-200 p-4">
                  <p className="mb-3 text-sm font-bold text-slate-700">
                    Item Photos
                  </p>

                  <ReturnDetailFiles
                    attachments={itemPhotos}
                  />
                </div>
              </article>
            );
          })}

          {!items.length && (
            <p className="py-8 text-center text-sm text-slate-500">
              No item details are available.
            </p>
          )}
        </div>
      </section>

      <section className="mb-6 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <SectionHeader
          title={`Supporting Files (${supportingFiles.length})`}
          subtitle="Receipt photos, PDFs, voice recordings and other files."
        />

        <div className="p-5">
          <ReturnDetailFiles
            attachments={supportingFiles}
          />
        </div>
      </section>

      <section className="mb-6 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
  <SectionHeader title="Activity Timeline" />

  <div className="p-5">
    {statusHistory.length === 0 ? (
      <p className="text-sm text-slate-500">
        No status history is available for this return.
      </p>
    ) : (
      <ol className="space-y-4">
        {statusHistory.map((history) => {
          const changedUser = history.changed_by
            ? historyUserMap.get(history.changed_by)
            : null;

          const oldStatus = history.old_status
            ? history.old_status
                .replaceAll("_", " ")
                .toLowerCase()
            : "Created";

          const newStatus = history.new_status
            .replaceAll("_", " ")
            .toLowerCase();

          return (
            <li
              key={history.id}
              className="relative border-l-2 border-slate-200 pl-6"
            >
              <span className="absolute -left-[7px] top-1 h-3 w-3 rounded-full bg-[#c81a26]" />

              <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
                <p className="text-sm font-bold capitalize text-slate-900">
                  {oldStatus} → {newStatus}
                </p>

                <p className="mt-1 text-xs text-slate-500">
                  {new Date(history.changed_at).toLocaleString()}
                </p>

                <p className="mt-2 text-sm text-slate-700">
                  Changed by:{" "}
                  <span className="font-semibold">
                    {changedUser
                      ? `${changedUser.employee_id || "No ID"} - ${changedUser.full_name}`
                      : "System"}
                  </span>
                </p>

                {history.remarks && (
                  <p className="mt-2 text-sm text-slate-600">
                    Remarks: {history.remarks}
                  </p>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    )}
  </div>
</section>
      
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <SectionHeader title="Process Dates" />

        <div className="grid gap-4 p-5 sm:grid-cols-2 lg:grid-cols-4">
          <InformationBox
            label="Created"
            value={formatDateTime(record.created_at)}
          />

          <InformationBox
            label="Submitted"
            value={formatDateTimeNullable(
              record.submitted_at,
            )}
          />

          <InformationBox
            label="Approved"
            value={formatDateTimeNullable(
              record.approved_at,
            )}
          />

          <InformationBox
            label="Completed"
            value={formatDateTimeNullable(
              record.completed_at,
            )}
          />
        </div>
      </section>
    </>
  );
}

function ErrorPanel({
  title,
  message,
}: {
  title: string;
  message: string;
}) {
  return (
    <div className="rounded-xl border border-red-200 bg-red-50 p-5">
      <p className="font-bold text-red-700">
        {title}
      </p>

      <p className="mt-2 whitespace-pre-wrap text-sm text-red-600">
        {message}
      </p>

      <Link
        href="/protected/returns"
        className="mt-4 inline-flex rounded-md border border-red-200 bg-white px-4 py-2 text-sm font-bold text-red-700 hover:bg-red-100"
      >
        Back to Return Records
      </Link>
    </div>
  );
}

function DetailsLoading() {
  return (
    <div className="animate-pulse space-y-6">
      <div className="h-20 rounded-xl bg-white" />
      <div className="h-72 rounded-xl bg-white" />
      <div className="h-96 rounded-xl bg-white" />
    </div>
  );
}

function SectionHeader({
  title,
  subtitle,
}: {
  title: string;
  subtitle?: string;
}) {
  return (
    <div className="border-b border-slate-200 bg-[#0b1330] px-5 py-4">
      <h2 className="font-bold text-white">
        {title}
      </h2>

      {subtitle && (
        <p className="mt-1 text-xs text-slate-300">
          {subtitle}
        </p>
      )}
    </div>
  );
}

function InformationBox({
  label,
  value,
}: {
  label: string;
  value: string | null | undefined;
}) {
  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
      <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
        {label}
      </p>

      <p className="mt-2 break-words text-sm font-semibold text-slate-900">
        {value || "-"}
      </p>
    </div>
  );
}

function LongInformation({
  label,
  value,
}: {
  label: string;
  value: string | null | undefined;
}) {
  return (
    <div>
      <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
        {label}
      </p>

      <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-700">
        {value || "-"}
      </p>
    </div>
  );
}

function StatusBadge({
  status,
}: {
  status: string;
}) {
  const style =
    status === "DRAFT"
      ? "bg-slate-200 text-slate-700"
      : ["APPROVED", "COMPLETED"].includes(status)
        ? "bg-emerald-100 text-emerald-700"
        : ["REJECTED", "CANCELLED"].includes(status)
          ? "bg-red-100 text-red-700"
          : ["RETURNED_FOR_CORRECTION", "RESCHEDULED"].includes(
                status,
              )
            ? "bg-amber-100 text-amber-700"
            : "bg-blue-100 text-blue-700";

  return (
    <span
      className={`rounded-full px-3 py-1 text-xs font-bold ${style}`}
    >
      {formatStatus(status)}
    </span>
  );
}

function formatStatus(value: string) {
  if (!value) {
    return "-";
  }

  return value
    .toLowerCase()
    .split("_")
    .map(
      (word) =>
        word.charAt(0).toUpperCase() +
        word.slice(1),
    )
    .join(" ");
}

function formatDate(value: string | null) {
  if (!value) {
    return "-";
  }

  return new Intl.DateTimeFormat("en-GB", {
    dateStyle: "medium",
  }).format(new Date(value));
}

function formatDateTime(value: string) {
  return new Intl.DateTimeFormat("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

function formatDateTimeNullable(
  value: string | null,
) {
  if (!value) {
    return "-";
  }

  return formatDateTime(value);
}

function formatQuantity(
  value: number | string | null,
) {
  const quantity = Number(value ?? 0);

  return Number.isInteger(quantity)
    ? quantity.toString()
    : quantity.toFixed(2);
}
