"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import AuthInitializer from "./AuthInitializer";
import { ReduxProvider } from "./ReduxProvider";

export function AppSessionProviders({ children }: { readonly children: ReactNode }) {
  const pathname = usePathname();

  // A prévia é uma árvore de apresentação e não inicializa a sessão desta origem.
  if (process.env.NODE_ENV === "development" && pathname === "/preview/agentes") {
    return children;
  }

  return (
    <ReduxProvider>
      <AuthInitializer>{children}</AuthInitializer>
    </ReduxProvider>
  );
}
