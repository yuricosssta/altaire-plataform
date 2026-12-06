# Legion Altaire

Plataforma de operação de conteúdo do ecossistema Altaire, em evolução para **serviço gerenciado B2B**.

**Estado de produto aprovado (ADR-017, revisão 2.0 — 22/11/2026):** B2B é a única frente ativa de desenvolvimento, **não um lançamento já homologado**. O SaaS de autosserviço anterior permanece em **standby**, com código e especificações a preservar e recuperar mediante gate verificável antes de substituir rotas ou desativar fluxos. Os dois produtos compartilham o **mesmo Design System e branding institucional Legion Altaire**; jornadas, copy, aquisição, permissões, contratos e operação são diferentes.

A landing `/` do deployment B2B é **um objetivo após aprovação e cutover**, não uma mudança já publicada. Host, CTA, oferta e URLs B2B definitivos dependem de especificação aprovada. O endereço histórico `https://altaire-plataform.vercel.app/` identifica uma demonstração anterior e **não comprova publicação ou disponibilidade comercial do B2B**.

## Estrutura do repositório

```text
altaire-plataform/
├── FrontEnd/                    # Next.js 15 / App Router
│   ├── package.json
│   ├── pnpm-lock.yaml
│   └── src/
├── BackEnd/                     # NestJS 10 / MongoDB-Mongoose
│   ├── package.json
│   └── src/
├── AGENTS.md                    # Regras de engenharia rastreadas
├── documento-arquitetura-vivo.txt
├── docker-compose.yml
├── docker-compose.dev.yml
└── .env.example                 # Exemplo, não credenciais reais
```

Os aplicativos têm gerenciamento de dependências independente via **pnpm**. Não há manifesto/lockfile de workspace na raiz do baseline auditado. Não execute `pnpm install` na raiz nem crie ali um novo `package.json` sem necessidade arquitetural aprovada.

O clone de desenvolvimento pode conter `docs/`, `.agents/skills/`, `AGENTS.override.md` e instruções locais de `FrontEnd/` e `BackEnd/` ignorados pelo Git. **Esses arquivos não são automaticamente distribuídos com o repositório**. Consulte o responsável pelas fontes aprovadas quando não estiverem disponíveis; não reconstrua decisões de memória nem publique documentação privada inadvertidamente.

## Stack e contratos atuais

| Camada | Implementação observada | Atenção |
|---|---|---|
| Frontend | Next.js 15, TypeScript, Redux Toolkit, Tailwind 4, Radix/Shadcn | App Router e BFF em `FrontEnd/src/app/api/` |
| Backend | NestJS 10, MongoDB/Mongoose, Zod, JWT, EventEmitter2 | Autenticação não substitui autorização por tenant/recurso |
| Arquivos | Cloudflare R2 via SDK S3 | Validar escopos de Empresa, Marca, Projeto, contrato e job |
| Design System | `FrontEnd/src/styles/tokens.css` e `FrontEnd/src/app/globals.css` | Tokens institucionais únicos; Brand Kit de cliente é separado |

No baseline auditado, `FrontEnd/src/lib/http.ts` existe; o antigo `FrontEnd/src/app/api/axiosInstance.ts` **não existe** e não deve ser recriado por referência a instruções antigas. Os módulos backend, seus DTOs e serviços devem ser confirmados no checkout antes de alterações. Não considerar geradores stub como integração de IA de produção.

## Setup de desenvolvimento — somente em ambiente autorizado

### Requisitos a conferir

- Node.js e pnpm compatíveis com os `package.json`, lockfiles e Dockerfiles do checkout. As imagens existentes utilizaram Corepack/pnpm 9; confirme versões reais antes de instalar.
- Docker e Docker Compose para a opção em contêineres, quando autorizada.
- Configurações locais de **desenvolvimento**, em particular `MONGO_URI` para o backend, sem banco de produção nem dados reais de clientes.
- Variáveis de ambiente exigidas por cada aplicativo, consultando os arquivos `.env.example` sem divulgar segredos.

### Com Docker (opcional)

1. Inspecione `docker-compose.yml`, `docker-compose.dev.yml`, `.env.example`, portas, volumes e destinos de banco/rede antes de iniciar.
2. Se precisar de um `.env` local **e ele não existir**, prepare-o a partir de `.env.example` e revise os valores para ambiente isolado; não sobrescreva uma configuração existente.
3. Somente após autorização e conferência do Compose, execute na raiz:

```bash
docker compose up
```

Em configurações anteriores, frontend e backend eram servidos em `http://localhost:3000` e `http://localhost:3001`. **Confirme as portas efetivas** no Compose e na configuração atual; Swagger esteve disponível sob `/api` no backend.

### Execução individual (opcional)

Após conferir os arquivos de ambiente e as dependências já instaladas, execute cada serviço em seu próprio diretório, **em terminais separados**:

**Backend:**

```bash
cd BackEnd
pnpm start:dev
```

**Frontend:**

```bash
cd FrontEnd
pnpm dev
```

O frontend pode usar `NEXT_PUBLIC_API_BASE_URL` conforme sua configuração; confirme seu destino antes de iniciar. **Não execute esses comandos em auditoria somente leitura.** A instalação ou atualização de dependências também requer autorização e verificação de impacto nos lockfiles.

## Verificação e testes

Confira os scripts no `package.json` de cada app antes de executá-los:

| Diretório | Scripts identificados no baseline | Restrições |
|---|---|---|
| `FrontEnd/` | `typecheck`, `lint`, `build`, `verify` | `verify` apontava para `scripts/verify.sh` ausente na auditoria; não presumir que funciona. Build pode gerar arquivos. |
| `BackEnd/` | `test`, `test:e2e`, `build`, `lint` | `lint` usa `--fix` e escreve; E2E pode carregar AppModule e requer banco isolado. |

Nenhum comando foi executado apenas pela edição desta documentação. Resultados de build, testes, autenticação, isolamento de dados, acessibilidade e recuperação SaaS ainda precisam de evidência da etapa apropriada.

## Arquitetura de produto e identidade visual

- **B2B ativo:** fluxo consultivo, contrato validado, provisionamento/convite e portais com permissões efetivas. Hierarquia-alvo **Empresa (tenant) → Marca → Projeto Editorial**; aprovação CLIENT designada e editor externo com contrato elegível **e** job atribuído.
- **SaaS em standby:** preservar a implementação anterior e os quatro cânones públicos para recuperação futura. Antes de substituição destrutiva, T03/#90 deve validar manifesto, snapshot Git recuperável por SHA, tag autorizada, restauração isolada e plano de cutover; a existência deste README **não constitui essa evidência**.
- **Identidade única:** as experiências do SaaS e do B2B usam tokens, paleta, tipografia e componentes-base institucionais do Legion; evitar temas separados. A convergência de fontes serifadas legadas à direção tipográfica institucional é trabalho futuro sujeito a aceites visuais e licenciamento. Os Brand Kits de clientes são independentes e governam **as artes deles**, não a aparência global da plataforma.
- **Núcleo compartilhável:** motor editorial das três funções, BFF e componentes podem ser reutilizados quando demonstradas neutralidade de produto, autorização server-side, isolamento entre empresas e regressão controlada. Compartilhável **não significa** já aprovado ou implementado.

## Documentação, backlog e governança

- `AGENTS.md`: regras de engenharia rastreadas; instruções de subárvore e override local podem complementar o trabalho onde disponíveis.
- `documento-arquitetura-vivo.txt`: registro histórico; decisões novas devem ser confrontadas com as fontes vigentes.
- Fontes privadas de trabalho, quando presentes em `docs/architecture/`: Especificação Mestra v1.2, ADR-017 rev. 2.0 integral, ADRs/DEs, Caderno de Templates e Plano Incremental v1.2. `docs/INDEX.md` é o ponto de navegação local.
- Os cânones da landing SaaS são **acervo standby** quanto a copy, rotas e jornada; sua dimensão institucional de Design System é compartilhada por decisão posterior. Não alterar fontes históricas para parecerem B2B.
- E00: [épico #76](https://github.com/yuricosssta/altaire-plataform/issues/76), [T02 frontend #89](https://github.com/yuricosssta/altaire-plataform/issues/89), [T01 backend #88](https://github.com/yuricosssta/altaire-plataform/issues/88), [T03 ambiente/contratos/preservação #90](https://github.com/yuricosssta/altaire-plataform/issues/90). Consultar o estado **atual** das issues antes de marcar aceite.
- Ordem de dependência planejada: concluir diagnósticos T02/T01 → T03 com gates de ambiente e preservação → fundamentação B2B E10/T47–49 → construção pública E01/T04–05 e autenticação T06 conforme dependências. Coordenação paralela com backend é permitida apenas conforme contrato aprovado.
- Roberto conduz frontend/agentes/estratégia e apoio ao backend; Yuri conduz backend/arquitetura/dados/integrações, conforme acordo operacional informado. Responsabilidade de execução **não** substitui revisão técnica independente em mudanças críticas (Q18.3).
- ADR-014: agentes não autoaprovam PRs, não fazem merge/deploy autônomo. Sem criação de branch, tag, commit, push, issue ou release sem autorização específica. Nunca escrever diretamente na `main`. Não expor dados/segredos ou operações sensíveis em documentação pública.

**Estado desta documentação:** atualização de orientação e alinhamento com decisões; **nenhuma mudança de aplicação, criação de snapshot, execução de testes ou publicação é comprovada por este README**.
