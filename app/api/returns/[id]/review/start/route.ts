import { createClient } from "@/lib/supabase/server";

type RouteContext = {
  params: Promise<{
    id: string;
  }>;
};

export async function POST(
  _request: Request,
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

    const {
      data: profile,
      error: profileError,
    } = await supabase
      .from("profiles")
      .select("id, role")
      .eq("id", userId)
      .single();

    if (profileError || !profile) {
      return Response.json(
        {
          success: false,
          message: "User profile was not found.",
        },
        {
          status: 404,
        },
      );
    }

    if (profile.role !== "ADMIN") {
      return Response.json(
        {
          success: false,
          message:
            "Only an administrator can start the review.",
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

    if (returnRecord.status !== "SUBMITTED") {
      return Response.json(
        {
          success: false,
          message:
            "Only a Submitted return request can be reviewed.",
        },
        {
          status: 409,
        },
      );
    }

    const {
      data: updatedReturn,
      error: updateError,
    } = await supabase
      .from("returns")
      .update({
        status: "UNDER_REVIEW",
        reviewed_by: profile.id,
      })
      .eq("id", id)
      .eq("status", "SUBMITTED")
      .select(
        `
          id,
          return_number,
          status,
          reviewed_by
        `,
      )
      .single();

    if (updateError || !updatedReturn) {
      throw new Error(
        updateError?.message ||
          "The review could not be started.",
      );
    }

    return Response.json({
      success: true,
      message:
        `${updatedReturn.return_number} is now under review.`,
      return: updatedReturn,
    });
  } catch (error) {
    console.error("Start review failed:", error);

    return Response.json(
      {
        success: false,
        message:
          error instanceof Error
            ? error.message
            : "The review could not be started.",
      },
      {
        status: 500,
      },
    );
  }
}