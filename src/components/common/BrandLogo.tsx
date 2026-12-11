import React from "react";
import Image from "next/image";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { siteImages } from "@/config/site-images";

interface BrandLogoProps {
  variant?: "header" | "footer" | "admin" | "icon-only";
  className?: string;
  href?: string;
}

const sizeClasses: Record<NonNullable<BrandLogoProps["variant"]>, string> = {
  header: "w-14 h-14 sm:w-16 sm:h-16",
  footer: "w-16 h-16",
  admin: "w-14 h-14",
  "icon-only": "w-10 h-10",
};

export function BrandLogo({
  variant = "header",
  className,
  href = "/",
}: BrandLogoProps) {
  const isDark = variant === "footer" || variant === "admin";

  const content = (
    <div className={cn("inline-flex items-center group", className)}>
      <div
        className={cn(
          "relative shrink-0 rounded-full overflow-hidden transition-transform duration-200 group-hover:scale-105",
          sizeClasses[variant],
          isDark
            ? "bg-white p-0.5 ring-2 ring-emerald-400/30 shadow-md"
            : "bg-white border border-brand-border shadow-soft"
        )}
      >
        <Image
          src={siteImages.logo.src}
          alt={siteImages.logo.alt}
          fill
          priority={variant === "header"}
          sizes="(max-width: 640px) 56px, 64px"
          className="object-contain rounded-full"
        />
      </div>
    </div>
  );

  if (href) {
    return (
      <Link
        href={href}
        aria-label="Faith Fountain Foundation home"
        className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-growth rounded-md inline-block"
      >
        {content}
      </Link>
    );
  }

  return content;
}
