"use client";

import {
  type FormEvent,
  type ReactNode,
  useMemo,
  useState,
} from "react";
import { useRouter } from "next/navigation";

import { createClient } from "@/lib/supabase/client";

export type ReturnDataRecord = {
  id: string;
  company:
    | "Fine Enterprises"
    | "Fine Machineries"
    | "Fine Marketing Limited";
  record_date: string;
  voucher_bill_number: string | null;
  alias: string | null;
  particulars: string | null;
  representative: string | null;
  item_code: string | null;
  item_details: string | null;
  material_centre: string | null;
  quantity: number | string;
  price: number | string;
  amount: number | string;
  narration: string | null;
  reason: string | null;
  bill_reference: string | null;
  created_at: string;
  updated_at: string;
};

type ReturnDataClientProps = {
  initialRecords: ReturnDataRecord[];
  canManage: boolean;
};

type ReturnDataFormState = {
  company: ReturnDataRecord["company"];
  record_date: string;
  voucher_bill_number: string;
  alias: string;
  particulars: string;
  representative: string;
  item_code: string;
  item_details: string;
  material_centre: string;
  quantity: string;
  price: string;
  amount: string;
  narration: string;
  reason: string;
  bill_reference: string;
};

const COMPANIES: ReturnDataRecord["company"][] = [
  "Fine Enterprises",
  "Fine Machineries",
  "Fine Marketing Limited",
];

const EMPTY_FORM: ReturnDataFormState = {
  company: "Fine Enterprises",
  record_date: getTodayString(),
  voucher_bill_number: "",
  alias: "",
  particulars: "",
  representative: "",
  item_code: "",
  item_details: "",
  material_centre: "",
  quantity: "0",
  price: "0",
  amount: "0",
  narration: "",
  reason: "",
  bill_reference: "",
};

export default function ReturnDataClient({
  initialRecords,
  canManage,
}: ReturnDataClientProps) {
  const router = useRouter();
  const supabase = createClient();

  const [records, setRecords] =
    useState<ReturnDataRecord[]>(initialRecords);

  const [selectedCompany, setSelectedCompany] =
    useState<ReturnDataRecord["company"]>(
      "Fine Enterprises",
    );

  const [searchText, setSearchText] =
    useState("");

  const [isFormOpen, setIsFormOpen] =
    useState(false);

  const [editingRecord, setEditingRecord] =
    useState<ReturnDataRecord | null>(null);

  const [form, setForm] =
    useState<ReturnDataFormState>(EMPTY_FORM);

  const [isSaving, setIsSaving] =
    useState(false);

  const [message, setMessage] =
    useState("");

  const [errorMessage, setErrorMessage] =
    useState("");

  const companyRecords = useMemo(
    () =>
      records.filter(
        (record) =>
          record.company === selectedCompany,
      ),
    [records, selectedCompany],
  );

  const filteredRecords = useMemo(() => {
    const query = searchText
      .trim()
      .toLowerCase();

    if (!query) {
      return companyRecords;
    }

    return companyRecords.filter((record) => {
      const searchableText = [
        record.record_date,
        record.voucher_bill_number,
        record.alias,
        record.particulars,
        record.representative,
        record.item_code,
        record.item_details,
        record.material_centre,
        record.quantity,
        record.price,
        record.amount,
        record.narration,
        record.reason,
        record.bill_reference,
      ]
        .filter(
          (value) =>
            value !== null &&
            value !== undefined,
        )
        .join(" ")
        .toLowerCase();

      return searchableText.includes(query);
    });
  }, [companyRecords, searchText]);

  const companyQuantity =
    companyRecords.reduce(
      (total, record) =>
        total + toNumber(record.quantity),
      0,
    );

  const companyAmount =
    companyRecords.reduce(
      (total, record) =>
        total + toNumber(record.amount),
      0,
    );

  function openAddForm() {
    setEditingRecord(null);
    setForm({
      ...EMPTY_FORM,
      company: selectedCompany,
      record_date: getTodayString(),
    });
    setMessage("");
    setErrorMessage("");
    setIsFormOpen(true);
  }

  function openEditForm(
    record: ReturnDataRecord,
  ) {
    setEditingRecord(record);

    setForm({
      company: record.company,
      record_date: record.record_date,
      voucher_bill_number:
        record.voucher_bill_number ?? "",
      alias: record.alias ?? "",
      particulars:
        record.particulars ?? "",
      representative:
        record.representative ?? "",
      item_code:
        record.item_code ?? "",
      item_details:
        record.item_details ?? "",
      material_centre:
        record.material_centre ?? "",
      quantity:
        String(record.quantity ?? 0),
      price:
        String(record.price ?? 0),
      amount:
        String(record.amount ?? 0),
      narration:
        record.narration ?? "",
      reason:
        record.reason ?? "",
      bill_reference:
        record.bill_reference ?? "",
    });

    setMessage("");
    setErrorMessage("");
    setIsFormOpen(true);
  }

  function closeForm() {
    if (isSaving) {
      return;
    }

    setIsFormOpen(false);
    setEditingRecord(null);
    setForm(EMPTY_FORM);
  }

  function updateField<
    Key extends keyof ReturnDataFormState,
  >(
    key: Key,
    value: ReturnDataFormState[Key],
  ) {
    setForm((current) => ({
      ...current,
      [key]: value,
    }));
  }

  function updatePriceOrQuantity(
    key: "quantity" | "price",
    value: string,
  ) {
    setForm((current) => {
      const next = {
        ...current,
        [key]: value,
      };

      const calculatedAmount =
        toNumber(next.quantity) *
        toNumber(next.price);

      return {
        ...next,
        amount:
          calculatedAmount.toFixed(2),
      };
    });
  }

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();

    setMessage("");
    setErrorMessage("");

    if (!form.record_date) {
      setErrorMessage(
        "Record date is required.",
      );
      return;
    }

    setIsSaving(true);

    const payload = {
      company: form.company,
      record_date: form.record_date,
      voucher_bill_number:
        cleanOptionalValue(
          form.voucher_bill_number,
        ),
      alias:
        cleanOptionalValue(form.alias),
      particulars:
        cleanOptionalValue(
          form.particulars,
        ),
      representative:
        cleanOptionalValue(
          form.representative,
        ),
      item_code:
        cleanOptionalValue(form.item_code),
      item_details:
        cleanOptionalValue(
          form.item_details,
        ),
      material_centre:
        cleanOptionalValue(
          form.material_centre,
        ),
      quantity:
        toNumber(form.quantity),
      price:
        toNumber(form.price),
      amount:
        toNumber(form.amount),
      narration:
        cleanOptionalValue(
          form.narration,
        ),
      reason:
        cleanOptionalValue(form.reason),
      bill_reference:
        cleanOptionalValue(
          form.bill_reference,
        ),
      updated_at:
        new Date().toISOString(),
    };

    if (editingRecord) {
      const {
        data,
        error,
      } = await supabase
        .from("return_data_records")
        .update(payload)
        .eq("id", editingRecord.id)
        .select(RETURN_DATA_SELECT)
        .single();

      if (error || !data) {
        setErrorMessage(
          error?.message ||
            "Return data could not be updated.",
        );
        setIsSaving(false);
        return;
      }

      setRecords((current) =>
        current.map((record) =>
          record.id === editingRecord.id
            ? (data as ReturnDataRecord)
            : record,
        ),
      );

      setSelectedCompany(
        data.company as ReturnDataRecord["company"],
      );

      setMessage(
        "Return data updated successfully.",
      );
    } else {
      const {
        data: userData,
      } = await supabase.auth.getUser();

      const {
        data,
        error,
      } = await supabase
        .from("return_data_records")
        .insert({
          ...payload,
          created_by:
            userData.user?.id ?? null,
        })
        .select(RETURN_DATA_SELECT)
        .single();

      if (error || !data) {
        setErrorMessage(
          error?.message ||
            "Return data could not be added.",
        );
        setIsSaving(false);
        return;
      }

      setRecords((current) => [
        data as ReturnDataRecord,
        ...current,
      ]);

      setSelectedCompany(
        data.company as ReturnDataRecord["company"],
      );

      setMessage(
        "Return data added successfully.",
      );
    }

    setIsSaving(false);
    setIsFormOpen(false);
    setEditingRecord(null);
    setForm(EMPTY_FORM);
    router.refresh();
  }

  async function handleDelete(
    record: ReturnDataRecord,
  ) {
    const confirmed = window.confirm(
      `Delete this return data record? This cannot be undone.`,
    );

    if (!confirmed) {
      return;
    }

    setMessage("");
    setErrorMessage("");

    const { error } = await supabase
      .from("return_data_records")
      .delete()
      .eq("id", record.id);

    if (error) {
      setErrorMessage(error.message);
      return;
    }

    setRecords((current) =>
      current.filter(
        (item) => item.id !== record.id,
      ),
    );

    setMessage(
      "Return data deleted successfully.",
    );

    router.refresh();
  }

  return (
    <div className="space-y-6">
      {message && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-5 py-4 text-sm font-semibold text-emerald-700">
          {message}
        </div>
      )}

      {errorMessage && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-5 py-4 text-sm font-semibold text-red-700">
          {errorMessage}
        </div>
      )}

      <section className="grid gap-4 sm:grid-cols-3">
        <SummaryCard
          label="Company Records"
          value={companyRecords.length}
        />

        <SummaryCard
          label="Total Quantity"
          value={formatNumber(companyQuantity)}
        />

        <SummaryCard
          label="Total Amount"
          value={formatCurrency(companyAmount)}
        />
      </section>

      <section className="rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-200 p-5">
          <div className="flex flex-wrap gap-2">
            {COMPANIES.map((company) => (
              <button
                key={company}
                type="button"
                onClick={() => {
                  setSelectedCompany(company);
                  setSearchText("");
                }}
                className={
                  selectedCompany === company
                    ? "rounded-lg bg-[#0b1330] px-4 py-2 text-sm font-bold text-white"
                    : "rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-bold text-slate-600 transition hover:bg-slate-50"
                }
              >
                {company}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-col gap-4 border-b border-slate-200 p-5 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="font-bold text-[#0b1330]">
              {selectedCompany}
            </h2>

            <p className="mt-1 text-xs text-slate-500">
              Return data records for this company.
            </p>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row">
            <input
              type="search"
              value={searchText}
              onChange={(event) =>
                setSearchText(
                  event.target.value,
                )
              }
              placeholder="Search return data..."
              className="h-11 min-w-[260px] rounded-lg border border-slate-300 bg-white px-3 text-sm text-[#0b1330] outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            />

            {canManage && (
              <button
                type="button"
                onClick={openAddForm}
                className="h-11 rounded-lg bg-[#c81a26] px-5 text-sm font-bold text-white shadow-sm transition hover:bg-[#a9141e]"
              >
                + Add Return Data
              </button>
            )}
          </div>
        </div>

        {filteredRecords.length === 0 ? (
          <div className="p-12 text-center">
            <div className="text-4xl">
              📋
            </div>

            <h3 className="mt-4 text-lg font-bold text-[#0b1330]">
              No return data found
            </h3>

            <p className="mt-1 text-sm text-slate-500">
              Add a record or change the search text.
            </p>
          </div>
        ) : (
          <>
            <div className="hidden overflow-x-auto xl:block">
              <table className="min-w-[1900px] border-collapse text-left">
                <thead className="bg-[#0b1330] text-xs uppercase tracking-wide text-white">
                  <tr>
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3">Voucher / Bill No.</th>
                    <th className="px-4 py-3">Alias</th>
                    <th className="px-4 py-3">Particulars</th>
                    <th className="px-4 py-3">Rep</th>
                    <th className="px-4 py-3">Code</th>
                    <th className="px-4 py-3">Item Details</th>
                    <th className="px-4 py-3">Material Centre</th>
                    <th className="px-4 py-3">Qty.</th>
                    <th className="px-4 py-3">Price</th>
                    <th className="px-4 py-3">Amount</th>
                    <th className="px-4 py-3">Narration</th>
                    <th className="px-4 py-3">Reason</th>
                    <th className="px-4 py-3">Bill Reference</th>
                    {canManage && (
                      <th className="px-4 py-3">Actions</th>
                    )}
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-100">
                  {filteredRecords.map(
                    (record) => (
                      <tr
                        key={record.id}
                        className="transition hover:bg-slate-50"
                      >
                        <TableCell value={formatDate(record.record_date)} />
                        <TableCell value={record.voucher_bill_number} />
                        <TableCell value={record.alias} />
                        <TableCell value={record.particulars} />
                        <TableCell value={record.representative} />
                        <TableCell value={record.item_code} />
                        <TableCell value={record.item_details} />
                        <TableCell value={record.material_centre} />
                        <TableCell value={formatNumber(toNumber(record.quantity))} />
                        <TableCell value={formatCurrency(toNumber(record.price))} />
                        <TableCell value={formatCurrency(toNumber(record.amount))} />
                        <TableCell value={record.narration} />
                        <TableCell value={record.reason} />
                        <TableCell value={record.bill_reference} />

                        {canManage && (
                          <td className="px-4 py-4">
                            <div className="flex gap-2">
                              <button
                                type="button"
                                onClick={() =>
                                  openEditForm(record)
                                }
                                className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-[#0b1330] transition hover:bg-slate-50"
                              >
                                Edit
                              </button>

                              <button
                                type="button"
                                onClick={() =>
                                  handleDelete(record)
                                }
                                className="rounded-md border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-bold text-red-700 transition hover:bg-red-100"
                              >
                                Delete
                              </button>
                            </div>
                          </td>
                        )}
                      </tr>
                    ),
                  )}
                </tbody>
              </table>
            </div>

            <div className="space-y-4 p-4 xl:hidden">
              {filteredRecords.map(
                (record) => (
                  <article
                    key={record.id}
                    className="rounded-xl border border-slate-200 p-4"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h3 className="font-bold text-[#0b1330]">
                          {record.item_details ||
                            record.particulars ||
                            "Return Data"}
                        </h3>

                        <p className="mt-1 text-xs text-slate-500">
                          {formatDate(record.record_date)}
                        </p>
                      </div>

                      <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-[#0b1330]">
                        {formatNumber(
                          toNumber(record.quantity),
                        )}{" "}
                        pcs
                      </span>
                    </div>

                    <div className="mt-4 grid gap-3 sm:grid-cols-2">
                      <MobileField
                        label="Voucher / Bill No."
                        value={record.voucher_bill_number || "—"}
                      />

                      <MobileField
                        label="Representative"
                        value={record.representative || "—"}
                      />

                      <MobileField
                        label="Item Code"
                        value={record.item_code || "—"}
                      />

                      <MobileField
                        label="Material Centre"
                        value={record.material_centre || "—"}
                      />

                      <MobileField
                        label="Amount"
                        value={formatCurrency(
                          toNumber(record.amount),
                        )}
                      />

                      <MobileField
                        label="Reason"
                        value={record.reason || "—"}
                      />
                    </div>

                    {canManage && (
                      <div className="mt-4 flex gap-2 border-t border-slate-100 pt-4">
                        <button
                          type="button"
                          onClick={() =>
                            openEditForm(record)
                          }
                          className="rounded-md border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-[#0b1330]"
                        >
                          Edit
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            handleDelete(record)
                          }
                          className="rounded-md border border-red-200 bg-red-50 px-4 py-2 text-xs font-bold text-red-700"
                        >
                          Delete
                        </button>
                      </div>
                    )}
                  </article>
                ),
              )}
            </div>
          </>
        )}
      </section>

      {isFormOpen && canManage && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="max-h-[94vh] w-full max-w-5xl overflow-y-auto rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-5">
              <div>
                <h2 className="text-xl font-bold text-[#0b1330]">
                  {editingRecord
                    ? "Edit Return Data"
                    : "Add Return Data"}
                </h2>

                <p className="mt-1 text-xs text-slate-500">
                  Date and company are required.
                </p>
              </div>

              <button
                type="button"
                onClick={closeForm}
                className="flex h-9 w-9 items-center justify-center rounded-full border border-slate-300 text-lg text-slate-500 transition hover:bg-slate-50"
                aria-label="Close form"
              >
                ×
              </button>
            </div>

            <form
              onSubmit={handleSubmit}
              className="p-6"
            >
              <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
                <FormField label="Company" required>
                  <select
                    value={form.company}
                    onChange={(event) =>
                      updateField(
                        "company",
                        event.target.value as ReturnDataFormState["company"],
                      )
                    }
                    className={inputClassName}
                  >
                    {COMPANIES.map((company) => (
                      <option
                        key={company}
                        value={company}
                      >
                        {company}
                      </option>
                    ))}
                  </select>
                </FormField>

                <FormField label="Date" required>
                  <input
                    type="date"
                    value={form.record_date}
                    onChange={(event) =>
                      updateField(
                        "record_date",
                        event.target.value,
                      )
                    }
                    className={inputClassName}
                    required
                  />
                </FormField>

                <FormField label="Voucher / Bill No.">
                  <input
                    type="text"
                    value={form.voucher_bill_number}
                    onChange={(event) =>
                      updateField(
                        "voucher_bill_number",
                        event.target.value,
                      )
                    }
                    className={inputClassName}
                  />
                </FormField>

                <FormField label="Alias">
                  <input
                    type="text"
                    value={form.alias}
                    onChange={(event) =>
                      updateField(
                        "alias",
                        event.target.value,
                      )
                    }
                    className={inputClassName}
                  />
                </FormField>

                <FormField label="Particulars">
                  <input
                    type="text"
                    value={form.particulars}
                    onChange={(event) =>
                      updateField(
                        "particulars",
                        event.target.value,
                      )
                    }
                    className={inputClassName}
                  />
                </FormField>

                <FormField label="Representative">
                  <input
                    type="text"
                    value={form.representative}
                    onChange={(event) =>
                      updateField(
                        "representative",
                        event.target.value,
                      )
                    }
                    className={inputClassName}
                  />
                </FormField>

                <FormField label="Item Code">
                  <input
                    type="text"
                    value={form.item_code}
                    onChange={(event) =>
                      updateField(
                        "item_code",
                        event.target.value,
                      )
                    }
                    className={inputClassName}
                  />
                </FormField>

                <FormField label="Item Details">
                  <input
                    type="text"
                    value={form.item_details}
                    onChange={(event) =>
                      updateField(
                        "item_details",
                        event.target.value,
                      )
                    }
                    className={inputClassName}
                  />
                </FormField>

                <FormField label="Material Centre">
                  <input
                    type="text"
                    value={form.material_centre}
                    onChange={(event) =>
                      updateField(
                        "material_centre",
                        event.target.value,
                      )
                    }
                    className={inputClassName}
                  />
                </FormField>

                <FormField label="Quantity">
                  <input
                    type="number"
                    step="0.01"
                    value={form.quantity}
                    onChange={(event) =>
                      updatePriceOrQuantity(
                        "quantity",
                        event.target.value,
                      )
                    }
                    className={inputClassName}
                  />
                </FormField>

                <FormField label="Price">
                  <input
                    type="number"
                    step="0.01"
                    value={form.price}
                    onChange={(event) =>
                      updatePriceOrQuantity(
                        "price",
                        event.target.value,
                      )
                    }
                    className={inputClassName}
                  />
                </FormField>

                <FormField label="Amount">
                  <input
                    type="number"
                    step="0.01"
                    value={form.amount}
                    onChange={(event) =>
                      updateField(
                        "amount",
                        event.target.value,
                      )
                    }
                    className={inputClassName}
                  />
                </FormField>

                <div className="md:col-span-2 xl:col-span-3">
                  <FormField label="Narration">
                    <textarea
                      value={form.narration}
                      onChange={(event) =>
                        updateField(
                          "narration",
                          event.target.value,
                        )
                      }
                      className={textareaClassName}
                      rows={3}
                    />
                  </FormField>
                </div>

                <div className="md:col-span-2">
                  <FormField label="Reason">
                    <textarea
                      value={form.reason}
                      onChange={(event) =>
                        updateField(
                          "reason",
                          event.target.value,
                        )
                      }
                      className={textareaClassName}
                      rows={3}
                    />
                  </FormField>
                </div>

                <FormField label="Bill Reference">
                  <input
                    type="text"
                    value={form.bill_reference}
                    onChange={(event) =>
                      updateField(
                        "bill_reference",
                        event.target.value,
                      )
                    }
                    className={inputClassName}
                  />
                </FormField>
              </div>

              {errorMessage && (
                <div className="mt-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">
                  {errorMessage}
                </div>
              )}

              <div className="mt-7 flex flex-wrap justify-end gap-3 border-t border-slate-200 pt-5">
                <button
                  type="button"
                  onClick={closeForm}
                  disabled={isSaving}
                  className="rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-bold text-[#0b1330] transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={isSaving}
                  className="rounded-lg bg-[#c81a26] px-5 py-2.5 text-sm font-bold text-white transition hover:bg-[#a9141e] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isSaving
                    ? "Saving..."
                    : editingRecord
                      ? "Update Return Data"
                      : "Save Return Data"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

function SummaryCard({
  label,
  value,
}: {
  label: string;
  value: number | string;
}) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
        {label}
      </p>

      <p className="mt-2 text-3xl font-bold text-[#0b1330]">
        {value}
      </p>
    </div>
  );
}

function TableCell({
  value,
}: {
  value: string | null | undefined;
}) {
  return (
    <td className="max-w-[240px] px-4 py-4 text-sm text-slate-700">
      <p className="line-clamp-2">
        {value || "—"}
      </p>
    </td>
  );
}

function MobileField({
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

      <p className="mt-1 text-sm text-slate-700">
        {value}
      </p>
    </div>
  );
}

function FormField({
  label,
  required = false,
  children,
}: {
  label: string;
  required?: boolean;
  children: ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-slate-500">
        {label}

        {required && (
          <span className="text-red-600">
            {" "}
            *
          </span>
        )}
      </span>

      {children}
    </label>
  );
}

function cleanOptionalValue(
  value: string,
) {
  const trimmed = value.trim();

  return trimmed || null;
}

function toNumber(
  value: string | number,
) {
  const parsed = Number(value);

  return Number.isFinite(parsed)
    ? parsed
    : 0;
}

function getTodayString() {
  return new Intl.DateTimeFormat(
    "en-CA",
    {
      timeZone: "Asia/Colombo",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    },
  ).format(new Date());
}

function formatDate(value: string) {
  const date = new Date(
    `${value}T00:00:00`,
  );

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return new Intl.DateTimeFormat(
    "en-GB",
    {
      day: "2-digit",
      month: "short",
      year: "numeric",
      timeZone: "Asia/Colombo",
    },
  ).format(date);
}

function formatNumber(value: number) {
  return new Intl.NumberFormat(
    "en-LK",
    {
      maximumFractionDigits: 2,
    },
  ).format(value);
}

function formatCurrency(value: number) {
  return new Intl.NumberFormat(
    "en-LK",
    {
      style: "currency",
      currency: "LKR",
      maximumFractionDigits: 2,
    },
  ).format(value);
}

const RETURN_DATA_SELECT = `
  id,
  company,
  record_date,
  voucher_bill_number,
  alias,
  particulars,
  representative,
  item_code,
  item_details,
  material_centre,
  quantity,
  price,
  amount,
  narration,
  reason,
  bill_reference,
  created_at,
  updated_at
`;

const inputClassName =
  "h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-[#0b1330] outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100";

const textareaClassName =
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-[#0b1330] outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100";
