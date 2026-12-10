const steps = [
  {
    n: "1",
    title: "Add parts or send a list",
    body: "Search the catalog, or send part numbers and quantities.",
  },
  {
    n: "2",
    title: "We quote the order",
    body: "Availability, lead time, and price, usually within one business day.",
  },
  {
    n: "3",
    title: "Track it with your NT number",
    body: "Follow the quote, then delivery across Pakistan.",
  },
];

export function HowWeHelp() {
  return (
    <section className="border-y border-[var(--border)] bg-[var(--surface)]">
      <ol className="mx-auto grid max-w-7xl gap-3 px-4 py-4 sm:grid-cols-3 md:px-6">
        {steps.map((step) => (
          <li key={step.n} className="flex gap-3">
            <span className="display-font text-lg font-bold text-[var(--accent)]">{step.n}</span>
            <div>
              <h2 className="text-sm font-bold">{step.title}</h2>
              <p className="mt-0.5 text-xs leading-relaxed text-[var(--muted)]">{step.body}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
