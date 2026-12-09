import { NextResponse } from "next/server";
import { getAdminUser } from "@/lib/api/admin";
import { getSql, mapDonationRow } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  const admin = await getAdminUser();
  if (!admin) {
    return NextResponse.json(
      { error: "Administrator access required." },
      { status: 401 }
    );
  }

  const sql = getSql();
  const rows = await sql`
    select * from donations order by created_at desc
  `;

  return NextResponse.json(rows.map(mapDonationRow));
}
