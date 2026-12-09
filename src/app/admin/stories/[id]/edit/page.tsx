"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { getStoryById } from "@/lib/admin-data";
import { StoryForm } from "@/components/admin/StoryForm";
import { LoadingState, ErrorState } from "@/components/common/States";
import type { Story } from "@/types";
import { ArrowLeft } from "lucide-react";

export default function EditStoryPage() {
  const { id } = useParams<{ id: string }>();
  const [story, setStory] = useState<Story | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoading(true);
      setError(null);

      try {
        const result = await getStoryById(id);
        if (!cancelled) setStory(result);
      } catch (err: any) {
        if (!cancelled) {
          setError(err?.message || "Could not load this story.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();

    return () => {
      cancelled = true;
    };
  }, [id, reloadKey]);

  if (loading) {
    return <LoadingState message="Loading story..." />;
  }

  if (error) {
    return (
      <ErrorState
        title="Could not load story"
        message={error}
        onRetry={() => setReloadKey((key) => key + 1)}
      />
    );
  }

  if (!story) {
    return (
      <div className="max-w-lg mx-auto text-center py-16 space-y-4">
        <h1 className="font-serif text-2xl font-bold text-brand-forest">
          Story not found
        </h1>
        <p className="text-sm text-brand-charcoal-muted">
          This story may have been deleted, or it no longer exists in Neon Postgres.
        </p>
        <Link
          href="/admin/stories"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-growth hover:underline"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Stories
        </Link>
      </div>
    );
  }

  return <StoryForm story={story} storyId={story.id} />;
}
