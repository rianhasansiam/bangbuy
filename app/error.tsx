"use client";

export default function ErrorPage({ unstable_retry }: { unstable_retry: () => void }) {
  return (
    <main
      lang="en"
      className="mx-auto flex min-h-[60vh] max-w-xl flex-col items-center justify-center gap-4 px-6 text-center"
    >
      <h1 className="text-3xl font-bold">We couldn&apos;t load this page</h1>
      <p className="text-brand-text-muted">Please try again in a moment.</p>
      <button
        type="button"
        onClick={unstable_retry}
        className="rounded-xl bg-brand-red px-5 py-3 font-semibold text-white"
      >
        Try again
      </button>
    </main>
  );
}
