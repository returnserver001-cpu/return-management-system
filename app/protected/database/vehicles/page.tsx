import { redirect } from "next/navigation";
import { Suspense } from "react";

import VehicleDatabaseClient, {
  type VehicleRecord,
} from "@/components/vehicle-database-client";
import { createClient } from "@/lib/supabase/server";

export default function VehicleDatabasePage() {
  return (
    <main className="p-4 md:p-7">
      <div className="mx-auto max-w-[1500px]">
        <div className="mb-6">
          <p className="text-xs font-bold uppercase tracking-widest text-[#c81a26]">
            Database
          </p>

          <h1 className="mt-1 text-2xl font-bold text-[#0b1330]">
            Vehicle Details
          </h1>

          <p className="mt-1 text-sm text-slate-500">
            Add, edit, search and manage vehicle records.
          </p>
        </div>

        <Suspense fallback={<VehicleDatabaseLoading />}>
          <VehicleDatabaseData />
        </Suspense>
      </div>
    </main>
  );
}

async function VehicleDatabaseData() {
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

  if (
    profileError ||
    !currentProfile ||
    currentProfile.role !== "ADMIN"
  ) {
    redirect("/protected");
  }

  const {
    data: vehicleRecords,
    error: vehicleError,
  } = await supabase
    .from("vehicle_records")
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
    .order("created_at", {
      ascending: false,
    });

  if (vehicleError) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-5 text-sm font-semibold text-red-700">
        Vehicle database could not be loaded:{" "}
        {vehicleError.message}
      </div>
    );
  }

  return (
    <VehicleDatabaseClient
      initialRecords={
        (vehicleRecords ?? []) as VehicleRecord[]
      }
    />
  );
}

function VehicleDatabaseLoading() {
  return (
    <div className="animate-pulse space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[1, 2, 3, 4].map((item) => (
          <div
            key={item}
            className="h-28 rounded-xl bg-white shadow-sm"
          />
        ))}
      </div>

      <div className="h-[520px] rounded-xl bg-white shadow-sm" />
    </div>
  );
}