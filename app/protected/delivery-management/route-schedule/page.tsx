import { redirect } from "next/navigation";
import { Suspense } from "react";

import RouteScheduleClient, {
  type RouteScheduleEntry,
  type RouteVehicle,
} from "@/components/route-schedule-client";
import { createClient } from "@/lib/supabase/server";

export default function RouteSchedulePage() {
  return (
    <main className="p-4 md:p-7">
      <div className="mx-auto max-w-[1700px]">
        <div className="mb-6">
          <p className="text-xs font-bold uppercase tracking-widest text-[#c81a26]">
            Delivery Management
          </p>

          <h1 className="mt-1 text-2xl font-bold text-[#0b1330]">
            Route Schedule
          </h1>

          <p className="mt-1 text-sm text-slate-500">
            Assign vehicles to delivery routes for each working day.
          </p>
        </div>

        <Suspense fallback={<RouteScheduleLoading />}>
          <RouteScheduleContent />
        </Suspense>
      </div>
    </main>
  );
}

async function RouteScheduleContent() {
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

  const canManage =
    currentProfile.role === "ADMIN";

  const initialMonth =
    getCurrentColomboMonth();

  const {
    startDate,
    endDate,
  } = getMonthDateRange(initialMonth);

  const [
    settingsResult,
    vehiclesResult,
    entriesResult,
  ] = await Promise.all([
    supabase
      .from("portal_settings")
      .select("delivery_routes")
      .eq("id", 1)
      .maybeSingle(),

    supabase
      .from("vehicle_records")
      .select(
        `
          id,
          vehicle_number,
          vehicle_type,
          status
        `,
      )
      .eq("status", "Active")
      .order("vehicle_number", {
        ascending: true,
      }),

    supabase
      .from("route_schedule_entries")
      .select(
        `
          id,
          schedule_date,
          route_slot,
          vehicle_id,
          vehicle_number,
          created_at,
          updated_at
        `,
      )
      .gte("schedule_date", startDate)
      .lt("schedule_date", endDate)
      .order("schedule_date", {
        ascending: true,
      })
      .order("route_slot", {
        ascending: true,
      }),
  ]);

  if (settingsResult.error) {
    return (
      <ErrorBox
        message={`Route names could not be loaded: ${settingsResult.error.message}`}
      />
    );
  }

  if (vehiclesResult.error) {
    return (
      <ErrorBox
        message={`Vehicle records could not be loaded: ${vehiclesResult.error.message}`}
      />
    );
  }

  if (entriesResult.error) {
    return (
      <ErrorBox
        message={`Route schedule could not be loaded: ${entriesResult.error.message}`}
      />
    );
  }

  const routeNames =
    Array.isArray(
      settingsResult.data?.delivery_routes,
    )
      ? settingsResult.data.delivery_routes
      : [];

  return (
    <RouteScheduleClient
      initialMonth={initialMonth}
      initialEntries={
        (entriesResult.data ??
          []) as RouteScheduleEntry[]
      }
      routeNames={routeNames}
      vehicles={
        (vehiclesResult.data ??
          []) as RouteVehicle[]
      }
      canManage={canManage}
    />
  );
}

function ErrorBox({
  message,
}: {
  message: string;
}) {
  return (
    <div className="rounded-xl border border-red-200 bg-red-50 p-5 text-sm font-semibold text-red-700">
      {message}
    </div>
  );
}

function RouteScheduleLoading() {
  return (
    <div className="animate-pulse space-y-6">
      <div className="h-28 rounded-xl bg-white shadow-sm" />

      {[1, 2, 3, 4].map((item) => (
        <div
          key={item}
          className="h-80 rounded-xl bg-white shadow-sm"
        />
      ))}
    </div>
  );
}

function getCurrentColomboMonth() {
  const parts =
    new Intl.DateTimeFormat(
      "en-CA",
      {
        year: "numeric",
        month: "2-digit",
        timeZone: "Asia/Colombo",
      },
    ).formatToParts(new Date());

  const values =
    Object.fromEntries(
      parts.map((part) => [
        part.type,
        part.value,
      ]),
    );

  return `${values.year}-${values.month}`;
}

function getMonthDateRange(
  monthValue: string,
) {
  const [yearText, monthText] =
    monthValue.split("-");

  const year = Number(yearText);
  const monthIndex =
    Number(monthText) - 1;

  const startDate =
    formatDateKey(
      year,
      monthIndex + 1,
      1,
    );

  const nextMonth =
    new Date(
      year,
      monthIndex + 1,
      1,
    );

  const endDate =
    formatDateKey(
      nextMonth.getFullYear(),
      nextMonth.getMonth() + 1,
      1,
    );

  return {
    startDate,
    endDate,
  };
}

function formatDateKey(
  year: number,
  month: number,
  day: number,
) {
  return [
    String(year).padStart(4, "0"),
    String(month).padStart(2, "0"),
    String(day).padStart(2, "0"),
  ].join("-");
}
