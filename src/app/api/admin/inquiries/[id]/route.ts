import { NextRequest, NextResponse } from "next/server";
import { getAdminUser } from "@/lib/api/admin";
import { getSql } from "@/lib/db";

export const dynamic = "force-dynamic";

type RouteContext = { params: { id: string } };

const ALLOWED_STATUSES = new Set(["new", "reviewed", "responded"]);

export async function PUT(request: NextRequest, context: RouteContext) {
  const admin = await getAdminUser();
  if (!admin) {
    return NextResponse.json(
      { error: "Administrator access required." },
      { status: 401 }
    );
  }

  const body = await request.json().catch(() => null);
  const status = String(body?.status || "");

  if (!ALLOWED_STATUSES.has(status)) {
    return NextResponse.json(
      { error: "Status must be new, reviewed, or responded." },
      { status: 400 }
    );
  }

  const sql = getSql();
  const rows = await sql`
    update inquiries set status = ${status}
    where id = ${context.params.id}
    returning id
  `;

  if (!rows[0]) {
    return NextResponse.json({ error: "Inquiry not found." }, { status: 404 });
  }

  return NextResponse.json({ success: true });
}

export async function DELETE(_request: NextRequest, context: RouteContext) {
  const admin = await getAdminUser();
  if (!admin) {
    return NextResponse.json(
      { error: "Administrator access required." },
      { status: 401 }
    );
  }

  const sql = getSql();
  const rows = await sql`
    delete from inquiries where id = ${context.params.id} returning id
  `;

  if (!rows[0]) {
    return NextResponse.json({ error: "Inquiry not found." }, { status: 404 });
  }

  return NextResponse.json({ success: true });
}
