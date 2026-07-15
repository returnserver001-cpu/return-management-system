"use client";

import Link from "next/link";
import { useMemo, useState } from "react";

type RescheduledItem = {
  id: string;
  item_code: string | null;
  item_name: string;
  quantity: number | string | null;
  unit: string | null;
  item_condition: string | null;
};

type RescheduledAttachment = {
  id: string;
  attachment_type: string;
  original_filename: string;
};

type RescheduledHistory = {
  id: string;
  new_status: string;
  remarks: string | null;
  changed_at: string;
};

export type RescheduledReturn = {
  id: string;
  return_number: string;
  customer_name: string;
  customer_code: string | null;
  invoice_number: string | null;
  sales_representative: string | null;
  branch: string | null;
  return_reason: string;
  admin_remarks: string | null;
  status: string;
  created_at: string;
  updated_at: string;
  return_items: RescheduledItem[] | null;
  return_attachments: RescheduledAttachment[] | null;
  return_status_history: RescheduledHistory[] | null;
};

type RescheduledRequestsClientProps = {
  records: RescheduledReturn[];
};

export default function RescheduledRequestsClient({
  records,
}: RescheduledRequestsClientProps) {
  const [search, setSearch] = useState("");

  const filteredRecords = useMemo(() => {
    const query = search.trim().toLowerCase();

    if (!query) {
      return records;
    }

    return records.filter((record) => {
      const itemText = (record.return_items ?? [])
        .map((item) =>
          [
            item.item_code ?? "",
            item.item_name,
            item.item_condition ?? "",
          ].join(" "),
        )
        .join(" ");

      const latestReschedule =
        getLatestReschedule(record);

      const searchableText = [
        record.return_number,
        record.customer_name,
        record.customer_code ?? "",
        record.invoice_number ?? "",
        record.sales_representative ?? "",
        record.branch ?? "",
        record.return_reason,
        latestReschedule?.remarks ?? "",
        itemText,
      ]
        .join(" ")
        .toLowerCase();

      return searchableText.includes(query);
    });
  }, [records, search]);

  const totalItems = useMemo(
    () =>
      records.reduce(
        (sum, record) =>
          sum + (record.return_items?.length ?? 0),
        0,
      ),
    [records],
  );

  const photoCount = useMemo(
    () =>
      records.reduce(
        (sum, record) =>
          sum +
          (record.return_attachments ?? []).filter(
            (attachment) =>
              attachment.attachment_type ===
                "ITEM_PHOTO" ||
              attachment.attachment_type ===
                "RECEIPT_PHOTO",
          ).length,
        0,
      ),
    [records],
  );

  return (
    <div className="space-y-5">
      <section className="grid gap-4 sm:grid-cols-3">
        <SummaryCard
          label="Rescheduled Returns"
          value={records.length}
          description="Awaiting recollection"
        />

        <SummaryCard
          label="Total Items"
          value={totalItems}
          description="Items in these requests"
        />

        <SummaryCard
          label="Available Photos"
          value={photoCount}
          description="Item and receipt photos"
        />
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <input
            type="search"
            value={search}
            onChange={(event) =>
              setSearch(event.target.value)
            }
            placeholder="Search return number, customer, invoice, branch or item..."
            className="min-w-0 flex-1 rounded-md border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-[#c81a26] focus:ring-2 focus:ring-red-100"
          />

          <p className="text-xs font-semibold text-slate-500">
            Showing {filteredRecords.length} of{" "}
            {records.length}
          </p>
        </div>
      </section>

      {filteredRecords.length === 0 ? (
        <section className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center shadow-sm">
          <h2 className="text-lg font-bold text-[#0b1330]">
            No rescheduled requests found
          </h2>

          <p className="mt-2 text-sm text-slate-500">
            Rescheduled collection requests will appear here.
          </p>
        </section>
      ) : (
        <section className="grid gap-5 xl:grid-cols-2">
          {filteredRecords.map((record) => {
            const items =
              record.return_items ?? [];

            const attachments =
              record.return_attachments ?? [];

            const latestReschedule =
              getLatestReschedule(record);

            const totalQuantity =
              items.reduce(
                (sum, item) =>
                  sum +
                  Number(
                    item.quantity ?? 0,
                  ),
                0,
              );

            const photos =
              attachments.filter(
                (attachment) =>
                  attachment.attachment_type ===
                    "ITEM_PHOTO" ||
                  attachment.attachment_type ===
                    "RECEIPT_PHOTO",
              ).length;

            return (
              <article
                key={record.id}
                className="overflow-hidden rounded-xl border border-amber-200 bg-white shadow-sm"
              >
                <div className="flex flex-col gap-3 border-b border-amber-100 bg-amber-50 px-5 py-4 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        href={`/protected/returns/${record.id}`}
                        className="text-lg font-bold text-[#0b1330] hover:text-[#c81a26] hover:underline"
                      >
                        {record.return_number}
                      </Link>

                      <span className="rounded-full border border-amber-300 bg-amber-100 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-amber-800">
                        Rescheduled
                      </span>
                    </div>

                    <p className="mt-1 text-xs text-slate-500">
                      Updated{" "}
                      {formatDateTime(
                        latestReschedule?.changed_at ??
                          record.updated_at,
                      )}
                    </p>
                  </div>

                  <Link
                    href={`/protected/returns/${record.id}`}
                    className="w-fit rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-50"
                  >
                    View Details
                  </Link>
                </div>

                <div className="grid gap-4 p-5 sm:grid-cols-2">
                  <Information
                    label="Customer"
                    value={record.customer_name}
                  />

                  <Information
                    label="Customer Code"
                    value={record.customer_code}
                  />

                  <Information
                    label="Invoice Number"
                    value={record.invoice_number}
                  />

                  <Information
                    label="Sales Representative"
                    value={
                      record.sales_representative
                    }
                  />

                  <Information
                    label="Branch"
                    value={record.branch}
                  />

                  <Information
                    label="Return Reason"
                    value={record.return_reason}
                  />
                </div>

                <div className="grid grid-cols-3 border-y border-slate-200 bg-slate-50">
                  <Metric
                    label="Items"
                    value={items.length}
                  />

                  <Metric
                    label="Quantity"
                    value={formatNumber(
                      totalQuantity,
                    )}
                  />

                  <Metric
                    label="Photos"
                    value={photos}
                  />
                </div>

                <div className="p-5">
                  <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
                    Reschedule Reason / New Date
                  </p>

                  <p className="mt-2 whitespace-pre-wrap rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm leading-6 text-amber-900">
                    {latestReschedule?.remarks?.trim() ||
                      record.admin_remarks?.trim() ||
                      "No reschedule remark was recorded."}
                  </p>

                  <div className="mt-4">
                    <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
                      Items
                    </p>

                    <div className="mt-2 flex flex-wrap gap-2">
                      {items.length > 0 ? (
                        items.slice(0, 4).map((item) => (
                          <span
                            key={item.id}
                            className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700"
                          >
                            {item.item_name}
                            {item.quantity !== null &&
                            item.quantity !== undefined
                              ? ` × ${item.quantity}${
                                  item.unit
                                    ? ` ${item.unit}`
                                    : ""
                                }`
                              : ""}
                          </span>
                        ))
                      ) : (
                        <span className="text-sm text-slate-400">
                          No item details available.
                        </span>
                      )}

                      {items.length > 4 && (
                        <span className="rounded-full border border-slate-200 bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-600">
                          +{items.length - 4} more
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </section>
      )}
    </div>
  );
}

function SummaryCard({
  label,
  value,
  description,
}: {
  label: string;
  value: number | string;
  description: string;
}) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
        {label}
      </p>

      <p className="mt-2 text-3xl font-bold text-[#0b1330]">
        {value}
      </p>

      <p className="mt-1 text-xs text-slate-500">
        {description}
      </p>
    </div>
  );
}

function Information({
  label,
  value,
}: {
  label: string;
  value: string | null;
}) {
  return (
    <div>
      <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
        {label}
      </p>

      <p className="mt-1 text-sm font-semibold text-[#0b1330]">
        {value?.trim() || "—"}
      </p>
    </div>
  );
}

function Metric({
  label,
  value,
}: {
  label: string;
  value: number | string;
}) {
  return (
    <div className="border-r border-slate-200 px-3 py-4 text-center last:border-r-0">
      <p className="text-lg font-bold text-[#0b1330]">
        {value}
      </p>

      <p className="mt-1 text-[10px] font-bold uppercase tracking-wide text-slate-500">
        {label}
      </p>
    </div>
  );
}

function getLatestReschedule(
  record: RescheduledReturn,
) {
  return [...(record.return_status_history ?? [])]
    .filter(
      (history) =>
        history.new_status === "RESCHEDULED",
    )
    .sort(
      (first, second) =>
        new Date(
          second.changed_at,
        ).getTime() -
        new Date(
          first.changed_at,
        ).getTime(),
    )[0];
}

function formatDateTime(value: string) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "—";
  }

  return new Intl.DateTimeFormat(
    "en-GB",
    {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: "Asia/Colombo",
    },
  ).format(date);
}

function formatNumber(value: number) {
  return new Intl.NumberFormat(
    "en-US",
    {
      maximumFractionDigits: 2,
    },
  ).format(value);
}