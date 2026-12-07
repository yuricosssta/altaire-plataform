import { Content, Overlay } from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { SheetClose, SheetDescription, SheetPortal, SheetTitle } from "@/components/ui/sheet";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import { getCategory, type CatalogAgent } from "./catalog";
import { focusClass, tabClass } from "./styles";

const detailPanelClass = "min-w-0 space-y-4 rounded-la-sm pt-2 focus-visible:ring-la-gold focus-visible:ring-offset-la-surface-1";
// Mesmo preset do painel lateral 360° do Calendário Editorial.
const drawerTransition = { type: "spring", damping: 28, stiffness: 260 } as const;

export function AgentDetails({
  agent,
  onCloseAutoFocus,
}: {
  readonly agent: CatalogAgent;
  readonly onCloseAutoFocus: (event: Event) => void;
}) {
  const reduceMotion = useReducedMotion();
  return (
    <SheetPortal forceMount>
      <div className="fixed inset-0 z-[180] flex justify-end">
        <Overlay asChild>
          <motion.div
            initial={reduceMotion ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={reduceMotion ? undefined : { opacity: 0 }}
            className="fixed inset-0 bg-black/75 backdrop-blur-sm"
          />
        </Overlay>
        <Content asChild onCloseAutoFocus={onCloseAutoFocus}>
          <motion.aside
            data-la-surface="dark"
            initial={reduceMotion ? false : { x: "100%" }}
            animate={{ x: 0 }}
            exit={reduceMotion ? undefined : { x: "100%" }}
            transition={drawerTransition}
            className="relative z-10 flex h-full w-full max-w-[44rem] flex-col overflow-y-auto border-l border-la-border-gold/55 bg-[#090D16] p-6 font-la-sans text-la-text-primary shadow-[-24px_0_64px_rgba(0,0,0,0.92)]"
          >
            <header className="flex items-start justify-between gap-4 border-b border-white/10 pb-4">
              <div>
                <SheetTitle className="font-la-sans text-[1.25rem] font-semibold text-la-text-primary">{agent.name}</SheetTitle>
                <SheetDescription className="sr-only">{agent.description}</SheetDescription>
              </div>
              <SheetClose className={cn("inline-flex size-9 shrink-0 items-center justify-center rounded-la-md border border-white/12 bg-black/50 text-la-text-secondary hover:border-la-gold hover:text-la-text-primary", focusClass)} aria-label="Fechar detalhes">
                <X aria-hidden="true" className="size-4" />
              </SheetClose>
            </header>
            <Tabs defaultValue="visao-geral" className="mt-5">
              <TabsList aria-label="Detalhes do agente" className="flex flex-wrap justify-start gap-2 rounded-none border-0 bg-transparent p-0">
                <TabsTrigger value="visao-geral" className={tabClass}>Visão geral</TabsTrigger>
                <TabsTrigger value="skill" className={tabClass}>Skill</TabsTrigger>
                <TabsTrigger value="versoes" className={tabClass}>Versões</TabsTrigger>
              </TabsList>
              <TabsContent value="visao-geral" className={detailPanelClass}>
                <dl className="grid gap-4 rounded-la-md border border-la-border-subtle bg-la-surface-2 p-4 text-sm sm:grid-cols-2">
                  <div>
                    <dt className="text-xs font-semibold text-la-text-muted">Área de atuação</dt>
                    <dd className="mt-1">{getCategory(agent.category)?.label}</dd>
                  </div>
                  <div>
                    <dt className="text-xs font-semibold text-la-text-muted">Finalidade</dt>
                    <dd className="mt-1">{agent.description}</dd>
                  </div>
                </dl>
              </TabsContent>
              <TabsContent value="skill" className={detailPanelClass}>
                <p className="text-sm leading-relaxed text-la-text-secondary">{agent.skillSummary}</p>
                {agent.reference && (
                  <section className="space-y-2 rounded-la-md border border-la-border-subtle bg-la-surface-2 p-4">
                    <h3 className="text-sm font-semibold">Instruções de referência</h3>
                    <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-la-text-secondary">{agent.reference.body}</p>
                  </section>
                )}
                <section className="space-y-2">
                  <h3 className="text-sm font-semibold">Rascunho</h3>
                  <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-la-text-secondary">{agent.draft?.body ?? "Nenhum rascunho disponível."}</p>
                </section>
              </TabsContent>
              <TabsContent value="versoes" className={detailPanelClass}>
                <dl className="divide-y divide-la-border-subtle overflow-hidden rounded-la-md border border-la-border-subtle bg-la-surface-2 text-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2 p-4">
                    <dt className="font-semibold">Versão de referência</dt>
                    <dd className="font-la-mono text-xs text-la-text-secondary">{agent.reference?.label ?? "Indisponível"}</dd>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 p-4">
                    <dt className="font-semibold">Rascunho</dt>
                    <dd className="font-la-mono text-xs text-la-text-secondary">{agent.draft?.label ?? "Indisponível"}</dd>
                  </div>
                </dl>
              </TabsContent>
            </Tabs>
          </motion.aside>
        </Content>
      </div>
    </SheetPortal>
  );
}
