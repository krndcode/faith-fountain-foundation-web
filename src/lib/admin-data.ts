"use client";

/**
 * Client-side data helpers for the administrator dashboard.
 *
 * Every call goes through an authenticated route under `/api/admin/*`. The
 * route handlers validate the Neon Auth session and the administrator email
 * allowlist, so these functions can never read or write data on behalf of an
 * anonymous visitor.
 *
 * "Subscriptions" are polling loops with a shared mutation notifier: after a
 * write, every mounted subscription refreshes immediately instead of waiting
 * for the next interval.
 */

import type {
  DonationRecord,
  Inquiry,
  Program,
  SiteSettings,
  Story,
} from "@/types";
import { defaultSiteSettings } from "@/config/site-settings";
import type { StoryFormData } from "@/lib/validation/story";

export type Unsubscribe = () => void;

const POLL_INTERVAL_MS = 15000;
const changeListeners = new Set<() => void>();

/** Ask every active subscription to refresh now. */
export function notifyChange() {
  changeListeners.forEach((listener) => listener());
}

async function parseError(response: Response): Promise<string> {
  const data = await response.json().catch(() => null);
  if (data && typeof data.error === "string") return data.error;
  return `Request failed (${response.status}).`;
}

async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers || {}),
    },
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error(await parseError(response));
  }

  return (await response.json()) as T;
}

async function apiOrNull<T>(path: string): Promise<T | null> {
  const response = await fetch(path, { cache: "no-store" });

  if (response.status === 404) {
    return null;
  }

  if (!response.ok) {
    throw new Error(await parseError(response));
  }

  return (await response.json()) as T;
}

function subscribe<T>(
  fetcher: () => Promise<T>,
  onData: (value: T) => void,
  onError?: (error: Error) => void
): Unsubscribe {
  let cancelled = false;
  let inFlight = false;

  const load = async () => {
    if (cancelled || inFlight) return;
    inFlight = true;

    try {
      const value = await fetcher();
      if (!cancelled) onData(value);
    } catch (error) {
      if (!cancelled) {
        onError?.(
          error instanceof Error ? error : new Error("Could not load data.")
        );
      }
    } finally {
      inFlight = false;
    }
  };

  const refresh = () => {
    void load();
  };

  changeListeners.add(refresh);
  void load();

  const timer = setInterval(refresh, POLL_INTERVAL_MS);

  return () => {
    cancelled = true;
    clearInterval(timer);
    changeListeners.delete(refresh);
  };
}

function sortByCreatedDesc<T extends { createdAt?: string }>(items: T[]): T[] {
  return [...items].sort((a, b) => {
    const aTime = new Date(a.createdAt || 0).getTime();
    const bTime = new Date(b.createdAt || 0).getTime();
    return bTime - aTime;
  });
}

/* -------------------------------------------------------------------------- */
/* Subscriptions                                                              */
/* -------------------------------------------------------------------------- */

export function subscribeToStories(
  onData: (stories: Story[]) => void,
  onError?: (error: Error) => void
): Unsubscribe {
  return subscribe(() => api<Story[]>("/api/admin/stories"), onData, onError);
}

export function subscribeToPrograms(
  onData: (programs: Program[]) => void,
  onError?: (error: Error) => void
): Unsubscribe {
  return subscribe(() => api<Program[]>("/api/admin/programs"), onData, onError);
}

export function subscribeToInquiries(
  onData: (inquiries: Inquiry[]) => void,
  onError?: (error: Error) => void
): Unsubscribe {
  return subscribe(
    () => api<Inquiry[]>("/api/admin/inquiries"),
    (inquiries) => onData(sortByCreatedDesc(inquiries)),
    onError
  );
}

export function subscribeToDonations(
  onData: (donations: DonationRecord[]) => void,
  onError?: (error: Error) => void
): Unsubscribe {
  return subscribe(
    () => api<DonationRecord[]>("/api/admin/donations"),
    (donations) => onData(sortByCreatedDesc(donations)),
    onError
  );
}

export function subscribeToSiteSettings(
  onData: (settings: SiteSettings) => void,
  onError?: (error: Error) => void
): Unsubscribe {
  return subscribe(
    () => api<SiteSettings>("/api/admin/settings"),
    (settings) => {
      onData({
        ...settings,
        supportedCurrencies:
          settings.supportedCurrencies?.length > 0
            ? settings.supportedCurrencies
            : [...defaultSiteSettings.supportedCurrencies],
      });
    },
    onError
  );
}

/* -------------------------------------------------------------------------- */
/* Stories                                                                    */
/* -------------------------------------------------------------------------- */

export async function getStoryById(id: string): Promise<Story | null> {
  return apiOrNull<Story>(`/api/admin/stories/${encodeURIComponent(id)}`);
}

export async function isStorySlugTaken(
  slug: string,
  excludeId?: string
): Promise<boolean> {
  const stories = await api<Story[]>("/api/admin/stories");
  const normalized = slug.trim().toLowerCase();
  return stories.some(
    (story) => story.slug === normalized && story.id !== excludeId
  );
}

export async function createStory(data: StoryFormData): Promise<string> {
  const result = await api<{ id: string }>("/api/admin/stories", {
    method: "POST",
    body: JSON.stringify(data),
  });

  notifyChange();
  return result.id;
}

export async function updateStory(
  id: string,
  data: StoryFormData
): Promise<void> {
  await api(`/api/admin/stories/${encodeURIComponent(id)}`, {
    method: "PUT",
    body: JSON.stringify(data),
  });

  notifyChange();
}

export async function setStoryPublished(
  id: string,
  published: boolean
): Promise<void> {
  const story = await getStoryById(id);
  if (!story) throw new Error("Story not found.");

  await updateStory(id, {
    title: story.title,
    slug: story.slug,
    summary: story.summary,
    content: story.content,
    category: story.category,
    author: story.author,
    published,
    featuredImage: story.featuredImage || "",
  });
}

export async function deleteStory(id: string): Promise<void> {
  await api(`/api/admin/stories/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });

  notifyChange();
}

export async function seedStarterStories(): Promise<number> {
  const result = await api<{ stories?: number }>("/api/admin/seed", {
    method: "POST",
    body: JSON.stringify({ type: "stories" }),
  });

  notifyChange();
  return result.stories ?? 0;
}

/* -------------------------------------------------------------------------- */
/* Programs                                                                   */
/* -------------------------------------------------------------------------- */

export async function getProgramById(id: string): Promise<Program | null> {
  return apiOrNull<Program>(`/api/admin/programs/${encodeURIComponent(id)}`);
}

export async function setProgramActive(
  id: string,
  active: boolean
): Promise<void> {
  await api(`/api/admin/programs/${encodeURIComponent(id)}`, {
    method: "PUT",
    body: JSON.stringify({ active }),
  });

  notifyChange();
}

export async function updateProgram(
  id: string,
  data: Omit<Program, "id">
): Promise<void> {
  await api(`/api/admin/programs/${encodeURIComponent(id)}`, {
    method: "PUT",
    body: JSON.stringify(data),
  });

  notifyChange();
}

export async function createProgram(
  data: Omit<Program, "id">
): Promise<string> {
  const result = await api<{ id: string }>("/api/admin/programs", {
    method: "POST",
    body: JSON.stringify(data),
  });
  notifyChange();
  return result.id;
}

export async function deleteProgram(id: string): Promise<void> {
  await api(`/api/admin/programs/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
  notifyChange();
}

export async function seedStarterPrograms(): Promise<number> {
  const result = await api<{ programs?: number }>("/api/admin/seed", {
    method: "POST",
    body: JSON.stringify({ type: "programs" }),
  });

  notifyChange();
  return result.programs ?? 0;
}

/* -------------------------------------------------------------------------- */
/* Inquiries                                                                  */
/* -------------------------------------------------------------------------- */

export async function updateInquiryStatus(
  id: string,
  status: Inquiry["status"]
): Promise<void> {
  await api(`/api/admin/inquiries/${encodeURIComponent(id)}`, {
    method: "PUT",
    body: JSON.stringify({ status }),
  });

  notifyChange();
}

export async function deleteInquiry(id: string): Promise<void> {
  await api(`/api/admin/inquiries/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });

  notifyChange();
}

/* -------------------------------------------------------------------------- */
/* Settings                                                                   */
/* -------------------------------------------------------------------------- */

export async function saveSiteSettings(
  settings: Omit<SiteSettings, "id" | "updatedAt">
): Promise<void> {
  await api("/api/admin/settings", {
    method: "PUT",
    body: JSON.stringify(settings),
  });

  notifyChange();
}

/* -------------------------------------------------------------------------- */
/* Object storage                                                             */
/* -------------------------------------------------------------------------- */

export async function uploadStoryImage(file: File): Promise<string> {
  if (!file.type.startsWith("image/")) {
    throw new Error("Please select an image file (JPG, PNG, WebP, or GIF).");
  }

  if (file.size > 5 * 1024 * 1024) {
    throw new Error("Image must be 5 MB or smaller.");
  }

  const form = new FormData();
  form.append("file", file);

  const response = await fetch("/api/admin/upload", {
    method: "POST",
    body: form,
  });

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    throw new Error(
      (data && typeof data.error === "string" && data.error) ||
        "Could not upload the image."
    );
  }

  return String(data.url);
}
