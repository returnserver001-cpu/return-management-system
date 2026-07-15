import { createClient } from "@/lib/supabase/server";

type RouteContext = {
  params: Promise<{
    id: string;
  }>;
};

type CollectRequest = {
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

    const body = (await request.json()) as CollectRequest;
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

    if (profile.role !== "DELIVERY") {
      return Response.json(
        {
          success: false,
          message:
            "Only a delivery officer can mark a return as collected.",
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
      .select(
        `
          id,
          return_number,
          status,
          assigned_to
        `,
      )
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

    if (returnRecord.status !== "ASSIGNED_FOR_COLLECTION") {
      return Response.json(
        {
          success: false,
          message:
            "Only an assigned return can be marked as collected.",
        },
        {
          status: 409,
        },
      );
    }

    if (returnRecord.assigned_to !== profile.id) {
      return Response.json(
        {
          success: false,
          message:
            "This return request is assigned to another delivery officer.",
        },
        {
          status: 403,
        },
      );
    }

    const collectedAt = new Date().toISOString();

    const {
      data: updatedReturn,
      error: updateError,
    } = await supabase
      .from("returns")
      .update({
        status: "COLLECTED",
        collected_at: collectedAt,
        collection_remarks: remarks || null,
      })
      .eq("id", id)
      .eq("status", "ASSIGNED_FOR_COLLECTION")
      .eq("assigned_to", profile.id)
      .select(
        `
          id,
          return_number,
          status,
          collected_at,
          collection_remarks
        `,
      )
      .single();

    if (updateError || !updatedReturn) {
      throw new Error(
        updateError?.message ||
          "The collection confirmation could not be saved.",
      );
    }

    return Response.json({
      success: true,
      message:
        `${updatedReturn.return_number} marked as collected by ${profile.full_name}.`,
      return: updatedReturn,
    });
  } catch (error) {
    console.error("Mark as collected failed:", error);

    return Response.json(
      {
        success: false,
        message:
          error instanceof Error
            ? error.message
            : "The collection confirmation could not be saved.",
      },
      {
        status: 500,
      },
    );
  }
}