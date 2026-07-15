"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

type SubmitReturnButtonProps = {
  returnId: string;
  returnNumber: string;
  currentStatus: string;
  requesterId: string | null;
  currentUserId: string;
};

export default function SubmitReturnButton({
  returnId,
  returnNumber,
  currentStatus,
  requesterId,
  currentUserId,
}: SubmitReturnButtonProps) {
  const router = useRouter();

  const [submitting, setSubmitting] =
    useState(false);

  const [errorMessage, setErrorMessage] =
    useState("");

  const canSubmit =
    currentStatus === "DRAFT" &&
    requesterId === currentUserId;

  if (!canSubmit) {
    return null;
  }

  async function submitReturn() {
    const confirmed = window.confirm(
      `Submit ${returnNumber} for review?\n\nAfter submission, this request will no longer remain in Draft status.`,
    );

    if (!confirmed) {
      return;
    }

    setSubmitting(true);
    setErrorMessage("");

    try {
      const response = await fetch(
        `/api/returns/${returnId}/submit`,
        {
          method: "POST",
        },
      );

      const responseText =
        await response.text();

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
            "The return request could not be submitted.",
        );
      }

      router.refresh();
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "The return request could not be submitted.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div>
      <button
        type="button"
        disabled={submitting}
        onClick={submitReturn}
        className="rounded-md bg-[#c81a26] px-4 py-2 text-sm font-bold text-white transition hover:bg-[#a9131d] disabled:cursor-wait disabled:opacity-60"
      >
        {submitting
          ? "Submitting..."
          : "Submit Return Request"}
      </button>

      {errorMessage && (
        <p className="mt-2 max-w-sm text-xs font-semibold text-red-600">
          {errorMessage}
        </p>
      )}
    </div>
  );
}