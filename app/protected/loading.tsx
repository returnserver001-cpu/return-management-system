export default function LoadingDashboard() {
  return (
    <main className="min-h-screen bg-slate-100 p-4 md:p-8">
      <div className="mx-auto max-w-7xl animate-pulse">
        <section className="mb-8 rounded-2xl bg-slate-900 p-6 shadow-lg">
          <div className="h-4 w-40 rounded bg-slate-700" />

          <div className="mt-5 h-10 w-3/4 rounded bg-slate-700" />

          <div className="mt-4 h-5 w-2/3 rounded bg-slate-700" />
        </section>

        <section className="mb-8 rounded-2xl bg-white p-6 shadow-sm">
          <div className="h-7 w-60 rounded bg-slate-200" />

          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[1, 2, 3, 4].map((item) => (
              <div
                key={item}
                className="h-24 rounded-xl bg-slate-200"
              />
            ))}
          </div>
        </section>

        <section>
          <div className="mb-5 h-7 w-48 rounded bg-slate-200" />

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
            {[1, 2, 3, 4, 5, 6].map((item) => (
              <div
                key={item}
                className="h-32 rounded-2xl bg-white shadow-sm"
              />
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}