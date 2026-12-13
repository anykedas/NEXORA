# NEXORA — Digital Products

**Um ecossistema de 20 aplicações web independentes, apresentado por um hub central.**

A NEXORA é um portfólio demonstrativo de produtos digitais para gestão empresarial, relacionamento, operações, pessoas e inteligência. Cada módulo possui interface e serviço próprios, com banco PostgreSQL isolado.

![NEXORA Digital Products](NEXORA-Portfolio/assets/nexora-cover.svg)

## Visão geral

- **20 módulos demonstrativos** com acesso direto, sem criação de conta na experiência local.
- **Hub central** com catálogo visual, busca e filtros por área.
- **Docker Compose** para executar aplicações e bancos isolados.
- **PostgreSQL independente** por módulo, com volumes persistentes.
- **Demonstração local** com portas vinculadas a \`127.0.0.1\`.

## Catálogo de produtos

| # | Produto | Descrição | Porta |
|---:|---|---|---:|
| 01 | [NEXORA Gestão](ERP-Master/README.md) | ERP, visão gerencial, produtos, clientes, vendas e financeiro. | 8765 |
| 02 | [NEXORA Clientes](NEXORA-Clientes/README.md) | CRM de empresas, contatos, oportunidades e atividades comerciais. | 8766 |
| 03 | [NEXORA Atendimento](NEXORA-Atendimento/README.md) | Solicitações, prioridades e acompanhamento de suporte. | 8767 |
| 04 | [NEXORA Projetos](NEXORA-Projetos/README.md) | Planejamento, tarefas, prazos e entregas. | 8768 |
| 05 | [NEXORA Agenda](NEXORA-Agenda/README.md) | Agendamentos, horários e rotina de serviços. | 8769 |
| 06 | [NEXORA Financeiro](NEXORA-Financeiro/README.md) | Lançamentos, contas e fluxo de caixa. | 8770 |
| 07 | [NEXORA Estoque](NEXORA-Estoque/README.md) | Inventário, saldos, entradas e saídas. | 8771 |
| 08 | [NEXORA Compras](NEXORA-Compras/README.md) | Fornecedores, solicitações e pedidos de compra. | 8772 |
| 09 | [NEXORA Contratos](NEXORA-Contratos/README.md) | Contratos, vigências, renovações e obrigações. | 8773 |
| 10 | [NEXORA Pessoas](NEXORA-Pessoas/README.md) | Informações de equipe e rotinas de RH. | 8774 |
| 11 | [NEXORA Propostas](NEXORA-Propostas/README.md) | Orçamentos e propostas comerciais. | 8775 |
| 12 | [NEXORA Ativos](NEXORA-Ativos/README.md) | Patrimônio, responsáveis e manutenção. | 8776 |
| 13 | [NEXORA Serviços](NEXORA-Servicos/README.md) | Ordens de serviço e execução operacional. | 8777 |
| 14 | [NEXORA Cursos](NEXORA-Cursos/README.md) | Cursos, turmas, alunos e matrículas. | 8778 |
| 15 | [NEXORA Imóveis](NEXORA-Imoveis/README.md) | Carteira imobiliária e locações. | 8779 |
| 16 | [NEXORA Eventos](NEXORA-Eventos/README.md) | Eventos, inscrições e participantes. | 8780 |
| 17 | [NEXORA Marketing](NEXORA-Marketing/README.md) | Campanhas, leads e aquisição. | 8781 |
| 18 | [NEXORA Documentos](NEXORA-Documentos/README.md) | Organização documental e versões. | 8782 |
| 19 | [NEXORA Pesquisas](NEXORA-Pesquisas/README.md) | Pesquisas, feedback e satisfação. | 8783 |
| 20 | [NEXORA Indicadores](NEXORA-Indicadores/README.md) | KPIs, metas e medições. | 8784 |

## Instalação rápida — Windows 11

**Requisitos:** Docker Desktop atualizado com Docker Compose v2 e PowerShell.

1. Clone ou baixe este repositório.
2. Abra o PowerShell na pasta raiz \`NEXORA\`.
3. Inicie os serviços:

\`\`\`powershell
Set-ExecutionPolicy -Scope Process Bypass
.\\iniciar-nexora.ps1
\`\`\`

4. Acesse o hub em **http://127.0.0.1:8785**.
5. Escolha qualquer módulo no catálogo. A demonstração abre sem cadastro.

Para verificar os serviços:

\`\`\`powershell
.\\verificar-nexora.ps1
\`\`\`

Para parar sem remover os dados:

\`\`\`powershell
.\\parar-nexora.ps1
\`\`\`

> **Importante:** não execute \`docker compose down -v\`. A opção \`-v\` remove volumes e pode apagar os bancos de dados persistidos.

## Arquitetura

- 20 aplicações Node.js em containers independentes.
- 20 bancos PostgreSQL com volumes Docker próprios.
- Hub estático NEXORA em container separado.
- Node.js 24 LTS e instalação reprodutível com \`npm ci\`.
- Healthchecks, reinício automático e dependência de banco saudável.
- Containers sem usuário privilegiado, filesystem read-only quando aplicável e capabilities removidas.
- Serviços publicados somente em loopback por padrão.

## Modo de demonstração

O ecossistema é configurado para exploração local sem cadastro ou autenticação de usuário. Os módulos ERP e Clientes possuem uma opção de modo demonstração que libera as rotas da aplicação para a sessão visitante. O modo é habilitado pelo Docker Compose deste repositório.

**Este comportamento é intencional para demonstração e não deve ser usado para dados reais.** Utilize apenas dados fictícios. Não exponha as portas diretamente à internet nem trate esta configuração como uma implantação comercial de produção.

## Backup

Execute \`.\\backup-nexora.ps1\` no PowerShell para gerar cópias dos bancos e arquivos de configuração. Mantenha cópias adicionais fora do computador local e valide periodicamente a restauração em ambiente separado.

## Autoria

Concepção e desenvolvimento: **Toane Araújo — Engenheira de Software**.

---

NEXORA Digital Products · Portfólio demonstrativo · 2026