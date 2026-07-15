import { redirect } from "next/navigation";
import { Suspense } from "react";

import CancelledRequestsClient, {
  type CancelledReturn,
} from "@/components/cancelled-requests-client";
import { createClient } from "@/lib/supabase/server";

export default function CancelledRequestsPage() {
  return (
    <main className="p-4 md:p-7">
      <div className="mx-auto max-w-[1500px]">
        <div className="mb-6">
          <p className="text-xs font-bold uppercase tracking-widest text-[#c81a26]">
            Delivery Management
          </p>

          <h1 className="mt-1 text-2xl font-bold text-[#0b1330]">
            Cancelled Requests
          </h1>

          <p className="mt-1 text-sm text-slate-500">
            Review return requests that were cancelled or rejected.
          </p>
        </div>

        <Suspense fallback={<CancelledLoading />}>
          <CancelledRequestsContent />
        </Suspense>
      </div>
    </main>
  );
}

async function CancelledRequestsContent() {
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
    currentProfile.role === "RETURN_OFFICER" ||
    currentProfile.role === "DELIVERY";

  if (!canView) {
    redirect("/protected");
  }

  const {
    data,
    error,
  } = await supabase
    .from("returns")
    .select(
      `
        id,
        return_number,
        customer_name,
        customer_code,
        invoice_number,
        sales_representative,
        branch,
        return_reason,
        admin_remarks,
        status,
        created_at,
        updated_at,
        return_items (
          id,
          item_code,
          item_name,
          quantity,
          unit,
          item_condition
        ),
        return_attachments (
          id,
          attachment_type,
          original_filename
        ),
        return_status_history (
          id,
          new_status,
          remarks,
          changed_at
        )
      `,
    )
    .in("status", [
      "CANCELLED",
      "REJECTED",
    ])
    .order("updated_at", {
      ascending: false,
    });

  if (error) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-5 text-sm font-semibold text-red-700">
        Cancelled requests could not be loaded: {error.message}
      </div>
    );
  }

  return (
    <CancelledRequestsClient
      records={(data ?? []) as CancelledReturn[]}
    />
  );
}

function CancelledLoading() {
  return (
    <div className="animate-pulse space-y-5">
      <div className="grid gap-4 sm:grid-cols-3">
        {[1, 2, 3].map((item) => (
          <div
            key={item}
            className="h-28 rounded-xl bg-white shadow-sm"
          />
        ))}
      </div>

      <div className="h-20 rounded-xl bg-white shadow-sm" />

      <div className="grid gap-5 xl:grid-cols-2">
        {[1, 2].map((item) => (
          <div
            key={item}
            className="h-96 rounded-xl bg-white shadow-sm"
          />
        ))}
      </div>
    </div>
  );
}