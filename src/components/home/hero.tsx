import Link from "next/link";
import { COMPANY } from "@/lib/constants";

const lanes = [
  {
    title: "Networking",
    detail: "Switches, fiber, radios",
    href: "/products?category=industrial-networking-telecom",
  },
  {
    title: "Servers & storage",
    detail: "Power, RAID, tape, racks",
    href: "/products?category=enterprise-server-storage",
  },
  {
    title: "Test instruments",
    detail: "OTDR, thermal, analyzers",
    href: "/products?category=test-measurement-calibration",
  },
  {
    title: "PLC & drives",
    detail: "Automation and transmitters",
    href: "/products?category=automation-plc-process-control",
  },
  {
    title: "Backup power",
    detail: "UPS, batteries, surge",
    href: "/products?category=power-quality-backup",
  },
];

export function Hero() {
  return (
    <section className="border-b border-[var(--border)] bg-[var(--background)]">
      <div className="mx-auto grid max-w-7xl gap-3 px-3 py-3 md:px-6 md:py-4 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <div className="flex flex-col justify-center rounded-md bg-[#232f3e] px-5 py-5 text-white md:px-7">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#e4c98a]">
            Quote desk · Genuine OEM · {COMPANY.city}
          </p>
          <h1 className="display-font mt-2 max-w-xl text-2xl font-bold leading-tight md:text-3xl">
            Find the part. We send the quotation.
          </h1>
          <p className="mt-2 max-w-xl text-sm leading-relaxed text-white/80">
            Search the catalog or send a bill of materials. Availability, lead time,
            and commercial terms come back from our team — with datasheets, HS codes,
            and origin for tenders.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link
              href="/inquiry"
              className="rounded-md bg-[var(--accent)] px-4 py-2 text-sm font-bold text-[#131921] hover:bg-[var(--accent-hover)]"
            >
              Request a quote
            </Link>
            <Link
              href="/track-order"
              className="rounded-md border border-white/30 px-4 py-2 text-sm font-semibold text-white hover:bg-white/10"
            >
              Track a quote
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-2">
          {lanes.map((lane) => (
            <Link
              key={lane.href}
              href={lane.href}
              className="rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 py-3 transition hover:border-[var(--accent)]"
            >
              <span className="block text-sm font-bold">{lane.title}</span>
              <span className="mt-0.5 block text-xs text-[var(--muted)]">{lane.detail}</span>
            </Link>
          ))}
          <Link
            href="/inquiry"
            className="flex flex-col justify-center rounded-md bg-[var(--accent-soft)] px-3 py-3"
          >
            <span className="block text-sm font-bold">Have a list?</span>
            <span className="mt-0.5 block text-xs text-[var(--muted)]">Send the whole BOM</span>
          </Link>
        </div>
      </div>
    </section>
  );
}
