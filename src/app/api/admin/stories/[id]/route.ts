import { NextRequest, NextResponse } from "next/server";
import { getAdminUser } from "@/lib/api/admin";
import { getSql, mapStoryRow } from "@/lib/db";
import { storyFormSchema } from "@/lib/validation/story";
import { revalidateStoryContent } from "@/lib/revalidate-content";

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
    select * from stories where id = ${id} limit 1
  `;

  if (!rows[0]) {
    return NextResponse.json({ error: "Story not found." }, { status: 404 });
  }

  return NextResponse.json(mapStoryRow(rows[0]));
}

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
  const validation = storyFormSchema.safeParse(body);

  if (!validation.success) {
    return NextResponse.json(
      {
        error: "Validation failed",
        details: validation.error.flatten().fieldErrors,
      },
      { status: 400 }
    );
  }

  const data = validation.data;
  const slug = data.slug.trim().toLowerCase();
  const now = new Date().toISOString();
  const sql = getSql();

  const duplicate = await sql`
    select 1 from stories where slug = ${slug} and id <> ${id} limit 1
  `;
  if (duplicate.length > 0) {
    return NextResponse.json(
      {
        error:
          "A story with this URL slug already exists. Choose another slug.",
      },
      { status: 409 }
    );
  }

  const rows = await sql`
    update stories set
      slug = ${slug},
      title = ${data.title.trim()},
      summary = ${data.summary.trim()},
      content = ${data.content},
      featured_image = ${data.featuredImage?.trim() || null},
      category = ${data.category},
      author = ${data.author.trim()},
      published = ${data.published},
      published_at = case
        when ${data.published} then coalesce(published_at, ${now}::timestamptz)
        else published_at
      end,
      updated_at = ${now}
    where id = ${id}
    returning id
  `;

  if (!rows[0]) {
    return NextResponse.json({ error: "Story not found." }, { status: 404 });
  }

  revalidateStoryContent();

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
    delete from stories where id = ${id} returning id
  `;

  if (!rows[0]) {
    return NextResponse.json({ error: "Story not found." }, { status: 404 });
  }

  revalidateStoryContent();

  return NextResponse.json({ success: true });
}
