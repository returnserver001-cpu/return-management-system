"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

type MarkCollectedPanelProps = {
  returnId: string;
  returnNumber: string;
  currentStatus: string;
  assignedTo: string | null;
  currentUserId: string;
  currentUserRole: string;
};

export default function MarkCollectedPanel({
  returnId,
  returnNumber,
  currentStatus,
  assignedTo,
  currentUserId,
  currentUserRole,
}: MarkCollectedPanelProps) {
  const router = useRouter();

  const [remarks, setRemarks] = useState("");
  const [collecting, setCollecting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const canCollect =
    currentStatus === "ASSIGNED_FOR_COLLECTION" &&
    currentUserRole === "DELIVERY" &&
    assignedTo === currentUserId;

  if (!canCollect) {
    return null;
  }

  async function markAsCollected() {
    const confirmed = window.confirm(
      `Mark ${returnNumber} as collected?`,
    );

    if (!confirmed) {
      return;
    }

    setCollecting(true);
    setErrorMessage("");

    try {
      const response = await fetch(
        `/api/returns/${returnId}/collect`,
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
            "The collection confirmation could not be saved.",
        );
      }

      router.refresh();
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "The collection confirmation could not be saved.",
      );
    } finally {
      setCollecting(false);
    }
  }

  return (
    <section className="mb-6 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      <div className="bg-[#0b1330] px-5 py-4">
        <h2 className="text-lg font-bold text-white">
          Collection Confirmation
        </h2>
      </div>

      <div className="p-5">
        <label
          htmlFor="collection-remarks"
          className="mb-2 block text-sm font-bold text-slate-700"
        >
          Collection Remarks
        </label>

        <textarea
          id="collection-remarks"
          value={remarks}
          onChange={(event) =>
            setRemarks(event.target.value)
          }
          rows={4}
          placeholder="Enter collection remarks..."
          className="w-full rounded-md border border-slate-300 px-3 py-3 text-sm outline-none focus:border-[#0b1330]"
        />

        {errorMessage && (
          <p className="mt-3 text-sm font-semibold text-red-600">
            {errorMessage}
          </p>
        )}

        <button
          type="button"
          disabled={collecting}
          onClick={markAsCollected}
          className="mt-5 rounded-md bg-green-600 px-5 py-2.5 text-sm font-bold text-white transition hover:bg-green-700 disabled:cursor-wait disabled:opacity-60"
        >
          {collecting
            ? "Saving..."
            : "Mark as Collected"}
        </button>
      </div>
    </section>
  );
}