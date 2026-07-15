import { redirect } from "next/navigation";
import { Suspense } from "react";

import CustomerDatabaseClient, {
  type CustomerRecord,
} from "@/components/customer-database-client";
import { createClient } from "@/lib/supabase/server";

export default function CustomerDatabasePage() {
  return (
    <main className="p-4 md:p-7">
      <div className="mx-auto max-w-[1500px]">
        <div className="mb-6">
          <p className="text-xs font-bold uppercase tracking-widest text-[#c81a26]">
            Database
          </p>

          <h1 className="mt-1 text-2xl font-bold text-[#0b1330]">
            Customer Details
          </h1>

          <p className="mt-1 text-sm text-slate-500">
            Add, edit, search and manage customer records.
          </p>
        </div>

        <Suspense fallback={<CustomerDatabaseLoading />}>
          <CustomerDatabaseData />
        </Suspense>
      </div>
    </main>
  );
}

async function CustomerDatabaseData() {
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
    data: customerRecords,
    error: customerError,
  } = await supabase
    .from("customer_records")
    .select(
      `
        id,
        customer_name,
        contact_number,
        email,
        address,
        company_branch,
        customer_type,
        notes,
        created_at,
        updated_at
      `,
    )
    .order("created_at", {
      ascending: false,
    });

  if (customerError) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-5 text-sm font-semibold text-red-700">
        Customer database could not be loaded:{" "}
        {customerError.message}
      </div>
    );
  }

  return (
    <CustomerDatabaseClient
      initialRecords={
        (customerRecords ?? []) as CustomerRecord[]
      }
    />
  );
}

function CustomerDatabaseLoading() {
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
