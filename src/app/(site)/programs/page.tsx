import React from "react";
import { Metadata } from "next";
import { getPrograms } from "@/lib/content";
import { PageHero } from "@/components/common/PageHero";
import { ProgramCard } from "@/components/programs/ProgramCard";
import { CallToAction } from "@/components/common/CallToAction";
import { SectionHeading } from "@/components/common/SectionHeading";
import {
  FadeIn,
  StaggerContainer,
  StaggerItem,
} from "@/components/motion/MotionWrapper";

export const revalidate = 60; // reflect admin edits within a minute

export const metadata: Metadata = {
  title: "Our Programs | Education, Community, Children & Gospel Outreach",
  description:
    "Explore the charitable programs of Faith Fountain Foundation, providing school learning materials, community relief, orphanage support, hospital bill assistance, and gospel ministry.",
  alternates: { canonical: "/programs" },
  openGraph: {
    title: "Our Programs | Faith Fountain Foundation",
    description:
      "Charitable programs supporting education, community, children and gospel outreach.",
    images: ["/images/hero.png"],
  },
  twitter: { card: "summary_large_image" },
};

export default async function ProgramsPage() {
  const programs = await getPrograms();

  return (
    <div>
      <PageHero
        badge="Pathways of Service"
        title="Our Dedicated Programs"
        description="Faith in action through practical, compassionate assistance designed to meet immediate human needs and open opportunities for the future."
        breadcrumb={[{ label: "Our Programs" }]}
      />

      <section className="py-20 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <FadeIn direction="up">
            <SectionHeading
              tagline="Christian Service in Action"
              title="Meeting Needs, Sharing Hope"
              subtitle="Each program addresses verified challenges faced by vulnerable children, families, and communities in Ghana."
              className="mb-14"
            />
          </FadeIn>

          <StaggerContainer className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {programs.map((program) => (
              <StaggerItem key={program.id}>
                <ProgramCard program={program} />
              </StaggerItem>
            ))}
          </StaggerContainer>
        </div>
      </section>

      <CallToAction
        title="Help Support a Program Today"
        description="Your financial support or donation of items directly equips children with school materials, provides food for orphanages, and relieves medical distress."
      />
    </div>
  );
}
