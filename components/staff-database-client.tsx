"use client";

import { FormEvent, useMemo, useState } from "react";
import { useRouter } from "next/navigation";

import { createClient } from "@/lib/supabase/client";

export type StaffRecord = {
  id: string;
  full_name: string;
  employee_id: string | null;
  position_role: string | null;
  contact_number: string | null;
  email: string | null;
  department: string | null;
  status: "Active" | "Inactive";
  created_at: string;
  updated_at: string;
};

type Props = {
  initialRecords: StaffRecord[];
};

type FormState = {
  full_name: string;
  employee_id: string;
  position_role: string;
  contact_number: string;
  email: string;
  department: string;
  status: "Active" | "Inactive";
};

const emptyForm: FormState = {
  full_name: "",
  employee_id: "",
  position_role: "",
  contact_number: "",
  email: "",
  department: "",
  status: "Active",
};

const inputClass =
  "h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-[#0b1330] outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100";

export default function StaffDatabaseClient({
  initialRecords,
}: Props) {
  const router = useRouter();
  const supabase = createClient();

  const [records, setRecords] =
    useState<StaffRecord[]>(initialRecords);
  const [search, setSearch] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] =
    useState<StaffRecord | null>(null);
  const [form, setForm] =
    useState<FormState>(emptyForm);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [errorMessage, setErrorMessage] =
    useState("");

  const filteredRecords = useMemo(() => {
    const query = search.trim().toLowerCase();

    if (!query) return records;

    return records.filter((record) =>
      [
        record.full_name,
        record.employee_id,
        record.position_role,
        record.contact_number,
        record.email,
        record.department,
        record.status,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(query),
    );
  }, [records, search]);

  const activeCount = records.filter(
    (record) => record.status === "Active",
  ).length;

  function openAddForm() {
    setEditing(null);
    setForm(emptyForm);
    setErrorMessage("");
    setFormOpen(true);
  }

  function openEditForm(record: StaffRecord) {
    setEditing(record);
    setForm({
      full_name: record.full_name,
      employee_id: record.employee_id ?? "",
      position_role: record.position_role ?? "",
      contact_number: record.contact_number ?? "",
      email: record.email ?? "",
      department: record.department ?? "",
      status: record.status,
    });
    setErrorMessage("");
    setFormOpen(true);
  }

  function closeForm() {
    if (saving) return;
    setFormOpen(false);
    setEditing(null);
    setForm(emptyForm);
  }

  function changeField<Key extends keyof FormState>(
    key: Key,
    value: FormState[Key],
  ) {
    setForm((current) => ({
      ...current,
      [key]: value,
    }));
  }

  async function saveStaff(
    event: FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();
    setMessage("");
    setErrorMessage("");

    if (!form.full_name.trim()) {
      setErrorMessage("Full name is required.");
      return;
    }

    setSaving(true);

    const payload = {
      full_name: form.full_name.trim(),
      employee_id: optional(form.employee_id),
      position_role: optional(form.position_role),
      contact_number: optional(form.contact_number),
      email: optional(form.email),
      department: optional(form.department),
      status: form.status,
      updated_at: new Date().toISOString(),
    };

    if (editing) {
      const { data, error } = await supabase
        .from("staff_records")
        .update(payload)
        .eq("id", editing.id)
        .select("*")
        .single();

      if (error || !data) {
        setErrorMessage(
          error?.message || "Update failed.",
        );
        setSaving(false);
        return;
      }

      setRecords((current) =>
        current.map((record) =>
          record.id === editing.id
            ? (data as StaffRecord)
            : record,
        ),
      );
      setMessage("Staff record updated.");
    } else {
      const { data: userData } =
        await supabase.auth.getUser();

      const { data, error } = await supabase
        .from("staff_records")
        .insert({
          ...payload,
          created_by: userData.user?.id ?? null,
        })
        .select("*")
        .single();

      if (error || !data) {
        setErrorMessage(
          error?.message || "Save failed.",
        );
        setSaving(false);
        return;
      }

      setRecords((current) => [
        data as StaffRecord,
        ...current,
      ]);
      setMessage("Staff record added.");
    }

    setSaving(false);
    closeForm();
    router.refresh();
  }

  async function deleteStaff(record: StaffRecord) {
    const confirmed = window.confirm(
      `Delete ${record.full_name}?`,
    );

    if (!confirmed) return;

    setMessage("");
    setErrorMessage("");

    const { error } = await supabase
      .from("staff_records")
      .delete()
      .eq("id", record.id);

    if (error) {
      setErrorMessage(error.message);
      return;
    }

    setRecords((current) =>
      current.filter((item) => item.id !== record.id),
    );
    setMessage("Staff record deleted.");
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
        <Summary label="Total Staff" value={records.length} />
        <Summary label="Active" value={activeCount} />
        <Summary
          label="Inactive"
          value={records.length - activeCount}
        />
      </section>

      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col gap-4 border-b border-slate-200 p-5 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="font-bold text-[#0b1330]">
              Staff Records
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Manage staff details and status.
            </p>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row">
            <input
              type="search"
              value={search}
              onChange={(event) =>
                setSearch(event.target.value)
              }
              placeholder="Search staff..."
              className={inputClass}
            />

            <button
              type="button"
              onClick={openAddForm}
              className="h-11 rounded-lg bg-[#c81a26] px-5 text-sm font-bold text-white hover:bg-[#a9141e]"
            >
              + Add Staff
            </button>
          </div>
        </div>

        {filteredRecords.length === 0 ? (
          <div className="p-12 text-center">
            <p className="text-4xl">👥</p>
            <h3 className="mt-4 text-lg font-bold text-[#0b1330]">
              No staff records found
            </h3>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-[1100px] border-collapse text-left">
              <thead className="bg-[#0b1330] text-xs uppercase tracking-wide text-white">
                <tr>
                  <th className="px-4 py-3">Full Name</th>
                  <th className="px-4 py-3">Employee ID</th>
                  <th className="px-4 py-3">Position</th>
                  <th className="px-4 py-3">Contact</th>
                  <th className="px-4 py-3">Email</th>
                  <th className="px-4 py-3">Department</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Actions</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100">
                {filteredRecords.map((record) => (
                  <tr
                    key={record.id}
                    className="hover:bg-slate-50"
                  >
                    <td className="px-4 py-4 text-sm font-semibold text-[#0b1330]">
                      {record.full_name}
                    </td>
                    <td className="px-4 py-4 text-sm text-slate-700">
                      {record.employee_id || "—"}
                    </td>
                    <td className="px-4 py-4 text-sm text-slate-700">
                      {record.position_role || "—"}
                    </td>
                    <td className="px-4 py-4 text-sm text-slate-700">
                      {record.contact_number || "—"}
                    </td>
                    <td className="px-4 py-4 text-sm text-slate-700">
                      {record.email || "—"}
                    </td>
                    <td className="px-4 py-4 text-sm text-slate-700">
                      {record.department || "—"}
                    </td>
                    <td className="px-4 py-4">
                      <StatusBadge status={record.status} />
                    </td>
                    <td className="px-4 py-4">
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => openEditForm(record)}
                          className="rounded-md border border-slate-300 px-3 py-1.5 text-xs font-bold text-[#0b1330]"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteStaff(record)}
                          className="rounded-md border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-bold text-red-700"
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
        )}
      </section>

      {formOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-5">
              <h2 className="text-xl font-bold text-[#0b1330]">
                {editing ? "Edit Staff" : "Add Staff"}
              </h2>
              <button
                type="button"
                onClick={closeForm}
                className="text-2xl text-slate-500"
              >
                ×
              </button>
            </div>

            <form onSubmit={saveStaff} className="p-6">
              <div className="grid gap-5 md:grid-cols-2">
                <Field label="Full Name" required>
                  <input
                    value={form.full_name}
                    onChange={(event) =>
                      changeField(
                        "full_name",
                        event.target.value,
                      )
                    }
                    className={inputClass}
                    required
                  />
                </Field>

                <Field label="Employee ID">
                  <input
                    value={form.employee_id}
                    onChange={(event) =>
                      changeField(
                        "employee_id",
                        event.target.value,
                      )
                    }
                    className={inputClass}
                  />
                </Field>

                <Field label="Position / Role">
                  <input
                    value={form.position_role}
                    onChange={(event) =>
                      changeField(
                        "position_role",
                        event.target.value,
                      )
                    }
                    className={inputClass}
                  />
                </Field>

                <Field label="Contact Number">
                  <input
                    value={form.contact_number}
                    onChange={(event) =>
                      changeField(
                        "contact_number",
                        event.target.value,
                      )
                    }
                    className={inputClass}
                  />
                </Field>

                <Field label="Email">
                  <input
                    type="email"
                    value={form.email}
                    onChange={(event) =>
                      changeField(
                        "email",
                        event.target.value,
                      )
                    }
                    className={inputClass}
                  />
                </Field>

                <Field label="Department">
                  <input
                    value={form.department}
                    onChange={(event) =>
                      changeField(
                        "department",
                        event.target.value,
                      )
                    }
                    className={inputClass}
                  />
                </Field>

                <Field label="Status">
                  <select
                    value={form.status}
                    onChange={(event) =>
                      changeField(
                        "status",
                        event.target.value as FormState["status"],
                      )
                    }
                    className={inputClass}
                  >
                    <option value="Active">Active</option>
                    <option value="Inactive">Inactive</option>
                  </select>
                </Field>
              </div>

              {errorMessage && (
                <div className="mt-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">
                  {errorMessage}
                </div>
              )}

              <div className="mt-7 flex justify-end gap-3 border-t border-slate-200 pt-5">
                <button
                  type="button"
                  onClick={closeForm}
                  disabled={saving}
                  className="rounded-lg border border-slate-300 px-5 py-2.5 text-sm font-bold text-[#0b1330]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-[#c81a26] px-5 py-2.5 text-sm font-bold text-white disabled:opacity-60"
                >
                  {saving
                    ? "Saving..."
                    : editing
                      ? "Update Staff"
                      : "Save Staff"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

function Summary({
  label,
  value,
}: {
  label: string;
  value: number;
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

function StatusBadge({
  status,
}: {
  status: StaffRecord["status"];
}) {
  return (
    <span
      className={
        status === "Active"
          ? "rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-700"
          : "rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-600"
      }
    >
      {status}
    </span>
  );
}

function Field({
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
        {required ? " *" : ""}
      </span>
      {children}
    </label>
  );
}

function optional(value: string) {
  const cleaned = value.trim();
  return cleaned || null;
}
