"use client";

import Link from "next/link";
import { FormEvent, ReactNode, useState } from "react";
import ReturnFilePicker from "@/components/return-file-picker";
import { createClient } from "@/lib/supabase/client";
import { uploadAttachment } from "@/lib/upload-attachment";

type ReturnFormData = {
  customer_name: string;
  customer_code: string;
  invoice_number: string;
  invoice_date: string;
  receipt_number: string;
  sales_representative: string;
  branch: string;
  department: string;
  return_reason: string;
  requester_remarks: string;
};

type ReturnItemForm = {
  item_code: string;
  item_name: string;
  quantity: string;
  unit: string;
  serial_number: string;
  batch_number: string;
  item_condition: string;
  return_reason: string;
  remarks: string;
  photo_file: File | null;
};

type CreatedItem = {
  id: string;
};

const emptyForm: ReturnFormData = {
  customer_name: "",
  customer_code: "",
  invoice_number: "",
  invoice_date: "",
  receipt_number: "",
  sales_representative: "",
  branch: "",
  department: "",
  return_reason: "",
  requester_remarks: "",
};

function createEmptyItem(): ReturnItemForm {
  return {
    item_code: "",
    item_name: "",
    quantity: "1",
    unit: "PCS",
    serial_number: "",
    batch_number: "",
    item_condition: "",
    return_reason: "",
    remarks: "",
    photo_file: null,
  };
}

export default function NewReturnPage() {
  const [form, setForm] = useState<ReturnFormData>(emptyForm);
  const [items, setItems] = useState<ReturnItemForm[]>([
    createEmptyItem(),
  ]);

  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [voiceFile, setVoiceFile] = useState<File | null>(null);

  const [saving, setSaving] = useState(false);
  const [progressMessage, setProgressMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [createdReturnNumber, setCreatedReturnNumber] = useState("");
  const [uploadedAttachmentCount, setUploadedAttachmentCount] =
    useState(0);

  function updateField(field: keyof ReturnFormData, value: string) {
    setForm((previous) => ({
      ...previous,
      [field]: value,
    }));
  }

  function updateItem(
    index: number,
    field: keyof ReturnItemForm,
    value: string | File | null,
  ) {
    setItems((previousItems) =>
      previousItems.map((item, itemIndex) =>
        itemIndex === index
          ? {
              ...item,
              [field]: value,
            }
          : item,
      ),
    );
  }

  function addItem() {
    setItems((previousItems) => [
      ...previousItems,
      createEmptyItem(),
    ]);
  }

  function removeItem(index: number) {
    if (items.length === 1) {
      setErrorMessage(
        "At least one item must remain in the return request.",
      );
      return;
    }

    setErrorMessage("");
    setItems((previousItems) =>
      previousItems.filter((_, itemIndex) => itemIndex !== index),
    );
  }

  function validateItems() {
    for (let index = 0; index < items.length; index += 1) {
      const item = items[index];
      const quantity = Number(item.quantity);

      if (!item.item_name.trim()) {
        throw new Error(`Item ${index + 1}: Item Name is required.`);
      }

      if (!Number.isFinite(quantity) || quantity <= 0) {
        throw new Error(
          `Item ${index + 1}: Quantity must be greater than zero.`,
        );
      }
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setSaving(true);
    setProgressMessage("Checking form information...");
    setErrorMessage("");
    setCreatedReturnNumber("");
    setUploadedAttachmentCount(0);

    let createdReturnId: string | null = null;
    let returnNumber = "";
    let databaseComplete = false;

    try {
      validateItems();

      const supabase = createClient();

      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError || !user) {
        throw new Error(
          "Your login session is unavailable. Please log in again.",
        );
      }

      setProgressMessage("Creating the return request...");

      const { data: createdReturn, error: returnError } = await supabase
        .from("returns")
        .insert({
          requester_id: user.id,
          customer_name: form.customer_name.trim(),
          customer_code: form.customer_code.trim() || null,
          invoice_number: form.invoice_number.trim() || null,
          invoice_date: form.invoice_date || null,
          receipt_number: form.receipt_number.trim() || null,
          sales_representative:
            form.sales_representative.trim() || null,
          branch: form.branch.trim() || null,
          department: form.department.trim() || null,
          return_reason: form.return_reason.trim(),
          requester_remarks:
            form.requester_remarks.trim() || null,
          status: "DRAFT",
        })
        .select("id, return_number")
        .single();

      if (returnError || !createdReturn) {
        throw new Error(
          returnError?.message ||
            "The return request could not be created.",
        );
      }

      createdReturnId = createdReturn.id;
      returnNumber = createdReturn.return_number;

      const createdItems: CreatedItem[] = [];

      for (let index = 0; index < items.length; index += 1) {
        const item = items[index];

        setProgressMessage(
          `Saving item ${index + 1} of ${items.length}...`,
        );

        const { data: createdItem, error: itemError } = await supabase
          .from("return_items")
          .insert({
            return_id: createdReturn.id,
            item_code: item.item_code.trim() || null,
            item_name: item.item_name.trim(),
            quantity: Number(item.quantity),
            unit: item.unit.trim() || "PCS",
            serial_number: item.serial_number.trim() || null,
            batch_number: item.batch_number.trim() || null,
            item_condition: item.item_condition.trim() || null,
            return_reason: item.return_reason.trim() || null,
            remarks: item.remarks.trim() || null,
          })
          .select("id")
          .single();

        if (itemError || !createdItem) {
          throw new Error(
            itemError?.message ||
              `Item ${index + 1} could not be saved.`,
          );
        }

        createdItems.push(createdItem);
      }

      databaseComplete = true;

      let attachmentCount = 0;

      if (receiptFile) {
        setProgressMessage("Uploading the receipt photo...");

        await uploadAttachment({
          returnId: createdReturn.id,
          attachmentType: "RECEIPT_PHOTO",
          file: receiptFile,
        });

        attachmentCount += 1;
      }

      for (let index = 0; index < items.length; index += 1) {
        const photoFile = items[index].photo_file;

        if (!photoFile) {
          continue;
        }

        setProgressMessage(`Uploading photo for item ${index + 1}...`);

        await uploadAttachment({
          returnId: createdReturn.id,
          returnItemId: createdItems[index].id,
          attachmentType: "ITEM_PHOTO",
          file: photoFile,
        });

        attachmentCount += 1;
      }

      if (voiceFile) {
        setProgressMessage("Uploading the voice recording...");

        await uploadAttachment({
          returnId: createdReturn.id,
          attachmentType: "VOICE_RECORDING",
          file: voiceFile,
        });

        attachmentCount += 1;
      }

      setCreatedReturnNumber(returnNumber);
      setUploadedAttachmentCount(attachmentCount);
      setProgressMessage("");

      setForm(emptyForm);
      setItems([createEmptyItem()]);
      setReceiptFile(null);
      setVoiceFile(null);

      window.scrollTo({
        top: 0,
        behavior: "smooth",
      });
    } catch (error) {
      if (createdReturnId && !databaseComplete) {
        try {
          const supabase = createClient();

          await supabase
            .from("returns")
            .delete()
            .eq("id", createdReturnId);
        } catch {
          // Keep the original error message.
        }
      }

      if (databaseComplete && returnNumber) {
        setCreatedReturnNumber(returnNumber);

        setErrorMessage(
          `Return ${returnNumber} and its items were saved, but one or more attachments could not be uploaded. ${
            error instanceof Error
              ? error.message
              : "Attachment upload failed."
          }`,
        );
      } else {
        setErrorMessage(
          error instanceof Error
            ? error.message
            : "The return request could not be saved.",
        );
      }

      setProgressMessage("");

      window.scrollTo({
        top: 0,
        behavior: "smooth",
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="p-4 md:p-7">
      <div className="mx-auto max-w-6xl">
        <div className="mb-5 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-[#c81a26]">
              Return Request
            </p>

            <h1 className="mt-1 text-2xl font-bold text-[#0b1330]">
              Add Return Request
            </h1>

            <p className="mt-1 text-sm text-slate-500">
              Add the return information, items and supporting files.
            </p>
          </div>

          <Link
            href="/protected"
            className="w-fit rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            Back to Dashboard
          </Link>
        </div>

        {createdReturnNumber && !errorMessage && (
          <div className="mb-5 rounded-lg border border-emerald-200 bg-emerald-50 p-4">
            <p className="font-bold text-emerald-800">
              Return request, items and attachments created successfully.
            </p>

            <p className="mt-1 text-sm text-emerald-700">
              Return Number:{" "}
              <span className="font-bold">{createdReturnNumber}</span>
            </p>

            <p className="mt-1 text-xs text-emerald-700">
              Uploaded attachments: {uploadedAttachmentCount}
            </p>
          </div>
        )}

        {errorMessage && (
          <div className="mb-5 rounded-lg border border-red-200 bg-red-50 p-4 text-sm font-semibold text-red-700">
            {errorMessage}
          </div>
        )}

        {saving && progressMessage && (
          <div className="mb-5 rounded-lg border border-blue-200 bg-blue-50 p-4 text-sm font-semibold text-blue-700">
            {progressMessage}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-6">
          <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            <SectionHeader title="Basic Return Information" />

            <div className="grid gap-5 p-5 md:grid-cols-2">
              <FormField label="Customer Name" required>
                <input
                  required
                  disabled={saving}
                  value={form.customer_name}
                  onChange={(event) =>
                    updateField("customer_name", event.target.value)
                  }
                  className="form-input"
                  placeholder="Enter customer name"
                />
              </FormField>

              <FormField label="Customer Code">
                <input
                  disabled={saving}
                  value={form.customer_code}
                  onChange={(event) =>
                    updateField("customer_code", event.target.value)
                  }
                  className="form-input"
                  placeholder="Example: CUS001"
                />
              </FormField>

              <FormField label="Invoice Number">
                <input
                  disabled={saving}
                  value={form.invoice_number}
                  onChange={(event) =>
                    updateField("invoice_number", event.target.value)
                  }
                  className="form-input"
                  placeholder="Enter invoice number"
                />
              </FormField>

              <FormField label="Invoice Date">
                <input
                  type="date"
                  disabled={saving}
                  value={form.invoice_date}
                  onChange={(event) =>
                    updateField("invoice_date", event.target.value)
                  }
                  className="form-input"
                />
              </FormField>

              <FormField label="Receipt Number">
                <input
                  disabled={saving}
                  value={form.receipt_number}
                  onChange={(event) =>
                    updateField("receipt_number", event.target.value)
                  }
                  className="form-input"
                  placeholder="Enter receipt number"
                />
              </FormField>

              <FormField label="Sales Representative">
                <input
                  disabled={saving}
                  value={form.sales_representative}
                  onChange={(event) =>
                    updateField(
                      "sales_representative",
                      event.target.value,
                    )
                  }
                  className="form-input"
                  placeholder="Enter representative name"
                />
              </FormField>

              <FormField label="Branch">
                <input
                  disabled={saving}
                  value={form.branch}
                  onChange={(event) =>
                    updateField("branch", event.target.value)
                  }
                  className="form-input"
                  placeholder="Enter branch"
                />
              </FormField>

              <FormField label="Department">
                <input
                  disabled={saving}
                  value={form.department}
                  onChange={(event) =>
                    updateField("department", event.target.value)
                  }
                  className="form-input"
                  placeholder="Enter department"
                />
              </FormField>

              <div className="md:col-span-2">
                <FormField label="Overall Return Reason" required>
                  <textarea
                    required
                    rows={4}
                    disabled={saving}
                    value={form.return_reason}
                    onChange={(event) =>
                      updateField("return_reason", event.target.value)
                    }
                    className="form-input resize-y"
                    placeholder="Explain the overall reason for this return"
                  />
                </FormField>
              </div>

              <div className="md:col-span-2">
                <FormField label="Requester Remarks">
                  <textarea
                    rows={3}
                    disabled={saving}
                    value={form.requester_remarks}
                    onChange={(event) =>
                      updateField(
                        "requester_remarks",
                        event.target.value,
                      )
                    }
                    className="form-input resize-y"
                    placeholder="Add any additional remarks"
                  />
                </FormField>
              </div>
            </div>
          </section>

          <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            <div className="flex flex-col justify-between gap-3 border-b border-slate-200 bg-[#0b1330] px-5 py-4 sm:flex-row sm:items-center">
              <div>
                <h2 className="font-bold text-white">Return Items</h2>
                <p className="mt-1 text-xs text-slate-300">
                  Add every item included in this return request.
                </p>
              </div>

              <button
                type="button"
                disabled={saving}
                onClick={addItem}
                className="w-fit rounded-md bg-white px-4 py-2 text-xs font-bold text-[#0b1330] transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50"
              >
                + Add Another Item
              </button>
            </div>

            <div className="space-y-5 p-5">
              {items.map((item, index) => (
                <div
                  key={index}
                  className="overflow-hidden rounded-lg border border-slate-200"
                >
                  <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-4 py-3">
                    <h3 className="font-bold text-[#0b1330]">
                      Item {index + 1}
                    </h3>

                    <button
                      type="button"
                      disabled={saving || items.length === 1}
                      onClick={() => removeItem(index)}
                      className="rounded-md border border-red-200 bg-white px-3 py-1.5 text-xs font-bold text-red-600 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      Remove
                    </button>
                  </div>

                  <div className="grid gap-5 p-4 md:grid-cols-2 lg:grid-cols-3">
                    <FormField label="Item Code">
                      <input
                        disabled={saving}
                        value={item.item_code}
                        onChange={(event) =>
                          updateItem(
                            index,
                            "item_code",
                            event.target.value,
                          )
                        }
                        className="form-input"
                        placeholder="Example: FE3872"
                      />
                    </FormField>

                    <FormField label="Item Name" required>
                      <input
                        required
                        disabled={saving}
                        value={item.item_name}
                        onChange={(event) =>
                          updateItem(
                            index,
                            "item_name",
                            event.target.value,
                          )
                        }
                        className="form-input"
                        placeholder="Enter item name"
                      />
                    </FormField>

                    <FormField label="Quantity" required>
                      <input
                        required
                        type="number"
                        min="0.01"
                        step="0.01"
                        disabled={saving}
                        value={item.quantity}
                        onChange={(event) =>
                          updateItem(
                            index,
                            "quantity",
                            event.target.value,
                          )
                        }
                        className="form-input"
                      />
                    </FormField>

                    <FormField label="Unit">
                      <select
                        disabled={saving}
                        value={item.unit}
                        onChange={(event) =>
                          updateItem(index, "unit", event.target.value)
                        }
                        className="form-input"
                      >
                        <option value="PCS">PCS</option>
                        <option value="SET">SET</option>
                        <option value="BOX">BOX</option>
                        <option value="CARTON">CARTON</option>
                        <option value="KG">KG</option>
                        <option value="METER">METER</option>
                        <option value="LITER">LITER</option>
                      </select>
                    </FormField>

                    <FormField label="Serial Number">
                      <input
                        disabled={saving}
                        value={item.serial_number}
                        onChange={(event) =>
                          updateItem(
                            index,
                            "serial_number",
                            event.target.value,
                          )
                        }
                        className="form-input"
                        placeholder="Optional"
                      />
                    </FormField>

                    <FormField label="Batch Number">
                      <input
                        disabled={saving}
                        value={item.batch_number}
                        onChange={(event) =>
                          updateItem(
                            index,
                            "batch_number",
                            event.target.value,
                          )
                        }
                        className="form-input"
                        placeholder="Optional"
                      />
                    </FormField>

                    <FormField label="Item Condition">
                      <select
                        disabled={saving}
                        value={item.item_condition}
                        onChange={(event) =>
                          updateItem(
                            index,
                            "item_condition",
                            event.target.value,
                          )
                        }
                        className="form-input"
                      >
                        <option value="">Select condition</option>
                        <option value="NEW">New</option>
                        <option value="USED">Used</option>
                        <option value="DAMAGED">Damaged</option>
                        <option value="INCOMPLETE">Incomplete</option>
                        <option value="NOT_WORKING">Not Working</option>
                        <option value="WRONG_ITEM">Wrong Item</option>
                      </select>
                    </FormField>

                    <div className="md:col-span-2">
                      <FormField label="Item Return Reason">
                        <textarea
                          rows={3}
                          disabled={saving}
                          value={item.return_reason}
                          onChange={(event) =>
                            updateItem(
                              index,
                              "return_reason",
                              event.target.value,
                            )
                          }
                          className="form-input resize-y"
                          placeholder="Explain why this item is being returned"
                        />
                      </FormField>
                    </div>

                    <div className="md:col-span-2 lg:col-span-3">
                      <FormField label="Item Remarks">
                        <textarea
                          rows={2}
                          disabled={saving}
                          value={item.remarks}
                          onChange={(event) =>
                            updateItem(
                              index,
                              "remarks",
                              event.target.value,
                            )
                          }
                          className="form-input resize-y"
                          placeholder="Additional item remarks"
                        />
                      </FormField>
                    </div>

                    <div className="md:col-span-2 lg:col-span-3">
                      <ReturnFilePicker
                        label={`Item ${index + 1} Photo`}
                        description="JPEG, PNG or WebP. Maximum 10 MB."
                        accept="image/jpeg,image/png,image/webp"
                        file={item.photo_file}
                        disabled={saving}
                        onChange={(file) =>
                          updateItem(index, "photo_file", file)
                        }
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            <SectionHeader
              title="Supporting Files"
              subtitle="Files are stored securely under the generated RTN number."
            />

            <div className="grid gap-5 p-5 md:grid-cols-2">
              <ReturnFilePicker
                label="Receipt Photo or PDF"
                description="JPEG, PNG, WebP or PDF. Maximum 10 MB."
                accept="image/jpeg,image/png,image/webp,application/pdf"
                file={receiptFile}
                disabled={saving}
                onChange={setReceiptFile}
              />

              <ReturnFilePicker
                label="Voice Recording"
                description="WebM, MP3, MP4 audio or WAV. Maximum 25 MB."
                accept="audio/webm,audio/mpeg,audio/mp4,audio/wav,audio/x-wav"
                file={voiceFile}
                disabled={saving}
                onChange={setVoiceFile}
              />
            </div>
          </section>

          <div className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center">
            <div className="text-sm text-slate-500">
              <p>
                Total Items:{" "}
                <span className="font-bold text-[#0b1330]">
                  {items.length}
                </span>
              </p>

              <p className="mt-1 text-xs">
                Selected files:{" "}
                {Number(Boolean(receiptFile)) +
                  Number(Boolean(voiceFile)) +
                  items.filter((item) => item.photo_file).length}
              </p>
            </div>

            <button
              type="submit"
              disabled={saving}
              className="rounded-md bg-[#c81a26] px-7 py-3 text-sm font-bold text-white transition hover:bg-[#a9131d] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {saving
                ? progressMessage || "Saving..."
                : "Create Return Request"}
            </button>
          </div>
        </form>

        <style jsx>{`
          .form-input {
            width: 100%;
            border: 1px solid #cbd5e1;
            border-radius: 6px;
            background: white;
            padding: 10px 12px;
            font-size: 14px;
            color: #0f172a;
            outline: none;
          }

          .form-input:focus {
            border-color: #c81a26;
            box-shadow: 0 0 0 3px rgba(200, 26, 38, 0.12);
          }

          .form-input:disabled {
            background: #f1f5f9;
            cursor: not-allowed;
          }
        `}</style>
      </div>
    </main>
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
      <h2 className="font-bold text-white">{title}</h2>

      {subtitle && (
        <p className="mt-1 text-xs text-slate-300">{subtitle}</p>
      )}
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
      <span className="mb-2 block text-sm font-semibold text-slate-700">
        {label}

        {required && (
          <span className="ml-1 text-red-600">*</span>
        )}
      </span>

      {children}
    </label>
  );
}
