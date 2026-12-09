"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  subscribeToStories,
  setStoryPublished,
  deleteStory,
  seedStarterStories,
} from "@/lib/admin-data";
import { Story } from "@/types";
import { formatDate } from "@/lib/utils";
import { LoadingState, ErrorState } from "@/components/common/States";
import {
  PlusCircle,
  Edit,
  Eye,
  CheckCircle,
  XCircle,
  FileText,
  Search,
  Trash2,
  Loader2,
  AlertCircle,
  Database,
} from "lucide-react";

export default function AdminStoriesPage() {
  const [stories, setStories] = useState<Story[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [seeding, setSeeding] = useState(false);
  const [seedMessage, setSeedMessage] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    setLoading(true);
    setError(null);

    let unsubscribe: () => void = () => {};

    try {
      unsubscribe = subscribeToStories(
        (data) => {
          if (cancelled) return;
          setStories(data);
          setLoading(false);
        },
        (err) => {
          if (cancelled) return;
          setError(err.message || "Could not load stories.");
          setLoading(false);
        }
      );
    } catch (err: any) {
      setError(err?.message || "Could not load stories.");
      setLoading(false);
    }

    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, []);

  const togglePublish = async (story: Story) => {
    setPendingId(story.id);
    setActionError(null);

    try {
      await setStoryPublished(story.id, !story.published);
    } catch (err: any) {
      setActionError(err?.message || "Could not update the story status.");
    } finally {
      setPendingId(null);
    }
  };

  const handleDelete = async (story: Story) => {
    const confirmed = window.confirm(
      `Delete “${story.title}”? This cannot be undone.`
    );
    if (!confirmed) return;

    setPendingId(story.id);
    setActionError(null);

    try {
      await deleteStory(story.id);
    } catch (err: any) {
      setActionError(err?.message || "Could not delete the story.");
    } finally {
      setPendingId(null);
    }
  };

  const handleSeed = async () => {
    setSeeding(true);
    setActionError(null);
    setSeedMessage(null);

    try {
      const count = await seedStarterStories();
      setSeedMessage(`${count} starter stories imported successfully.`);
    } catch (err: any) {
      setActionError(err?.message || "Could not import starter stories.");
    } finally {
      setSeeding(false);
    }
  };

  const filteredStories = stories.filter((story) => {
    const term = searchTerm.toLowerCase();
    return (
      story.title.toLowerCase().includes(term) ||
      story.category.toLowerCase().includes(term) ||
      story.slug.toLowerCase().includes(term)
    );
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-2xl sm:text-3xl font-bold text-brand-forest">
            News &amp; Field Stories
          </h1>
          <p className="text-xs text-brand-charcoal-muted mt-1">
            Create, edit, and publish verified updates and community reports.
          </p>
        </div>

        <Link
          href="/admin/stories/new"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-brand-growth hover:bg-brand-growth-hover text-white font-semibold text-sm shadow-soft transition-colors"
        >
          <PlusCircle className="w-4 h-4" />
          Write New Story
        </Link>
      </div>

      {(actionError || seedMessage) && (
        <div
          className={`p-3.5 rounded-lg border flex items-start gap-2.5 text-xs ${
            actionError
              ? "bg-red-50 border-red-200 text-red-800"
              : "bg-emerald-50 border-emerald-200 text-emerald-800"
          }`}
        >
          {actionError ? (
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          ) : (
            <CheckCircle className="w-4 h-4 shrink-0 mt-0.5" />
          )}
          <span>{actionError || seedMessage}</span>
        </div>
      )}

      {/* Search Bar */}
      <div className="relative max-w-md">
        <span className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-brand-charcoal-muted">
          <Search className="w-4 h-4" />
        </span>
        <input
          type="text"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          placeholder="Search by title, category, or slug..."
          className="w-full pl-9 pr-4 py-2 rounded-lg border border-brand-border text-sm text-brand-charcoal focus:outline-none focus:ring-2 focus:ring-brand-growth bg-white"
        />
      </div>

      {loading ? (
        <LoadingState message="Loading stories from Neon Postgres..." />
      ) : error ? (
        <ErrorState
          title="Could not load stories"
          message={error}
          onRetry={() => window.location.reload()}
        />
      ) : stories.length === 0 ? (
        <div className="bg-white rounded-2xl border border-brand-border shadow-soft p-10 text-center space-y-4">
          <div className="w-14 h-14 rounded-full bg-brand-ivory text-brand-growth flex items-center justify-center mx-auto">
            <FileText className="w-7 h-7" />
          </div>
          <div className="space-y-1">
            <h2 className="font-serif text-xl font-bold text-brand-forest">
              No stories yet
            </h2>
            <p className="text-sm text-brand-charcoal-muted max-w-md mx-auto">
              Publish your first story, or import the starter stories that are
              currently shown on the public website.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
            <button
              type="button"
              onClick={handleSeed}
              disabled={seeding}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-brand-border text-brand-forest text-sm font-semibold hover:bg-brand-ivory transition-colors disabled:opacity-50"
            >
              {seeding ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Database className="w-4 h-4" />
              )}
              {seeding ? "Importing..." : "Import Starter Stories"}
            </button>
            <Link
              href="/admin/stories/new"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-brand-growth text-white text-sm font-semibold hover:bg-brand-growth-hover transition-colors"
            >
              <PlusCircle className="w-4 h-4" />
              Write New Story
            </Link>
          </div>
        </div>
      ) : filteredStories.length === 0 ? (
        <div className="bg-white rounded-2xl border border-brand-border shadow-soft p-10 text-center">
          <p className="text-sm font-medium text-brand-charcoal-muted">
            No stories match “{searchTerm}”.
          </p>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-brand-border shadow-soft overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-brand-charcoal">
              <thead className="bg-brand-ivory text-brand-forest text-xs uppercase font-bold border-b border-brand-border">
                <tr>
                  <th className="py-3.5 px-4 sm:px-6">Title &amp; Summary</th>
                  <th className="py-3.5 px-4">Category</th>
                  <th className="py-3.5 px-4">Published Date</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4 sm:px-6 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-brand-border/60">
                {filteredStories.map((story) => {
                  const isPending = pendingId === story.id;

                  return (
                    <tr
                      key={story.id}
                      className="hover:bg-brand-ivory/30 transition-colors"
                    >
                      <td className="py-4 px-4 sm:px-6 max-w-xs sm:max-w-md">
                        <p className="font-semibold text-brand-forest line-clamp-1">
                          {story.title}
                        </p>
                        <p className="text-xs text-brand-charcoal-muted line-clamp-1 mt-0.5">
                          {story.summary}
                        </p>
                        <p className="text-[11px] text-brand-charcoal-muted font-mono mt-0.5">
                          /news/{story.slug}
                        </p>
                      </td>
                      <td className="py-4 px-4 whitespace-nowrap">
                        <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-brand-ivory border border-brand-border text-brand-forest">
                          {story.category}
                        </span>
                      </td>
                      <td className="py-4 px-4 whitespace-nowrap text-xs text-brand-charcoal-muted">
                        {formatDate(story.publishedAt || story.createdAt)}
                      </td>
                      <td className="py-4 px-4 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => togglePublish(story)}
                          disabled={isPending}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold transition-colors disabled:opacity-50 ${
                            story.published
                              ? "bg-emerald-100 text-emerald-800 hover:bg-emerald-200"
                              : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                          }`}
                          title={
                            story.published
                              ? "Click to unpublish"
                              : "Click to publish"
                          }
                        >
                          {isPending ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : story.published ? (
                            <CheckCircle className="w-3.5 h-3.5 text-emerald-600" />
                          ) : (
                            <XCircle className="w-3.5 h-3.5 text-gray-500" />
                          )}
                          {story.published ? "Published" : "Draft"}
                        </button>
                      </td>
                      <td className="py-4 px-4 sm:px-6 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1">
                          {story.published && (
                            <Link
                              href={`/news/${story.slug}`}
                              target="_blank"
                              className="p-1.5 text-brand-charcoal-muted hover:text-brand-growth transition-colors"
                              title="View Public Story"
                            >
                              <Eye className="w-4 h-4" />
                            </Link>
                          )}
                          <Link
                            href={`/admin/stories/${story.id}/edit`}
                            className="p-1.5 text-brand-charcoal-muted hover:text-brand-growth transition-colors"
                            title="Edit Story"
                          >
                            <Edit className="w-4 h-4" />
                          </Link>
                          <button
                            type="button"
                            onClick={() => handleDelete(story)}
                            disabled={isPending}
                            className="p-1.5 text-brand-charcoal-muted hover:text-red-600 transition-colors disabled:opacity-50"
                            title="Delete Story"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {!loading && !error && stories.length > 0 && (
        <p className="text-[11px] text-brand-charcoal-muted">
          {stories.length} total {stories.length === 1 ? "story" : "stories"} ·{" "}
          {stories.filter((story) => story.published).length} published
        </p>
      )}
    </div>
  );
}
