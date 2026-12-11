import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { AdminSidebar } from "@/components/admin/sidebar";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();
  const headerList = await headers();
  const pathname = headerList.get("x-pathname") || headerList.get("x-url") || "";
  const isLogin =
    pathname.includes("/admin/login") ||
    (!session || session.user.role !== "ADMIN");

  if (!session || session.user.role !== "ADMIN") {
    return <div className="min-h-screen bg-[var(--background)]">{children}</div>;
  }

  void isLogin;
  return (
    <div className="admin-shell flex min-h-screen flex-col lg:flex-row">
      <AdminSidebar />
      <div className="admin-main">
        <div className="admin-frame">{children}</div>
      </div>
    </div>
  );
}
