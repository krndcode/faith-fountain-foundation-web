import { NextRequest, NextResponse } from "next/server";
import { getAdminUser } from "@/lib/api/admin";
import { getSql, mapProgramRow } from "@/lib/db";
import { revalidateProgramContent } from "@/lib/revalidate-content";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: NextRequest, context: RouteContext) {
  const admin = await getAdminUser();
  if (!admin) {
    return NextResponse.json(
      { error: "Administrator access required." },
      { status: 401 }
    );
  }

  const { id } = await context.params;
  const sql = getSql();
  const rows = await sql`
    select * from programs where id = ${id} limit 1
  `;

  if (!rows[0]) {
    return NextResponse.json({ error: "Program not found." }, { status: 404 });
  }

  return NextResponse.json(mapProgramRow(rows[0]));
}

/**
 * Update a program.
 *
 * Accepts either `{ active: boolean }` (visibility toggle) or the full program
 * payload used by the edit form.
 */
export async function PUT(request: NextRequest, context: RouteContext) {
  const admin = await getAdminUser();
  if (!admin) {
    return NextResponse.json(
      { error: "Administrator access required." },
      { status: 401 }
    );
  }

  const { id } = await context.params;
  const body = await request.json().catch(() => null);

  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const sql = getSql();

  if (typeof body.active === "boolean" && body.title === undefined) {
    const rows = await sql`
      update programs set active = ${body.active}, updated_at = now()
      where id = ${id}
      returning id
    `;

    if (!rows[0]) {
      return NextResponse.json({ error: "Program not found." }, { status: 404 });
    }

    revalidateProgramContent();

    return NextResponse.json({ success: true });
  }

  const slug = String(body.slug || "").trim().toLowerCase();
  const title = String(body.title || "").trim();
  const shortDescription = String(body.shortDescription || "").trim();
  const fullDescription = String(body.fullDescription || "").trim();
  const howToSupport = String(body.howToSupport || "").trim();
  const imageKey = String(body.imageKey || "educationSupport");
  const active = Boolean(body.active);
  const objectives = Array.isArray(body.objectives) ? body.objectives.map(String) : [];
  const activities = Array.isArray(body.activities) ? body.activities.map(String) : [];

  if (!/^[a-z0-9-]+$/.test(slug)) {
    return NextResponse.json(
      {
        error:
          "URL slug must contain only lowercase letters, numbers, and hyphens.",
      },
      { status: 400 }
    );
  }

  if (!title || !shortDescription || !fullDescription) {
    return NextResponse.json(
      {
        error:
          "Title, short description, and full description are required.",
      },
      { status: 400 }
    );
  }

  const duplicate = await sql`
    select 1 from programs where slug = ${slug} and id <> ${id} limit 1
  `;
  if (duplicate.length > 0) {
    return NextResponse.json(
      { error: "A program with this URL slug already exists." },
      { status: 409 }
    );
  }

  const rows = await sql`
    update programs set
      slug = ${slug},
      title = ${title},
      short_description = ${shortDescription},
      full_description = ${fullDescription},
      objectives = ${JSON.stringify(objectives)}::jsonb,
      activities = ${JSON.stringify(activities)}::jsonb,
      how_to_support = ${howToSupport},
      image_key = ${imageKey},
      active = ${active},
      updated_at = now()
    where id = ${id}
    returning id
  `;

  if (!rows[0]) {
    return NextResponse.json({ error: "Program not found." }, { status: 404 });
  }

  revalidateProgramContent();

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

  const { id } = await context.params;
  const sql = getSql();
  const rows = await sql`
    delete from programs where id = ${id} returning id
  `;

  if (!rows[0]) {
    return NextResponse.json({ error: "Program not found." }, { status: 404 });
  }

  revalidateProgramContent();

  return NextResponse.json({ success: true });
}
