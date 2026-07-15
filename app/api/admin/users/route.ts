import { NextResponse } from "next/server";
import {
  createClient as createAdminClient,
} from "@supabase/supabase-js";

import { createClient } from "@/lib/supabase/server";

const ALLOWED_ROLES = [
  "ADMIN",
  "RETURN_OFFICER",
  "RETURN_USER",
  "DELIVERY",
] as const;

type UserRole =
  (typeof ALLOWED_ROLES)[number];

type CreateUserBody = {
  fullName?: unknown;
  email?: unknown;
  password?: unknown;
  role?: unknown;
};

export async function GET() {
  const accessResult =
    await requireAdminAccess();

  if ("response" in accessResult) {
    return accessResult.response;
  }

  try {
    const adminClient =
      createSupabaseAdminClient();

    const {
      data: usersData,
      error: usersError,
    } =
      await adminClient.auth.admin.listUsers({
        page: 1,
        perPage: 1000,
      });

    if (usersError) {
      return NextResponse.json(
        {
          error: usersError.message,
        },
        {
          status: 500,
        },
      );
    }

    const userIds =
      usersData.users.map(
        (user) => user.id,
      );

    const profileMap =
      new Map<
        string,
        {
          role: string;
          full_name: string | null;
        }
      >();

    if (userIds.length > 0) {
      const {
        data: profiles,
        error: profilesError,
      } = await adminClient
        .from("profiles")
        .select(
          `
            id,
            role,
            full_name
          `,
        )
        .in("id", userIds);

      if (profilesError) {
        return NextResponse.json(
          {
            error:
              profilesError.message,
          },
          {
            status: 500,
          },
        );
      }

      for (
        const profile of profiles ?? []
      ) {
        profileMap.set(
          profile.id,
          {
            role: profile.role,
            full_name:
              profile.full_name,
          },
        );
      }
    }

    const users =
      usersData.users
        .map((user) => {
          const profile =
            profileMap.get(user.id);

          const metadataFullName =
            typeof user.user_metadata
              ?.full_name === "string"
              ? user.user_metadata.full_name
              : "";

          return {
            id: user.id,
            email: user.email ?? "",
            fullName:
              profile?.full_name ??
              metadataFullName,
            role:
              profile?.role ??
              "RETURN_USER",
            emailConfirmed:
              Boolean(
                user.email_confirmed_at,
              ),
            createdAt:
              user.created_at,
            lastSignInAt:
              user.last_sign_in_at ??
              null,
          };
        })
        .sort((first, second) =>
          second.createdAt.localeCompare(
            first.createdAt,
          ),
        );

    return NextResponse.json({
      users,
    });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Users could not be loaded.",
      },
      {
        status: 500,
      },
    );
  }
}

export async function POST(
  request: Request,
) {
  const accessResult =
    await requireAdminAccess();

  if ("response" in accessResult) {
    return accessResult.response;
  }

  let requestBody: CreateUserBody;

  try {
    requestBody =
      (await request.json()) as CreateUserBody;
  } catch {
    return NextResponse.json(
      {
        error:
          "Invalid request data.",
      },
      {
        status: 400,
      },
    );
  }

  const fullName =
    typeof requestBody.fullName ===
    "string"
      ? requestBody.fullName.trim()
      : "";

  const email =
    typeof requestBody.email ===
    "string"
      ? requestBody.email
          .trim()
          .toLowerCase()
      : "";

  const password =
    typeof requestBody.password ===
    "string"
      ? requestBody.password
      : "";

  const role =
    typeof requestBody.role ===
      "string" &&
    ALLOWED_ROLES.includes(
      requestBody.role as UserRole,
    )
      ? (requestBody.role as UserRole)
      : null;

  if (fullName.length < 2) {
    return NextResponse.json(
      {
        error:
          "Full name must contain at least 2 characters.",
      },
      {
        status: 400,
      },
    );
  }

  if (!isValidEmail(email)) {
    return NextResponse.json(
      {
        error:
          "Enter a valid email address.",
      },
      {
        status: 400,
      },
    );
  }

  if (password.length < 8) {
    return NextResponse.json(
      {
        error:
          "Password must contain at least 8 characters.",
      },
      {
        status: 400,
      },
    );
  }

  if (!role) {
    return NextResponse.json(
      {
        error:
          "Select a valid user role.",
      },
      {
        status: 400,
      },
    );
  }

  try {
    const adminClient =
      createSupabaseAdminClient();

    const {
      data: createdData,
      error: createError,
    } =
      await adminClient.auth.admin.createUser(
        {
          email,
          password,
          email_confirm: true,
          user_metadata: {
            full_name: fullName,
          },
        },
      );

    if (
      createError ||
      !createdData.user
    ) {
      return NextResponse.json(
        {
          error:
            createError?.message ??
            "User account could not be created.",
        },
        {
          status: 400,
        },
      );
    }

    const createdUser =
      createdData.user;

    const {
      error: profileError,
    } = await adminClient
      .from("profiles")
      .upsert(
        {
          id: createdUser.id,
          full_name: fullName,
          email,
          role,
        },
        {
          onConflict: "id",
        },
      );

    if (profileError) {
      await adminClient
        .auth.admin.deleteUser(
          createdUser.id,
        );

      return NextResponse.json(
        {
          error:
            `Profile could not be created: ${profileError.message}`,
        },
        {
          status: 500,
        },
      );
    }

    return NextResponse.json(
      {
        message:
          "User account created successfully.",
        user: {
          id: createdUser.id,
          fullName,
          email:
            createdUser.email ??
            email,
          role,
          emailConfirmed: true,
          createdAt:
            createdUser.created_at,
          lastSignInAt: null,
        },
      },
      {
        status: 201,
      },
    );
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "User account could not be created.",
      },
      {
        status: 500,
      },
    );
  }
}

async function requireAdminAccess() {
  const supabase =
    await createClient();

  const {
    data: claimsData,
    error: claimsError,
  } =
    await supabase.auth.getClaims();

  const currentUserId =
    typeof claimsData?.claims
      ?.sub === "string"
      ? claimsData.claims.sub
      : "";

  if (
    claimsError ||
    !currentUserId
  ) {
    return {
      response:
        NextResponse.json(
          {
            error:
              "Authentication required.",
          },
          {
            status: 401,
          },
        ),
    };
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
    profile?.role !== "ADMIN"
  ) {
    return {
      response:
        NextResponse.json(
          {
            error:
              "Administrator access required.",
          },
          {
            status: 403,
          },
        ),
    };
  }

  return {
    currentUserId,
  };
}

function createSupabaseAdminClient() {
  const supabaseUrl =
    process.env
      .NEXT_PUBLIC_SUPABASE_URL;

  const serviceRoleKey =
    process.env
      .SUPABASE_SERVICE_ROLE_KEY;

  if (
    !supabaseUrl ||
    !serviceRoleKey
  ) {
    throw new Error(
      "Supabase server environment variables are missing.",
    );
  }

  return createAdminClient(
    supabaseUrl,
    serviceRoleKey,
    {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    },
  );
}

function isValidEmail(
  email: string,
) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(
    email,
  );
}