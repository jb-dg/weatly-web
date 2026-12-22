import type { ReactNode } from "react";

import { Footer } from "@/web/components/Footer";

export function PublicDocumentShell({ children }: { children: ReactNode }) {
  return (
    <div className="app-shell">
      <main className="app-main">{children}</main>
      <Footer />
    </div>
  );
}
