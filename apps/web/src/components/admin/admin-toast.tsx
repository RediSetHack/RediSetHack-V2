"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { Toast } from "@/components/neo";

type Notice = { message: string; error: boolean };
const AdminToast = createContext<(message: string, variant?: "error") => void>(() => {});

export function useAdminToast() {
  return useContext(AdminToast);
}

// Keep feedback mounted across the redirect from the editor to its list.
export function AdminToastProvider({ children }: { children: ReactNode }) {
  const [notice, setNotice] = useState<Notice | null>(null);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 5000);
    return () => clearTimeout(timer);
  }, [notice]);

  return (
    <AdminToast.Provider value={(message, variant) => setNotice({ message, error: variant === "error" })}>
      {children}
      {notice && (
        <div className="fixed right-4 bottom-4 left-4 z-50 sm:left-auto sm:max-w-md">
          <Toast onDismiss={() => setNotice(null)}>
            <span role={notice.error ? "alert" : undefined}>{notice.message}</span>
          </Toast>
        </div>
      )}
    </AdminToast.Provider>
  );
}
