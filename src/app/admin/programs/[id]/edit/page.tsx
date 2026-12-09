"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { getProgramById, updateProgram } from "@/lib/admin-data";
import { LoadingState, ErrorState } from "@/components/common/States";
import { siteImages, SiteImageKey } from "@/config/site-images";
import { slugify } from "@/lib/utils";
import type { Program } from "@/types";
import {
  ArrowLeft,
  Save,
  Loader2,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
} from "lucide-react";

const programImageKeys: SiteImageKey[] = [
  "educationSupport",
  "communitySupport",
  "childrenInCare",
  "hospitalAssistance",
  "gospelOutreach",
  "schoolConstruction",
  "smallBusinessEmpowerment",
  "newsPlaceholder",
];

interface ProgramFormState {
  title: string;
  slug: string;
  shortDescription: string;
  fullDescription: string;
  objectives: string;
  activities: string;
  howToSupport: string;
  imageKey: string;
  active: boolean;
}

function toFormState(program: Program): ProgramFormState {
  return {
    title: program.title,
    slug: program.slug,
    shortDescription: program.shortDescription,
    fullDescription: program.fullDescription,
    objectives: program.objectives.join("\n"),
    activities: program.activities.join("\n"),
    howToSupport: program.howToSupport,
    imageKey: program.imageKey,
    active: program.active,
  };
}

export default function EditProgramPage({
  params,
}: {
  params: { id: string };
}) {
  const router = useRouter();
  const [program, setProgram] = useState<Program | null>(null);
  const [form, setForm] = useState<ProgramFormState | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [autoSlug, setAutoSlug] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoading(true);
      setLoadError(null);

      try {
        const result = await getProgramById(params.id);
        if (cancelled) return;
        setProgram(result);
        setForm(result ? toFormState(result) : null);
      } catch (err: any) {
        if (!cancelled) {
          setLoadError(err?.message || "Could not load this program.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();

    return () => {
      cancelled = true;
    };
  }, [params.id, reloadKey]);

  const updateField = <K extends keyof ProgramFormState>(
    key: K,
    value: ProgramFormState[K]
  ) => {
    setForm((current) => (current ? { ...current, [key]: value } : current));
    setSaveError(null);
    setSaved(false);
  };

  const handleTitleChange = (value: string) => {
    setForm((current) => {
      if (!current) return current;
      return {
        ...current,
        title: value,
        slug: autoSlug ? slugify(value) : current.slug,
      };
    });
    setSaveError(null);
    setSaved(false);
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!program || !form) return;

    if (!form.title.trim()) {
      setSaveError("Program title is required.");
      return;
    }
    if (!/^[a-z0-9-]+$/.test(form.slug.trim())) {
      setSaveError(
        "URL slug must contain only lowercase letters, numbers, and hyphens."
      );
      return;
    }
    if (!form.shortDescription.trim()) {
      setSaveError("A short description is required.");
      return;
    }

    setIsSaving(true);
    setSaveError(null);
    setSaved(false);

    try {
      await updateProgram(program.id, {
        slug: form.slug.trim(),
        title: form.title.trim(),
        shortDescription: form.shortDescription.trim(),
        fullDescription: form.fullDescription.trim(),
        objectives: form.objectives
          .split("\n")
          .map((line) => line.trim())
          .filter(Boolean),
        activities: form.activities
          .split("\n")
          .map((line) => line.trim())
          .filter(Boolean),
        howToSupport: form.howToSupport.trim(),
        imageKey: form.imageKey,
        active: form.active,
      });

      setSaved(true);
      setTimeout(() => {
        router.push("/admin/programs");
        router.refresh();
      }, 900);
    } catch (err: any) {
      setSaveError(err?.message || "Could not save this program.");
    } finally {
      setIsSaving(false);
    }
  };

  if (loading) {
    return <LoadingState message="Loading program..." />;
  }

  if (loadError) {
    return (
      <ErrorState
        title="Could not load program"
        message={loadError}
        onRetry={() => setReloadKey((key) => key + 1)}
      />
    );
  }

  if (!program || !form) {
    return (
      <div className="max-w-lg mx-auto text-center py-16 space-y-4">
        <h1 className="font-serif text-2xl font-bold text-brand-forest">
          Program not found
        </h1>
        <p className="text-sm text-brand-charcoal-muted">
          This program may have been deleted, or it no longer exists in Neon Postgres.
        </p>
        <Link
          href="/admin/programs"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-growth hover:underline"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Programs
        </Link>
      </div>
    );
  }

  const image = siteImages[(form.imageKey as SiteImageKey) || "educationSupport"];

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <Link
          href="/admin/programs"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-forest hover:text-brand-growth"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Programs
        </Link>

        {program.active && (
          <Link
            href={`/programs/${program.slug}`}
            target="_blank"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-growth hover:underline"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            View Public Page
          </Link>
        )}
      </div>

      <div className="bg-white rounded-2xl border border-brand-border p-6 sm:p-10 shadow-soft">
        <div className="mb-6 border-b border-brand-border pb-4">
          <h1 className="font-serif text-2xl font-bold text-brand-forest">
            Edit Program
          </h1>
          <p className="text-xs text-brand-charcoal-muted mt-1">
            Update the public content and visibility of this program.
          </p>
        </div>

        {saved ? (
          <div className="py-12 text-center space-y-3">
            <CheckCircle2 className="w-12 h-12 text-brand-growth mx-auto" />
            <h3 className="font-serif text-xl font-bold text-brand-forest">
              Program Updated Successfully
            </h3>
            <p className="text-sm text-brand-charcoal-muted">
              Redirecting you to the programs list...
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-6">
            {saveError && (
              <div
                role="alert"
                className="p-4 bg-red-50 border border-red-200 rounded-lg flex items-start gap-2.5 text-xs text-red-800"
              >
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                <span>{saveError}</span>
              </div>
            )}

            <div>
              <label
                htmlFor="program-title"
                className="block text-xs font-bold uppercase tracking-wider text-brand-forest mb-1.5"
              >
                Program Title <span className="text-red-500">*</span>
              </label>
              <input
                id="program-title"
                type="text"
                value={form.title}
                onChange={(event) => handleTitleChange(event.target.value)}
                className="w-full px-4 py-2.5 rounded-lg border border-brand-border text-sm text-brand-charcoal focus:outline-none focus:ring-2 focus:ring-brand-growth bg-white"
              />
            </div>

            <div>
              <label
                htmlFor="program-slug"
                className="block text-xs font-bold uppercase tracking-wider text-brand-forest mb-1.5"
              >
                URL Slug <span className="text-red-500">*</span>
              </label>
              <input
                id="program-slug"
                type="text"
                value={form.slug}
                onChange={(event) => {
                  setAutoSlug(false);
                  updateField("slug", event.target.value);
                }}
                className="w-full px-4 py-2.5 rounded-lg border border-brand-border text-sm font-mono text-brand-charcoal focus:outline-none focus:ring-2 focus:ring-brand-growth bg-brand-ivory/30"
              />
              <p className="mt-1 text-[11px] text-brand-charcoal-muted">
                The program is published at /programs/&lt;slug&gt;.
              </p>
            </div>

            <div>
              <label
                htmlFor="program-short"
                className="block text-xs font-bold uppercase tracking-wider text-brand-forest mb-1.5"
              >
                Short Description <span className="text-red-500">*</span>
              </label>
              <textarea
                id="program-short"
                rows={2}
                value={form.shortDescription}
                onChange={(event) =>
                  updateField("shortDescription", event.target.value)
                }
                className="w-full px-4 py-2.5 rounded-lg border border-brand-border text-sm text-brand-charcoal focus:outline-none focus:ring-2 focus:ring-brand-growth bg-white"
              />
              <p className="mt-1 text-[11px] text-brand-charcoal-muted">
                Shown on program cards and previews.
              </p>
            </div>

            <div>
              <label
                htmlFor="program-full"
                className="block text-xs font-bold uppercase tracking-wider text-brand-forest mb-1.5"
              >
                Full Description
              </label>
              <textarea
                id="program-full"
                rows={6}
                value={form.fullDescription}
                onChange={(event) =>
                  updateField("fullDescription", event.target.value)
                }
                className="w-full px-4 py-3 rounded-lg border border-brand-border text-sm text-brand-charcoal focus:outline-none focus:ring-2 focus:ring-brand-growth bg-white leading-relaxed"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              <div>
                <label
                  htmlFor="program-objectives"
                  className="block text-xs font-bold uppercase tracking-wider text-brand-forest mb-1.5"
                >
                  Objectives
                </label>
                <textarea
                  id="program-objectives"
                  rows={7}
                  value={form.objectives}
                  onChange={(event) =>
                    updateField("objectives", event.target.value)
                  }
                  className="w-full px-4 py-3 rounded-lg border border-brand-border text-sm text-brand-charcoal focus:outline-none focus:ring-2 focus:ring-brand-growth bg-white leading-relaxed"
                />
                <p className="mt-1 text-[11px] text-brand-charcoal-muted">
                  One objective per line.
                </p>
              </div>

              <div>
                <label
                  htmlFor="program-activities"
                  className="block text-xs font-bold uppercase tracking-wider text-brand-forest mb-1.5"
                >
                  Activities
                </label>
                <textarea
                  id="program-activities"
                  rows={7}
                  value={form.activities}
                  onChange={(event) =>
                    updateField("activities", event.target.value)
                  }
                  className="w-full px-4 py-3 rounded-lg border border-brand-border text-sm text-brand-charcoal focus:outline-none focus:ring-2 focus:ring-brand-growth bg-white leading-relaxed"
                />
                <p className="mt-1 text-[11px] text-brand-charcoal-muted">
                  One activity per line.
                </p>
              </div>
            </div>

            <div>
              <label
                htmlFor="program-support"
                className="block text-xs font-bold uppercase tracking-wider text-brand-forest mb-1.5"
              >
                How to Support
              </label>
              <textarea
                id="program-support"
                rows={3}
                value={form.howToSupport}
                onChange={(event) =>
                  updateField("howToSupport", event.target.value)
                }
                className="w-full px-4 py-2.5 rounded-lg border border-brand-border text-sm text-brand-charcoal focus:outline-none focus:ring-2 focus:ring-brand-growth bg-white"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 items-start">
              <div>
                <label
                  htmlFor="program-image"
                  className="block text-xs font-bold uppercase tracking-wider text-brand-forest mb-1.5"
                >
                  Program Image
                </label>
                <select
                  id="program-image"
                  value={form.imageKey}
                  onChange={(event) => updateField("imageKey", event.target.value)}
                  className="w-full px-4 py-2.5 rounded-lg border border-brand-border text-sm text-brand-charcoal focus:ring-2 focus:ring-brand-growth bg-white"
                >
                  {programImageKeys.map((key) => (
                    <option key={key} value={key}>
                      {siteImages[key].alt}
                    </option>
                  ))}
                </select>
                <div
                  className="mt-3 h-32 rounded-xl border border-brand-border bg-brand-ivory bg-cover bg-center"
                  style={{ backgroundImage: `url("${image.src}")` }}
                  role="img"
                  aria-label={image.alt}
                />
              </div>

              <div className="space-y-4">
                <div className="flex items-center gap-2.5 p-4 rounded-lg border border-brand-border bg-brand-ivory/40">
                  <input
                    id="program-active"
                    type="checkbox"
                    checked={form.active}
                    onChange={(event) =>
                      updateField("active", event.target.checked)
                    }
                    className="w-4 h-4 rounded border-brand-border text-brand-growth focus:ring-brand-growth"
                  />
                  <div>
                    <label
                      htmlFor="program-active"
                      className="text-xs font-semibold text-brand-forest cursor-pointer"
                    >
                      Show this program on the public website
                    </label>
                    <p className="text-[11px] text-brand-charcoal-muted">
                      Hidden programs remain saved but are not listed publicly.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-brand-border flex items-center justify-end gap-3">
              <Link
                href="/admin/programs"
                className="px-5 py-2.5 rounded-lg border border-brand-border text-brand-forest text-sm font-semibold hover:bg-brand-ivory transition-colors"
              >
                Cancel
              </Link>
              <button
                type="submit"
                disabled={isSaving}
                className="px-6 py-2.5 rounded-lg bg-brand-growth hover:bg-brand-growth-hover text-white text-sm font-bold shadow-soft transition-colors flex items-center gap-2 disabled:opacity-50"
              >
                {isSaving ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Saving...
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4" />
                    Update Program
                  </>
                )}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
