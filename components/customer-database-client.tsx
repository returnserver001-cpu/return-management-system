"use client";

import { FormEvent, useMemo, useState } from "react";
import { useRouter } from "next/navigation";

import { createClient } from "@/lib/supabase/client";

export type CustomerRecord = {
  id: string;
  customer_name: string;
  contact_number: string | null;
  email: string | null;
  address: string | null;
  company_branch: string | null;
  customer_type: "Retail" | "Wholesale" | "Corporate";
  notes: string | null;
  created_at: string;
  updated_at: string;
};

type CustomerDatabaseClientProps = {
  initialRecords: CustomerRecord[];
};

type CustomerFormState = {
  customer_name: string;
  contact_number: string;
  email: string;
  address: string;
  company_branch: string;
  customer_type: CustomerRecord["customer_type"];
  notes: string;
};

const EMPTY_FORM: CustomerFormState = {
  customer_name: "",
  contact_number: "",
  email: "",
  address: "",
  company_branch: "",
  customer_type: "Retail",
  notes: "",
};

export default function CustomerDatabaseClient({
  initialRecords,
}: CustomerDatabaseClientProps) {
  const router = useRouter();
  const supabase = createClient();

  const [records, setRecords] = useState<CustomerRecord[]>(initialRecords);
  const [searchText, setSearchText] = useState("");
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState<CustomerRecord | null>(null);
  const [form, setForm] = useState<CustomerFormState>(EMPTY_FORM);
  const [isSaving, setIsSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");

  const filteredRecords = useMemo(() => {
    const query = searchText.trim().toLowerCase();

    if (!query) {
      return records;
    }

    return records.filter((record) => {
      const searchableText = [
        record.customer_name,
        record.contact_number,
        record.email,
        record.address,
        record.company_branch,
        record.customer_type,
        record.notes,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      return searchableText.includes(query);
    });
  }, [records, searchText]);

  const retailCount = records.filter(
    (record) => record.customer_type === "Retail",
  ).length;

  const wholesaleCount = records.filter(
    (record) => record.customer_type === "Wholesale",
  ).length;

  const corporateCount = records.filter(
    (record) => record.customer_type === "Corporate",
  ).length;

  function openAddForm() {
    setEditingRecord(null);
    setForm(EMPTY_FORM);
    setMessage("");
    setErrorMessage("");
    setIsFormOpen(true);
  }

  function openEditForm(record: CustomerRecord) {
    setEditingRecord(record);
    setForm({
      customer_name: record.customer_name,
      contact_number: record.contact_number ?? "",
      email: record.email ?? "",
      address: record.address ?? "",
      company_branch: record.company_branch ?? "",
      customer_type: record.customer_type,
      notes: record.notes ?? "",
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

  function updateField<Key extends keyof CustomerFormState>(
    key: Key,
    value: CustomerFormState[Key],
  ) {
    setForm((current) => ({
      ...current,
      [key]: value,
    }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    setErrorMessage("");

    const customerName = form.customer_name.trim();

    if (!customerName) {
      setErrorMessage("Customer name is required.");
      return;
    }

    setIsSaving(true);

    const payload = {
      customer_name: customerName,
      contact_number: cleanOptionalValue(form.contact_number),
      email: cleanOptionalValue(form.email),
      address: cleanOptionalValue(form.address),
      company_branch: cleanOptionalValue(form.company_branch),
      customer_type: form.customer_type,
      notes: cleanOptionalValue(form.notes),
      updated_at: new Date().toISOString(),
    };

    if (editingRecord) {
      const { data, error } = await supabase
        .from("customer_records")
        .update(payload)
        .eq("id", editingRecord.id)
        .select(
          `
            id,
            customer_name,
            contact_number,
            email,
            address,
            company_branch,
            customer_type,
            notes,
            created_at,
            updated_at
          `,
        )
        .single();

      if (error || !data) {
        setErrorMessage(error?.message || "Customer record could not be updated.");
        setIsSaving(false);
        return;
      }

      setRecords((current) =>
        current.map((record) =>
          record.id === editingRecord.id ? (data as CustomerRecord) : record,
        ),
      );

      setMessage("Customer record updated successfully.");
    } else {
      const { data: userData } = await supabase.auth.getUser();

      const { data, error } = await supabase
        .from("customer_records")
        .insert({
          ...payload,
          created_by: userData.user?.id ?? null,
        })
        .select(
          `
            id,
            customer_name,
            contact_number,
            email,
            address,
            company_branch,
            customer_type,
            notes,
            created_at,
            updated_at
          `,
        )
        .single();

      if (error || !data) {
        setErrorMessage(error?.message || "Customer record could not be added.");
        setIsSaving(false);
        return;
      }

      setRecords((current) => [data as CustomerRecord, ...current]);
      setMessage("Customer record added successfully.");
    }

    setIsSaving(false);
    setIsFormOpen(false);
    setEditingRecord(null);
    setForm(EMPTY_FORM);
    router.refresh();
  }

  async function handleDelete(record: CustomerRecord) {
    const confirmed = window.confirm(
      `Delete ${record.customer_name}? This cannot be undone.`,
    );

    if (!confirmed) {
      return;
    }

    setMessage("");
    setErrorMessage("");

    const { error } = await supabase
      .from("customer_records")
      .delete()
      .eq("id", record.id);

    if (error) {
      setErrorMessage(error.message);
      return;
    }

    setRecords((current) => current.filter((item) => item.id !== record.id));
    setMessage("Customer record deleted successfully.");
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

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryCard label="Total Customers" value={records.length} />
        <SummaryCard label="Retail" value={retailCount} />
        <SummaryCard label="Wholesale" value={wholesaleCount} />
        <SummaryCard label="Corporate" value={corporateCount} />
      </section>

      <section className="rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col gap-4 border-b border-slate-200 p-5 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="font-bold text-[#0b1330]">Customer Records</h2>
            <p className="mt-1 text-xs text-slate-500">
              Manage customer contact, company and type details.
            </p>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row">
            <input
              type="search"
              value={searchText}
              onChange={(event) => setSearchText(event.target.value)}
              placeholder="Search customers..."
              className="h-11 min-w-[260px] rounded-lg border border-slate-300 bg-white px-3 text-sm text-[#0b1330] outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            />

            <button
              type="button"
              onClick={openAddForm}
              className="h-11 rounded-lg bg-[#c81a26] px-5 text-sm font-bold text-white shadow-sm transition hover:bg-[#a9141e]"
            >
              + Add Customer
            </button>
          </div>
        </div>

        {filteredRecords.length === 0 ? (
          <div className="p-12 text-center">
            <div className="text-4xl">👤</div>
            <h3 className="mt-4 text-lg font-bold text-[#0b1330]">
              No customer records found
            </h3>
            <p className="mt-1 text-sm text-slate-500">
              Add a customer or change the search text.
            </p>
          </div>
        ) : (
          <>
            <div className="hidden overflow-x-auto lg:block">
              <table className="min-w-[1150px] border-collapse text-left">
                <thead className="bg-[#0b1330] text-xs uppercase tracking-wide text-white">
                  <tr>
                    <th className="px-4 py-3">Customer Name</th>
                    <th className="px-4 py-3">Contact</th>
                    <th className="px-4 py-3">Email</th>
                    <th className="px-4 py-3">Address</th>
                    <th className="px-4 py-3">Company / Branch</th>
                    <th className="px-4 py-3">Customer Type</th>
                    <th className="px-4 py-3">Notes</th>
                    <th className="px-4 py-3">Actions</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-100">
                  {filteredRecords.map((record) => (
                    <tr
                      key={record.id}
                      className="transition hover:bg-slate-50"
                    >
                      <td className="px-4 py-4 text-sm font-semibold text-[#0b1330]">
                        {record.customer_name}
                      </td>
                      <td className="px-4 py-4 text-sm text-slate-700">
                        {record.contact_number || "—"}
                      </td>
                      <td className="px-4 py-4 text-sm text-slate-700">
                        {record.email || "—"}
                      </td>
                      <td className="max-w-[220px] px-4 py-4 text-sm text-slate-700">
                        <p className="line-clamp-2">{record.address || "—"}</p>
                      </td>
                      <td className="px-4 py-4 text-sm text-slate-700">
                        {record.company_branch || "—"}
                      </td>
                      <td className="px-4 py-4">
                        <CustomerTypeBadge customerType={record.customer_type} />
                      </td>
                      <td className="max-w-[220px] px-4 py-4 text-sm text-slate-700">
                        <p className="line-clamp-2">{record.notes || "—"}</p>
                      </td>
                      <td className="px-4 py-4">
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => openEditForm(record)}
                            className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-[#0b1330] transition hover:bg-slate-50"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(record)}
                            className="rounded-md border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-bold text-red-700 transition hover:bg-red-100"
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="space-y-4 p-4 lg:hidden">
              {filteredRecords.map((record) => (
                <article
                  key={record.id}
                  className="rounded-xl border border-slate-200 p-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="font-bold text-[#0b1330]">
                        {record.customer_name}
                      </h3>
                      <p className="mt-1 text-xs text-slate-500">
                        {record.company_branch || "No company / branch"}
                      </p>
                    </div>
                    <CustomerTypeBadge customerType={record.customer_type} />
                  </div>

                  <div className="mt-4 grid gap-3 sm:grid-cols-2">
                    <MobileField
                      label="Contact"
                      value={record.contact_number || "—"}
                    />
                    <MobileField label="Email" value={record.email || "—"} />
                    <MobileField label="Address" value={record.address || "—"} />
                    <MobileField label="Notes" value={record.notes || "—"} />
                  </div>

                  <div className="mt-4 flex gap-2 border-t border-slate-100 pt-4">
                    <button
                      type="button"
                      onClick={() => openEditForm(record)}
                      className="rounded-md border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-[#0b1330]"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(record)}
                      className="rounded-md border border-red-200 bg-red-50 px-4 py-2 text-xs font-bold text-red-700"
                    >
                      Delete
                    </button>
                  </div>
                </article>
              ))}
            </div>
          </>
        )}
      </section>

      {isFormOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-5">
              <div>
                <h2 className="text-xl font-bold text-[#0b1330]">
                  {editingRecord ? "Edit Customer" : "Add Customer"}
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  Customer name is required.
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

            <form onSubmit={handleSubmit} className="p-6">
              <div className="grid gap-5 md:grid-cols-2">
                <FormField label="Customer Name" required>
                  <input
                    type="text"
                    value={form.customer_name}
                    onChange={(event) =>
                      updateField("customer_name", event.target.value)
                    }
                    className={inputClassName}
                    required
                  />
                </FormField>

                <FormField label="Contact Number">
                  <input
                    type="tel"
                    value={form.contact_number}
                    onChange={(event) =>
                      updateField("contact_number", event.target.value)
                    }
                    className={inputClassName}
                  />
                </FormField>

                <FormField label="Email">
                  <input
                    type="email"
                    value={form.email}
                    onChange={(event) => updateField("email", event.target.value)}
                    className={inputClassName}
                  />
                </FormField>

                <FormField label="Company / Branch">
                  <input
                    type="text"
                    value={form.company_branch}
                    onChange={(event) =>
                      updateField("company_branch", event.target.value)
                    }
                    className={inputClassName}
                  />
                </FormField>

                <FormField label="Customer Type">
                  <select
                    value={form.customer_type}
                    onChange={(event) =>
                      updateField(
                        "customer_type",
                        event.target.value as CustomerFormState["customer_type"],
                      )
                    }
                    className={inputClassName}
                  >
                    <option value="Retail">Retail</option>
                    <option value="Wholesale">Wholesale</option>
                    <option value="Corporate">Corporate</option>
                  </select>
                </FormField>

                <FormField label="Address">
                  <textarea
                    value={form.address}
                    onChange={(event) => updateField("address", event.target.value)}
                    className={textareaClassName}
                    rows={3}
                  />
                </FormField>

                <div className="md:col-span-2">
                  <FormField label="Notes">
                    <textarea
                      value={form.notes}
                      onChange={(event) => updateField("notes", event.target.value)}
                      className={textareaClassName}
                      rows={3}
                    />
                  </FormField>
                </div>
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
                      ? "Update Customer"
                      : "Save Customer"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

function SummaryCard({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
        {label}
      </p>
      <p className="mt-2 text-3xl font-bold text-[#0b1330]">{value}</p>
    </div>
  );
}

function CustomerTypeBadge({
  customerType,
}: {
  customerType: CustomerRecord["customer_type"];
}) {
  const className =
    customerType === "Corporate"
      ? "bg-purple-100 text-purple-700"
      : customerType === "Wholesale"
        ? "bg-blue-100 text-blue-700"
        : "bg-emerald-100 text-emerald-700";

  return (
    <span
      className={`inline-flex rounded-full px-3 py-1 text-xs font-bold ${className}`}
    >
      {customerType}
    </span>
  );
}

function MobileField({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-[11px] font-bold uppercase tracking-wide text-slate-400">
        {label}
      </p>
      <p className="mt-1 text-sm text-slate-700">{value}</p>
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
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-slate-500">
        {label}
        {required && <span className="text-red-600"> *</span>}
      </span>
      {children}
    </label>
  );
}

function cleanOptionalValue(value: string) {
  const trimmed = value.trim();
  return trimmed || null;
}

const inputClassName =
  "h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-[#0b1330] outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100";

const textareaClassName =
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-[#0b1330] outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100";
