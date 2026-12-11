"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

interface ActiveNavLinkProps {
  href: string;
  title: string;
}

export function ActiveNavLink({ href, title }: ActiveNavLinkProps) {
  const pathname = usePathname();
  const isActive =
    pathname === href || (href !== "/" && pathname.startsWith(href));

  return (
    <Link
      href={href}
      aria-current={isActive ? "page" : undefined}
      className={cn(
        "px-3 py-2 rounded-md text-sm font-medium transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-growth",
        isActive
          ? "text-brand-growth font-semibold bg-brand-growth-soft"
          : "text-brand-forest hover:text-brand-growth hover:bg-brand-ivory"
      )}
    >
      {title}
    </Link>
  );
}