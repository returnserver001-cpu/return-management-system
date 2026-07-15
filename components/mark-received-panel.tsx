"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

type MarkReceivedPanelProps = {
  returnId: string;
  returnNumber: string;
  currentStatus: string;
  currentUserRole: string;
};

export default function MarkReceivedPanel({
  returnId,
  returnNumber,
  currentStatus,
  currentUserRole,
}: MarkReceivedPanelProps) {
  const router = useRouter();

  const [remarks, setRemarks] = useState("");
  const [receiving, setReceiving] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const allowedRoles = ["ADMIN", "RETURN_OFFICER"];

  const canReceive =
    currentStatus === "COLLECTED" &&
    allowedRoles.includes(currentUserRole);

  if (!canReceive) {
    return null;
  }

  async function markAsReceived() {
    const confirmed = window.confirm(
      `Mark ${returnNumber} as received?`,
    );

    if (!confirmed) {
      return;
    }

    setReceiving(true);
    setErrorMessage("");

    try {
      const response = await fetch(
        `/api/returns/${returnId}/receive`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            remarks: remarks.trim(),
          }),
        },
      );

      const responseText = await response.text();

      let data: {
        success?: boolean;
        message?: string;
      } = {};

      try {
        data = JSON.parse(responseText);
      } catch {
        throw new Error(
          `Server returned an invalid response. Status: ${response.status}`,
        );
      }

      if (!response.ok || !data.success) {
        throw new Error(
          data.message ||
            "The receiving confirmation could not be saved.",
        );
      }

      router.refresh();
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "The receiving confirmation could not be saved.",
      );
    } finally {
      setReceiving(false);
    }
  }

  return (
    <section className="mb-6 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      <div className="bg-[#0b1330] px-5 py-4">
        <h2 className="text-lg font-bold text-white">
          Receiving Confirmation
        </h2>
      </div>

      <div className="p-5">
        <label
          htmlFor="receiving-remarks"
          className="mb-2 block text-sm font-bold text-slate-700"
        >
          Receiving Remarks
        </label>

        <textarea
          id="receiving-remarks"
          value={remarks}
          onChange={(event) =>
            setRemarks(event.target.value)
          }
          rows={4}
          placeholder="Enter receiving remarks..."
          className="w-full rounded-md border border-slate-300 px-3 py-3 text-sm outline-none focus:border-[#0b1330]"
        />

        {errorMessage && (
          <p className="mt-3 text-sm font-semibold text-red-600">
            {errorMessage}
          </p>
        )}

        <button
          type="button"
          disabled={receiving}
          onClick={markAsReceived}
          className="mt-5 rounded-md bg-green-600 px-5 py-2.5 text-sm font-bold text-white transition hover:bg-green-700 disabled:cursor-wait disabled:opacity-60"
        >
          {receiving
            ? "Saving..."
            : "Mark as Received"}
        </button>
      </div>
    </section>
  );
}