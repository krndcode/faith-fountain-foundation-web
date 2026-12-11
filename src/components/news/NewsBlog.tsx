"use client";

import React, { useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import type { Story } from "@/types";
import { formatDate } from "@/lib/utils";
import { getStoryImageSrc } from "@/lib/images";
import {
  ArrowRight,
  CalendarDays,
  Heart,
  Search,
  UserRound,
  X,
} from "lucide-react";

interface NewsBlogProps {
  stories: Story[];
}

function storyDate(story: Story): string {
  return story.publishedAt || story.createdAt;
}

function storyImage(story: Story): string {
  return getStoryImageSrc(story.featuredImage);
}

export function NewsBlog({ stories }: NewsBlogProps) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All");

  const categories = useMemo(() => {
    const counts = new Map<string, number>();
    for (const story of stories) {
      counts.set(story.category, (counts.get(story.category) ?? 0) + 1);
    }

    return [
      { name: "All", count: stories.length },
      ...Array.from(counts, ([name, count]) => ({ name, count })).sort((a, b) =>
        a.name.localeCompare(b.name)
      ),
    ];
  }, [stories]);

  const normalizedQuery = query.trim().toLowerCase();
  const isFiltering = category !== "All" || normalizedQuery.length > 0;

  const filtered = useMemo(() => {
    return stories.filter((story) => {
      const matchesCategory =
        category === "All" || story.category === category;
      const matchesQuery =
        !normalizedQuery ||
        [story.title, story.summary, story.category, story.author].some((value) =>
          value.toLowerCase().includes(normalizedQuery)
        );

      return matchesCategory && matchesQuery;
    });
  }, [stories, category, normalizedQuery]);

  const featured = !isFiltering ? filtered[0] : undefined;
  const posts = featured ? filtered.slice(1) : filtered;
  const recentStories = stories
    .filter((story) => story.slug !== featured?.slug)
    .slice(0, 4);

  const resetFilters = () => {
    setQuery("");
    setCategory("All");
  };

  return (
    <div>
      {/* Featured story */}
      {featured && (
        <article className="group grid overflow-hidden rounded-2xl border border-brand-border bg-white shadow-soft lg:grid-cols-2">
          <Link
            href={`/news/${featured.slug}`}
            className="relative block aspect-[16/10] overflow-hidden bg-brand-ivory lg:aspect-auto lg:min-h-[440px]"
          >
            <Image
              src={storyImage(featured)}
              alt={featured.title}
              fill
              priority
              sizes="(max-width: 1024px) 100vw, 50vw"
              className="object-cover transition-transform duration-700 group-hover:scale-105"
            />
            <span className="absolute left-5 top-5 inline-flex items-center rounded-full bg-white/95 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.16em] text-brand-forest shadow-sm">
              Featured Story
            </span>
          </Link>

          <div className="flex flex-col justify-center p-6 sm:p-8 lg:p-10">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-brand-charcoal-muted">
              <span className="inline-flex items-center rounded-full bg-brand-growth-soft px-3 py-1 font-semibold text-brand-growth">
                {featured.category}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CalendarDays className="h-3.5 w-3.5 text-brand-growth" />
                <time dateTime={storyDate(featured)}>
                  {formatDate(storyDate(featured))}
                </time>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <UserRound className="h-3.5 w-3.5 text-brand-growth" />
                {featured.author}
              </span>
            </div>

            <h2 className="mt-5 font-serif text-3xl font-bold leading-tight text-brand-forest sm:text-4xl">
              <Link
                href={`/news/${featured.slug}`}
                className="transition-colors hover:text-brand-growth"
              >
                {featured.title}
              </Link>
            </h2>

            <p className="mt-4 line-clamp-4 text-base leading-relaxed text-brand-charcoal-muted">
              {featured.summary}
            </p>

            <div className="mt-8">
              <Link
                href={`/news/${featured.slug}`}
                className="inline-flex items-center gap-2 rounded-lg bg-brand-forest px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-brand-forest-light"
              >
                Read the full story
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </article>
      )}

      <div className="mt-12 grid gap-12 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0">
          {/* Section header + search */}
          <div className="flex flex-col gap-4 border-b border-brand-border pb-5 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-brand-growth">
                The Journal
              </p>
              <h2 className="mt-1 font-serif text-2xl font-bold text-brand-forest sm:text-3xl">
                {isFiltering ? "Search Results" : "Latest Articles"}
              </h2>
            </div>

            <div className="relative w-full sm:max-w-xs">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-brand-charcoal-muted" />
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search stories..."
                aria-label="Search stories"
                className="w-full rounded-lg border border-brand-border bg-white py-2.5 pl-9 pr-9 text-sm text-brand-charcoal placeholder:text-brand-charcoal-muted/70 focus:border-brand-growth focus:outline-none focus:ring-2 focus:ring-brand-growth/30"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full p-1 text-brand-charcoal-muted transition-colors hover:bg-brand-ivory hover:text-brand-forest"
                  aria-label="Clear search"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Category filters */}
          <div className="mt-5 flex flex-wrap gap-2">
            {categories.map((item) => {
              const active = category === item.name;
              return (
                <button
                  key={item.name}
                  type="button"
                  onClick={() => setCategory(item.name)}
                  aria-pressed={active}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                    active
                      ? "border-brand-growth bg-brand-growth text-white"
                      : "border-brand-border bg-white text-brand-charcoal hover:border-brand-growth/40 hover:text-brand-forest"
                  }`}
                >
                  {item.name}
                  <span
                    className={`text-[10px] font-bold ${
                      active ? "text-white/80" : "text-brand-charcoal-muted"
                    }`}
                  >
                    {item.count}
                  </span>
                </button>
              );
            })}
          </div>

          <p className="mt-4 text-xs text-brand-charcoal-muted">
            Showing {filtered.length}{" "}
            {filtered.length === 1 ? "article" : "articles"}
            {category !== "All" ? ` in ${category}` : ""}
            {normalizedQuery ? ` for “${query.trim()}”` : ""}
          </p>

          {/* Post grid */}
          {posts.length > 0 ? (
            <div className="mt-8 grid gap-8 sm:grid-cols-2">
              {posts.map((story) => (
                <BlogPostCard key={story.id} story={story} />
              ))}
            </div>
          ) : (
            <div className="mt-8 rounded-2xl border border-dashed border-brand-border bg-white p-10 text-center">
              <p className="font-serif text-lg font-bold text-brand-forest">
                {isFiltering ? "No matching stories" : "More stories coming soon"}
              </p>
              <p className="mx-auto mt-2 max-w-sm text-sm text-brand-charcoal-muted">
                {isFiltering
                  ? "Try a different search term or category to find the update you are looking for."
                  : "New field reports and foundation updates are published here as they happen."}
              </p>
              {isFiltering && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="mt-5 inline-flex items-center gap-2 rounded-lg border border-brand-border px-4 py-2 text-sm font-semibold text-brand-forest transition-colors hover:bg-brand-ivory"
                >
                  Clear filters
                </button>
              )}
            </div>
          )}
        </div>

        {/* Sidebar */}
        <aside className="space-y-8">
          {recentStories.length > 0 && (
            <div className="rounded-2xl border border-brand-border bg-white p-6 shadow-soft">
              <h3 className="font-serif text-lg font-bold text-brand-forest">
                Recent Stories
              </h3>
              <ul className="mt-4 space-y-4">
                {recentStories.map((story) => (
                  <li key={story.id}>
                    <Link
                      href={`/news/${story.slug}`}
                      className="group flex gap-3"
                    >
                      <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-lg bg-brand-ivory">
                        <Image
                          src={storyImage(story)}
                          alt=""
                          fill
                          sizes="64px"
                          className="object-cover transition-transform duration-300 group-hover:scale-105"
                        />
                      </div>
                      <div className="min-w-0">
                        <p className="text-[11px] font-semibold uppercase tracking-wide text-brand-growth">
                          {formatDate(storyDate(story))}
                        </p>
                        <p className="mt-0.5 line-clamp-2 text-sm font-semibold leading-snug text-brand-forest transition-colors group-hover:text-brand-growth">
                          {story.title}
                        </p>
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="rounded-2xl bg-brand-forest p-6 text-white shadow-soft">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-emerald-300">
              <Heart className="h-5 w-5 fill-current" />
            </span>
            <h3 className="mt-4 font-serif text-xl font-bold leading-snug">
              Stories of hope, powered by supporters.
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-white/75">
              Every report on this page began with a gift, a volunteer, or a
              prayer. Help us write the next one.
            </p>
            <Link
              href="/donate"
              className="mt-5 inline-flex items-center gap-2 rounded-lg bg-brand-growth px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-brand-growth-hover"
            >
              Support Our Work
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </aside>
      </div>
    </div>
  );
}

function BlogPostCard({ story }: { story: Story }) {
  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-2xl border border-brand-border bg-white shadow-soft transition-all duration-300 hover:-translate-y-1 hover:shadow-card">
      <Link
        href={`/news/${story.slug}`}
        className="relative block aspect-[16/10] overflow-hidden bg-brand-ivory"
      >
        <Image
          src={storyImage(story)}
          alt={story.title}
          fill
          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
          className="object-cover transition-transform duration-500 group-hover:scale-105"
        />
        <span className="absolute left-4 top-4 rounded-full bg-white/95 px-3 py-1 text-[11px] font-bold uppercase tracking-wide text-brand-forest shadow-sm">
          {story.category}
        </span>
      </Link>

      <div className="flex flex-1 flex-col p-6">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-brand-charcoal-muted">
          <span className="inline-flex items-center gap-1.5">
            <CalendarDays className="h-3.5 w-3.5 text-brand-growth" />
            <time dateTime={storyDate(story)}>
              {formatDate(storyDate(story))}
            </time>
          </span>
          <span className="inline-flex min-w-0 items-center gap-1.5">
            <UserRound className="h-3.5 w-3.5 shrink-0 text-brand-growth" />
            <span className="truncate">{story.author}</span>
          </span>
        </div>

        <h3 className="mt-3 font-serif text-xl font-bold leading-snug text-brand-forest">
          <Link
            href={`/news/${story.slug}`}
            className="transition-colors hover:text-brand-growth"
          >
            {story.title}
          </Link>
        </h3>

        <p className="mt-3 line-clamp-3 text-sm leading-relaxed text-brand-charcoal-muted">
          {story.summary}
        </p>

        <Link
          href={`/news/${story.slug}`}
          className="mt-auto inline-flex items-center gap-2 pt-5 text-sm font-semibold text-brand-growth transition-colors hover:text-brand-growth-hover"
        >
          Read story
          <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
        </Link>
      </div>
    </article>
  );
}
