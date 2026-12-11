"use client";

import { FormEvent, useEffect, useState } from "react";
import { getSession, signIn, signOut } from "next-auth/react";
import { toast } from "sonner";
import { Logo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export default function AdminLoginPage() {
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    void (async () => {
      const session = await getSession();
      if (session?.user?.role === "ADMIN") {
        // Full load so admin layout CSS/sidebar always paint on first desk view.
        window.location.replace("/admin");
      }
    })();
  }, []);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    const form = new FormData(e.currentTarget);
    const res = await signIn("credentials", {
      email: String(form.get("email")),
      password: String(form.get("password")),
      redirect: false,
    });
    if (res?.error || !res?.ok) {
      setLoading(false);
      toast.error("Invalid credentials or insufficient permissions");
      return;
    }
    const session = await getSession();
    if (session?.user?.role !== "ADMIN") {
      await signOut({ redirect: false });
      setLoading(false);
      toast.error("This account does not have admin access");
      return;
    }
    toast.success("Admin access granted");
    // Hard navigation avoids a client transition that can paint /admin without shell CSS.
    window.location.assign("/admin");
  }

  return (
    <div className="admin-shell flex min-h-screen items-center justify-center px-4 py-10">
      <div className="admin-glass w-full max-w-md p-6 sm:p-7">
        <Logo linked={false} className="mb-4 h-12 w-auto" />
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--muted)]">
          Nidus Ops
        </p>
        <h1 className="display-font mt-1 text-2xl font-semibold tracking-tight">
          Trading desk sign-in
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-[var(--muted)]">
          Secure access for Nidus Trading operations — invoices, quotations, and catalog.
        </p>
        <form method="post" onSubmit={onSubmit} className="mt-5 space-y-3">
          <Input
            name="email"
            type="email"
            placeholder="Admin email"
            autoComplete="username"
            required
          />
          <Input
            name="password"
            type="password"
            placeholder="Password"
            autoComplete="current-password"
            required
          />
          <Button type="submit" className="w-full" disabled={loading}>
            {loading ? "Authenticating..." : "Sign in"}
          </Button>
        </form>
      </div>
    </div>
  );
}
