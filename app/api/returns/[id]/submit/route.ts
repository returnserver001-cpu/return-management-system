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
          message: "You must log in before submitting a return.",
        },
        { status: 401 },
      );
    }

    const userId = claimsData.claims.sub as string;

    const {
      data: returnRecord,
      error: returnError,
    } = await supabase
      .from("returns")
      .select("id, requester_id, return_number, status")
      .eq("id", id)
      .single();

    if (returnError || !returnRecord) {
      return Response.json(
        {
          success: false,
          message: "Return request was not found.",
        },
        { status: 404 },
      );
    }

    if (returnRecord.requester_id !== userId) {
      return Response.json(
        {
          success: false,
          message: "Only the requester can submit this return.",
        },
        { status: 403 },
      );
    }

    if (returnRecord.status !== "DRAFT") {
      return Response.json(
        {
          success: false,
          message: "Only a Draft return request can be submitted.",
        },
        { status: 409 },
      );
    }

    const submittedAt = new Date().toISOString();

    const {
      data: updatedReturn,
      error: updateError,
    } = await supabase
      .from("returns")
      .update({
        status: "SUBMITTED",
        submitted_at: submittedAt,
      })
      .eq("id", id)
      .eq("status", "DRAFT")
      .select("id, return_number, status, submitted_at")
      .single();

    if (updateError || !updatedReturn) {
      throw new Error(
        updateError?.message ||
          "The return request could not be submitted.",
      );
    }

    return Response.json({
      success: true,
      message: `${updatedReturn.return_number} submitted successfully.`,
      return: updatedReturn,
    });
  } catch (error) {
    console.error("Return submission failed:", error);

    return Response.json(
      {
        success: false,
        message:
          error instanceof Error
            ? error.message
            : "The return request could not be submitted.",
      },
      { status: 500 },
    );
  }
}