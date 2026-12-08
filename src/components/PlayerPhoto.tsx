/* eslint-disable @next/next/no-img-element -- small local WebP files; next/image adds nothing here and breaks the offline cache. */
import { playerById } from "@/data/db";
import { initials, type SamplePlayer } from "@/data/players.sample";
import { img } from "@/lib/img";
import { Avatar } from "./Avatar";

/** The player's real photo (from Wikipedia), or the pixel avatar when there is none. */
export function PlayerPhoto({ player, size, className }: { player: SamplePlayer; size: number; className?: string }) {
  const url = img(playerById(player.id)?.photoUrl ?? (player.photo ? `/players/${player.id}.webp` : null), size);
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-line bg-bg ${className ?? ""}`}
      style={{ width: size, height: size }}
    >
      {url ? (
        <img
          src={url}
          alt={player.name}
          width={size}
          height={size}
          loading="lazy"
          decoding="async"
          draggable={false}
          className="size-full object-cover object-top"
        />
      ) : (
        <Avatar kit={player.kit} number={player.number} initials={initials(player)} size={Math.round(size * 0.8)} />
      )}
    </span>
  );
}
