# Pastry Menu — Pastelaria Estrela

Cardápio e gestão local com React, TypeScript, Tailwind CSS, Express e MySQL 8.0. Identidade visual baseada no protótipo fornecido; dados operacionais vêm do banco, sem autenticação ou pedidos simulados.

## Iniciar

Requisitos: Node.js 20.19+ ou 22.12+, npm e MySQL 8.0 com o esquema original instalado.

```powershell
npm install
Copy-Item backend/.env.example backend/.env.backend
```

Se `.env.backend` já existir, edite sem sobrescrever. O backend lê `backend/.env.backend` e, alternativamente, `backend/.env`. Variáveis do processo têm prioridade. Ambos ficam fora do Git.

| Variável | Conteúdo |
| --- | --- |
| `DB_HOST`, `DB_PORT` | `localhost`, `3306` |
| `DB_NAME` | Nome exato do banco, inicialmente `Pastry_menu` |
| `DB_USER`, `DB_PASSWORD` | Usuário e senha locais |
| `ESTABELECIMENTO_ID` | ID real da Pastelaria Estrela |
| `GOOGLE_CLIENT_ID` | Client ID OAuth Google para aplicação web |
| `OWNER_EMAIL` | E-mail Google verificado do proprietário inicial |
| `APP_ORIGIN` | `http://localhost:5173` |

Para identificar a loja e o proprietário, consulte no Workbench:

```sql
SELECT id, nome, identificador_url FROM estabelecimentos;
SELECT id, nome, email, funcao, ativo FROM usuarios;
```

Depois de configurar:

```powershell
npm run db:migrate
npm run dev
```

Abra **http://localhost:5173**. A API roda em `http://127.0.0.1:3001`, pelo proxy do Vite. Use `localhost:5173` para corresponder à origem da API e do Google. A porta é fixa; outro processo na porta deve ser encerrado antes. Nunca coloque a senha do banco no frontend ou no Git.

## Login Google e equipe

Configure a tela de consentimento no Google Cloud e crie um cliente OAuth do tipo **Aplicativo da Web**. Autorize as origens JavaScript `http://localhost` e `http://localhost:5173`. Em modo de teste, autorize também as contas usadas para validar. Copie o Client ID para `GOOGLE_CLIENT_ID`. O fluxo usa botão Google com ID token; não precisa de client secret nem callback de redirecionamento. [Documentação oficial do Google](https://developers.google.com/identity/gsi/web/guides/get-google-api-clientid).

O backend valida assinatura, audiência, validade e e-mail verificado. A sessão própria dura sete dias; somente o hash do token é guardado no banco. Cookie HttpOnly/SameSite=Lax e verificação de origem protegem as operações de escrita.

Funcionários existentes vinculam sua conta Google pelo e-mail verificado no primeiro acesso. Se já existir proprietário, use o e-mail correspondente. Caso não exista proprietário nem usuário com esse e-mail, `OWNER_EMAIL` permite criar o proprietário inicial. Outras contas tornam-se clientes. Cliente e funcionário podem compartilhar a mesma conta Google.

Proprietário/gerente administram catálogo, clientes e loja. Atendente opera pedidos e pagamentos. Desativar `usuarios.ativo` revoga o acesso administrativo em sessões existentes. Convites e gestão de equipe não têm interface nesta versão; os registros existentes são respeitados.

## Banco

**Não reimporte `database/schema.sql` sobre o banco existente:** é a referência original e contém `DROP TABLE`.

`backend/src/migrate.ts` aplica alterações incrementais e permite retomada após interrupções: cria `clientes` e `sessoes`, torna senha de funcionário opcional, adiciona identidade Google e vincula pedidos aos clientes com chave de idempotência. Faça backup antes de aplicar ao banco real. Pedidos antigos continuam sem dono identificado, sem associação automática por telefone.

Checkout e edição do catálogo compartilham bloqueio transacional no estabelecimento, mantendo preços e numeração consistentes. Pedido, itens, adicionais e primeiro evento são gravados juntos. Não são criados estabelecimento ou produtos fictícios.

## Funcionalidades

- Cardápio, busca, categorias, imagens, disponibilidade, variantes e adicionais por unidade.
- Carrinho persistido no navegador; checkout com celular ou Google. Pedidos Google têm histórico privado.
- Pedidos feitos apenas com celular podem ser consultados pelo número informado, sem verificação por SMS. Qualquer pessoa que conheça o número pode consultar esses pedidos; pedidos Google não aparecem nessa busca.
- Retirada no balcão; pagamento presencial; descontos zerados nesta etapa.
- Preço revalidado no backend, com reconfirmação explícita quando houver mudança.
- Chave idempotente evita pedido duplicado; reutilização com outro conteúdo é rejeitada.
- Fila e acompanhamento atualizados a cada dez segundos enquanto a página estiver visível.
- Estados: recebido → em preparo → pronto → cliente avisado → finalizado; também pronto → finalizado.
- Aviso ao cliente e estorno são registros manuais, sem envio de mensagens nem transação bancária.
- Finalização exige pagamento integral confirmado; cancelamento de pedido pago exige estorno prévio.
- Histórico preserva nomes e preços, mesmo após alterações no catálogo.
- Exclusão só quando não houver dependências; caso contrário, edite para desativar/indisponibilizar.
- Upload JPG/PNG/WebP, validado pela assinatura, até 5 MB, salvo em `backend/uploads`. URLs HTTPS também são aceitas.
- Painel com catálogo, clientes, pedidos, pagamentos, indicadores reais e nome/telefone da loja.

## Estrutura e contratos

`frontend/src/pages` contém cardápio, conta, carrinho, pedidos e administração; `components` reúne elementos visuais. `state.tsx` mantém sessão, carrinho e consultas periódicas. O tema Tailwind preserva creme, vermelho e amarelo do protótipo.

No backend, `auth.ts` cuida de identidade e permissões, `catalog.ts` da leitura relacional, `orders.ts` das transações, `admin.ts` da gestão, `domain.ts` das regras e `db.ts` do pool/transações.

| API | Função |
| --- | --- |
| `GET /api/health` | Processo disponível; não verifica banco |
| `GET /api/menu` | Cardápio público e loja |
| `/api/auth/config`, `/google`, `/me`, `/logout`, `/profile` | Configuração, login, sessão e perfil |
| `GET/POST /api/orders`, `GET /api/orders/:id` | Pedidos do próprio cliente |
| `GET/POST /api/orders/guest`, `GET /api/orders/guest/:id` | Criar e consultar pedidos sem Google; consultas exigem `phone` com 11 dígitos |
| `GET /api/admin/orders`, `GET /api/admin/orders/:id` | Fila e detalhes para equipe |
| `PATCH /api/admin/orders/:id/status` | Transições auditadas |
| `POST /api/admin/orders/:id/payment` | Recebimento/estorno manual |
| `/api/admin/products`, `categories`, `variants`, `groups`, `extras` | GET/POST; PUT/DELETE por ID, gerência |
| `PUT /api/admin/products/:id/groups` | Vínculos de adicionais |
| `POST /api/admin/upload` | Multipart, campo `image` |
| `/api/admin/metrics`, `/customers`, `/store` | Indicadores, clientes e informações da loja |

IDs BIGINT são strings; preços são strings decimais. No checkout, `expectedTotal` é inteiro em centavos. Cliente não define preços persistidos, permissões ou estabelecimento. Erros usam `{ message, details? }`; mudança de preço informa `PRICE_CHANGED` e o novo total. Pedidos listam os 200 mais recentes; indicadores abrangem todo o período.

## Testes e validação

```powershell
npm run build
npm test
```

Testes unitários cobrem cálculos, variantes, adicionais, validação, transições e autorização.

Para integração real, configure o arquivo local e um usuário MySQL com permissão para criar/excluir bancos de teste:

```powershell
$env:RUN_DB_TESTS='1'
npm run test:integration
Remove-Item Env:RUN_DB_TESTS
```

A suíte cria um banco aleatório `pastry_menu_test_*`, importa o esquema **somente nesse banco**, aplica migrações duas vezes e testa concorrência, idempotência, rollback, histórico, isolamento, permissões, pagamento, estorno e revogação. Remove exclusivamente o banco que criou. Sem `RUN_DB_TESTS`, é explicitamente ignorada. Sessões preparadas no teste não criam bypass de login no aplicativo.

Valide manualmente com Google: entrar como proprietário; cadastrar produto, variante, grupo e adicional; vincular o grupo; enviar imagem; entrar como cliente; pedir; avançar na fila; registrar pagamento; finalizar e consultar histórico. Verifique também celular, teclado, erros de conexão, indisponibilidade e mudança de preço.

Builds ficam em `frontend/dist` e `backend/dist`. `npm run start -w backend` inicia a API compilada; o uso local conjunto é `npm run dev`. Entrega, hospedagem, múltiplas lojas, GA4 e IoT ficam fora desta versão.
