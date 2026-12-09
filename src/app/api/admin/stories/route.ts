import { NextRequest, NextResponse } from "next/server";
import { getAdminUser } from "@/lib/api/admin";
import { getSql, mapStoryRow } from "@/lib/db";
import { storyFormSchema } from "@/lib/validation/story";
import { revalidateStoryContent } from "@/lib/revalidate-content";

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
    select * from stories order by coalesce(published_at, created_at) desc
  `;

  return NextResponse.json(rows.map(mapStoryRow));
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

  const existing = await sql`select 1 from stories where slug = ${slug} limit 1`;
  if (existing.length > 0) {
    return NextResponse.json(
      {
        error:
          "A story with this URL slug already exists. Choose another slug.",
      },
      { status: 409 }
    );
  }

  const rows = await sql`
    insert into stories (
      slug, title, summary, content, featured_image, category, author,
      published, published_at, created_at, updated_at
    ) values (
      ${slug},
      ${data.title.trim()},
      ${data.summary.trim()},
      ${data.content},
      ${data.featuredImage?.trim() || null},
      ${data.category},
      ${data.author.trim()},
      ${data.published},
      ${data.published ? now : null},
      ${now},
      ${now}
    )
    returning id
  `;

  revalidateStoryContent();

  return NextResponse.json({ id: String(rows[0]!.id) }, { status: 201 });
}
