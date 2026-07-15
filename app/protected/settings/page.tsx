import { redirect } from "next/navigation";
import { Suspense } from "react";

import SettingsClient, {
  type PortalSettings,
} from "@/components/settings-client";
import { createClient } from "@/lib/supabase/server";

export default function SettingsPage() {
  return (
    <main className="p-4 md:p-7">
      <div className="mx-auto max-w-[1400px]">
        <div className="mb-6">
          <p className="text-xs font-bold uppercase tracking-widest text-[#c81a26]">
            Administration
          </p>

          <h1 className="mt-1 text-2xl font-bold text-[#0b1330]">
            Settings
          </h1>

          <p className="mt-1 text-sm text-slate-500">
            Manage portal branding, workflow options and required fields.
          </p>
        </div>

        <Suspense fallback={<SettingsLoading />}>
          <SettingsContent />
        </Suspense>
      </div>
    </main>
  );
}

async function SettingsContent() {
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
    data: settings,
    error: settingsError,
  } = await supabase
    .from("portal_settings")
    .select(
      `
        id,
        brand_name,
        brand_subtitle,
        logo_url,
        accent_color,
        overdue_hours,
        actions,
        branches,
        delivery_routes,
        required_fields,
        created_at,
        updated_at
      `,
    )
    .eq("id", 1)
    .maybeSingle();

  if (settingsError) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-5 text-sm font-semibold text-red-700">
        Settings could not be loaded:{" "}
        {settingsError.message}
      </div>
    );
  }

  if (!settings) {
    return (
      <div className="rounded-xl border border-amber-200 bg-amber-50 p-5 text-sm font-semibold text-amber-700">
        Portal settings record was not found. Run the Settings SQL step again.
      </div>
    );
  }

  return (
    <SettingsClient
      initialSettings={
        settings as PortalSettings
      }
    />
  );
}

function SettingsLoading() {
  return (
    <div className="animate-pulse space-y-6">
      <div className="h-72 rounded-xl bg-white shadow-sm" />
      <div className="h-96 rounded-xl bg-white shadow-sm" />
      <div className="h-80 rounded-xl bg-white shadow-sm" />
    </div>
  );
}
