import Image from "next/image";
import Link from "next/link";
import { cn } from "@/lib/utils";

const ASSETS = {
  lockup: {
    src: "/brand/nidus-logo.png",
    width: 832,
    height: 406,
    alt: "Nidus Trading",
  },
  mark: {
    src: "/brand/nidus-mark.png",
    width: 939,
    height: 464,
    alt: "Nidus Trading",
  },
} as const;

type LogoProps = {
  variant?: keyof typeof ASSETS;
  className?: string;
  priority?: boolean;
  /** When false, render the image only (for places that are not a home link). */
  linked?: boolean;
};

export function Logo({
  variant = "lockup",
  className,
  priority = false,
  linked = true,
}: LogoProps) {
  const asset = ASSETS[variant];
  const image = (
    <Image
      src={asset.src}
      alt={linked ? "" : asset.alt}
      width={asset.width}
      height={asset.height}
      priority={priority}
      className={cn("h-16 w-auto", className)}
    />
  );

  if (!linked) return image;

  return (
    <Link href="/" aria-label="Nidus Trading, home" className="inline-flex shrink-0 items-center">
      {image}
    </Link>
  );
}
