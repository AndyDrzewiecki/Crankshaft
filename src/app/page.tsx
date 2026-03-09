export default function HomePage(): React.JSX.Element {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center px-4 text-center">
      <div className="max-w-sm">
        {/* Logo / wordmark */}
        <h1 className="text-5xl font-black tracking-tight text-brand">
          CRANKSHAFT
        </h1>
        <p className="mt-3 text-lg text-zinc-400">
          Mobile arcade games — unique every time.
        </p>
        <p className="mt-1 text-sm text-zinc-600">
          $1 per playthrough · ~1 hour · AI-powered
        </p>

        {/* Coming soon placeholder */}
        <div className="mt-10 rounded-2xl border border-zinc-800 bg-zinc-900 p-6">
          <p className="text-sm font-medium text-zinc-300">
            Games coming soon.
          </p>
          <p className="mt-1 text-xs text-zinc-600">
            This is the development scaffold.
          </p>
        </div>
      </div>
    </main>
  );
}
