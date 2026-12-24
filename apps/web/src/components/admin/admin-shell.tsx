"use client";

import { AdminToastProvider } from "./admin-toast";
import type { ReactNode } from "react";
import { AdminSidebar } from "@/components/admin/sidebar";
import { AdminBreadcrumb } from "@/components/admin/admin-breadcrumb";
import { AdminAccessDenied } from "@/components/admin/access-denied";
import { AdminAccessProvider, useAdminAccess } from "@/components/admin/admin-access";

export function AdminChrome({ children, forbidden }: Readonly<{ children: ReactNode; forbidden: boolean }>) {
  return (
    <div className="neo-page flex w-full min-w-0 flex-col gap-4 lg:flex-row">
      <aside className="w-full shrink-0 lg:w-56">
        <AdminSidebar />
      </aside>
      <div className="flex min-w-0 flex-1 flex-col gap-4">
        <div className="[overflow-wrap:anywhere]">
          <AdminBreadcrumb />
        </div>
        <div className="min-w-0 flex-1">{forbidden ? <AdminAccessDenied /> : children}</div>
      </div>
    </div>
  );
}

function AdminShellChrome({ children }: Readonly<{ children: ReactNode }>) {
  const { forbidden } = useAdminAccess();
  return <AdminChrome forbidden={forbidden}>{children}</AdminChrome>;
}

export function AdminShell({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <AdminAccessProvider>
      <AdminToastProvider>
        <AdminShellChrome>{children}</AdminShellChrome>
      </AdminToastProvider>
    </AdminAccessProvider>
  );
}
