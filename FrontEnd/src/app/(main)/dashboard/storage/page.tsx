"use client";

import React from "react";
import { StorageManagement } from "@/components/dashboard/settings/StorageManagement";

export default function StorageManagementPage() {
  return (
    <div
      data-la-surface="dark"
      className="mx-auto flex w-full max-w-5xl flex-col gap-6 pb-16 text-la-text-primary"
    >
      <header className="relative overflow-hidden rounded-la-xl border border-white/10 bg-[#0B0F18]/90 p-6 shadow-[0_20px_50px_rgba(0,0,0,0.65)]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-10 top-0 h-px bg-[image:var(--la-gradient-border-gold-top)]"
        />
        <h1 className="font-la-sans text-2xl font-bold tracking-tight text-la-text-primary">
          Gestão de Armazenamento
        </h1>
        <p className="mt-1 font-la-sans text-sm text-la-text-secondary">
          Acompanhe o uso de armazenamento e os arquivos enviados pela equipe.
        </p>
      </header>

      <section className="rounded-la-xl border border-white/10 bg-[#0B0F18]/90 p-6">
        <StorageManagement />
      </section>
    </div>
  );
}
