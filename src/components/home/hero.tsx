"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { Logo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { COMPANY } from "@/lib/constants";

const asks = [
  {
    title: "Industrial networking & telecom",
    detail: "Managed switches, fiber, radios, and telemetry gateways.",
    href: "/products?category=industrial-networking-telecom",
  },
  {
    title: "Servers, storage & data centers",
    detail: "Server power, RAID, tape, and rack equipment.",
    href: "/products?category=enterprise-server-storage",
  },
  {
    title: "Test & measurement",
    detail: "OTDR, thermal cameras, power-quality and gas instruments.",
    href: "/products?category=test-measurement-calibration",
  },
  {
    title: "PLC, drives & process control",
    detail: "Siemens automation, variable-frequency drives, and transmitters.",
    href: "/products?category=automation-plc-process-control",
  },
  {
    title: "Backup power & surge protection",
    detail: "Online UPS, battery storage, and surge protection.",
    href: "/products?category=power-quality-backup",
  },
];

export function Hero() {
  return (
    <section className="border-b border-[var(--border)] bg-[var(--surface)]">
      <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 py-10 md:px-6 md:py-14 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45 }}
        >
          <Logo priority className="h-24 w-auto sm:h-28" />
          <p className="mt-6 text-xs font-semibold uppercase tracking-[0.18em] text-[#0c2348] dark:text-[#e4c98a]">
            Rawalpindi supplier · Projects across Pakistan
          </p>
          <h1 className="display-font mt-3 max-w-xl text-3xl font-bold leading-tight text-[var(--foreground)] md:text-5xl">
            Genuine industrial and IT hardware, quoted for the job in front of you.
          </h1>
          <p className="mt-4 max-w-xl text-base leading-relaxed text-[var(--muted)] md:text-lg">
            {COMPANY.name} helps government teams, contractors, data centers, and
            factories get the manufacturer&apos;s part — not a guess. Share a part
            number or a bill of materials. We reply with availability, lead time, and
            a quotation that includes the datasheets, HS codes, and origin details
            tenders ask for.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Button asChild size="lg">
              <Link href="/inquiry">Request a quote</Link>
            </Button>
            <Button asChild size="lg" variant="outline">
              <Link href="#what-we-supply">See what we supply</Link>
            </Button>
            <Button asChild size="lg" variant="secondary">
              <a href={COMPANY.phoneHref}>Call {COMPANY.phone}</a>
            </Button>
          </div>
          <p className="mt-5 max-w-xl text-sm text-[var(--muted)]">
            Office: {COMPANY.addressShort}. {COMPANY.yearsInBusiness}+ years of
            quote-first supply. No online payment — you get commercial terms from our team.
          </p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, delay: 0.08 }}
          className="rounded-md border border-[var(--border)] bg-[var(--background)] p-5 md:p-6"
        >
          <h2 className="display-font text-lg font-bold">What you can ask us for</h2>
          <p className="mt-1 text-sm text-[var(--muted)]">
            Open a line if you already know the category, or send the requirement and
            we will match it.
          </p>
          <ul className="mt-4 divide-y divide-[var(--border)]">
            {asks.map((item) => (
              <li key={item.href}>
                <Link href={item.href} className="block py-3 transition hover:text-[#0c2348] dark:hover:text-[#e4c98a]">
                  <span className="block text-sm font-bold">{item.title}</span>
                  <span className="mt-0.5 block text-xs text-[var(--muted)]">{item.detail}</span>
                </Link>
              </li>
            ))}
          </ul>
        </motion.div>
      </div>
    </section>
  );
}
