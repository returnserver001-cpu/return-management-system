"use client";

import Link from "next/link";
import { useMemo, useState } from "react";

type ReturnItemView = {
  id: string;
  item_code: string | null;
  item_name: string;
  quantity: number | string | null;
  unit: string | null;
  item_condition: string | null;
};

type ReturnAttachmentView = {
  id: string;
  attachment_type: string;
  original_filename: string;
  mime_type: string;
  size_bytes: number | null;
};

export type ReturnRecordView = {
  id: string;
  return_number: string;
  customer_name: string;
  customer_code: string | null;
  invoice_number: string | null;
  invoice_date: string | null;
  sales_representative: string | null;
  branch: string | null;
  department: string | null;
  return_reason: string;
  status: string;
  created_at: string;
  updated_at: string;
  return_items: ReturnItemView[] | null;
  return_attachments: ReturnAttachmentView[] | null;
};

type ReturnRecordsClientProps = {
  records: ReturnRecordView[];
  currentUserRole: string;
};

const statusOptions = [
  "DRAFT",
  "SUBMITTED",
  "UNDER_REVIEW",
  "RETURNED_FOR_CORRECTION",
  "ASSIGNED_FOR_COLLECTION",
  "RESCHEDULED",
  "COLLECTED",
  "RECEIVED",
  "CHECKED",
  "APPROVED",
  "REJECTED",
  "COMPLETED",
  "CANCELLED",
];

export default function ReturnRecordsClient({
  records,
  currentUserRole,
}: ReturnRecordsClientProps) {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");

  const filteredRecords = useMemo(() => {
    const query = search.trim().toLowerCase();

    return records.filter((record) => {
      const matchesStatus =
        !statusFilter || record.status === statusFilter;

      if (!matchesStatus) {
        return false;
      }

      if (!query) {
        return true;
      }

      const itemText = (record.return_items ?? [])
        .map((item) =>
          [
            item.item_code ?? "",
            item.item_name,
            item.item_condition ?? "",
          ].join(" "),
        )
        .join(" ");

      const searchableText = [
        record.return_number,
        record.customer_name,
        record.customer_code ?? "",
        record.invoice_number ?? "",
        record.sales_representative ?? "",
        record.branch ?? "",
        record.department ?? "",
        record.status,
        itemText,
      ]
        .join(" ")
        .toLowerCase();

      return searchableText.includes(query);
    });
  }, [records, search, statusFilter]);

  const summary = useMemo(() => {
    return {
      total: records.length,
      draft: records.filter(
        (record) => record.status === "DRAFT",
      ).length,
      inProgress: records.filter((record) =>
        [
          "SUBMITTED",
          "UNDER_REVIEW",
          "RETURNED_FOR_CORRECTION",
          "ASSIGNED_FOR_COLLECTION",
          "RESCHEDULED",
          "COLLECTED",
          "RECEIVED",
          "CHECKED",
        ].includes(record.status),
      ).length,
      completed: records.filter((record) =>
        ["APPROVED", "COMPLETED"].includes(record.status),
      ).length,
    };
  }, [records]);

  return (
    <div className="space-y-5">
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <SummaryCard
          label="Total Records"
          value={summary.total}
          description="All return requests"
        />

        <SummaryCard
          label="Draft"
          value={summary.draft}
          description="Not submitted"
        />

        <SummaryCard
          label="In Progress"
          value={summary.inProgress}
          description="Pending workflow"
        />

        <SummaryCard
          label="Approved / Completed"
          value={summary.completed}
          description="Processed requests"
        />
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-1 flex-col gap-3 sm:flex-row">
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search RTN, customer, invoice, item or sales representative..."
              className="min-w-0 flex-1 rounded-md border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-[#c81a26] focus:ring-2 focus:ring-red-100"
            />

            <select
              value={statusFilter}
              onChange={(event) =>
                setStatusFilter(event.target.value)
              }
              className="rounded-md border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-[#c81a26] focus:ring-2 focus:ring-red-100"
            >
              <option value="">All Statuses</option>

              {statusOptions.map((status) => (
                <option key={status} value={status}>
                  {formatStatus(status)}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-3">
            <p className="text-xs font-semibold text-slate-500">
              Showing {filteredRecords.length} of {records.length}
            </p>

{currentUserRole !== "DELIVERY" && (
  <Link
    href="/protected/returns/new"
    className="rounded-md bg-[#c81a26] px-4 py-2.5 text-sm font-bold text-white"
  >
    + New Return
  </Link>
)}
          </div>
        </div>
      </section>

      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="min-w-[1320px] w-full border-collapse">
            <thead className="bg-[#0b1330] text-left text-xs uppercase tracking-wide text-white">
              <tr>
                <th className="px-4 py-3">Return Number</th>
                <th className="px-4 py-3">Created Date</th>
                <th className="px-4 py-3">Customer</th>
                <th className="px-4 py-3">Invoice</th>
                <th className="px-4 py-3">Items</th>
                <th className="px-4 py-3">Quantity</th>
                <th className="px-4 py-3">Attachments</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Branch</th>
                <th className="px-4 py-3">Action</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-200">
              {filteredRecords.map((record) => {
                const items = record.return_items ?? [];
                const attachments =
                  record.return_attachments ?? [];

                const totalQuantity = items.reduce(
                  (total, item) =>
                    total + Number(item.quantity ?? 0),
                  0,
                );

                return (
                  <tr
                    key={record.id}
                    className="align-top transition hover:bg-slate-50"
                  >
                    <td className="px-4 py-4">
                      <p className="font-bold text-[#0b1330]">
                        {record.return_number}
                      </p>

                      <p className="mt-1 text-xs text-slate-500">
                        {record.sales_representative ||
                          "No sales representative"}
                      </p>
                    </td>

                    <td className="whitespace-nowrap px-4 py-4 text-sm text-slate-700">
                      {formatDate(record.created_at)}
                    </td>

                    <td className="px-4 py-4">
                      <p className="font-semibold text-slate-900">
                        {record.customer_name}
                      </p>

                      <p className="mt-1 text-xs text-slate-500">
                        {record.customer_code || "No customer code"}
                      </p>
                    </td>

                    <td className="px-4 py-4 text-sm text-slate-700">
                      {record.invoice_number || "-"}
                    </td>

                    <td className="px-4 py-4">
                      <p className="font-semibold text-slate-900">
                        {items.length} item
                        {items.length === 1 ? "" : "s"}
                      </p>

                      <p className="mt-1 max-w-64 text-xs leading-5 text-slate-500">
                        {items.length
                          ? items
                              .slice(0, 2)
                              .map((item) => item.item_name)
                              .join(", ")
                          : "No item details"}

                        {items.length > 2
                          ? ` +${items.length - 2} more`
                          : ""}
                      </p>
                    </td>

                    <td className="px-4 py-4 text-sm font-semibold text-slate-700">
                      {formatQuantity(totalQuantity)}
                    </td>

                    <td className="px-4 py-4">
                      <p className="font-semibold text-slate-900">
                        {attachments.length}
                      </p>

                      <p className="mt-1 text-xs text-slate-500">
                        {attachmentSummary(attachments)}
                      </p>
                    </td>

                    <td className="px-4 py-4">
                      <StatusBadge status={record.status} />
                    </td>

                    <td className="px-4 py-4 text-sm text-slate-700">
                      {record.branch || "-"}
                    </td>

                    <td className="px-4 py-4">
                      <Link
                        href={`/protected/returns/${record.id}`}
                        className="inline-flex whitespace-nowrap rounded-md bg-[#0b1330] px-3 py-2 text-xs font-bold text-white transition hover:bg-[#152350]"
                      >
                        View Details
                      </Link>
                    </td>
                  </tr>
                );
              })}

              {!filteredRecords.length && (
                <tr>
                  <td
                    colSpan={10}
                    className="px-6 py-14 text-center"
                  >
                    <p className="font-bold text-slate-700">
                      No matching return records found.
                    </p>

                    <p className="mt-2 text-sm text-slate-500">
                      Change the search text or status filter.
                    </p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

function SummaryCard({
  label,
  value,
  description,
}: {
  label: string;
  value: number;
  description: string;
}) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <p className="text-sm font-semibold text-slate-500">
        {label}
      </p>

      <p className="mt-3 text-3xl font-bold text-[#0b1330]">
        {value}
      </p>

      <p className="mt-2 text-xs text-slate-400">
        {description}
      </p>
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const style = getStatusStyle(status);

  return (
    <span
      className={`inline-flex whitespace-nowrap rounded-full px-3 py-1 text-xs font-bold ${style}`}
    >
      {formatStatus(status)}
    </span>
  );
}

function getStatusStyle(status: string) {
  if (["APPROVED", "COMPLETED"].includes(status)) {
    return "bg-emerald-100 text-emerald-700";
  }

  if (["REJECTED", "CANCELLED"].includes(status)) {
    return "bg-red-100 text-red-700";
  }

  if (status === "DRAFT") {
    return "bg-slate-200 text-slate-700";
  }

  if (
    ["RETURNED_FOR_CORRECTION", "RESCHEDULED"].includes(
      status,
    )
  ) {
    return "bg-amber-100 text-amber-700";
  }

  return "bg-blue-100 text-blue-700";
}

function formatStatus(status: string) {
  return status
    .toLowerCase()
    .split("_")
    .map(
      (word) =>
        word.charAt(0).toUpperCase() + word.slice(1),
    )
    .join(" ");
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en-GB", {
    dateStyle: "medium",
  }).format(new Date(value));
}

function formatQuantity(value: number) {
  return Number.isInteger(value)
    ? value.toString()
    : value.toFixed(2);
}

function attachmentSummary(
  attachments: ReturnAttachmentView[],
) {
  if (!attachments.length) {
    return "No files";
  }

  const photos = attachments.filter((attachment) =>
    ["ITEM_PHOTO", "RECEIPT_PHOTO"].includes(
      attachment.attachment_type,
    ),
  ).length;

  const voices = attachments.filter(
    (attachment) =>
      attachment.attachment_type === "VOICE_RECORDING",
  ).length;

  return [
    photos ? `${photos} photo${photos === 1 ? "" : "s"}` : "",
    voices ? `${voices} voice` : "",
  ]
    .filter(Boolean)
    .join(", ");
}
