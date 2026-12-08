"use client";

import { useEffect, useId, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { dbVersion, loadIndex, nationLabel, subscribeDB } from "@/data/db";
import { shortName, type SamplePlayer } from "@/data/players.sample";
import { PlayerPhoto } from "@/components/PlayerPhoto";
import { searchPlayers } from "@/lib/search";
import { sfx } from "@/lib/sfx";

/**
 * Type a name, pick from the list. Free text is never graded, so spelling and
 * accents never decide a guess. Suggestions sit above the input so the phone
 * keyboard never covers them.
 */
export function PlayerSearch({
  onPick,
  exclude,
  placeholder = "Type a player…",
  disabled,
  autoFocus = true,
}: {
  onPick: (p: SamplePlayer) => void;
  exclude?: ReadonlySet<string>;
  placeholder?: string;
  disabled?: boolean;
  autoFocus?: boolean;
}) {
  const [q, setQ] = useState("");
  const [active, setActive] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const listId = useId();
  // Load every player in the background; suggestions update when it lands.
  const version = useSyncExternalStore(subscribeDB, dbVersion, () => 0);
  useEffect(() => {
    void loadIndex();
  }, []);
  const results = useMemo(() => searchPlayers(q, exclude), [q, exclude, version]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (autoFocus && !disabled) input.current?.focus();
  }, [autoFocus, disabled]);

  const pick = (p: SamplePlayer) => {
    sfx.tap();
    setQ("");
    setActive(0);
    onPick(p);
    input.current?.focus();
  };

  return (
    <div className="flex flex-col-reverse gap-1">
      <input
        ref={input}
        value={q}
        disabled={disabled}
        onChange={(e) => {
          setQ(e.target.value);
          setActive(0);
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setActive((a) => Math.min(a + 1, results.length - 1));
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setActive((a) => Math.max(a - 1, 0));
          } else if (e.key === "Enter" && results[active]) {
            e.preventDefault();
            pick(results[active]);
          }
        }}
        placeholder={placeholder}
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        enterKeyHint="done"
        role="combobox"
        aria-expanded={results.length > 0}
        aria-controls={listId}
        aria-autocomplete="list"
        className="h-14 w-full border-2 border-pitch bg-bg px-4 text-base text-ink caret-pitch outline-none placeholder:text-ink-dim disabled:opacity-40"
      />
      {results.length > 0 && (
        <ul id={listId} role="listbox" className="flex flex-col-reverse border border-line bg-surface">
          {results.map((p, i) => (
            <li key={p.id} role="option" aria-selected={i === active}>
              <button
                type="button"
                onPointerDown={(e) => e.preventDefault()}
                onClick={() => pick(p)}
                className={`flex min-h-12 w-full items-center gap-3 px-3 text-left ${i === active ? "bg-bg text-pitch" : "hover:bg-bg"}`}
              >
                <PlayerPhoto player={p} size={28} />
                <span className="min-w-0 flex-1 truncate font-bold">{shortName(p)}</span>
                <span className="shrink-0 text-xs text-ink-dim">
                  {[nationLabel(p.nation), p.born || null].filter(Boolean).join(" · ")}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
