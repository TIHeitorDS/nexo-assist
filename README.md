# Nexo Assist

O **Nexo Assist** é um agente conversacional de atendimento para o service desk de TI da Nexo. Em vez de abrir chamados por formulários manuais, o funcionário descreve o problema ou solicitação em linguagem natural no chat e o agente consulta a central de ajuda, verifica chamados existentes, calcula prazos (SLA), propõe rascunhos para confirmação antes de criar ou atualizar chamados e encaminha casos sensíveis para um analista humano com todo o contexto — exibindo de forma transparente o que entendeu, qual ação tomou, com qual grau de segurança e por quê.

> **Aplicação em produção:** [https://nexo-assist.amplify.app/](https://nexo-assist.amplify.app/)

## Sumário

- [Pré-requisitos](#pré-requisitos)
- [Criar banco de dados local](#criar-banco-de-dados-local)
- [Como rodar o projeto localmente](#como-rodar-o-projeto-localmente)
- [Como fazer autenticação](#como-fazer-autenticação)
- [Visão geral da arquitetura](#visão-geral-da-arquitetura)
  - [Next.js (Front-end e Back-end)](#nextjs-front-end-e-back-end)
  - [Agent (Mastra)](#agent-mastra)
  - [Serviço de chamados e persistência](#serviço-de-chamados-e-persistência)
- [Como o agent decide o que fazer](#como-o-agent-decide-o-que-fazer)
- [Escolha do modelo de LLM](#escolha-do-modelo-de-llm)
- [Como garanti a qualidade das decisões](#como-garanti-a-qualidade-das-decisões)
- [Principais trade-offs](#principais-trade-offs)
- [O que faria com mais tempo](#o-que-faria-com-mais-tempo)

---

## Pré-requisitos

- **Node.js** 20+ e **npm**
- **Docker** e **Docker Compose** (ou uma instância PostgreSQL 16+ já em execução)
- Chave de API válida na **OpenRouter** (`OPENROUTER_API_KEY`)

---

## Criar banco de dados local

O projeto persiste o histórico das conversas (`@mastra/pg`), os chamados (`nexo_tickets`) e o estado de cada atendimento (`nexo_conversation_states`) no **PostgreSQL**, garantindo que conversas, chamados e pausas de handoff sobrevivam a reinícios da aplicação.

1. Copie o arquivo de exemplo de variáveis de ambiente:

```bash
cp .env.example .env
```

2. Preencha no `.env` as variáveis do PostgreSQL usadas pelo `docker-compose.yml` e a `DATABASE_URL` correspondente (além da sua `OPENROUTER_API_KEY`):

```env
OPENROUTER_API_KEY=sua_chave_openrouter

POSTGRES_USER=seu_usuario
POSTGRES_PASSWORD=sua_senha
POSTGRES_DB=seu_banco
POSTGRES_PORT=5432
DATABASE_URL=postgresql://seu_usuario:sua_senha@localhost:5432/seu_banco
```

3. Suba o container do PostgreSQL:

```bash
docker compose up -d
```

As tabelas de domínio (`nexo_tickets` e `nexo_conversation_states`), as tabelas internas de memória do Mastra e o seed inicial de chamados/conversas são criados automaticamente na primeira requisição da aplicação (`src/lib/db.ts`), sem necessidade de rodar migrations manuais.

> **Observação:** caso utilize um banco PostgreSQL já existente (local ou gerenciado), basta configurar `DATABASE_URL` e `OPENROUTER_API_KEY` no `.env` — as variáveis `POSTGRES_*` são usadas apenas pelo `docker-compose.yml`.

---

## Como rodar o projeto localmente

1. Instale as dependências:

```bash
npm install
```

2. Certifique-se de que o `.env` está configurado e o PostgreSQL está em execução (`docker compose up -d`).

3. Inicie o servidor de desenvolvimento:

```bash
npm run dev
```

4. Acesse [http://localhost:3000](http://localhost:3000).

### Scripts úteis

| Comando | Descrição |
| --- | --- |
| `npm run dev` | Inicia o Next.js em modo de desenvolvimento |
| `npm run build` | Gera o build de produção |
| `npm run start` | Executa o build de produção |
| `npm run lint` | Executa a validação do ESLint |
| `npm test` | Executa a suíte de testes automatizados (Jest) |
| `npm run test:watch` | Executa o Jest em modo watch |

### Variáveis opcionais de simulação do sistema legado

O sistema legado de chamados possui simulação configurável de latência e falhas intermitentes com retry automático em `src/lib/legacy-ticket-gateway.ts`:

```env
# 0 = desativado | 0.15 = 15% de falha transitória por tentativa (padrão) | 1 = indisponível
LEGACY_TICKETS_FAILURE_RATE=0.15
LEGACY_TICKETS_MIN_DELAY_MS=80
LEGACY_TICKETS_MAX_DELAY_MS=240
```

---

## Como fazer autenticação

Na tela de login (`/`), informe um dos e-mails corporativos cadastrados abaixo com **qualquer senha não vazia**. A sessão é armazenada em cookie `httpOnly` e redireciona automaticamente para o chat do funcionário (`/chat`) ou para o console do analista (`/conversations`).

### Analista (Console em `/conversations`)

| E-mail | Nome | Equipe |
| --- | --- | --- |
| `heitor.claudino@nexo.com.br` | Heitor Claudino | Suporte N2 |

### Funcionários (Chat em `/chat`)

| E-mail | Nome | Área / SO | Cenários de exemplo disponíveis |
| --- | --- | --- | --- |
| `ana.souza@nexo.com.br` | Ana Souza | Financeiro · Windows 11 | 3 chamados abertos (incluindo `INC-20311` com prazo vencido) e 2 resolvidos antigos (`> 7 dias`) |
| `carla.mendes@nexo.com.br` | Carla Mendes | Controladoria · Windows 11 | 1 requisição alta aguardando analista (`REQ-10512`) e 2 chamados resolvidos reabríveis (`INC-20150`, `INC-20401`) |
| `bruno.tavares@nexo.com.br` | Bruno Tavares | Operações · Windows 10 | Incidente crítico (`INC-20488`), chamado vencido (`INC-20190`) e perfil Windows 10 para testar regra de VPN erro 809 |
| `diego.ramos@nexo.com.br` | Diego Ramos | Engenharia · macOS | Incidente alto em andamento (`INC-20514`) e requisição resolvida ontem (`REQ-10460`) |
| `elisa.prado@nexo.com.br` | Elisa Prado | Comercial · Windows 11 | Incidente de VPN aberto (`INC-20519`) e chamado resolvido há 3 dias (`INC-20475`) |
| `fabio.nunes@nexo.com.br` | Fábio Nunes | Marketing · macOS | Chamado resolvido hoje (`INC-20502`, elegível para reabertura) |
| `gabriela.rocha@nexo.com.br` | Gabriela Rocha | Pessoas & Cultura · Windows 11 | Requisição resolvida ontem (`REQ-10495`, elegível para reabertura) |

---

## Visão geral da arquitetura

A aplicação separa claramente **interface**, **camada do agent (Mastra)** e **serviços de domínio/persistência**:

```mermaid
flowchart LR
    UI["Interface Next.js\n(/chat e /conversations)"] --> API["Route Handlers\n(/api/chat e /api/analyst/*)"]
    API --> AUTH["Sessão e Contexto\n(auth.ts + RequestContext)"]
    API --> AGENT["Agent Mastra\n(nexoAssist + Memory)"]
    AGENT --> TOOLS["Tools tipadas (Zod)\n(Ajuda, Chamados, Handoff, Decisão)"]
    TOOLS --> GW["Gateway Legado\n(retry + backoff exponencial)"]
    GW --> SVC["Serviços de Domínio\n(tickets-service, sla, help-center)"]
    API --> CONV["conversations-service"]
    SVC --> PG[("PostgreSQL\n(nexo_tickets,\nnexo_conversation_states,\nMastra Memory)")]
    CONV --> PG
    AGENT --> PG
```

### Next.js (Front-end e Back-end)

- **App Router e Route Groups (`app/`)**:
  - `/` — tela de login com Server Action (`app/actions/auth.ts`).
  - `app/(employee)/chat` e `app/(employee)/profile` — área do funcionário, com streaming em tempo real (`@ai-sdk/react`), cards de chamado, seletor interativo, rascunhos com botões **Confirmar / Editar / Cancelar**, opções rápidas (`askUserTool`), limite de **30 mensagens por sessão** e estados dedicados de carregamento e erro.
  - `app/(analyst)/conversations` — console do analista com lista de conversas filtrável por status e busca, histórico completo com decisões do agent, ações de **Assumir atendimento**, **Devolver ao agent**, **Encerrar atendimento** e painel lateral com os chamados do funcionário.
  - `app/error.tsx` — Error Boundary global no padrão Next.js 16.5 (`retry()`).
- **Proteção de rotas (`proxy.ts`)**: valida o cookie de sessão e impede acesso cruzado entre rotas de funcionário e de analista.
- **Rotas de API (`app/api/`)**:
  - `POST/GET /api/chat` — carrega o histórico persistido, verifica pausa do agent (`waiting_analyst` / `assumed_by_analyst`), aplica o limite de 30 mensagens, injeta o `RequestContext` autenticado do funcionário no servidor (ignorando qualquer contexto enviado pelo cliente) e retorna o stream AI SDK v7 via `handleChatStream`.
  - `GET /api/analyst/conversations` e `POST /api/analyst/conversations/[conversationId]` — listam conversas/chamados e executam ações do analista com validação Zod.

### Agent (Mastra)

- **Registro central (`src/mastra/index.ts`)**: instancia o `Mastra` com o agente `nexoAssist`, todas as tools registradas e o adaptador `PostgresStore` (`@mastra/pg`) compartilhando o mesmo `pg.Pool` da aplicação.
- **Agente (`src/mastra/agents/nexo-assist.ts`)**:
  - Recebe instruções dinâmicas enriquecidas com nome, departamento e sistema operacional do funcionário autenticado via `RequestContext` (evitando perguntas repetitivas e permitindo aplicar exceções de SO, como VPN erro 809 no Windows 10 vs. Windows 11).
  - Usa `Memory` persistida no PostgreSQL escopada por `(threadId, resourceId)` do funcionário, permitindo retornar em outro dia e continuar a conversa.
  - Usa `autoResumeSuspendedTools: true` para retomar interações humanas (`askUserTool`, `createTicketTool`, `updateTicketTool`).
- **Tools registradas (`src/mastra/tools/`)**:
  - `getHelperTool` — consulta os artigos da central de ajuda (com filtro opcional por categoria).
  - `getEmployeeTicketsTool` — consulta exclusivamente os chamados do funcionário autenticado (`employeeId`), retornando SLA dinâmico, indicador de vencimento e elegibilidade de reabertura.
  - `createTicketTool` — monta o rascunho de abertura (`INC` ou `REQ`), suspende a execução (`suspend`) para confirmação explícita do funcionário e só persiste após `confirm`.
  - `updateTicketTool` — monta o rascunho de complementação ou reabertura (dentro de 7 dias), suspende para confirmação e só grava após `confirm`.
  - `transferToAnalystTool` — transfere a conversa (com resumo e confiança) para um analista disponível e pausa o agente no modo `waiting_analyst`.
  - `askUserTool` — formula uma pergunta curta por vez com opções clicáveis.
  - `recordDecisionTool` — registra de forma estruturada a intenção, o entendimento, a ação tomada, o grau de confiança (`0–1`), a justificativa e as regras/artigos aplicados.

### Serviço de chamados e persistência

- **Camada desacoplada (`src/lib/`)**: `tickets-service.ts`, `tickets-repository.ts`, `help-center-service.ts`, `conversations-service.ts` e `sla.ts` isolam toda a regra de negócio do agent.
- **SLA dinâmico (`src/lib/sla.ts`)**: calcula prazos considerando horário comercial (`seg–sex, 08h–18h America/Sao_Paulo`) para prioridades Alta (4h úteis), Média (3 dias úteis) e Baixa (5 dias úteis), e plantão 24h corrido (1h) para Crítica, avaliando vencimento a partir da última atualização (`updatedAt`).
- **Resiliência do sistema legado (`src/lib/legacy-ticket-gateway.ts`)**: simula indisponibilidade intermitente e aplica até 3 tentativas automáticas com backoff exponencial (`500ms`, `1000ms`), devolvendo erro controlado sem perder o contexto da conversa nem bloquear transferências humanas.

---

## Como o agent decide o que fazer

A cada mensagem do funcionário, o `nexoAssist` segue um fluxo orientado pelas regras do service desk e pelas tools disponíveis:

1. **Verificação preventiva (Central de Ajuda + Chamados do funcionário)**:
   - Antes de propor um novo chamado, consulta a central de ajuda (`getHelperTool`) e os chamados do funcionário (`getEmployeeTicketsTool` com `statusScope: "all"`).
   - Se o assunto estiver fora do escopo de TI (RH, financeiro, facilities), redireciona conforme o artigo `kb-009` sem abrir chamado.
   - Se a central de ajuda resolver o caso para o perfil/SO do funcionário, orienta o passo a passo no próprio chat.
   - Se já houver chamado aberto sobre o mesmo problema, propõe complementá-lo (`updateTicketTool`) em vez de duplicar.
   - Se houver chamado resolvido há até **7 dias** (`canReopen: true`), propõe reabri-lo (`updateTicketTool` com `reopen: true`).
2. **Coleta incremental e classificação**:
   - Quando faltam dados para definir impacto ou urgência, faz uma pergunta curta por vez usando `askUserTool`.
   - Classifica tipo (`INC` vs. `REQ`), categoria oficial (`Acesso`, `Rede e VPN`, `Hardware`, `Software`, `E-mail`, `Outros`) e prioridade/SLA (`critical`, `high`, `medium`, `low`).
3. **Confirmação explícita (Human-in-the-Loop)**:
   - Tanto `createTicketTool` quanto `updateTicketTool` utilizam `suspend`/`resume` do Mastra: exibem o card visual do rascunho e só gravam no PostgreSQL após confirmação explícita do funcionário (`confirm`, `edit` ou `cancel`).
4. **Encaminhamento para analista e pausa do agente**:
   - Aciona `transferToAnalystTool` em 4 gatilhos: pedido do funcionário (`employee_requested`), incidente crítico (`critical_incident`), chamado com prazo vencido (`overdue_ticket`) ou baixa confiança `< 0.6` (`low_confidence`).
   - A conversa entra em `waiting_analyst` e o agente permanece pausado (`isAgentPaused`) até um analista assumir, devolver ao agent ou encerrar no console.
5. **Privacidade estrita**:
   - O `employeeId` é extraído exclusivamente do cookie de sessão no servidor e injetado no `RequestContext`. Todas as consultas e mutações filtram por `employeeId` no PostgreSQL, impedindo acesso ou confirmação de chamados de outros funcionários.
6. **Transparência das decisões**:
   - Em toda resposta, `recordDecisionTool` registra o raciocínio estruturado (intenção, o que entendeu, ação tomada, grau de segurança em percentual/nível, justificativa e regras/artigos aplicados).
   - Na interface, acima de cada resposta aparecem as ações executadas (`consultou seus chamados`, `buscou na central de ajuda`, `classificou a prioridade`, etc.) junto ao botão expansível **"Ver decisão"** (`ChatDecisionInspector`), disponível tanto no chat do funcionário quanto no console do analista.

---

## Escolha do modelo de LLM

Escolhi o modelo [`deepseek/deepseek-v4.1-flash-1017`](https://openrouter.ai/deepseek/deepseek-v4.1-flash-1017) via OpenRouter (`openrouter/deepseek/deepseek-v4.1-flash-1017`) por ser de uma família já consolidada e confiável para agentes com suporte nativo a chamadas de ferramentas e respostas estruturadas. Sua janela de contexto de 1 milhão de tokens comporta com folga as regras do service desk, os artigos da central de ajuda, os chamados do funcionário e o histórico persistido de até 30 mensagens por sessão.

Além disso, o modelo entrega um ótimo equilíbrio entre preço e performance para um atendimento em escala: opera com custo muito baixo por milhão de tokens na OpenRouter e mantém alta velocidade de geração (acima de 120 tokens por segundo) com respostas concisas, evitando gargalos mesmo quando o agente encadeia várias ferramentas no mesmo turno. O uso via OpenRouter integrado ao roteador do Mastra também facilita trocar de modelo no futuro alterando apenas uma linha de configuração.

---

## Como garanti a qualidade das decisões

A qualidade das decisões foi garantida pela combinação de instruções bem estruturadas com ferramentas bem distribuídas de acordo com cada funcionalidade essencial do Nexo Assist. Em vez de concentrar tudo em um único comando genérico, cada responsabilidade ficou isolada em sua própria ferramenta (consulta à central de ajuda, consulta de chamados, abertura, atualização/reabertura, transferência para analista, perguntas rápidas com opções e registro da decisão), com contratos de entrada e saída validados por Zod e regras de negócio aplicadas na camada de serviços.

Além disso, as operações que alteram dados exigem confirmação explícita do funcionário antes de persistir no banco por meio do fluxo de suspensão e retomada das ferramentas, e o contexto do usuário autenticado é injetado apenas no servidor para preservar privacidade e evitar perguntas desnecessárias. Para complementar, os testes automatizados com Jest validam diretamente as regras críticas do service desk, como cálculo de SLA, isolamento por funcionário, janela de reabertura de 7 dias, confirmação de rascunhos e pausa do agente após a transferência.

---

## Principais trade-offs

Optei por manter um agente autônomo com ferramentas bem separadas em vez de engessar o atendimento em um workflow rígido. Essa escolha deixa a conversa mais natural e rápida em interações diretas, como tirar uma dúvida simples ou consultar um chamado específico, sem forçar etapas desnecessárias. Em contrapartida, passa a depender mais da aderência do modelo às instruções do sistema, risco mitigado pelas validações com Zod, pelo fluxo de confirmação antes de alterar dados e pelas regras aplicadas na camada de serviços.

Outro trade-off foi manter a central de ajuda em memória e entregar os artigos diretamente ao modelo, filtrados por categoria quando possível, em vez de implementar RAG com busca vetorial. Para uma base pequena de artigos curtos, essa abordagem simplifica o setup local e evita falhas de recuperação semântica que poderiam omitir exceções importantes, como regras específicas por sistema operacional. Por outro lado, para uma base corporativa com centenas de artigos, seria necessário evoluir para busca híbrida ou vetorial para controlar o tamanho do contexto.

---

## O que faria com mais tempo

Com mais tempo, aprofundaria o estudo dos recursos do Mastra para refinar ainda mais o comportamento do agente, explorando também a adoção de workflows em fluxos mais previsíveis e o uso de RAG para escalar a central de ajuda caso a base de conhecimento cresça.

Também refatoraria a camada de serviço em `src/lib/conversations-service.ts`, que hoje concentra muitas responsabilidades em um arquivo extenso, dividindo a lógica de persistência, mapeamento de mensagens e ações do console em módulos menores e mais fáceis de manter. Por fim, evoluiria a aplicação para funcionar de ponta a ponta sem dados fictícios ou de exemplo, com autenticação real, cadastro dinâmico de funcionários, analistas e artigos, além de integração com um sistema real de chamados.

