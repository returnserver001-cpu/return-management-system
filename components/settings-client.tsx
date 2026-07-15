"use client";

import {
  type FormEvent,
  useState,
} from "react";
import { useRouter } from "next/navigation";

import { createClient } from "@/lib/supabase/client";

export type PortalSettings = {
  id: number;
  brand_name: string;
  brand_subtitle: string;
  logo_url: string | null;
  accent_color: string;
  overdue_hours: number;
  actions: string[];
  branches: string[];
  delivery_routes: string[];
  required_fields: Record<string, boolean>;
  created_at: string;
  updated_at: string;
};

type SettingsClientProps = {
  initialSettings: PortalSettings;
};

type FormState = {
  brand_name: string;
  brand_subtitle: string;
  logo_url: string;
  accent_color: string;
  overdue_hours: string;
  actions: string;
  branches: string;
  delivery_routes: string;
  required_fields: Record<string, boolean>;
};

const REQUIRED_FIELD_LABELS: Record<
  string,
  string
> = {
  company: "Company",
  salesRep: "Sales Representative",
  customer: "Customer",
  qty: "Quantity",
  amount: "Amount",
  branch: "Branch",
  itemName: "Item Name",
  reason: "Reason",
  invoiceNo: "Invoice Number",
  itemCode: "Item Code",
};

export default function SettingsClient({
  initialSettings,
}: SettingsClientProps) {
  const router = useRouter();
  const supabase = createClient();

  const [form, setForm] =
    useState<FormState>({
      brand_name:
        initialSettings.brand_name,
      brand_subtitle:
        initialSettings.brand_subtitle,
      logo_url:
        initialSettings.logo_url ?? "",
      accent_color:
        initialSettings.accent_color,
      overdue_hours:
        String(
          initialSettings.overdue_hours,
        ),
      actions:
        initialSettings.actions.join("\n"),
      branches:
        initialSettings.branches.join("\n"),
      delivery_routes:
        initialSettings.delivery_routes.join(
          "\n",
        ),
      required_fields: {
        ...initialSettings.required_fields,
      },
    });

  const [isSaving, setIsSaving] =
    useState(false);

  const [message, setMessage] =
    useState("");

  const [errorMessage, setErrorMessage] =
    useState("");

  function updateField(
    key: keyof Omit<
      FormState,
      "required_fields"
    >,
    value: string,
  ) {
    setForm((current) => ({
      ...current,
      [key]: value,
    }));
  }

  function toggleRequiredField(
    key: string,
  ) {
    setForm((current) => ({
      ...current,
      required_fields: {
        ...current.required_fields,
        [key]:
          !current.required_fields[key],
      },
    }));
  }

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();

    setMessage("");
    setErrorMessage("");

    const brandName =
      form.brand_name.trim();

    const brandSubtitle =
      form.brand_subtitle.trim();

    const overdueHours = Number(
      form.overdue_hours,
    );

    if (!brandName) {
      setErrorMessage(
        "Brand name is required.",
      );
      return;
    }

    if (!brandSubtitle) {
      setErrorMessage(
        "Brand subtitle is required.",
      );
      return;
    }

    if (
      !Number.isInteger(overdueHours) ||
      overdueHours < 1
    ) {
      setErrorMessage(
        "Overdue hours must be a whole number greater than 0.",
      );
      return;
    }

    const actions =
      splitMultilineList(form.actions);

    const branches =
      splitMultilineList(form.branches);

    const deliveryRoutes =
      splitMultilineList(
        form.delivery_routes,
      );

    if (actions.length === 0) {
      setErrorMessage(
        "Add at least one action.",
      );
      return;
    }

    if (branches.length === 0) {
      setErrorMessage(
        "Add at least one branch.",
      );
      return;
    }

    if (deliveryRoutes.length === 0) {
      setErrorMessage(
        "Add at least one delivery route.",
      );
      return;
    }

    setIsSaving(true);

    const {
      data: userData,
    } = await supabase.auth.getUser();

    const {
      data,
      error,
    } = await supabase
      .from("portal_settings")
      .update({
        brand_name: brandName,
        brand_subtitle: brandSubtitle,
        logo_url:
          cleanOptionalValue(
            form.logo_url,
          ),
        accent_color:
          normalizeHexColor(
            form.accent_color,
          ),
        overdue_hours:
          overdueHours,
        actions,
        branches,
        delivery_routes:
          deliveryRoutes,
        required_fields:
          form.required_fields,
        updated_by:
          userData.user?.id ?? null,
        updated_at:
          new Date().toISOString(),
      })
      .eq("id", 1)
      .select(
        `
          id,
          brand_name,
          brand_subtitle,
          logo_url,
          accent_color,
          overdue_hours,
          actions,
          branches,
          delivery_routes,
          required_fields,
          created_at,
          updated_at
        `,
      )
      .single();

    if (error || !data) {
      setErrorMessage(
        error?.message ||
          "Settings could not be saved.",
      );
      setIsSaving(false);
      return;
    }

    const saved =
      data as PortalSettings;

    setForm({
      brand_name:
        saved.brand_name,
      brand_subtitle:
        saved.brand_subtitle,
      logo_url:
        saved.logo_url ?? "",
      accent_color:
        saved.accent_color,
      overdue_hours:
        String(saved.overdue_hours),
      actions:
        saved.actions.join("\n"),
      branches:
        saved.branches.join("\n"),
      delivery_routes:
        saved.delivery_routes.join(
          "\n",
        ),
      required_fields: {
        ...saved.required_fields,
      },
    });

    setMessage(
      "Portal settings saved successfully.",
    );

    setIsSaving(false);
    router.refresh();
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-6"
    >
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

      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="bg-[#0b1330] px-5 py-4 text-white">
          <h2 className="font-bold">
            General & Branding
          </h2>

          <p className="mt-1 text-xs text-white/70">
            Controls the portal name, subtitle and accent colour.
          </p>
        </div>

        <div className="grid gap-5 p-5 md:grid-cols-2">
          <Field
            label="Brand Name"
            required
          >
            <input
              type="text"
              value={form.brand_name}
              onChange={(event) =>
                updateField(
                  "brand_name",
                  event.target.value,
                )
              }
              className={inputClassName}
              required
            />
          </Field>

          <Field
            label="Brand Subtitle"
            required
          >
            <input
              type="text"
              value={form.brand_subtitle}
              onChange={(event) =>
                updateField(
                  "brand_subtitle",
                  event.target.value,
                )
              }
              className={inputClassName}
              required
            />
          </Field>

          <Field label="Logo URL">
            <input
              type="url"
              value={form.logo_url}
              onChange={(event) =>
                updateField(
                  "logo_url",
                  event.target.value,
                )
              }
              className={inputClassName}
              placeholder="https://..."
            />
          </Field>

          <Field label="Accent Colour">
            <div className="flex gap-3">
              <input
                type="color"
                value={normalizeHexColor(
                  form.accent_color,
                )}
                onChange={(event) =>
                  updateField(
                    "accent_color",
                    event.target.value,
                  )
                }
                className="h-11 w-16 cursor-pointer rounded-lg border border-slate-300 bg-white p-1"
              />

              <input
                type="text"
                value={form.accent_color}
                onChange={(event) =>
                  updateField(
                    "accent_color",
                    event.target.value,
                  )
                }
                className={inputClassName}
                placeholder="#c81e2c"
              />
            </div>
          </Field>
        </div>
      </section>

      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="bg-[#0b1330] px-5 py-4 text-white">
          <h2 className="font-bold">
            Workflow Settings
          </h2>

          <p className="mt-1 text-xs text-white/70">
            Configure overdue timing and available workflow options.
          </p>
        </div>

        <div className="grid gap-5 p-5 lg:grid-cols-2">
          <Field
            label="Overdue Hours"
            required
          >
            <input
              type="number"
              min="1"
              step="1"
              value={form.overdue_hours}
              onChange={(event) =>
                updateField(
                  "overdue_hours",
                  event.target.value,
                )
              }
              className={inputClassName}
              required
            />
          </Field>

          <div />

          <Field label="Actions">
            <textarea
              value={form.actions}
              onChange={(event) =>
                updateField(
                  "actions",
                  event.target.value,
                )
              }
              className={textareaClassName}
              rows={8}
            />

            <p className="mt-1 text-xs text-slate-400">
              Enter one action per line.
            </p>
          </Field>

          <Field label="Branches">
            <textarea
              value={form.branches}
              onChange={(event) =>
                updateField(
                  "branches",
                  event.target.value,
                )
              }
              className={textareaClassName}
              rows={8}
            />

            <p className="mt-1 text-xs text-slate-400">
              Enter one branch per line.
            </p>
          </Field>

          <div className="lg:col-span-2">
            <Field label="Delivery Routes">
              <textarea
                value={
                  form.delivery_routes
                }
                onChange={(event) =>
                  updateField(
                    "delivery_routes",
                    event.target.value,
                  )
                }
                className={textareaClassName}
                rows={6}
              />

              <p className="mt-1 text-xs text-slate-400">
                Enter one delivery route per line.
              </p>
            </Field>
          </div>
        </div>
      </section>

      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="bg-[#0b1330] px-5 py-4 text-white">
          <h2 className="font-bold">
            Required Return Fields
          </h2>

          <p className="mt-1 text-xs text-white/70">
            Choose which fields must be completed on return requests.
          </p>
        </div>

        <div className="grid gap-3 p-5 sm:grid-cols-2 lg:grid-cols-3">
          {Object.entries(
            REQUIRED_FIELD_LABELS,
          ).map(([key, label]) => {
            const isChecked =
              Boolean(
                form.required_fields[key],
              );

            return (
              <label
                key={key}
                className="flex cursor-pointer items-center justify-between rounded-lg border border-slate-200 px-4 py-3 transition hover:bg-slate-50"
              >
                <span className="text-sm font-semibold text-slate-700">
                  {label}
                </span>

                <input
                  type="checkbox"
                  checked={isChecked}
                  onChange={() =>
                    toggleRequiredField(key)
                  }
                  className="h-5 w-5 accent-[#c81a26]"
                />
              </label>
            );
          })}
        </div>
      </section>

      <div className="sticky bottom-4 flex justify-end">
        <button
          type="submit"
          disabled={isSaving}
          className="rounded-lg bg-[#c81a26] px-6 py-3 text-sm font-bold text-white shadow-lg transition hover:bg-[#a9141e] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isSaving
            ? "Saving Settings..."
            : "Save Settings"}
        </button>
      </div>
    </form>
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

function splitMultilineList(
  value: string,
) {
  return [
    ...new Set(
      value
        .split(/\r?\n/)
        .map((item) => item.trim())
        .filter(Boolean),
    ),
  ];
}

function cleanOptionalValue(
  value: string,
) {
  const trimmed = value.trim();

  return trimmed || null;
}

function normalizeHexColor(
  value: string,
) {
  const trimmed = value.trim();

  if (
    /^#[0-9a-fA-F]{6}$/.test(
      trimmed,
    )
  ) {
    return trimmed;
  }

  return "#c81e2c";
}

const inputClassName =
  "h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-[#0b1330] outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100";

const textareaClassName =
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-[#0b1330] outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100";
