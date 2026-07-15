"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

type ReviewDecisionPanelProps = {
  returnId: string;
  returnNumber: string;
  currentStatus: string;
};

export default function ReviewDecisionPanel({
  returnId,
  returnNumber,
  currentStatus,
}: ReviewDecisionPanelProps) {
  const router = useRouter();

  const [remarks, setRemarks] = useState("");
  const [processing, setProcessing] = useState<
    "APPROVED" | "REJECTED" | null
  >(null);

  const [errorMessage, setErrorMessage] = useState("");

  if (currentStatus !== "UNDER_REVIEW") {
    return null;
  }

  async function saveDecision(
    decision: "APPROVED" | "REJECTED",
  ) {
    const cleanRemarks = remarks.trim();

    if (decision === "REJECTED" && !cleanRemarks) {
      setErrorMessage(
        "Please enter remarks before rejecting the return.",
      );
      return;
    }

    const confirmed = window.confirm(
      `${decision === "APPROVED" ? "Approve" : "Reject"} ${returnNumber}?`,
    );

    if (!confirmed) {
      return;
    }

    setProcessing(decision);
    setErrorMessage("");

    try {
      const response = await fetch(
        `/api/returns/${returnId}/review/decision`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            decision,
            remarks: cleanRemarks,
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
            "The review decision could not be saved.",
        );
      }

      router.refresh();
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "The review decision could not be saved.",
      );
    } finally {
      setProcessing(null);
    }
  }

  return (
    <section className="mb-6 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      <div className="bg-[#0b1330] px-5 py-4">
        <h2 className="text-lg font-bold text-white">
          Admin Review Decision
        </h2>
      </div>

      <div className="p-5">
        <label
          htmlFor="review-remarks"
          className="mb-2 block text-sm font-bold text-slate-700"
        >
          Review Remarks
        </label>

        <textarea
          id="review-remarks"
          value={remarks}
          onChange={(event) =>
            setRemarks(event.target.value)
          }
          rows={4}
          placeholder="Enter approval or rejection remarks..."
          className="w-full rounded-md border border-slate-300 px-3 py-3 text-sm outline-none transition focus:border-[#0b1330]"
        />

        <p className="mt-2 text-xs text-slate-500">
          Remarks are optional for approval and required for
          rejection.
        </p>

        {errorMessage && (
          <p className="mt-3 text-sm font-semibold text-red-600">
            {errorMessage}
          </p>
        )}

        <div className="mt-5 flex flex-wrap gap-3">
          <button
            type="button"
            disabled={processing !== null}
            onClick={() => saveDecision("APPROVED")}
            className="rounded-md bg-green-600 px-5 py-2.5 text-sm font-bold text-white transition hover:bg-green-700 disabled:cursor-wait disabled:opacity-60"
          >
            {processing === "APPROVED"
              ? "Approving..."
              : "Approve Return"}
          </button>

          <button
            type="button"
            disabled={processing !== null}
            onClick={() => saveDecision("REJECTED")}
            className="rounded-md bg-red-600 px-5 py-2.5 text-sm font-bold text-white transition hover:bg-red-700 disabled:cursor-wait disabled:opacity-60"
          >
            {processing === "REJECTED"
              ? "Rejecting..."
              : "Reject Return"}
          </button>
        </div>
      </div>
    </section>
  );
}