/**
 * Create the Neon Postgres schema and seed starter content.
 *
 * Usage:
 *   npm run db:setup
 *
 * The script is idempotent:
 * - tables are created with `if not exists`
 * - stories/programs are only seeded when their tables are empty
 * - site settings and administrator allowlist rows use `on conflict do nothing`
 */
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { neon } from "@neondatabase/serverless";
import { initialPrograms } from "../src/config/initial-programs";
import { initialStories } from "../src/config/initial-stories";
import { defaultSiteSettings } from "../src/config/site-settings";

function loadEnvFiles() {
  for (const file of [".env.local", ".env"]) {
    const fullPath = path.resolve(process.cwd(), file);
    if (!existsSync(fullPath)) continue;

    const contents = readFileSync(fullPath, "utf8");

    for (const line of contents.split(/\r?\n/)) {
      const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
      if (!match) continue;

      const key = match[1]!;
      let value = match[2] ?? "";

      if (
        (value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'"))
      ) {
        value = value.slice(1, -1);
      }

      if (process.env[key] === undefined) {
        process.env[key] = value;
      }
    }
  }
}

async function main() {
  loadEnvFiles();

  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error(
      "DATABASE_URL is not set. Run `neon link && neon env pull` first."
    );
  }

  const sql = neon(url);

  console.log("Creating schema...");

  await sql`
    create table if not exists admin_users (
      email text primary key,
      name text,
      created_at timestamptz not null default now()
    )
  `;

  await sql`
    create table if not exists stories (
      id text primary key default gen_random_uuid()::text,
      slug text not null unique,
      title text not null,
      summary text not null default '',
      content text not null default '',
      featured_image text,
      category text not null default 'General News',
      author text not null default 'Faith Fountain Foundation Team',
      published boolean not null default false,
      published_at timestamptz,
      created_at timestamptz not null default now(),
      updated_at timestamptz not null default now()
    )
  `;

  await sql`
    create table if not exists programs (
      id text primary key default gen_random_uuid()::text,
      slug text not null unique,
      title text not null,
      short_description text not null default '',
      full_description text not null default '',
      objectives jsonb not null default '[]'::jsonb,
      activities jsonb not null default '[]'::jsonb,
      how_to_support text not null default '',
      image_key text not null default 'educationSupport',
      active boolean not null default true,
      sort_order integer not null default 0,
      created_at timestamptz not null default now(),
      updated_at timestamptz not null default now()
    )
  `;

  await sql`
    create table if not exists inquiries (
      id text primary key default gen_random_uuid()::text,
      type text not null check (type in ('contact', 'get-involved')),
      name text not null,
      email text not null,
      phone text,
      subject text,
      area_of_interest text,
      message text not null,
      privacy_consent boolean not null default false,
      status text not null default 'new' check (status in ('new', 'reviewed', 'responded')),
      created_at timestamptz not null default now()
    )
  `;

  await sql`
    create table if not exists donations (
      id text primary key default gen_random_uuid()::text,
      paypal_order_id text not null default '',
      paypal_capture_id text not null unique,
      amount numeric(12, 2) not null default 0,
      currency text not null default 'CAD',
      status text not null default 'COMPLETED' check (status in ('COMPLETED', 'PENDING', 'FAILED')),
      donor_email text,
      donor_name text,
      created_at timestamptz not null default now()
    )
  `;

  await sql`
    create table if not exists site_settings (
      id text primary key default 'general',
      paypal_mode text not null default 'sandbox' check (paypal_mode in ('sandbox', 'live')),
      allow_online_donations boolean not null default true,
      supported_currencies jsonb not null default '["CAD","USD","EUR","GBP"]'::jsonb,
      default_currency text not null default 'CAD',
      updated_at timestamptz not null default now()
    )
  `;

  await sql`create index if not exists stories_published_idx on stories (published, published_at desc)`;
  await sql`create index if not exists inquiries_created_at_idx on inquiries (created_at desc)`;
  await sql`create index if not exists donations_created_at_idx on donations (created_at desc)`;

  console.log("Seeding starter content...");

  const storyCountRows = await sql`select count(*)::int as count from stories`;
  const storyCount = Number(storyCountRows[0]?.count ?? 0);

  if (storyCount === 0) {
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
      `;
    }
    console.log(`  + ${initialStories.length} stories`);
  } else {
    console.log(`  = stories already present (${storyCount})`);
  }

  const programCountRows = await sql`select count(*)::int as count from programs`;
  const programCount = Number(programCountRows[0]?.count ?? 0);

  if (programCount === 0) {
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
      `;
    }
    console.log(`  + ${initialPrograms.length} programs`);
  } else {
    console.log(`  = programs already present (${programCount})`);
  }

  await sql`
    insert into site_settings (
      id, paypal_mode, allow_online_donations, supported_currencies,
      default_currency
    ) values (
      'general', ${defaultSiteSettings.paypalMode},
      ${defaultSiteSettings.allowOnlineDonations},
      ${JSON.stringify(defaultSiteSettings.supportedCurrencies)}::jsonb,
      ${defaultSiteSettings.defaultCurrency}
    )
    on conflict (id) do nothing
  `;
  console.log("  = site settings ready");

  const adminEmails = (process.env.ADMIN_EMAILS || process.env.INITIAL_ADMIN_EMAIL || "")
    .split(",")
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean);

  for (const email of adminEmails) {
    await sql`
      insert into admin_users (email)
      values (${email})
      on conflict (email) do nothing
    `;
    console.log(`  = administrator allowlisted: ${email}`);
  }

  console.log("\nDatabase setup complete.");
}

main().catch((error) => {
  console.error("\nDatabase setup failed:", error);
  process.exit(1);
});
