import Image from "next/image";
import { MEDIA, SCREENSHOT_SIZE, SCREENSHOTS } from "@/lib/media";

export function ScreenshotGallery({ limit }: { limit?: number }) {
  const items = limit ? SCREENSHOTS.slice(0, limit) : SCREENSHOTS;
  return (
    <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3" data-testid="screenshot-gallery">
      {items.map((shot) => (
        <li
          key={shot.file}
          className="overflow-hidden rounded-xl border border-primary/10 bg-card shadow-sm shadow-primary/5"
        >
          <a href={`/media/screenshots/${shot.file}`} target="_blank" rel="noopener" className="block">
            <Image
              src={`/media/screenshots/${shot.file}`}
              alt={`${shot.title}: ${shot.text}`}
              width={SCREENSHOT_SIZE.width}
              height={SCREENSHOT_SIZE.height}
              sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
              className="aspect-[16/10] w-full border-b object-cover object-top"
            />
          </a>
          <div className="p-4">
            <h3 className="font-semibold">{shot.title}</h3>
            <p className="mt-1 text-sm text-muted-foreground">{shot.text}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}

function Video({
  sources,
  poster,
  testId,
  className,
}: {
  sources: { webm: string; mp4: string };
  poster: string;
  testId: string;
  className: string;
}) {
  return (
    <video className={className} controls preload="metadata" playsInline poster={poster} data-testid={testId}>
      <source src={sources.webm} type="video/webm" />
      <source src={sources.mp4} type="video/mp4" />
      Your browser can&apos;t play this video. <a href={sources.mp4}>Download it</a>.
    </video>
  );
}

export function GameplayVideo() {
  return (
    <Video
      sources={MEDIA.gameplayVideo}
      poster={MEDIA.gameplayPoster}
      testId="gameplay-video"
      className="aspect-video w-full rounded-2xl border bg-black"
    />
  );
}

export function ExplainerVideo() {
  return (
    <Video
      sources={MEDIA.explainerVideo}
      poster={MEDIA.explainerPoster}
      testId="explainer-video"
      className="aspect-video w-full rounded-2xl border bg-card"
    />
  );
}
