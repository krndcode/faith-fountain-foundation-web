import { NextRequest, NextResponse } from "next/server";
import { getAdminUser } from "@/lib/api/admin";
import { getSql } from "@/lib/db";
import { initialStories } from "@/config/initial-stories";
import { initialPrograms } from "@/config/initial-programs";
import {
  revalidateProgramContent,
  revalidateStoryContent,
} from "@/lib/revalidate-content";

export const dynamic = "force-dynamic";

/**
 * Import the starter content shipped with the repository. Refuses to run when
 * the target table already has rows so an administrator cannot accidentally
 * create duplicates.
 */
export async function POST(request: NextRequest) {
  const admin = await getAdminUser();
  if (!admin) {
    return NextResponse.json(
      { error: "Administrator access required." },
      { status: 401 }
    );
  }

  const body = await request.json().catch(() => ({}));
  const type = String(body?.type || "all");
  const sql = getSql();
  const result: { stories?: number; programs?: number } = {};

  if (type === "stories" || type === "all") {
    const existing = await sql`select count(*)::int as count from stories`;
    if (Number(existing[0]?.count ?? 0) > 0) {
      return NextResponse.json(
        {
          error:
            "Stories already exist. Starter stories were not imported.",
        },
        { status: 409 }
      );
    }

    for (const story of initialStories) {
      await sql`
        insert into stories (
          id, slug, title, summary, content, featured_image, category, author,
          published, published_at, created_at, updated_at
        ) values (
          ${story.id}, ${story.slug}, ${story.title}, ${story.summary},
          ${story.content}, ${story.featuredImage || null}, ${story.category},
          ${story.author}, ${story.published},
          ${story.published ? story.publishedAt || story.createdAt : null},
          ${story.createdAt}, ${story.updatedAt}
        )
        on conflict (slug) do nothing
      `;
    }

    result.stories = initialStories.length;
    revalidateStoryContent();
  }

  if (type === "programs" || type === "all") {
    const existing = await sql`select count(*)::int as count from programs`;
    if (Number(existing[0]?.count ?? 0) > 0) {
      return NextResponse.json(
        {
          error:
            "Programs already exist. Starter programs were not imported.",
        },
        { status: 409 }
      );
    }

    for (let index = 0; index < initialPrograms.length; index++) {
      const program = initialPrograms[index]!;
      await sql`
        insert into programs (
          id, slug, title, short_description, full_description, objectives,
          activities, how_to_support, image_key, active, sort_order
        ) values (
          ${program.id}, ${program.slug}, ${program.title},
          ${program.shortDescription}, ${program.fullDescription},
          ${JSON.stringify(program.objectives)}::jsonb,
          ${JSON.stringify(program.activities)}::jsonb,
          ${program.howToSupport}, ${program.imageKey}, ${program.active},
          ${index}
        )
        on conflict (slug) do nothing
      `;
    }

    result.programs = initialPrograms.length;
    revalidateProgramContent();
  }

  return NextResponse.json(result);
}
