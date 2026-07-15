import { redirect } from "next/navigation";
import { Suspense } from "react";

import UserManagementClient from "@/components/user-management-client";
import { createClient } from "@/lib/supabase/server";

export default function UserManagementPage() {
  return (
    <main className="p-4 md:p-7">
      <div className="mx-auto max-w-[1400px]">
        <div className="mb-6">
          <p className="text-xs font-bold uppercase tracking-widest text-[#c81a26]">
            Administration
          </p>

          <h1 className="mt-1 text-2xl font-bold text-[#0b1330]">
            User Management
          </h1>

          <p className="mt-1 text-sm text-slate-500">
            Create system users and assign their access roles.
          </p>
        </div>

        <Suspense fallback={<UserManagementLoading />}>
          <UserManagementContent />
        </Suspense>
      </div>
    </main>
  );
}

async function UserManagementContent() {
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
    data: profile,
    error: profileError,
  } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", currentUserId)
    .maybeSingle();

  if (
    profileError ||
    !profile ||
    profile.role !== "ADMIN"
  ) {
    redirect("/protected");
  }

  return <UserManagementClient />;
}

function UserManagementLoading() {
  return (
    <div className="animate-pulse space-y-6">
      <div className="h-80 rounded-xl bg-white shadow-sm" />

      <div className="h-96 rounded-xl bg-white shadow-sm" />
    </div>
  );
}