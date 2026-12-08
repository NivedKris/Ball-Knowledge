import { LinkButton } from "@/components/Button";
import { PixelText } from "@/components/Pixel";

export default function NotFound() {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-6 px-4 py-16 text-center">
      <PixelText text="OFFSIDE" scale={5} color="r" />
      <p className="text-ink-dim">
        <span className="text-pitch">&gt;</span> 404. That page was flagged.
      </p>
      <LinkButton href="/" variant="primary">
        ◀ BACK TO HOME
      </LinkButton>
    </div>
  );
}
