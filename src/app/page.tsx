export default function Home() {
  return (
    <main className="mx-auto max-w-2xl px-6 py-16">
      <p className="text-sm font-medium uppercase tracking-wide text-teal-700">Capstone MVP</p>
      <h1 className="mt-2 text-3xl font-semibold">Policy Evidence Finder</h1>
      <p className="mt-4 text-slate-700">
        A records standard for policy evidence: AI-ready retrieval. Ask a question, get an answer that cites a Record ID,
        version and page, or a plain &ldquo;insufficient evidence&rdquo;.
      </p>
      <p className="mt-6 text-sm text-slate-500">
        <a className="font-medium text-teal-700 underline" href="/sign-in">Sign in</a> (invited users only) · System status:{" "}
        <a className="text-teal-700 underline" href="/api/health">/api/health</a>
      </p>
      <p className="mt-10 border-t pt-4 text-xs text-slate-500">
        Research demonstration only. Not an approved KPM or Government of Malaysia system. Public or synthetic records only.
      </p>
    </main>
  );
}
