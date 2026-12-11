"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { storyFormSchema, StoryFormData } from "@/lib/validation/story";
import { slugify } from "@/lib/utils";
import { isSupportedStoryImage } from "@/lib/images";
import { createStory, updateStory, uploadStoryImage } from "@/lib/admin-data";
import type { Story } from "@/types";
import {
  ArrowLeft,
  Save,
  Loader2,
  CheckCircle2,
  UploadCloud,
  X,
  AlertCircle,
  ExternalLink,
} from "lucide-react";

interface StoryFormProps {
  story?: Story;
  storyId?: string;
}

export function StoryForm({ story, storyId }: StoryFormProps) {
  const router = useRouter();
  const isEditing = Boolean(storyId);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [imageError, setImageError] = useState<string | null>(null);
  const [autoSlug, setAutoSlug] = useState(!isEditing);

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors },
  } = useForm<StoryFormData>({
    resolver: zodResolver(storyFormSchema),
    defaultValues: {
      title: story?.title || "",
      slug: story?.slug || "",
      category: story?.category || "Education",
      author: story?.author || "Faith Fountain Foundation Team",
      summary: story?.summary || "",
      content: story?.content || "",
      published: story?.published ?? true,
      featuredImage: story?.featuredImage || "",
    },
  });

  const titleField = register("title");
  const featuredImage = watch("featuredImage");
  const previewImage = isSupportedStoryImage(featuredImage)
    ? featuredImage.trim()
    : "";

  const handleTitleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    titleField.onChange(event);
    if (autoSlug) {
      setValue("slug", slugify(event.target.value), { shouldValidate: true });
    }
  };

  const handleImageUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setIsUploading(true);
    setImageError(null);

    try {
      const url = await uploadStoryImage(file);
      setValue("featuredImage", url, { shouldValidate: true });
    } catch (error: any) {
      setImageError(error?.message || "Could not upload the image.");
    } finally {
      setIsUploading(false);
      event.target.value = "";
    }
  };

  const onSubmit = async (data: StoryFormData) => {
    setIsSubmitting(true);
    setSubmitError(null);

    try {
      if (storyId) {
        await updateStory(storyId, data);
      } else {
        await createStory(data);
      }

      setSuccess(true);
      setTimeout(() => {
        router.push("/admin/stories");
        router.refresh();
      }, 900);
    } catch (error: any) {
      setSubmitError(
        error?.message ||
          "The story could not be saved. Check your permissions and try again."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <Link
          href="/admin/stories"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-forest hover:text-brand-growth"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Stories
        </Link>

        {isEditing && story?.published && (
          <Link
            href={`/news/${story.slug}`}
            target="_blank"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-growth hover:underline"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            View Public Story
          </Link>
        )}
      </div>

      <div className="bg-white rounded-2xl border border-brand-border p-6 sm:p-10 shadow-soft">
        <div className="mb-6 border-b border-brand-border pb-4">
          <h1 className="font-serif text-2xl font-bold text-brand-forest">
            {isEditing ? "Edit Activity Story" : "Write New Activity Story"}
          </h1>
          <p className="text-xs text-brand-charcoal-muted mt-1">
            Document verified outreach distributions, orphanage deliveries, or
            foundation milestones.
          </p>
        </div>

        {success ? (
          <div className="py-12 text-center space-y-3">
            <CheckCircle2 className="w-12 h-12 text-brand-growth mx-auto" />
            <h3 className="font-serif text-xl font-bold text-brand-forest">
              Story Saved Successfully
            </h3>
            <p className="text-sm text-brand-charcoal-muted">
              Redirecting you to the stories list...
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
            {submitError && (
              <div
                role="alert"
                className="p-4 bg-red-50 border border-red-200 rounded-lg flex items-start gap-2.5 text-xs text-red-800"
              >
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                <span>{submitError}</span>
              </div>
            )}

            {/* Title */}
            <div>
              <label
                htmlFor="story-title"
                className="block text-xs font-bold uppercase tracking-wider text-brand-forest mb-1.5"
              >
                Story Title <span className="text-red-500">*</span>
              </label>
              <input
                id="story-title"
                type="text"
                {...titleField}
                onChange={handleTitleChange}
                placeholder="e.g. Distribution of Learning Materials to Local Schools"
                className="w-full px-4 py-2.5 rounded-lg border border-brand-border text-sm text-brand-charcoal focus:outline-none focus:ring-2 focus:ring-brand-growth bg-white"
              />
              {errors.title && (
                <p className="mt-1 text-xs text-red-600 font-medium">
                  {errors.title.message}
                </p>
              )}
            </div>

            {/* Slug */}
            <div>
              <label
                htmlFor="story-slug"
                className="block text-xs font-bold uppercase tracking-wider text-brand-forest mb-1.5"
              >
                URL Slug <span className="text-red-500">*</span>
              </label>
              <input
                id="story-slug"
                type="text"
                {...register("slug", {
                  onChange: () => setAutoSlug(false),
                })}
                placeholder="e.g. distribution-learning-materials-local-schools"
                className="w-full px-4 py-2.5 rounded-lg border border-brand-border text-sm font-mono text-brand-charcoal focus:outline-none focus:ring-2 focus:ring-brand-growth bg-brand-ivory/30"
              />
              <p className="mt-1 text-[11px] text-brand-charcoal-muted">
                The story will be published at /news/&lt;slug&gt;. Slugs must be unique.
              </p>
              {errors.slug && (
                <p className="mt-1 text-xs text-red-600 font-medium">
                  {errors.slug.message}
                </p>
              )}
            </div>

            {/* Category & Author */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              <div>
                <label
                  htmlFor="story-category"
                  className="block text-xs font-bold uppercase tracking-wider text-brand-forest mb-1.5"
                >
                  Category <span className="text-red-500">*</span>
                </label>
                <select
                  id="story-category"
                  {...register("category")}
                  className="w-full px-4 py-2.5 rounded-lg border border-brand-border text-sm text-brand-charcoal focus:outline-none focus:ring-2 focus:ring-brand-growth bg-white"
                >
                  <option value="Education">Education</option>
                  <option value="Children in Care">Children in Care</option>
                  <option value="Community Relief">Community Relief</option>
                  <option value="Healthcare Assistance">Healthcare Assistance</option>
                  <option value="Gospel Outreach">Gospel Outreach</option>
                  <option value="General News">General News</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="story-author"
                  className="block text-xs font-bold uppercase tracking-wider text-brand-forest mb-1.5"
                >
                  Author Attribution <span className="text-red-500">*</span>
                </label>
                <input
                  id="story-author"
                  type="text"
                  {...register("author")}
                  className="w-full px-4 py-2.5 rounded-lg border border-brand-border text-sm text-brand-charcoal focus:outline-none focus:ring-2 focus:ring-brand-growth bg-white"
                />
                {errors.author && (
                  <p className="mt-1 text-xs text-red-600 font-medium">
                    {errors.author.message}
                  </p>
                )}
              </div>
            </div>

            {/* Featured Image */}
            <div className="space-y-3">
              <span className="block text-xs font-bold uppercase tracking-wider text-brand-forest">
                Featured Image
              </span>

              <div className="flex flex-col sm:flex-row gap-4">
                <div
                  className="relative w-full sm:w-56 h-32 rounded-xl border border-brand-border bg-brand-ivory bg-cover bg-center overflow-hidden shrink-0"
                  style={
                    previewImage
                      ? { backgroundImage: `url("${previewImage}")` }
                      : undefined
                  }
                >
                  {!previewImage && (
                    <div className="absolute inset-0 flex flex-col items-center justify-center text-brand-charcoal-muted text-xs gap-1.5 px-3 text-center">
                      <UploadCloud className="w-6 h-6" />
                      <span>
                        {featuredImage
                          ? "Preview unavailable — this link is not an image file"
                          : "No image selected"}
                      </span>
                    </div>
                  )}
                </div>

                <div className="flex-1 space-y-3">
                  <div className="flex flex-wrap items-center gap-3">
                    <label
                      htmlFor="story-image"
                      className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-brand-border text-sm font-semibold cursor-pointer transition-colors ${
                        isUploading
                          ? "opacity-50 pointer-events-none"
                          : "text-brand-forest hover:bg-brand-ivory"
                      }`}
                    >
                      {isUploading ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <UploadCloud className="w-4 h-4" />
                      )}
                      {isUploading ? "Uploading..." : "Upload Image"}
                    </label>
                    <input
                      id="story-image"
                      type="file"
                      accept="image/*"
                      onChange={handleImageUpload}
                      disabled={isUploading}
                      className="sr-only"
                    />

                    {featuredImage && (
                      <button
                        type="button"
                        onClick={() => setValue("featuredImage", "")}
                        className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-lg border border-red-200 text-red-700 text-xs font-semibold hover:bg-red-50"
                      >
                        <X className="w-3.5 h-3.5" />
                        Remove
                      </button>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="story-image-url"
                      className="block text-[11px] font-semibold text-brand-charcoal-muted mb-1"
                    >
                      Or paste an image URL
                    </label>
                    <input
                      id="story-image-url"
                      type="url"
                      {...register("featuredImage")}
                      placeholder="https://..."
                      className="w-full px-3 py-2 rounded-lg border border-brand-border text-xs text-brand-charcoal focus:outline-none focus:ring-2 focus:ring-brand-growth bg-white"
                    />
                    {errors.featuredImage && (
                      <p className="mt-1 text-xs text-red-600 font-medium">
                        {errors.featuredImage.message}
                      </p>
                    )}
                  </div>

                  {imageError && (
                    <p className="text-xs text-red-600 font-medium">{imageError}</p>
                  )}
                  <p className="text-[11px] text-brand-charcoal-muted">
                    Upload a JPG, PNG, WebP, GIF, or AVIF file (maximum 5 MB), or
                    paste a direct image file URL from your Neon Storage bucket.
                    Web page links are not supported.
                  </p>
                </div>
              </div>
            </div>

            {/* Summary */}
            <div>
              <label
                htmlFor="story-summary"
                className="block text-xs font-bold uppercase tracking-wider text-brand-forest mb-1.5"
              >
                Brief Summary <span className="text-red-500">*</span>
              </label>
              <textarea
                id="story-summary"
                rows={2}
                {...register("summary")}
                placeholder="A concise overview shown on story preview cards..."
                className="w-full px-4 py-2.5 rounded-lg border border-brand-border text-sm text-brand-charcoal focus:outline-none focus:ring-2 focus:ring-brand-growth bg-white"
              />
              {errors.summary && (
                <p className="mt-1 text-xs text-red-600 font-medium">
                  {errors.summary.message}
                </p>
              )}
            </div>

            {/* Full Content */}
            <div>
              <label
                htmlFor="story-content"
                className="block text-xs font-bold uppercase tracking-wider text-brand-forest mb-1.5"
              >
                Article Content <span className="text-red-500">*</span>
              </label>
              <textarea
                id="story-content"
                rows={10}
                {...register("content")}
                placeholder="Write the full report narrative. Separate paragraphs with a blank line..."
                className="w-full px-4 py-3 rounded-lg border border-brand-border text-sm text-brand-charcoal focus:outline-none focus:ring-2 focus:ring-brand-growth bg-white leading-relaxed"
              />
              {errors.content && (
                <p className="mt-1 text-xs text-red-600 font-medium">
                  {errors.content.message}
                </p>
              )}
            </div>

            {/* Published Checkbox */}
            <div className="flex items-center gap-2.5 pt-2">
              <input
                id="story-published"
                type="checkbox"
                {...register("published")}
                className="w-4 h-4 rounded border-brand-border text-brand-growth focus:ring-brand-growth"
              />
              <label
                htmlFor="story-published"
                className="text-xs font-semibold text-brand-forest cursor-pointer"
              >
                Publish immediately to the public website
              </label>
            </div>

            {/* Actions */}
            <div className="pt-4 border-t border-brand-border flex items-center justify-end gap-3">
              <Link
                href="/admin/stories"
                className="px-5 py-2.5 rounded-lg border border-brand-border text-brand-forest text-sm font-semibold hover:bg-brand-ivory transition-colors"
              >
                Cancel
              </Link>
              <button
                type="submit"
                disabled={isSubmitting || isUploading}
                className="px-6 py-2.5 rounded-lg bg-brand-growth hover:bg-brand-growth-hover text-white text-sm font-bold shadow-soft transition-colors flex items-center gap-2 disabled:opacity-50"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Saving...
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4" />
                    {isEditing ? "Update Story" : "Save Story"}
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
