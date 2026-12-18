"use client";

import { ImageOff } from "lucide-react";
import Image, { type ImageProps } from "next/image";
import { useState } from "react";

type RemotePattern = {
  hostname: string;
  pathname: string;
  search?: string;
};

const remotePatterns: RemotePattern[] = JSON.parse(process.env.CATALOG_IMAGE_PATTERNS ?? "[]");

// next/image rejects malformed and unconfigured sources during render, before
// onError can handle them. The configured paths are exact or end in /**.
function isCatalogImage(src: string) {
  if (!src || /[\x00-\x1f\\]/.test(src)) return false;
  if (src.startsWith("/")) return !src.startsWith("//") && !src.includes("?");
  let url: URL;
  try {
    url = new URL(src);
  } catch {
    return false;
  }
  if (url.protocol !== "https:" || url.port || url.username || url.password) return false;
  return remotePatterns.some(({ hostname, pathname, search }) =>
    url.hostname === hostname &&
    (search === undefined || search === url.search) &&
    (pathname.endsWith("/**")
      ? url.pathname.startsWith(pathname.slice(0, -2))
      : url.pathname === pathname),
  );
}

type Props = Omit<ImageProps, "src" | "onError"> & { src: string };

export default function CatalogImage({ src, alt, ...props }: Props) {
  const [failed, setFailed] = useState<string>();
  const source = src.trim();
  if (failed === source || !isCatalogImage(source)) {
    return (
      <span
        role={alt ? "img" : undefined}
        aria-label={alt || undefined}
        aria-hidden={!alt}
        className="absolute inset-0 flex items-center justify-center text-brand-text-muted"
      >
        <ImageOff className="size-6" aria-hidden="true" />
      </span>
    );
  }
  return <Image {...props} src={source} alt={alt} onError={() => setFailed(source)} />;
}
