"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

type StartReviewButtonProps = {
  returnId: string;
  returnNumber: string;
  currentStatus: string;
};

export default function StartReviewButton({
  returnId,
  returnNumber,
  currentStatus,
}: StartReviewButtonProps) {
  const router = useRouter();

  const [starting, setStarting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  if (currentStatus !== "SUBMITTED") {
    return null;
  }

  async function startReview() {
    const confirmed = window.confirm(
      `Start reviewing ${returnNumber}?`,
    );

    if (!confirmed) {
      return;
    }

    setStarting(true);
    setErrorMessage("");

    try {
      const response = await fetch(
        `/api/returns/${returnId}/review/start`,
        {
          method: "POST",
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
          data.message || "The review could not be started.",
        );
      }

      router.refresh();
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "The review could not be started.",
      );
    } finally {
      setStarting(false);
    }
  }

  return (
    <div>
      <button
        type="button"
        disabled={starting}
        onClick={startReview}
        className="rounded-md bg-[#0b1330] px-4 py-2 text-sm font-bold text-white transition hover:bg-[#152350] disabled:cursor-wait disabled:opacity-60"
      >
        {starting ? "Starting Review..." : "Start Review"}
      </button>

      {errorMessage && (
        <p className="mt-2 max-w-sm text-xs font-semibold text-red-600">
          {errorMessage}
        </p>
      )}
    </div>
  );
}