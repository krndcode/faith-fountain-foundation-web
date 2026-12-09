import { NextRequest, NextResponse } from "next/server";
import { getAdminUser } from "@/lib/api/admin";
import { getSql, mapProgramRow } from "@/lib/db";
import { revalidateProgramContent } from "@/lib/revalidate-content";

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
    select * from programs order by sort_order asc, title asc
  `;

  return NextResponse.json(rows.map(mapProgramRow));
}

export async function POST(request: NextRequest) {
  const admin = await getAdminUser();
  if (!admin) {
    return NextResponse.json(
      { error: "Administrator access required." },
      { status: 401 }
    );
  }

  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const slug = String(body.slug || "").trim().toLowerCase();
  const title = String(body.title || "").trim();
  const shortDescription = String(body.shortDescription || "").trim();
  const fullDescription = String(body.fullDescription || "").trim();
  const howToSupport = String(body.howToSupport || "").trim();
  const imageKey = String(body.imageKey || "educationSupport");
  const active = body.active === false ? false : true;
  const objectives = Array.isArray(body.objectives) ? body.objectives.map(String).map((s: string) => s.trim()).filter(Boolean) : [];
  const activities = Array.isArray(body.activities) ? body.activities.map(String).map((s: string) => s.trim()).filter(Boolean) : [];

  if (!/^[a-z0-9-]+$/.test(slug)) {
    return NextResponse.json(
      { error: "URL slug must contain only lowercase letters, numbers, and hyphens." },
      { status: 400 }
    );
  }
  if (!title || !shortDescription) {
    return NextResponse.json(
      { error: "Title and short description are required." },
      { status: 400 }
    );
  }

  const sql = getSql();
  const duplicate = await sql`select 1 from programs where slug = ${slug} limit 1`;
  if (duplicate.length > 0) {
    return NextResponse.json({ error: "A program with this URL slug already exists." }, { status: 409 });
  }

  const maxRows = await sql`select coalesce(max(sort_order), 0) as max_order from programs`;
  const sortOrder = Number(maxRows[0]?.max_order ?? 0) + 1;

  const rows = await sql`
    insert into programs (
      slug, title, short_description, full_description, objectives, activities,
      how_to_support, image_key, active, sort_order
    ) values (
      ${slug}, ${title}, ${shortDescription}, ${fullDescription},
      ${JSON.stringify(objectives)}::jsonb, ${JSON.stringify(activities)}::jsonb,
      ${howToSupport}, ${imageKey}, ${active}, ${sortOrder}
    )
    returning *
  `;

  revalidateProgramContent();

  return NextResponse.json(mapProgramRow(rows[0]!), { status: 201 });
}
