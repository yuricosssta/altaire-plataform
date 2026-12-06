import type { ReactNode } from "react";

export function WorkspaceShell({
  sidebar,
  header,
  banner,
  children,
  preview = false,
}: {
  readonly sidebar: ReactNode;
  readonly header: ReactNode;
  readonly banner?: ReactNode;
  readonly children: ReactNode;
  readonly preview?: boolean;
}) {
  return (
    <div
      data-la-surface="dark"
      className={`relative flex min-h-screen w-full max-w-[100vw] font-la-sans text-la-text-primary antialiased selection:bg-la-gold/25 selection:text-la-gold-bright [color-scheme:dark] ${preview ? "overflow-x-clip bg-la-surface-1" : "overflow-x-hidden bg-[#0A0D14]"}`}
    >
      <div
        aria-hidden="true"
        style={{
          background:
            "radial-gradient(circle at 58% 0%, rgba(207, 169, 101, 0.08) 0%, rgba(207, 169, 101, 0.02) 38%, transparent 68%)",
        }}
        className="pointer-events-none fixed inset-0 z-0"
      />
      {sidebar}
      <div className="relative z-10 flex min-h-screen min-w-0 flex-1 flex-col">
        {header}
        {banner}
        <main
          id="main-workspace-content"
          className="relative mx-auto flex w-full max-w-[92rem] flex-1 flex-col px-4 py-6 sm:px-6 lg:px-8 lg:py-8"
        >
          {children}
        </main>
      </div>
    </div>
  );
}
