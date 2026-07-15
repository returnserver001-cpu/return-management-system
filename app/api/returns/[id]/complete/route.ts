import { createClient } from "@/lib/supabase/server";

type RouteContext = {
  params: Promise<{
    id: string;
  }>;
};

type CompleteRequest = {
  remarks?: string;
};

export async function POST(
  request: Request,
  { params }: RouteContext,
) {
  try {
    const { id } = await params;
    const supabase = await createClient();

    const {
      data: claimsData,
      error: claimsError,
    } = await supabase.auth.getClaims();

    if (claimsError || !claimsData?.claims) {
      return Response.json(
        {
          success: false,
          message: "You must log in first.",
        },
        {
          status: 401,
        },
      );
    }

    const userId = claimsData.claims.sub as string;

    const body = (await request.json()) as CompleteRequest;
    const remarks = body.remarks?.trim() || "";

    const {
      data: profile,
      error: profileError,
    } = await supabase
      .from("profiles")
      .select("id, role, full_name")
      .eq("id", userId)
      .single();

    if (profileError || !profile) {
      return Response.json(
        {
          success: false,
          message: "Your user profile was not found.",
        },
        {
          status: 404,
        },
      );
    }

    const allowedRoles = [
      "ADMIN",
      "RETURN_OFFICER",
    ];

    if (!allowedRoles.includes(profile.role)) {
      return Response.json(
        {
          success: false,
          message:
            "Only an administrator or return officer can complete a return.",
        },
        {
          status: 403,
        },
      );
    }

    const {
      data: returnRecord,
      error: returnError,
    } = await supabase
      .from("returns")
      .select("id, return_number, status")
      .eq("id", id)
      .single();

    if (returnError || !returnRecord) {
      return Response.json(
        {
          success: false,
          message: "Return request was not found.",
        },
        {
          status: 404,
        },
      );
    }

    if (returnRecord.status !== "RECEIVED") {
      return Response.json(
        {
          success: false,
          message:
            "Only a Received return can be marked as Completed.",
        },
        {
          status: 409,
        },
      );
    }

    const completedAt = new Date().toISOString();

    const {
      data: updatedReturn,
      error: updateError,
    } = await supabase
      .from("returns")
      .update({
        status: "COMPLETED",
        completed_at: completedAt,
        completion_remarks: remarks || null,
      })
      .eq("id", id)
      .eq("status", "RECEIVED")
      .select(
        `
          id,
          return_number,
          status,
          completed_at,
          completion_remarks
        `,
      )
      .single();

    if (updateError || !updatedReturn) {
      throw new Error(
        updateError?.message ||
          "The completion confirmation could not be saved.",
      );
    }

    return Response.json({
      success: true,
      message:
        `${updatedReturn.return_number} completed successfully by ${profile.full_name}.`,
      return: updatedReturn,
    });
  } catch (error) {
    console.error("Mark as completed failed:", error);

    return Response.json(
      {
        success: false,
        message:
          error instanceof Error
            ? error.message
            : "The completion confirmation could not be saved.",
      },
      {
        status: 500,
      },
    );
  }
}