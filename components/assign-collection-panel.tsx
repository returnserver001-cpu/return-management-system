"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

type DeliveryOfficer = {
  id: string;
  employee_id: string | null;
  full_name: string;
  branch: string | null;
};

type AssignCollectionPanelProps = {
  returnId: string;
  returnNumber: string;
  currentStatus: string;
  officers: DeliveryOfficer[];
};

export default function AssignCollectionPanel({
  returnId,
  returnNumber,
  currentStatus,
  officers,
}: AssignCollectionPanelProps) {
  const router = useRouter();

  const [officerId, setOfficerId] = useState("");
  const [remarks, setRemarks] = useState("");
  const [assigning, setAssigning] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  if (currentStatus !== "APPROVED") {
    return null;
  }

  async function assignCollection() {
    if (!officerId) {
      setErrorMessage("Please select a delivery officer.");
      return;
    }

    const confirmed = window.confirm(
      `Assign ${returnNumber} for collection?`,
    );

    if (!confirmed) {
      return;
    }

    setAssigning(true);
    setErrorMessage("");

    try {
      const response = await fetch(
        `/api/returns/${returnId}/assign`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            officerId,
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
            "The collection assignment could not be saved.",
        );
      }

      router.refresh();
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "The collection assignment could not be saved.",
      );
    } finally {
      setAssigning(false);
    }
  }

  return (
    <section className="mb-6 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      <div className="bg-[#0b1330] px-5 py-4">
        <h2 className="text-lg font-bold text-white">
          Assign for Collection
        </h2>
      </div>

      <div className="p-5">
        <label
          htmlFor="delivery-officer"
          className="mb-2 block text-sm font-bold text-slate-700"
        >
          Delivery Officer
        </label>

        <select
          id="delivery-officer"
          value={officerId}
          onChange={(event) =>
            setOfficerId(event.target.value)
          }
          className="w-full rounded-md border border-slate-300 bg-white px-3 py-3 text-sm outline-none focus:border-[#0b1330]"
        >
          <option value="">
            Select a delivery officer
          </option>

          {officers.map((officer) => (
            <option key={officer.id} value={officer.id}>
              {officer.employee_id || "No ID"} -{" "}
              {officer.full_name}
              {officer.branch
                ? ` (${officer.branch})`
                : ""}
            </option>
          ))}
        </select>

        {officers.length === 0 && (
          <p className="mt-2 text-sm font-semibold text-red-600">
            No delivery officers are available.
          </p>
        )}

        <label
          htmlFor="assignment-remarks"
          className="mb-2 mt-5 block text-sm font-bold text-slate-700"
        >
          Assignment Remarks
        </label>

        <textarea
          id="assignment-remarks"
          value={remarks}
          onChange={(event) =>
            setRemarks(event.target.value)
          }
          rows={4}
          placeholder="Enter collection instructions or remarks..."
          className="w-full rounded-md border border-slate-300 px-3 py-3 text-sm outline-none focus:border-[#0b1330]"
        />

        {errorMessage && (
          <p className="mt-3 text-sm font-semibold text-red-600">
            {errorMessage}
          </p>
        )}

        <button
          type="button"
          disabled={assigning || officers.length === 0}
          onClick={assignCollection}
          className="mt-5 rounded-md bg-[#c81a26] px-5 py-2.5 text-sm font-bold text-white transition hover:bg-[#a9131d] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {assigning
            ? "Assigning..."
            : "Assign for Collection"}
        </button>
      </div>
    </section>
  );
}