"use client";

import {
  FormEvent,
  useCallback,
  useEffect,
  useState,
} from "react";

type UserRole =
  | "ADMIN"
  | "RETURN_OFFICER"
  | "RETURN_USER"
  | "DELIVERY";

type ManagedUser = {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
  emailConfirmed: boolean;
  createdAt: string;
  lastSignInAt: string | null;
};

type UsersResponse = {
  users?: ManagedUser[];
  error?: string;
};

type CreateUserResponse = {
  message?: string;
  error?: string;
  user?: ManagedUser;
};

const ROLE_OPTIONS: {
  value: UserRole;
  label: string;
}[] = [
  {
    value: "RETURN_OFFICER",
    label: "Return Officer",
  },
  {
    value: "RETURN_USER",
    label: "Return User",
  },
  {
    value: "DELIVERY",
    label: "Delivery Officer",
  },
  {
    value: "ADMIN",
    label: "Administrator",
  },
];

export default function UserManagementClient() {
  const [users, setUsers] = useState<
    ManagedUser[]
  >([]);

  const [fullName, setFullName] =
    useState("");

  const [email, setEmail] =
    useState("");

  const [password, setPassword] =
    useState("");

  const [role, setRole] =
    useState<UserRole>(
      "RETURN_OFFICER",
    );

  const [showPassword, setShowPassword] =
    useState(false);

  const [isLoading, setIsLoading] =
    useState(true);

  const [isCreating, setIsCreating] =
    useState(false);

  const [successMessage, setSuccessMessage] =
    useState("");

  const [errorMessage, setErrorMessage] =
    useState("");

  const loadUsers = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage("");

    try {
      const response = await fetch(
        "/api/admin/users",
        {
          method: "GET",
          cache: "no-store",
        },
      );

      const result =
        (await response.json()) as UsersResponse;

      if (!response.ok) {
        throw new Error(
          result.error ||
            "Users could not be loaded.",
        );
      }

      setUsers(result.users ?? []);
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Users could not be loaded.",
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadUsers();
  }, [loadUsers]);

  async function handleCreateUser(
    event: FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();

    setSuccessMessage("");
    setErrorMessage("");

    if (fullName.trim().length < 2) {
      setErrorMessage(
        "Full name must contain at least 2 characters.",
      );
      return;
    }

    if (!email.trim()) {
      setErrorMessage(
        "Email address is required.",
      );
      return;
    }

    if (password.length < 8) {
      setErrorMessage(
        "Password must contain at least 8 characters.",
      );
      return;
    }

    setIsCreating(true);

    try {
      const response = await fetch(
        "/api/admin/users",
        {
          method: "POST",
          headers: {
            "Content-Type":
              "application/json",
          },
          body: JSON.stringify({
            fullName: fullName.trim(),
            email: email.trim(),
            password,
            role,
          }),
        },
      );

      const result =
        (await response.json()) as CreateUserResponse;

      if (!response.ok) {
        throw new Error(
          result.error ||
            "User account could not be created.",
        );
      }

      setFullName("");
      setEmail("");
      setPassword("");
      setRole("RETURN_OFFICER");

      setSuccessMessage(
        result.message ||
          "User account created successfully.",
      );

      await loadUsers();
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "User account could not be created.",
      );
    } finally {
      setIsCreating(false);
    }
  }

  return (
    <div className="space-y-6">
      {successMessage && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-5 py-4 text-sm font-semibold text-emerald-700">
          {successMessage}
        </div>
      )}

      {errorMessage && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-5 py-4 text-sm font-semibold text-red-700">
          {errorMessage}
        </div>
      )}

      <section className="rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-200 px-5 py-4">
          <h2 className="text-lg font-bold text-[#0b1330]">
            Create User Account
          </h2>

          <p className="mt-1 text-sm text-slate-500">
            Create a confirmed login account and assign its system role.
          </p>
        </div>

        <form
          onSubmit={handleCreateUser}
          className="grid gap-5 p-5 md:grid-cols-2"
        >
          <Field label="Full Name">
            <input
              type="text"
              value={fullName}
              onChange={(event) =>
                setFullName(
                  event.target.value,
                )
              }
              placeholder="Example: Return Officer 01"
              autoComplete="name"
              className={inputClassName}
              required
            />
          </Field>

          <Field label="Email Address">
            <input
              type="email"
              value={email}
              onChange={(event) =>
                setEmail(
                  event.target.value,
                )
              }
              placeholder="officer@example.com"
              autoComplete="email"
              className={inputClassName}
              required
            />
          </Field>

          <Field label="Temporary Password">
            <div className="relative">
              <input
                type={
                  showPassword
                    ? "text"
                    : "password"
                }
                value={password}
                onChange={(event) =>
                  setPassword(
                    event.target.value,
                  )
                }
                placeholder="Minimum 8 characters"
                autoComplete="new-password"
                className={`${inputClassName} pr-20`}
                minLength={8}
                required
              />

              <button
                type="button"
                onClick={() =>
                  setShowPassword(
                    (current) => !current,
                  )
                }
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded px-2 py-1 text-xs font-bold text-slate-500 hover:bg-slate-100 hover:text-[#0b1330]"
              >
                {showPassword
                  ? "Hide"
                  : "Show"}
              </button>
            </div>
          </Field>

          <Field label="User Role">
            <select
              value={role}
              onChange={(event) =>
                setRole(
                  event.target
                    .value as UserRole,
                )
              }
              className={inputClassName}
            >
              {ROLE_OPTIONS.map(
                (option) => (
                  <option
                    key={option.value}
                    value={option.value}
                  >
                    {option.label}
                  </option>
                ),
              )}
            </select>
          </Field>

          <div className="md:col-span-2">
            <button
              type="submit"
              disabled={isCreating}
              className="rounded-lg bg-[#c81a26] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#a9141e] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isCreating
                ? "Creating User..."
                : "Create User Account"}
            </button>
          </div>
        </form>
      </section>

      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col gap-3 border-b border-slate-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-bold text-[#0b1330]">
              System Users
            </h2>

            <p className="mt-1 text-sm text-slate-500">
              {users.length} user account
              {users.length === 1
                ? ""
                : "s"}
            </p>
          </div>

          <button
            type="button"
            onClick={() =>
              void loadUsers()
            }
            disabled={isLoading}
            className="w-fit rounded-md border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-50 disabled:opacity-60"
          >
            {isLoading
              ? "Loading..."
              : "Refresh Users"}
          </button>
        </div>

        {isLoading ? (
          <div className="space-y-3 p-5">
            {[1, 2, 3].map(
              (item) => (
                <div
                  key={item}
                  className="h-16 animate-pulse rounded-lg bg-slate-100"
                />
              ),
            )}
          </div>
        ) : users.length === 0 ? (
          <div className="px-5 py-16 text-center">
            <p className="font-bold text-[#0b1330]">
              No user accounts found
            </p>

            <p className="mt-2 text-sm text-slate-500">
              Create the first account using the form above.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] text-left">
              <thead className="bg-[#0b1330] text-xs uppercase tracking-wide text-white">
                <tr>
                  <th className="px-4 py-3">
                    User
                  </th>

                  <th className="px-4 py-3">
                    Role
                  </th>

                  <th className="px-4 py-3">
                    Email Status
                  </th>

                  <th className="px-4 py-3">
                    Created
                  </th>

                  <th className="px-4 py-3">
                    Last Sign In
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100">
                {users.map((user) => (
                  <tr
                    key={user.id}
                    className="hover:bg-slate-50"
                  >
                    <td className="px-4 py-4">
                      <p className="font-bold text-[#0b1330]">
                        {user.fullName ||
                          "Unnamed User"}
                      </p>

                      <p className="mt-1 text-xs text-slate-500">
                        {user.email}
                      </p>
                    </td>

                    <td className="px-4 py-4">
                      <RoleBadge
                        role={user.role}
                      />
                    </td>

                    <td className="px-4 py-4">
                      <span
                        className={
                          user.emailConfirmed
                            ? "rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-bold text-emerald-700"
                            : "rounded-full bg-amber-100 px-2.5 py-1 text-xs font-bold text-amber-700"
                        }
                      >
                        {user.emailConfirmed
                          ? "Confirmed"
                          : "Unconfirmed"}
                      </span>
                    </td>

                    <td className="px-4 py-4 text-sm text-slate-600">
                      {formatDateTime(
                        user.createdAt,
                      )}
                    </td>

                    <td className="px-4 py-4 text-sm text-slate-600">
                      {user.lastSignInAt
                        ? formatDateTime(
                            user.lastSignInAt,
                          )
                        : "Never"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-slate-500">
        {label}
      </span>

      {children}
    </label>
  );
}

function RoleBadge({
  role,
}: {
  role: UserRole;
}) {
  const roleLabels: Record<
    UserRole,
    string
  > = {
    ADMIN: "Administrator",
    RETURN_OFFICER:
      "Return Officer",
    RETURN_USER: "Return User",
    DELIVERY: "Delivery",
  };

  return (
    <span className="rounded-full bg-blue-100 px-2.5 py-1 text-xs font-bold text-blue-700">
      {roleLabels[role]}
    </span>
  );
}

function formatDateTime(
  value: string,
) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "—";
  }

  return new Intl.DateTimeFormat(
    "en-GB",
    {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: "Asia/Colombo",
    },
  ).format(date);
}

const inputClassName =
  "h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-[#0b1330] outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100";