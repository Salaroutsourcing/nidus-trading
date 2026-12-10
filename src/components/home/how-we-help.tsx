import Link from "next/link";
import { COMPANY } from "@/lib/constants";

const audiences = [
  {
    title: "Government and tender teams",
    body: "You need genuine OEM hardware with the manufacturer part number, HS code, country of origin, and datasheet in the submission pack.",
  },
  {
    title: "Contractors and system integrators",
    body: "You have a bill of quantities for networking, automation, test instruments, or backup power and need one supplier to price the list.",
  },
  {
    title: "Data centers and factories",
    body: "You need a specific server, storage, power, or industrial part for a refresh or a breakdown, with a clear lead time.",
  },
];

const steps = [
  {
    n: "1",
    title: "Tell us the requirement",
    body: "Browse the catalog, or send part numbers, a bill of materials, or a short description of the site and the job.",
  },
  {
    n: "2",
    title: "Receive a quotation",
    body: "We confirm availability, lead time, and commercial terms. Most requests are reviewed within one business day. Call if a tender date is close.",
  },
  {
    n: "3",
    title: "Track it to delivery",
    body: "You get an NT reference. Use it to follow the quote or order while we arrange supply across Pakistan.",
  },
];

export function HowWeHelp() {
  return (
    <section className="mx-auto max-w-7xl px-4 py-10 md:px-6 md:py-14">
      <div className="max-w-2xl">
        <h2 className="display-font text-2xl font-bold md:text-3xl">Who we help</h2>
        <p className="mt-2 text-sm leading-relaxed text-[var(--muted)] md:text-base">
          {COMPANY.name} is a trading desk in {COMPANY.city}, not a marketplace of
          unknown sellers. You deal with our office, on the phone or by quotation,
          for specialized hardware that is often imported.
        </p>
      </div>
      <div className="mt-6 grid gap-3 md:grid-cols-3">
        {audiences.map((item) => (
          <article
            key={item.title}
            className="rounded-md border border-[var(--border)] bg-[var(--surface)] p-5"
          >
            <h3 className="text-base font-bold">{item.title}</h3>
            <p className="mt-2 text-sm leading-relaxed text-[var(--muted)]">{item.body}</p>
          </article>
        ))}
      </div>

      <div className="mt-10">
        <h2 className="display-font text-2xl font-bold md:text-3xl">How a quotation works</h2>
        <ol className="mt-6 grid gap-3 md:grid-cols-3">
          {steps.map((step) => (
            <li
              key={step.n}
              className="rounded-md border border-[var(--border)] bg-[var(--surface)] p-5"
            >
              <span className="display-font text-2xl font-bold text-[#8a6420]">{step.n}</span>
              <h3 className="mt-2 text-base font-bold">{step.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-[var(--muted)]">{step.body}</p>
            </li>
          ))}
        </ol>
        <p className="mt-4 text-sm">
          <Link href="/inquiry" className="font-semibold text-[var(--accent)] hover:underline">
            Start a quotation
          </Link>
          <span className="text-[var(--muted)]">
            {" "}
            or call{" "}
            <a href={COMPANY.phoneHref} className="font-semibold text-[var(--foreground)] hover:underline">
              {COMPANY.phone}
            </a>
            .
          </span>
        </p>
      </div>
    </section>
  );
}
