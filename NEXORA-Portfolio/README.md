# NEXORA Portfolio Hub

Hub visual central do ecossistema NEXORA.

## Recursos
- Catálogo de 20 produtos com descrição individual.
- Ilustrações vetoriais próprias em \`assets/products/\`.
- Busca textual e filtros por categoria.
- Layout responsivo para desktop, tablet e celular.
- Links diretos para as 20 aplicações.

## Executar
Na pasta do hub:

\`\`\`powershell
docker compose up -d --build portfolio
\`\`\`

Acesse http://127.0.0.1:8785.

## Verificar
\`\`\`powershell
Invoke-RestMethod http://127.0.0.1:8785/api/health
\`\`\`

O hub é servido por Node.js 24 em container não privilegiado, com filesystem somente leitura, healthcheck e publicação local em loopback.