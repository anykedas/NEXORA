# NEXORA — Digital Products

![NEXORA Digital Products](NEXORA-Portfolio/assets/nexora-cover.svg)

**Um ecossistema de 20 aplicações web independentes, apresentado por um hub central.**

A NEXORA é um portfólio demonstrativo de produtos digitais para gestão empresarial, relacionamento, operações, pessoas e inteligência. Cada módulo possui interface, serviço e banco de dados próprios.

<p align="center">
  <strong>20 módulos independentes · 1 hub central · Docker Compose · Demonstração sem cadastro</strong>
</p>

## Explore os produtos

| Produto | O que faz | Destaque visual |
|---|---|---|
| [NEXORA Gestão](ERP-Master/README.md) | ERP com visão gerencial, produtos, clientes, vendas e financeiro. | <img src="NEXORA-Portfolio/assets/products/gestao.svg" width="160" alt="Gestão"> |
| [NEXORA Clientes](NEXORA-Clientes/README.md) | CRM para empresas, contatos, oportunidades e atividades comerciais. | <img src="NEXORA-Portfolio/assets/products/clientes.svg" width="160" alt="Clientes"> |
| [NEXORA Atendimento](NEXORA-Atendimento/README.md) | Solicitações, prioridades e acompanhamento de suporte. | <img src="NEXORA-Portfolio/assets/products/atendimento.svg" width="160" alt="Atendimento"> |
| [NEXORA Projetos](NEXORA-Projetos/README.md) | Planejamento, tarefas, prazos e entregas. | <img src="NEXORA-Portfolio/assets/products/projetos.svg" width="160" alt="Projetos"> |
| [NEXORA Agenda](NEXORA-Agenda/README.md) | Agendamentos, horários e rotina de serviços. | <img src="NEXORA-Portfolio/assets/products/agenda.svg" width="160" alt="Agenda"> |
| [NEXORA Financeiro](NEXORA-Financeiro/README.md) | Lançamentos, contas e fluxo de caixa. | <img src="NEXORA-Portfolio/assets/products/financeiro.svg" width="160" alt="Financeiro"> |
| [NEXORA Estoque](NEXORA-Estoque/README.md) | Inventário, saldos, entradas e saídas. | <img src="NEXORA-Portfolio/assets/products/estoque.svg" width="160" alt="Estoque"> |
| [NEXORA Compras](NEXORA-Compras/README.md) | Fornecedores, solicitações e pedidos de compra. | <img src="NEXORA-Portfolio/assets/products/compras.svg" width="160" alt="Compras"> |
| [NEXORA Contratos](NEXORA-Contratos/README.md) | Contratos, vigências, renovações e obrigações. | <img src="NEXORA-Portfolio/assets/products/contratos.svg" width="160" alt="Contratos"> |
| [NEXORA Pessoas](NEXORA-Pessoas/README.md) | Informações de equipe e rotinas de RH. | <img src="NEXORA-Portfolio/assets/products/pessoas.svg" width="160" alt="Pessoas"> |
| [NEXORA Propostas](NEXORA-Propostas/README.md) | Orçamentos e propostas comerciais. | <img src="NEXORA-Portfolio/assets/products/propostas.svg" width="160" alt="Propostas"> |
| [NEXORA Ativos](NEXORA-Ativos/README.md) | Patrimônio, responsáveis e manutenção. | <img src="NEXORA-Portfolio/assets/products/ativos.svg" width="160" alt="Ativos"> |
| [NEXORA Serviços](NEXORA-Servicos/README.md) | Ordens de serviço e execução operacional. | <img src="NEXORA-Portfolio/assets/products/servicos.svg" width="160" alt="Serviços"> |
| [NEXORA Cursos](NEXORA-Cursos/README.md) | Cursos, turmas, alunos e matrículas. | <img src="NEXORA-Portfolio/assets/products/cursos.svg" width="160" alt="Cursos"> |
| [NEXORA Imóveis](NEXORA-Imoveis/README.md) | Carteira imobiliária e locações. | <img src="NEXORA-Portfolio/assets/products/imoveis.svg" width="160" alt="Imóveis"> |
| [NEXORA Eventos](NEXORA-Eventos/README.md) | Eventos, inscrições e participantes. | <img src="NEXORA-Portfolio/assets/products/eventos.svg" width="160" alt="Eventos"> |
| [NEXORA Marketing](NEXORA-Marketing/README.md) | Campanhas, leads e aquisição. | <img src="NEXORA-Portfolio/assets/products/marketing.svg" width="160" alt="Marketing"> |
| [NEXORA Documentos](NEXORA-Documentos/README.md) | Organização documental e versões. | <img src="NEXORA-Portfolio/assets/products/documentos.svg" width="160" alt="Documentos"> |
| [NEXORA Pesquisas](NEXORA-Pesquisas/README.md) | Pesquisas, feedback e satisfação. | <img src="NEXORA-Portfolio/assets/products/pesquisas.svg" width="160" alt="Pesquisas"> |
| [NEXORA Indicadores](NEXORA-Indicadores/README.md) | KPIs, metas e medições. | <img src="NEXORA-Portfolio/assets/products/indicadores.svg" width="160" alt="Indicadores"> |

## Instalação rápida — Windows 11

**Requisitos:** Docker Desktop atualizado com Docker Compose v2 e PowerShell.

1. [Baixe o repositório](https://github.com/anykedas/NEXORA/archive/refs/heads/main.zip) ou clone:

   ```powershell
   git clone https://github.com/anykedas/NEXORA.git
   cd NEXORA
   ```

2. Inicie os serviços:

   ```powershell
   Set-ExecutionPolicy -Scope Process Bypass
   .\iniciar-nexora.ps1
   ```

3. Abra o hub: **http://127.0.0.1:8785**.
4. Escolha um produto no catálogo e explore a demonstração sem criar conta.

Para verificar os serviços:

```powershell
.\verificar-nexora.ps1
```

Para parar sem remover os dados:

```powershell
.\parar-nexora.ps1
```

> **Importante:** não execute `docker compose down -v`. A opção `-v` remove volumes e pode apagar os bancos de dados persistidos.

## Arquitetura

- 20 aplicações Node.js em containers independentes.
- 20 bancos PostgreSQL com volumes Docker próprios.
- Hub central em container separado.
- Node.js 24 LTS e instalação reprodutível com `npm ci`.
- Healthchecks, reinício automático e dependência de banco saudável.
- Containers sem usuário privilegiado, filesystem read-only quando aplicável e capabilities removidas.
- Serviços publicados somente em loopback por padrão.

## Sobre a demonstração

O ecossistema foi preparado para exploração local sem cadastro ou autenticação de usuário. Utilize somente dados fictícios. Não exponha as portas diretamente à internet nem use esta configuração para dados pessoais, financeiros ou confidenciais reais. O projeto é um portfólio demonstrativo, não uma implantação comercial de produção.

## Autoria

Concepção e desenvolvimento: **Toane Araújo — Engenheira de Software**.

---

NEXORA Digital Products · Portfólio demonstrativo · 2026
