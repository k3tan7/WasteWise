"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * The WasteWise brand mark doubles as the home link: clicking it reloads the
 * current page. That needs a click handler, and event handlers cannot be passed
 * from a server component to a client one — so the handler lives here, in a
 * client component, and server pages render `<BrandLink>` with the mark inside.
 */
export function BrandLink({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return (
    <Link
      href="/"
      className={cn("cursor-pointer", className)}
      title="WasteWise — click to reload the page"
      onClick={() => window.location.reload()}
    >
      {children}
    </Link>
  );
}
