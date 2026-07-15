import { createClient } from "@/lib/supabase/server";

type RouteContext = {
  params: Promise<{
    id: string;
  }>;
};

type AssignRequest = {
  officerId?: string;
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

    const body = (await request.json()) as AssignRequest;

    const officerId = body.officerId?.trim();
    const remarks = body.remarks?.trim() || "";

    if (!officerId) {
      return Response.json(
        {
          success: false,
          message: "Please select a delivery officer.",
        },
        {
          status: 400,
        },
      );
    }

    const {
      data: adminProfile,
      error: adminError,
    } = await supabase
      .from("profiles")
      .select("id, role")
      .eq("id", userId)
      .single();

    if (adminError || !adminProfile) {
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

    if (adminProfile.role !== "ADMIN") {
      return Response.json(
        {
          success: false,
          message:
            "Only an administrator can assign collection work.",
        },
        {
          status: 403,
        },
      );
    }

    const {
      data: officer,
      error: officerError,
    } = await supabase
      .from("profiles")
      .select(
        `
          id,
          employee_id,
          full_name,
          role
        `,
      )
      .eq("id", officerId)
      .single();

    if (
      officerError ||
      !officer ||
      officer.role !== "DELIVERY"
    ) {
      return Response.json(
        {
          success: false,
          message:
            "The selected delivery officer is invalid.",
        },
        {
          status: 400,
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

    if (returnRecord.status !== "APPROVED") {
      return Response.json(
        {
          success: false,
          message:
            "Only an Approved return can be assigned for collection.",
        },
        {
          status: 409,
        },
      );
    }

    const assignedAt = new Date().toISOString();

    const {
      data: updatedReturn,
      error: updateError,
    } = await supabase
      .from("returns")
      .update({
        status: "ASSIGNED_FOR_COLLECTION",
        assigned_to: officer.id,
        assigned_at: assignedAt,
        assignment_remarks: remarks || null,
      })
      .eq("id", id)
      .eq("status", "APPROVED")
      .select(
        `
          id,
          return_number,
          status,
          assigned_to,
          assigned_at,
          assignment_remarks
        `,
      )
      .single();

    if (updateError || !updatedReturn) {
      throw new Error(
        updateError?.message ||
          "The collection assignment could not be saved.",
      );
    }

    return Response.json({
      success: true,
      message:
        `${updatedReturn.return_number} assigned to ${officer.full_name}.`,
      return: updatedReturn,
    });
  } catch (error) {
    console.error("Collection assignment failed:", error);

    return Response.json(
      {
        success: false,
        message:
          error instanceof Error
            ? error.message
            : "The collection assignment could not be saved.",
      },
      {
        status: 500,
      },
    );
  }
}