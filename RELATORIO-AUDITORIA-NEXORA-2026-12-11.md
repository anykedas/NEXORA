# Relatório de auditoria — NEXORA Portfolio

**Data:** 11/12/2026  
**Ambiente:** Windows 11 — DESKTOP-6G8KDMN  
**Diretório:** `C:\Users\PC-Sala\Documents\NEXORA`  
**Escopo:** portfólio central e 20 aplicações.

## 1. Resumo executivo

**Resultado: operação parcial, não aprovado como entrega final de produção.**

| Verificação | Resultado |
|---|---:|
| Aplicações encontradas | 20/20 |
| Páginas HTTP das aplicações | 20/20 retornaram HTTP 200 |
| Endpoints `/api/health` | 20/20 OK; banco conectado |
| Bancos PostgreSQL em Docker | 20/20 containers saudáveis |
| Arquivos Compose válidos | 20/20 |
| Volumes nomeados | 20/20 |
| Healthchecks e política de reinício | 20/20 |
| Smoke tests | 18 aprovados / 2 reprovados |
| Portfólio central | HTTP 200 |

A estrutura, a conectividade HTTP e a conectividade com os bancos estão operacionais no momento da auditoria. Isso não equivale à validação de todas as funcionalidades ou à aprovação para produção.

## 2. Resultado por aplicação

| # | Aplicação | Porta | HTTP / API / DB | Smoke test |
|---:|---|---:|---|---|
| 01 | NEXORA Gestão (ERP-Master) | 8765 | OK | **Falhou — teste aponta porta errada** |
| 02 | NEXORA Clientes | 8766 | OK | **Falhou — teste aponta porta errada** |
| 03 | NEXORA Atendimento | 8767 | OK | Aprovado |
| 04 | NEXORA Projetos | 8768 | OK | Aprovado |
| 05 | NEXORA Agenda | 8769 | OK | Aprovado |
| 06 | NEXORA Financeiro | 8770 | OK | Aprovado |
| 07 | NEXORA Estoque | 8771 | OK | Aprovado |
| 08 | NEXORA Compras | 8772 | OK | Aprovado |
| 09 | NEXORA Contratos | 8773 | OK | Aprovado |
| 10 | NEXORA Pessoas | 8774 | OK | Aprovado |
| 11 | NEXORA Propostas | 8775 | OK | Aprovado |
| 12 | NEXORA Ativos | 8776 | OK | Aprovado |
| 13 | NEXORA Serviços | 8777 | OK | Aprovado |
| 14 | NEXORA Cursos | 8778 | OK | Aprovado |
| 15 | NEXORA Imóveis | 8779 | OK | Aprovado |
| 16 | NEXORA Eventos | 8780 | OK | Aprovado |
| 17 | NEXORA Marketing | 8781 | OK | Aprovado |
| 18 | NEXORA Documentos | 8782 | OK | Aprovado |
| 19 | NEXORA Pesquisas | 8783 | OK | Aprovado |
| 20 | NEXORA Indicadores | 8784 | OK | Aprovado |

**Observação:** “Aprovado” na coluna Smoke test significa que o script de teste existente terminou com código zero. Não significa que todos os fluxos possíveis do produto foram testados.

## 3. Falhas identificadas

### 3.1 ERP-Master — teste automatizado incorreto

- O servidor da aplicação usa a porta **8765**.
- O arquivo `ERP-Master/smoke-test.js` inicia o servidor de teste na porta **8766**.
- A porta 8766 pertence ao NEXORA Clientes.
- O teste acaba consultando o serviço vizinho e falha na verificação de configuração inicial (`true !== false`).

**Diagnóstico:** falha no endereço/porta do teste automatizado. A API real do ERP respondeu com health OK e banco conectado. O teste precisa ser corrigido e reexecutado na porta isolada correta.

### 3.2 NEXORA Clientes — teste automatizado incorreto

- O servidor da aplicação usa a porta **8766**.
- O arquivo `NEXORA-Clientes/smoke-test.js` usa a porta **8767**.
- A porta 8767 pertence ao NEXORA Atendimento.
- O teste atinge a aplicação vizinha e falha ao validar o fluxo de tarefas.

**Diagnóstico:** falha no endereço/porta do teste automatizado. A API real do Clientes respondeu com health OK e banco conectado. O teste precisa ser corrigido e reexecutado na porta isolada correta.

## 4. Docker e persistência

Verificações realizadas nos 20 arquivos `docker-compose.yml`:

- Configuração validada com `docker compose config --quiet`: 20/20.
- PostgreSQL: 20 containers em estado `running` e `healthy`.
- Volumes nomeados: 20/20.
- Healthchecks: 20/20.
- Política `restart: unless-stopped`: 20/20.

**Limitação arquitetural:** os arquivos Compose observados iniciam o PostgreSQL, mas não incluem os serviços Node.js das aplicações. As APIs estão sendo servidas no host Windows. Portanto, a camada de aplicação ainda não está totalmente isolada em Docker Compose.

A presença de volumes nomeados comprova configuração para persistência, mas não foi realizado teste destrutivo de reinicialização/restauração nem teste de backup.

## 5. Segurança e prontidão para produção

- Os endpoints de saúde de 18 aplicações informam o modo `demonstracao-sem-login`.
- O README do Atendimento declara expressamente que é um MVP de demonstração sem autenticação e que não deve ser exposto à internet nem receber dados pessoais ou confidenciais.
- As aplicações em modo de demonstração não devem ser consideradas prontas para uso real com dados sensíveis ou exposição pública.
- Não foi executado pentest, revisão completa de autorização, teste de carga ou análise de backup/restauração.

## 6. Limites desta auditoria

Foram executados testes de disponibilidade HTTP, endpoints de saúde, conectividade dos bancos, validação das configurações Compose e scripts de smoke test existentes.

Não foi feita inspeção visual automatizada de todas as telas em navegador. Também não foi comprovada a cobertura integral de CRUD, permissões, relatórios e regras de negócio de cada aplicação. Os testes existentes são uma amostra dos fluxos implementados.

## 7. Plano recomendado para concluir

1. Corrigir as portas nos dois smoke tests e executá-los novamente.
2. Executar testes funcionais adicionais por módulo, cobrindo criação, leitura, edição, exclusão, validação e persistência.
3. Decidir quais aplicações deixarão o modo demonstração e implementar autenticação/autorização antes de uso real.
4. Containerizar também os serviços Node.js e validar a inicialização integrada via Compose.
5. Executar teste controlado de persistência, backup e restauração.
6. Fazer validação visual responsiva e revisar logs de cada aplicação.

## 8. Parecer final

**O portfólio e os 20 serviços estão respondendo; os 20 bancos estão conectados e saudáveis. Entretanto, o conjunto ainda não está aprovado como produto final de produção.**

Há 18 smoke tests aprovados e 2 scripts com portas incorretas. Além disso, a camada Node.js permanece fora dos containers e 18 aplicações se identificam como demonstração sem login. Nenhum código de aplicação foi alterado durante esta auditoria.
