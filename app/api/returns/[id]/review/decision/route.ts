import { createClient } from "@/lib/supabase/server";

type RouteContext = {
  params: Promise<{
    id: string;
  }>;
};

type DecisionRequest = {
  decision?: string;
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

    const body = (await request.json()) as DecisionRequest;

    const decision = body.decision?.trim().toUpperCase();
    const remarks = body.remarks?.trim() || "";

    if (
      decision !== "APPROVED" &&
      decision !== "REJECTED"
    ) {
      return Response.json(
        {
          success: false,
          message:
            "Decision must be APPROVED or REJECTED.",
        },
        {
          status: 400,
        },
      );
    }

    if (decision === "REJECTED" && !remarks) {
      return Response.json(
        {
          success: false,
          message:
            "Remarks are required when rejecting a return.",
        },
        {
          status: 400,
        },
      );
    }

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
            "Only an administrator can approve or reject returns.",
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

    if (returnRecord.status !== "UNDER_REVIEW") {
      return Response.json(
        {
          success: false,
          message:
            "Only a return currently Under Review can be approved or rejected.",
        },
        {
          status: 409,
        },
      );
    }

    const reviewedAt = new Date().toISOString();

    const {
      data: updatedReturn,
      error: updateError,
    } = await supabase
      .from("returns")
      .update({
        status: decision,
        reviewed_by: profile.id,
        reviewed_at: reviewedAt,
        review_remarks: remarks || null,
      })
      .eq("id", id)
      .eq("status", "UNDER_REVIEW")
      .select(
        `
          id,
          return_number,
          status,
          reviewed_by,
          reviewed_at,
          review_remarks
        `,
      )
      .single();

    if (updateError || !updatedReturn) {
      throw new Error(
        updateError?.message ||
          "The review decision could not be saved.",
      );
    }

    return Response.json({
      success: true,
      message:
        `${updatedReturn.return_number} ${decision.toLowerCase()} successfully.`,
      return: updatedReturn,
    });
  } catch (error) {
    console.error("Review decision failed:", error);

    return Response.json(
      {
        success: false,
        message:
          error instanceof Error
            ? error.message
            : "The review decision could not be saved.",
      },
      {
        status: 500,
      },
    );
  }
}