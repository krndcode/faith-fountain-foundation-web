import { revalidatePath } from "next/cache";

export function revalidateStoryContent() {
  revalidatePath("/");
  revalidatePath("/news");
  revalidatePath("/news/[slug]", "page");
  revalidatePath("/sitemap.xml");
}

export function revalidateProgramContent() {
  revalidatePath("/");
  revalidatePath("/programs");
  revalidatePath("/programs/[slug]", "page");
  revalidatePath("/sitemap.xml");
}
