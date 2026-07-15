import { redirect } from "next/navigation";
import { Suspense } from "react";

import ReturnDataClient, {
  type ReturnDataRecord,
} from "@/components/return-data-client";
import { createClient } from "@/lib/supabase/server";

export default function ReturnDataPage() {
  return (
    <main className="p-4 md:p-7">
      <div className="mx-auto max-w-[1600px]">
        <div className="mb-6">
          <p className="text-xs font-bold uppercase tracking-widest text-[#c81a26]">
            Database
          </p>

          <h1 className="mt-1 text-2xl font-bold text-[#0b1330]">
            Return Data
          </h1>

          <p className="mt-1 text-sm text-slate-500">
            Manage company-wise return data records.
          </p>
        </div>

        <Suspense fallback={<ReturnDataLoading />}>
          <ReturnDataContent />
        </Suspense>
      </div>
    </main>
  );
}

async function ReturnDataContent() {
  const supabase = await createClient();

  const {
    data: claimsData,
    error: claimsError,
  } = await supabase.auth.getClaims();

  const currentUserId =
    typeof claimsData?.claims?.sub === "string"
      ? claimsData.claims.sub
      : "";

  if (claimsError || !currentUserId) {
    redirect("/auth/login");
  }

  const {
    data: currentProfile,
    error: profileError,
  } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", currentUserId)
    .maybeSingle();

  if (profileError || !currentProfile) {
    redirect("/protected");
  }

  const canView =
    currentProfile.role === "ADMIN" ||
    currentProfile.role === "RETURN_OFFICER";

  if (!canView) {
    redirect("/protected");
  }

  const canManage =
    currentProfile.role === "ADMIN";

  const {
    data: returnDataRecords,
    error: returnDataError,
  } = await supabase
    .from("return_data_records")
    .select(
      `
        id,
        company,
        record_date,
        voucher_bill_number,
        alias,
        particulars,
        representative,
        item_code,
        item_details,
        material_centre,
        quantity,
        price,
        amount,
        narration,
        reason,
        bill_reference,
        created_at,
        updated_at
      `,
    )
    .order("record_date", {
      ascending: false,
    })
    .order("created_at", {
      ascending: false,
    });

  if (returnDataError) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-5 text-sm font-semibold text-red-700">
        Return Data could not be loaded:{" "}
        {returnDataError.message}
      </div>
    );
  }

  return (
    <ReturnDataClient
      initialRecords={
        (returnDataRecords ?? []) as ReturnDataRecord[]
      }
      canManage={canManage}
    />
  );
}

function ReturnDataLoading() {
  return (
    <div className="animate-pulse space-y-6">
      <div className="grid gap-4 sm:grid-cols-3">
        {[1, 2, 3].map((item) => (
          <div
            key={item}
            className="h-28 rounded-xl bg-white shadow-sm"
          />
        ))}
      </div>

      <div className="h-[620px] rounded-xl bg-white shadow-sm" />
    </div>
  );
}
