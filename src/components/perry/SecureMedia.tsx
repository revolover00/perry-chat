import { forwardRef, useEffect, useState, type ImgHTMLAttributes, type VideoHTMLAttributes } from "react";
import { resolveMediaUrl } from "@/lib/media-helpers";

/** Resolves a stored media URL into a short-lived signed URL (private bucket). */
export function useSignedUrl(url: string | null | undefined) {
  const [src, setSrc] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    if (!url) {
      setSrc(null);
      return;
    }
    resolveMediaUrl(url).then((r) => {
      if (alive) setSrc(r);
    });
    return () => {
      alive = false;
    };
  }, [url]);

  return src;
}

export function SecureImg({
  url,
  ...rest
}: { url: string | null | undefined } & Omit<ImgHTMLAttributes<HTMLImageElement>, "src">) {
  const src = useSignedUrl(url);
  if (!src) return <div className="h-full w-full animate-pulse bg-muted" aria-hidden />;
  return <img src={src} {...rest} />;
}

export const SecureVideo = forwardRef<
  HTMLVideoElement,
  { url: string | null | undefined } & Omit<VideoHTMLAttributes<HTMLVideoElement>, "src">
>(function SecureVideo({ url, ...rest }, ref) {
  const src = useSignedUrl(url);
  if (!src) return <div className="h-40 w-full animate-pulse rounded-xl bg-muted" aria-hidden />;
  return <video ref={ref} src={src} {...rest} />;
});

export function SecureAudio({
  url,
  ...rest
}: { url: string | null | undefined } & Omit<VideoHTMLAttributes<HTMLAudioElement>, "src">) {
  const src = useSignedUrl(url);
  if (!src) return <div className="h-10 w-48 animate-pulse rounded-full bg-muted" aria-hidden />;
  return <audio src={src} {...rest} />;
}

export function SecureFileLink({
  url,
  className,
  children,
}: {
  url: string | null | undefined;
  className?: string;
  children: React.ReactNode;
}) {
  const src = useSignedUrl(url);
  return (
    <a
      href={src ?? undefined}
      target="_blank"
      rel="noreferrer noopener"
      className={className}
      aria-disabled={!src}
    >
      {children}
    </a>
  );
}