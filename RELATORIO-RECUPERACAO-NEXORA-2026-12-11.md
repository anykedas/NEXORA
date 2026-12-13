# Relatório de recuperação — NEXORA

**Data:** 11/12/2026  
**Resultado:** operação local restaurada e validada; ainda não aprovada para produção comercial.

## Escopo entregue

- 20 aplicações Node.js containerizadas individualmente.
- 20 bancos PostgreSQL independentes, com volumes nomeados preservados.
- Hub NEXORA Portfolio containerizado.
- Total: 41 containers (20 aplicações, 20 bancos e 1 hub).
- Portas de aplicações e bancos publicadas exclusivamente em 127.0.0.1.
- Node.js 24 LTS, instalação com npm ci, usuário node, filesystem somente leitura, capabilities removidas, no-new-privileges, healthchecks e restart policy.
- Serviços de aplicação aguardam o banco atingir estado healthy.
- Portfólio serve apenas os arquivos estáticos permitidos, possui endpoint de saúde e bloqueia acesso direto a server.js e .env.

## Correções aplicadas

1. Corrigida a porta do smoke test do ERP para 18765.
2. Corrigida a porta do smoke test de Clientes para 18766.
3. Criados Dockerfiles e .dockerignore para as 20 aplicações e o portfólio.
4. Adicionado serviço app aos 20 arquivos Docker Compose, usando rede interna para conectar cada aplicação ao seu banco.
5. Criado Docker Compose do portfólio.
6. Reescritos os scripts iniciar-nexora.ps1 e verificar-nexora.ps1.
7. Criado parar-nexora.ps1; ele para os serviços sem remover containers ou volumes.
8. Criado backup-nexora.ps1 para exportar os 20 bancos e arquivar código/configurações.
9. Atualizada a documentação central e os READMEs dos produtos.

## Validações executadas

| Verificação | Resultado |
|---|---:|
| Docker Compose válido | 21/21 |
| Imagens Docker construídas | 21/21 |
| Sintaxe JavaScript | 62/62 |
| Containers das aplicações saudáveis | 20/20 |
| Containers PostgreSQL saudáveis | 20/20 |
| Containers com hardening esperado | 20/20 |
| Volumes PostgreSQL presentes | 20/20 |
| Páginas HTTP | 21/21 |
| APIs das aplicações com status ok e banco conectado | 20/20 |
| Endpoint de saúde do portfólio | OK |
| Referências locais de scripts/estilos da UI | 55 verificadas |
| Arquivos privados do portfólio bloqueados | 2/2 |
| Logs com padrões fatais pesquisados | 0 |
| Teste integrado ERP | 23 verificações aprovadas |
| Teste integrado Clientes | 1 fluxo aprovado |
| Teste de parada e reinicialização completa | aprovado |
| Dumps PostgreSQL reconhecidos por pg_restore --list | 20/20 |

Os testes do ERP e Clientes usam portas e bases de teste isoladas. Os 18 smoke tests das aplicações em demonstração não foram repetidos nesta recuperação para evitar inserir dados de teste nas bases em uso.

## Backups

- Backup anterior às alterações: _backups/NEXORA-pre-recovery-20261211.zip.
- Backup final: _backups/20261211-155408.
- O backup final contém 20 dumps PostgreSQL em formato custom, hashes SHA-256 e arquivo de código/configuração com 357 arquivos.
- Os 20 dumps passaram pela leitura de catálogo com pg_restore --list.
- Não foi executada restauração destrutiva em banco temporário. A validade estrutural foi verificada, mas a recuperação ponta a ponta ainda precisa de um ensaio separado.
- O backup fica no próprio computador. Copie-o também para armazenamento externo seguro.

## Pendências e limites de segurança

**18 aplicações continuam em modo demonstração sem autenticação/autorização individual.** Elas estão acessíveis apenas pelo loopback local e não devem receber dados pessoais, financeiros, trabalhistas ou confidenciais. Não encaminhe portas no roteador nem exponha esses serviços à internet.

Antes de uso comercial ou acesso por rede, ainda são necessários:
- autenticação e autorização por usuário nas 18 aplicações;
- perfis/permissões e trilha de auditoria;
- HTTPS e revisão de segurança;
- backup externo automatizado e teste de restauração completo;
- inspeção visual de ponta a ponta em navegador, testes completos de regras de negócio e teste de carga.

A validação realizada comprova disponibilidade, conectividade com os bancos, construção dos containers, sintaxe e testes integrados selecionados. Não equivale a pentest, auditoria completa de regras de negócio ou homologação comercial.

## Operação

Na pasta NEXORA, execute:

    Set-ExecutionPolicy -Scope Process Bypass
    .\iniciar-nexora.ps1
    .\verificar-nexora.ps1

Parar sem apagar dados:

    .\parar-nexora.ps1

Gerar novo backup:

    .\backup-nexora.ps1

Hub local: http://127.0.0.1:8785