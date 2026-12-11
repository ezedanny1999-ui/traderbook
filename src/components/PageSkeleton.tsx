import BottomNav from "@/components/BottomNav";

/** Shown instantly while a page loads its data, so taps feel quick on slow networks. */
export default function PageSkeleton({ blocks = 3 }: { blocks?: number }) {
  return (
    <>
      <main className="mx-auto flex w-full max-w-md flex-1 animate-pulse flex-col gap-5 px-5 pt-8 pb-28" aria-busy="true">
        <div className="space-y-2">
          <div className="h-3 w-24 rounded-full bg-black/10" />
          <div className="h-7 w-48 rounded-full bg-black/10" />
        </div>
        <div className="h-44 rounded-3xl bg-brand/30" />
        {Array.from({ length: blocks }, (_, i) => (
          <div key={i} className="h-28 rounded-3xl bg-black/[0.06]" />
        ))}
        <span className="sr-only">Loading…</span>
      </main>
      <BottomNav />
    </>
  );
}
