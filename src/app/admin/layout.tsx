"use client";

import React, { useEffect, useState } from "react";
import { AdminAuthProvider, useAdminAuth } from "@/context/AdminAuthContext";
import { AdminSidebar } from "@/components/admin/AdminSidebar";
import { AdminHeader } from "@/components/admin/AdminHeader";
import { usePathname, useRouter } from "next/navigation";
import Link from "next/link";
import { Loader2, ShieldAlert, LogOut } from "lucide-react";

function AdminAuthGuard({ children }: { children: React.ReactNode }) {
  const { isAdmin, loading, user, authError, logout } = useAdminAuth();
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);

  const isLoginPage = pathname === "/admin/login";

  useEffect(() => {
    if (!loading && !isAdmin && !isLoginPage && !user) {
      router.replace("/admin/login");
    }
  }, [loading, isAdmin, isLoginPage, user, router]);

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-brand-ivory">
        <Loader2 className="w-10 h-10 text-brand-growth animate-spin mb-3" />
        <p className="text-sm font-semibold text-brand-forest">
          Checking administrator authorization...
        </p>
      </div>
    );
  }

  if (isLoginPage) {
    return <>{children}</>;
  }

  if (!isAdmin) {
    if (user) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-brand-ivory p-4">
          <div className="max-w-md w-full bg-white rounded-2xl border border-brand-border p-8 text-center shadow-soft space-y-4">
            <div className="w-14 h-14 rounded-full bg-amber-100 text-amber-700 flex items-center justify-center mx-auto">
              <ShieldAlert className="w-7 h-7" />
            </div>
            <h1 className="font-serif text-2xl font-bold text-brand-forest">
              Administrator Access Required
            </h1>
            <p className="text-sm text-brand-charcoal-muted leading-relaxed">
              {authError ||
                "Your account is signed in, but it does not have administrator access."}
            </p>
            <p className="text-xs text-brand-charcoal-muted">
              Signed in as <span className="font-semibold">{user.email}</span>
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => logout()}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-brand-forest text-white text-sm font-semibold hover:bg-brand-forest-light transition-colors"
              >
                <LogOut className="w-4 h-4" />
                Sign Out
              </button>
              <Link
                href="/"
                className="text-sm font-semibold text-brand-growth hover:underline"
              >
                Return to Public Site
              </Link>
            </div>
          </div>
        </div>
      );
    }

    return (
      <div className="min-h-screen flex items-center justify-center bg-brand-ivory">
        <p className="text-sm text-brand-charcoal-muted">
          Redirecting to administrator sign in...
        </p>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex bg-brand-ivory/40">
      {/* Desktop Sidebar */}
      <div className="hidden lg:block w-64 shrink-0">
        <div className="fixed inset-y-0 w-64">
          <AdminSidebar />
        </div>
      </div>

      {/* Mobile Sidebar Backdrop & Drawer */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-brand-forest/60 backdrop-blur-sm lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}
      <div
        className={`fixed inset-y-0 left-0 z-50 w-64 bg-brand-forest transform transition-transform duration-200 lg:hidden ${
          mobileOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <AdminSidebar onCloseMobile={() => setMobileOpen(false)} />
      </div>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        <AdminHeader onToggleMobileSidebar={() => setMobileOpen(!mobileOpen)} />
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto w-full">
          {children}
        </main>
      </div>
    </div>
  );
}

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <AdminAuthProvider>
      <AdminAuthGuard>{children}</AdminAuthGuard>
    </AdminAuthProvider>
  );
}
