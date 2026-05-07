"use client";

import { useState } from "react";

export function MenuItemImage({
  src,
  alt,
}: {
  src: string | undefined;
  alt: string;
}) {
  const [failed, setFailed] = useState(false);
  const trimmed = src?.trim();
  const showImg = Boolean(trimmed) && !failed;

  return (
    <div className="relative h-40 w-full bg-stone-100">
      {showImg ? (
        // Native img: avoids Next /_next/image optimizer (often blocks Unsplash in dev / strict networks).
        <img
          src={trimmed}
          alt={alt}
          className="absolute inset-0 h-full w-full object-cover"
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
        />
      ) : (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 text-stone-400 text-xs font-medium px-4 text-center">
          <span className="text-2xl" aria-hidden>
            🍽️
          </span>
          {alt ? (
            <span className="text-stone-500 line-clamp-2">{alt}</span>
          ) : (
            <span>No photo</span>
          )}
        </div>
      )}
    </div>
  );
}
