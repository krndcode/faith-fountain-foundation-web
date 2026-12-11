import React from "react";
import { Metadata } from "next";
import { getPublishedStories } from "@/lib/content";
import { PageHero } from "@/components/common/PageHero";
import { NewsBlog } from "@/components/news/NewsBlog";
import { EmptyState } from "@/components/common/States";
import { CallToAction } from "@/components/common/CallToAction";

export const metadata: Metadata = {
  title: "News and Stories | Field Reports & Updates",
  description:
    "Read the latest field reports, donation updates, and community stories from Faith Fountain Foundation in Canada and Ghana.",
  alternates: { canonical: "/news" },
  openGraph: {
    title: "News and Stories | Faith Fountain Foundation",
    description:
      "Latest field reports and community stories.",
    images: ["/images/hero.png"],
  },
  twitter: { card: "summary_large_image" },
};

// Always read the latest published stories so new admin posts appear
// immediately instead of waiting for a cached page to expire.
export const dynamic = "force-dynamic";

export default async function NewsPage() {
  const stories = await getPublishedStories();

  return (
    <div>
      <PageHero
        badge="Field Reports"
        title="News and Stories"
        description="Stay updated with our latest community outreach initiatives, school distributions, and foundation milestones."
        breadcrumb={[{ label: "News & Stories" }]}
      />

      <section className="bg-brand-ivory/50 py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          {stories.length === 0 ? (
            <EmptyState
              title="No Stories Published Yet"
              message="New field reports and activity updates will be published soon. Please check back shortly or connect with us on Facebook."
              actionHref="/"
              actionLabel="Return to Homepage"
            />
          ) : (
            <NewsBlog stories={stories} />
          )}
        </div>
      </section>

      <CallToAction />
    </div>
  );
}
