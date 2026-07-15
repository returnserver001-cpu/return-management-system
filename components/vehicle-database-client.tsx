"use client";

import {
  type FormEvent,
  type ReactNode,
  useMemo,
  useState,
} from "react";
import { useRouter } from "next/navigation";

import { createClient } from "@/lib/supabase/client";

export type VehicleRecord = {
  id: string;
  vehicle_number: string;
  vehicle_type:
    | "Van"
    | "Lorry"
    | "Bike"
    | "Car"
    | "Three-Wheeler";
  capacity: string | null;
  assigned_driver: string | null;
  status:
    | "Active"
    | "In Maintenance"
    | "Inactive";
  notes: string | null;
  created_at: string;
  updated_at: string;
};

type VehicleDatabaseClientProps = {
  initialRecords: VehicleRecord[];
};

type VehicleFormState = {
  vehicle_number: string;
  vehicle_type: VehicleRecord["vehicle_type"];
  capacity: string;
  assigned_driver: string;
  status: VehicleRecord["status"];
  notes: string;
};

const EMPTY_FORM: VehicleFormState = {
  vehicle_number: "",
  vehicle_type: "Van",
  capacity: "",
  assigned_driver: "",
  status: "Active",
  notes: "",
};

export default function VehicleDatabaseClient({
  initialRecords,
}: VehicleDatabaseClientProps) {
  const router = useRouter();
  const supabase = createClient();

  const [records, setRecords] =
    useState<VehicleRecord[]>(initialRecords);

  const [searchText, setSearchText] =
    useState("");

  const [isFormOpen, setIsFormOpen] =
    useState(false);

  const [editingRecord, setEditingRecord] =
    useState<VehicleRecord | null>(null);

  const [form, setForm] =
    useState<VehicleFormState>(EMPTY_FORM);

  const [isSaving, setIsSaving] =
    useState(false);

  const [message, setMessage] =
    useState("");

  const [errorMessage, setErrorMessage] =
    useState("");

  const filteredRecords = useMemo(() => {
    const query = searchText
      .trim()
      .toLowerCase();

    if (!query) {
      return records;
    }

    return records.filter((record) => {
      const searchableText = [
        record.vehicle_number,
        record.vehicle_type,
        record.capacity,
        record.assigned_driver,
        record.status,
        record.notes,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      return searchableText.includes(query);
    });
  }, [records, searchText]);

  const activeCount = records.filter(
    (record) => record.status === "Active",
  ).length;

  const maintenanceCount = records.filter(
    (record) =>
      record.status === "In Maintenance",
  ).length;

  const inactiveCount = records.filter(
    (record) => record.status === "Inactive",
  ).length;

  function openAddForm() {
    setEditingRecord(null);
    setForm(EMPTY_FORM);
    setMessage("");
    setErrorMessage("");
    setIsFormOpen(true);
  }

  function openEditForm(
    record: VehicleRecord,
  ) {
    setEditingRecord(record);

    setForm({
      vehicle_number:
        record.vehicle_number,
      vehicle_type:
        record.vehicle_type,
      capacity:
        record.capacity ?? "",
      assigned_driver:
        record.assigned_driver ?? "",
      status:
        record.status,
      notes:
        record.notes ?? "",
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
    Key extends keyof VehicleFormState,
  >(
    key: Key,
    value: VehicleFormState[Key],
  ) {
    setForm((current) => ({
      ...current,
      [key]: value,
    }));
  }

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();

    setMessage("");
    setErrorMessage("");

    const vehicleNumber =
      form.vehicle_number.trim();

    if (!vehicleNumber) {
      setErrorMessage(
        "Vehicle number is required.",
      );
      return;
    }

    setIsSaving(true);

    const payload = {
      vehicle_number: vehicleNumber,
      vehicle_type:
        form.vehicle_type,
      capacity:
        cleanOptionalValue(form.capacity),
      assigned_driver:
        cleanOptionalValue(
          form.assigned_driver,
        ),
      status:
        form.status,
      notes:
        cleanOptionalValue(form.notes),
      updated_at:
        new Date().toISOString(),
    };

    if (editingRecord) {
      const {
        data,
        error,
      } = await supabase
        .from("vehicle_records")
        .update(payload)
        .eq("id", editingRecord.id)
        .select(
          `
            id,
            vehicle_number,
            vehicle_type,
            capacity,
            assigned_driver,
            status,
            notes,
            created_at,
            updated_at
          `,
        )
        .single();

      if (error || !data) {
        setErrorMessage(
          error?.message ||
            "Vehicle record could not be updated.",
        );
        setIsSaving(false);
        return;
      }

      setRecords((current) =>
        current.map((record) =>
          record.id === editingRecord.id
            ? (data as VehicleRecord)
            : record,
        ),
      );

      setMessage(
        "Vehicle record updated successfully.",
      );
    } else {
      const {
        data: userData,
      } = await supabase.auth.getUser();

      const {
        data,
        error,
      } = await supabase
        .from("vehicle_records")
        .insert({
          ...payload,
          created_by:
            userData.user?.id ?? null,
        })
        .select(
          `
            id,
            vehicle_number,
            vehicle_type,
            capacity,
            assigned_driver,
            status,
            notes,
            created_at,
            updated_at
          `,
        )
        .single();

      if (error || !data) {
        setErrorMessage(
          error?.message ||
            "Vehicle record could not be added.",
        );
        setIsSaving(false);
        return;
      }

      setRecords((current) => [
        data as VehicleRecord,
        ...current,
      ]);

      setMessage(
        "Vehicle record added successfully.",
      );
    }

    setIsSaving(false);
    setIsFormOpen(false);
    setEditingRecord(null);
    setForm(EMPTY_FORM);
    router.refresh();
  }

  async function handleDelete(
    record: VehicleRecord,
  ) {
    const confirmed = window.confirm(
      `Delete ${record.vehicle_number}? This cannot be undone.`,
    );

    if (!confirmed) {
      return;
    }

    setMessage("");
    setErrorMessage("");

    const { error } = await supabase
      .from("vehicle_records")
      .delete()
      .eq("id", record.id);

    if (error) {
      setErrorMessage(error.message);
      return;
    }

    setRecords((current) =>
      current.filter(
        (item) =>
          item.id !== record.id,
      ),
    );

    setMessage(
      "Vehicle record deleted successfully.",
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

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryCard
          label="Total Vehicles"
          value={records.length}
        />

        <SummaryCard
          label="Active"
          value={activeCount}
        />

        <SummaryCard
          label="In Maintenance"
          value={maintenanceCount}
        />

        <SummaryCard
          label="Inactive"
          value={inactiveCount}
        />
      </section>

      <section className="rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col gap-4 border-b border-slate-200 p-5 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="font-bold text-[#0b1330]">
              Vehicle Records
            </h2>

            <p className="mt-1 text-xs text-slate-500">
              Manage vehicle, driver and maintenance details.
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
              placeholder="Search vehicles..."
              className="h-11 min-w-[260px] rounded-lg border border-slate-300 bg-white px-3 text-sm text-[#0b1330] outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            />

            <button
              type="button"
              onClick={openAddForm}
              className="h-11 rounded-lg bg-[#c81a26] px-5 text-sm font-bold text-white shadow-sm transition hover:bg-[#a9141e]"
            >
              + Add Vehicle
            </button>
          </div>
        </div>

        {filteredRecords.length === 0 ? (
          <div className="p-12 text-center">
            <div className="text-4xl">
              🚚
            </div>

            <h3 className="mt-4 text-lg font-bold text-[#0b1330]">
              No vehicle records found
            </h3>

            <p className="mt-1 text-sm text-slate-500">
              Add a vehicle or change the search text.
            </p>
          </div>
        ) : (
          <>
            <div className="hidden overflow-x-auto lg:block">
              <table className="min-w-[1050px] border-collapse text-left">
                <thead className="bg-[#0b1330] text-xs uppercase tracking-wide text-white">
                  <tr>
                    <th className="px-4 py-3">
                      Vehicle Number
                    </th>

                    <th className="px-4 py-3">
                      Vehicle Type
                    </th>

                    <th className="px-4 py-3">
                      Capacity
                    </th>

                    <th className="px-4 py-3">
                      Assigned Driver
                    </th>

                    <th className="px-4 py-3">
                      Status
                    </th>

                    <th className="px-4 py-3">
                      Notes
                    </th>

                    <th className="px-4 py-3">
                      Actions
                    </th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-100">
                  {filteredRecords.map(
                    (record) => (
                      <tr
                        key={record.id}
                        className="transition hover:bg-slate-50"
                      >
                        <td className="px-4 py-4 text-sm font-semibold text-[#0b1330]">
                          {record.vehicle_number}
                        </td>

                        <td className="px-4 py-4 text-sm text-slate-700">
                          {record.vehicle_type}
                        </td>

                        <td className="px-4 py-4 text-sm text-slate-700">
                          {record.capacity || "—"}
                        </td>

                        <td className="px-4 py-4 text-sm text-slate-700">
                          {record.assigned_driver ||
                            "—"}
                        </td>

                        <td className="px-4 py-4">
                          <StatusBadge
                            status={record.status}
                          />
                        </td>

                        <td className="max-w-[260px] px-4 py-4 text-sm text-slate-700">
                          <p className="line-clamp-2">
                            {record.notes || "—"}
                          </p>
                        </td>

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
                      </tr>
                    ),
                  )}
                </tbody>
              </table>
            </div>

            <div className="space-y-4 p-4 lg:hidden">
              {filteredRecords.map(
                (record) => (
                  <article
                    key={record.id}
                    className="rounded-xl border border-slate-200 p-4"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h3 className="font-bold text-[#0b1330]">
                          {record.vehicle_number}
                        </h3>

                        <p className="mt-1 text-xs text-slate-500">
                          {record.vehicle_type}
                        </p>
                      </div>

                      <StatusBadge
                        status={record.status}
                      />
                    </div>

                    <div className="mt-4 grid gap-3 sm:grid-cols-2">
                      <MobileField
                        label="Capacity"
                        value={
                          record.capacity || "—"
                        }
                      />

                      <MobileField
                        label="Assigned Driver"
                        value={
                          record.assigned_driver ||
                          "—"
                        }
                      />

                      <MobileField
                        label="Notes"
                        value={
                          record.notes || "—"
                        }
                      />
                    </div>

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
                  </article>
                ),
              )}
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
                  {editingRecord
                    ? "Edit Vehicle"
                    : "Add Vehicle"}
                </h2>

                <p className="mt-1 text-xs text-slate-500">
                  Vehicle number is required.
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
              <div className="grid gap-5 md:grid-cols-2">
                <FormField
                  label="Vehicle Number"
                  required
                >
                  <input
                    type="text"
                    value={form.vehicle_number}
                    onChange={(event) =>
                      updateField(
                        "vehicle_number",
                        event.target.value,
                      )
                    }
                    className={inputClassName}
                    required
                  />
                </FormField>

                <FormField label="Vehicle Type">
                  <select
                    value={form.vehicle_type}
                    onChange={(event) =>
                      updateField(
                        "vehicle_type",
                        event.target
                          .value as VehicleFormState["vehicle_type"],
                      )
                    }
                    className={inputClassName}
                  >
                    <option value="Van">
                      Van
                    </option>

                    <option value="Lorry">
                      Lorry
                    </option>

                    <option value="Bike">
                      Bike
                    </option>

                    <option value="Car">
                      Car
                    </option>

                    <option value="Three-Wheeler">
                      Three-Wheeler
                    </option>
                  </select>
                </FormField>

                <FormField label="Capacity">
                  <input
                    type="text"
                    value={form.capacity}
                    onChange={(event) =>
                      updateField(
                        "capacity",
                        event.target.value,
                      )
                    }
                    className={inputClassName}
                    placeholder="Example: 2,000 kg"
                  />
                </FormField>

                <FormField label="Assigned Driver">
                  <input
                    type="text"
                    value={form.assigned_driver}
                    onChange={(event) =>
                      updateField(
                        "assigned_driver",
                        event.target.value,
                      )
                    }
                    className={inputClassName}
                  />
                </FormField>

                <FormField label="Status">
                  <select
                    value={form.status}
                    onChange={(event) =>
                      updateField(
                        "status",
                        event.target
                          .value as VehicleFormState["status"],
                      )
                    }
                    className={inputClassName}
                  >
                    <option value="Active">
                      Active
                    </option>

                    <option value="In Maintenance">
                      In Maintenance
                    </option>

                    <option value="Inactive">
                      Inactive
                    </option>
                  </select>
                </FormField>

                <div className="md:col-span-2">
                  <FormField label="Notes">
                    <textarea
                      value={form.notes}
                      onChange={(event) =>
                        updateField(
                          "notes",
                          event.target.value,
                        )
                      }
                      className={textareaClassName}
                      rows={4}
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
                      ? "Update Vehicle"
                      : "Save Vehicle"}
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
  status: VehicleRecord["status"];
}) {
  const className =
    status === "Active"
      ? "bg-emerald-100 text-emerald-700"
      : status === "In Maintenance"
        ? "bg-amber-100 text-amber-700"
        : "bg-slate-100 text-slate-600";

  return (
    <span
      className={`inline-flex rounded-full px-3 py-1 text-xs font-bold ${className}`}
    >
      {status}
    </span>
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

const inputClassName =
  "h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-[#0b1330] outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100";

const textareaClassName =
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-[#0b1330] outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100";
