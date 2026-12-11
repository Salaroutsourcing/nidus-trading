import { auth } from "@/lib/auth";
import { AdminCommandPalette } from "@/components/admin/command-palette";
import { AdminNavProgress } from "@/components/admin/nav-progress";
import { AdminSidebar } from "@/components/admin/sidebar";
import { resolvePrisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // Prime D1-backed Prisma for this request (Workers); local Next falls back to sqlite.
  // Without this, cold isolates hit the Proxy before D1 is bound and crash the desk.
  await resolvePrisma();

  const session = await auth();

  if (!session || session.user.role !== "ADMIN") {
    return <div className="admin-shell min-h-screen">{children}</div>;
  }

  return (
    <div className="admin-shell flex min-h-screen flex-col lg:flex-row">
      <AdminNavProgress />
      <AdminSidebar />
      <AdminCommandPalette />
      <main className="admin-main min-w-0 flex-1 overflow-auto p-3 sm:p-4 lg:p-5">
        {children}
      </main>
    </div>
  );
}
