"use client";

import {
  useCallback,
  useMemo,
  useState,
} from "react";

import { createClient } from "@/lib/supabase/client";

export type RouteScheduleEntry = {
  id: string;
  schedule_date: string;
  route_slot: number;
  vehicle_id: string | null;
  vehicle_number: string;
  created_at: string;
  updated_at: string;
};

export type RouteVehicle = {
  id: string;
  vehicle_number: string;
  vehicle_type: string;
  status: string;
};

type RouteScheduleClientProps = {
  initialMonth: string;
  initialEntries: RouteScheduleEntry[];
  routeNames: string[];
  vehicles: RouteVehicle[];
  canManage: boolean;
};

type WeekRange = {
  label: string;
  from: number;
  to: number;
};

const WEEK_RANGES: WeekRange[] = [
  { label: "1st Week", from: 1, to: 7 },
  { label: "2nd Week", from: 8, to: 14 },
  { label: "3rd Week", from: 15, to: 21 },
  { label: "4th Week", from: 22, to: 31 },
];

export default function RouteScheduleClient({
  initialMonth,
  initialEntries,
  routeNames,
  vehicles,
  canManage,
}: RouteScheduleClientProps) {
  const supabase = createClient();

  const [selectedMonth, setSelectedMonth] =
    useState(initialMonth);

  const [entries, setEntries] =
    useState<RouteScheduleEntry[]>(
      initialEntries,
    );

  const [isLoading, setIsLoading] =
    useState(false);

  const [savingCell, setSavingCell] =
    useState("");

  const [message, setMessage] =
    useState("");

  const [errorMessage, setErrorMessage] =
    useState("");

  const normalizedRoutes = useMemo(
    () =>
      Array.from(
        { length: 10 },
        (_, index) =>
          routeNames[index]?.trim() ||
          `Route ${index + 1}`,
      ),
    [routeNames],
  );

  const monthDetails = useMemo(
    () => getMonthDetails(selectedMonth),
    [selectedMonth],
  );

  const entryMap = useMemo(() => {
    const map = new Map<
      string,
      RouteScheduleEntry
    >();

    for (const entry of entries) {
      map.set(
        createCellKey(
          entry.route_slot,
          entry.schedule_date,
        ),
        entry,
      );
    }

    return map;
  }, [entries]);

  const activeVehicleOptions = useMemo(
    () =>
      [...vehicles].sort((first, second) =>
        first.vehicle_number.localeCompare(
          second.vehicle_number,
        ),
      ),
    [vehicles],
  );

  const loadMonth = useCallback(
    async (monthValue: string) => {
      setSelectedMonth(monthValue);
      setMessage("");
      setErrorMessage("");
      setIsLoading(true);

      const {
        startDate,
        endDate,
      } = getMonthDateRange(monthValue);

      const {
        data,
        error,
      } = await supabase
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
        });

      if (error) {
        setErrorMessage(
          `Route schedule could not be loaded: ${error.message}`,
        );
        setIsLoading(false);
        return;
      }

      setEntries(
        (data ?? []) as RouteScheduleEntry[],
      );
      setIsLoading(false);
    },
    [supabase],
  );

  async function saveCell(
    routeSlot: number,
    scheduleDate: string,
    vehicleNumber: string,
  ) {
    if (!canManage) {
      return;
    }

    const cellKey = createCellKey(
      routeSlot,
      scheduleDate,
    );

    setSavingCell(cellKey);
    setMessage("");
    setErrorMessage("");

    const existingEntry =
      entryMap.get(cellKey);

    if (!vehicleNumber) {
      if (!existingEntry) {
        setSavingCell("");
        return;
      }

      const { error } = await supabase
        .from("route_schedule_entries")
        .delete()
        .eq("id", existingEntry.id);

      if (error) {
        setErrorMessage(error.message);
        setSavingCell("");
        return;
      }

      setEntries((current) =>
        current.filter(
          (entry) =>
            entry.id !== existingEntry.id,
        ),
      );

      setMessage(
        "Route assignment removed.",
      );

      setSavingCell("");
      return;
    }

    const selectedVehicle =
      vehicles.find(
        (vehicle) =>
          vehicle.vehicle_number ===
          vehicleNumber,
      );

    const {
      data: userData,
    } = await supabase.auth.getUser();

    const payload = {
      schedule_date: scheduleDate,
      route_slot: routeSlot,
      vehicle_id:
        selectedVehicle?.id ?? null,
      vehicle_number: vehicleNumber,
      created_by:
        userData.user?.id ?? null,
      updated_at:
        new Date().toISOString(),
    };

    const {
      data,
      error,
    } = await supabase
      .from("route_schedule_entries")
      .upsert(payload, {
        onConflict:
          "schedule_date,route_slot",
      })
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
      .single();

    if (error || !data) {
      setErrorMessage(
        error?.message ||
          "Route assignment could not be saved.",
      );
      setSavingCell("");
      return;
    }

    setEntries((current) => {
      const withoutCurrent =
        current.filter(
          (entry) =>
            createCellKey(
              entry.route_slot,
              entry.schedule_date,
            ) !== cellKey,
        );

      return [
        ...withoutCurrent,
        data as RouteScheduleEntry,
      ];
    });

    setMessage(
      "Route assignment saved.",
    );

    setSavingCell("");
  }

  return (
    <div className="space-y-6">
      {message && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-5 py-4 text-sm font-semibold text-emerald-700">
          {message}
        </div>
      )}

      {errorMessage && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-5 py-4 text-sm font-semibold text-red-700">
          {errorMessage}
        </div>
      )}

      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <label className="block w-full sm:max-w-xs">
            <span className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-slate-500">
              Schedule Month
            </span>

            <input
              type="month"
              value={selectedMonth}
              onChange={(event) =>
                loadMonth(
                  event.target.value,
                )
              }
              className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-[#0b1330] outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            />
          </label>

          <div className="text-sm text-slate-500">
            <p className="font-bold text-[#0b1330]">
              {monthDetails.monthLabel}
            </p>

            <p className="mt-1 text-xs">
              Sundays are excluded from the schedule.
            </p>
          </div>
        </div>
      </section>

      {!canManage && (
        <div className="rounded-xl border border-blue-200 bg-blue-50 px-5 py-4 text-sm font-semibold text-blue-700">
          View-only access. Only administrators can edit route schedules.
        </div>
      )}

      {vehicles.length === 0 && canManage && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-5 py-4 text-sm font-semibold text-amber-700">
          No vehicle records are available. Add vehicles in Database → Vehicle Database first.
        </div>
      )}

      {isLoading ? (
        <RouteScheduleLoading />
      ) : (
        WEEK_RANGES.map(
          (week, weekIndex) => {
            const days =
              getWeekDays(
                selectedMonth,
                week,
              );

            if (days.length === 0) {
              return null;
            }

            return (
              <section
                key={week.label}
                className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm"
              >
                <div className="border-b border-slate-200 px-5 py-4">
                  <h2 className="font-bold text-[#0b1330]">
                    {monthDetails.monthLabel}{" "}
                    {week.label}
                  </h2>

                  <p className="mt-1 text-xs text-slate-500">
                    Week {weekIndex + 1} route and vehicle assignments
                  </p>
                </div>

                <div className="overflow-x-auto">
                  <table className="min-w-max border-collapse text-left">
                    <thead className="bg-[#0b1330] text-xs uppercase tracking-wide text-white">
                      <tr>
                        <th className="sticky left-0 z-10 min-w-[190px] bg-[#0b1330] px-4 py-3">
                          Route List
                        </th>

                        {days.map((day) => (
                          <th
                            key={day.date}
                            className="min-w-[170px] px-4 py-3 text-center"
                          >
                            {day.label}
                          </th>
                        ))}
                      </tr>
                    </thead>

                    <tbody className="divide-y divide-slate-100">
                      {normalizedRoutes.map(
                        (
                          routeName,
                          routeIndex,
                        ) => {
                          const routeSlot =
                            routeIndex + 1;

                          return (
                            <tr
                              key={routeSlot}
                              className="transition hover:bg-slate-50"
                            >
                              <td className="sticky left-0 z-[5] bg-white px-4 py-4 text-sm font-bold text-[#0b1330]">
                                <span className="mr-2 text-xs text-slate-400">
                                  {routeSlot}.
                                </span>

                                {routeName}
                              </td>

                              {days.map((day) => {
                                const cellKey =
                                  createCellKey(
                                    routeSlot,
                                    day.date,
                                  );

                                const entry =
                                  entryMap.get(
                                    cellKey,
                                  );

                                const isSaving =
                                  savingCell ===
                                  cellKey;

                                return (
                                  <td
                                    key={day.date}
                                    className="px-3 py-3"
                                  >
                                    <select
                                      value={
                                        entry?.vehicle_number ??
                                        ""
                                      }
                                      onChange={(event) =>
                                        saveCell(
                                          routeSlot,
                                          day.date,
                                          event.target.value,
                                        )
                                      }
                                      disabled={
                                        !canManage ||
                                        isSaving
                                      }
                                      className="h-10 w-full rounded-lg border border-slate-300 bg-white px-2 text-xs font-semibold text-slate-700 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500"
                                    >
                                      <option value="">
                                        {isSaving
                                          ? "Saving..."
                                          : "— Select vehicle —"}
                                      </option>

                                      {entry?.vehicle_number &&
                                        !activeVehicleOptions.some(
                                          (vehicle) =>
                                            vehicle.vehicle_number ===
                                            entry.vehicle_number,
                                        ) && (
                                          <option
                                            value={
                                              entry.vehicle_number
                                            }
                                          >
                                            {
                                              entry.vehicle_number
                                            }
                                          </option>
                                        )}

                                      {activeVehicleOptions.map(
                                        (vehicle) => (
                                          <option
                                            key={vehicle.id}
                                            value={
                                              vehicle.vehicle_number
                                            }
                                          >
                                            {
                                              vehicle.vehicle_number
                                            }{" "}
                                            —{" "}
                                            {
                                              vehicle.vehicle_type
                                            }
                                          </option>
                                        ),
                                      )}
                                    </select>
                                  </td>
                                );
                              })}
                            </tr>
                          );
                        },
                      )}
                    </tbody>
                  </table>
                </div>
              </section>
            );
          },
        )
      )}
    </div>
  );
}

function RouteScheduleLoading() {
  return (
    <div className="animate-pulse space-y-5">
      {[1, 2, 3, 4].map((item) => (
        <div
          key={item}
          className="h-80 rounded-xl bg-white shadow-sm"
        />
      ))}
    </div>
  );
}

function getMonthDetails(
  monthValue: string,
) {
  const [yearText, monthText] =
    monthValue.split("-");

  const year = Number(yearText);
  const monthIndex =
    Number(monthText) - 1;

  const firstDay =
    new Date(year, monthIndex, 1);

  const daysInMonth =
    new Date(
      year,
      monthIndex + 1,
      0,
    ).getDate();

  const monthLabel =
    new Intl.DateTimeFormat(
      "en-GB",
      {
        month: "long",
        year: "numeric",
      },
    ).format(firstDay);

  return {
    year,
    monthIndex,
    daysInMonth,
    monthLabel,
  };
}

function getWeekDays(
  monthValue: string,
  week: WeekRange,
) {
  const {
    year,
    monthIndex,
    daysInMonth,
  } = getMonthDetails(monthValue);

  const finalDay = Math.min(
    week.to,
    daysInMonth,
  );

  const days: {
    date: string;
    label: string;
  }[] = [];

  for (
    let day = week.from;
    day <= finalDay;
    day += 1
  ) {
    const date =
      new Date(year, monthIndex, day);

    if (date.getDay() === 0) {
      continue;
    }

    days.push({
      date: formatDateKey(
        year,
        monthIndex + 1,
        day,
      ),
      label:
        new Intl.DateTimeFormat(
          "en-GB",
          {
            day: "2-digit",
            weekday: "short",
          },
        ).format(date),
    });
  }

  return days;
}

function getMonthDateRange(
  monthValue: string,
) {
  const {
    year,
    monthIndex,
  } = getMonthDetails(monthValue);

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

function createCellKey(
  routeSlot: number,
  scheduleDate: string,
) {
  return `${routeSlot}:${scheduleDate}`;
}
