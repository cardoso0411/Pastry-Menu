# Pastry Menu

Vitrine de lojas, cardápio e gestão com React, TypeScript, Bootstrap 5, Express e MySQL 8.0. A página inicial usa os estabelecimentos ativos do banco e o visual da referência do Figma; campanhas, avaliações e pedidos usam dados reais.

## Iniciar

Requisitos: Node.js 20.19+ ou 22.12+, npm e MySQL 8.0 com o esquema original instalado.

```powershell
npm install
Copy-Item backend/.env.example backend/.env.backend
```

<<<<<<< HEAD
Se `.env.backend` já existir, edite sem sobrescrever. O backend lê `backend/.env.backend` e, alternativamente, `backend/.env`. Variáveis do processo têm prioridade. Ambos ficam fora do Git.
=======
O npm instala as dependências da raiz e dos workspaces `backend` e `frontend`.
>>>>>>> bdca7fc (adicionar pagina Cardapio)

| Variável | Conteúdo |
| --- | --- |
| `DB_HOST`, `DB_PORT` | `localhost`, `3306` |
| `DB_NAME` | Nome exato do banco, inicialmente `Pastry_menu` |
| `DB_USER`, `DB_PASSWORD` | Usuário e senha locais |
| `ESTABELECIMENTO_ID` | ID da loja usada apenas por links legados e testes antigos |
| `PLATFORM_ADMIN_EMAIL` | E-mail Google verificado do administrador global que cadastra e destaca lojas |
| `GOOGLE_CLIENT_ID` | Client ID OAuth Google para aplicação web |
| `OWNER_EMAIL` | E-mail Google verificado do proprietário inicial |
| `APP_ORIGIN` | `http://localhost:5173` |

<<<<<<< HEAD
Para identificar a loja e o proprietário, consulte no Workbench:

```sql
SELECT id, nome, identificador_url FROM estabelecimentos;
SELECT id, nome, email, funcao, ativo FROM usuarios;
```

Depois de configurar:
=======
Copie `backend/.env.example` para `backend/.env.backend` e configure MySQL, origem do frontend e Google OAuth. Se já houver um arquivo `backend/.env.backend`, edite-o sem sobrescrever. Em um banco existente, execute `npm run db:migrate` para aplicar as alterações incrementais. Não reimporte `database/schema.sql` sobre dados existentes: esse arquivo contém comandos `DROP TABLE`.

A vitrine mostra as lojas ativas cadastradas no banco. A administração da plataforma fica em `/plataforma`, e a administração de cada loja em `/lojas/:slug/admin`.

### 5. Iniciar frontend e backend
>>>>>>> bdca7fc (adicionar pagina Cardapio)

```powershell
npm run db:migrate
npm run dev
```

<<<<<<< HEAD
Abra **http://localhost:5173** para ver todas as lojas. Cada cardápio usa `/lojas/:slug`, onde `slug` é `estabelecimentos.identificador_url`. A administração da plataforma fica em `/plataforma`; a administração de uma loja, em `/lojas/:slug/admin`. A API roda em `http://127.0.0.1:3001`, pelo proxy do Vite. Use `localhost:5173` para corresponder à origem da API e do Google. Nunca coloque a senha do banco no frontend ou no Git.

## Login Google e equipe

Configure a tela de consentimento no Google Cloud e crie um cliente OAuth do tipo **Aplicativo da Web**. Autorize as origens JavaScript `http://localhost` e `http://localhost:5173`. Em modo de teste, autorize também as contas usadas para validar. Copie o Client ID para `GOOGLE_CLIENT_ID`. O fluxo usa botão Google com ID token; não precisa de client secret nem callback de redirecionamento. [Documentação oficial do Google](https://developers.google.com/identity/gsi/web/guides/get-google-api-clientid).
=======
O `concurrently` inicia a API TypeScript em `backend/src/index.ts` na porta 3001 e o Vite na porta indicada no terminal (normalmente 5173). Execute o comando na raiz do projeto. O frontend encaminha `/api` para o backend. Para iniciar cada serviço separadamente, use `npm run dev:backend` ou `npm run dev:frontend`.

Para verificar a compilação e os testes, execute `npm run build` e `npm test`.
>>>>>>> bdca7fc (adicionar pagina Cardapio)

O backend valida assinatura, audiência, validade e e-mail verificado. A sessão própria dura sete dias; somente o hash do token é guardado no banco. Cookie HttpOnly/SameSite=Lax e verificação de origem protegem as operações de escrita.

Funcionários existentes vinculam sua conta Google pelo e-mail verificado no primeiro acesso. Se já existir proprietário, use o e-mail correspondente. Caso não exista proprietário nem usuário com esse e-mail, `OWNER_EMAIL` permite criar o proprietário inicial. Outras contas tornam-se clientes. Cliente e funcionário podem compartilhar a mesma conta Google.

Proprietário/gerente administram catálogo, clientes e loja. Atendente opera pedidos e pagamentos. Desativar `usuarios.ativo` revoga o acesso administrativo em sessões existentes. Convites e gestão de equipe não têm interface nesta versão; os registros existentes são respeitados.

## Banco

**Não reimporte `database/schema.sql` sobre o banco existente:** é a referência original e contém `DROP TABLE`.

`backend/src/migrate.ts` aplica alterações incrementais e permite retomada após interrupções: cria `clientes` e `sessoes`, torna senha de funcionário opcional, adiciona identidade Google e vincula pedidos aos clientes com chave de idempotência. Faça backup antes de aplicar ao banco real. Pedidos antigos continuam sem dono identificado, sem associação automática por telefone.

Checkout e edição do catálogo compartilham bloqueio transacional no estabelecimento, mantendo preços e numeração consistentes. Pedido, itens, adicionais e primeiro evento são gravados juntos. Não são criados estabelecimento ou produtos fictícios.

## Funcionalidades

- Vitrine com categorias de produtos, campanhas ativas, lojas recomendadas, filtros, favoritos e avaliações de pedidos concluídos.
- Conta Google única; permissões da equipe e dados de pedidos isolados por loja. O administrador global cria lojas e indica o proprietário inicial.
- Retirada ou entrega com taxa fixa, pedido mínimo e campanhas validadas no servidor. PIX, cartão e dinheiro são confirmados manualmente pela equipe.

- Cardápio, busca, categorias, imagens, disponibilidade, variantes e adicionais por unidade.
- Carrinho persistido no navegador; checkout com celular ou Google. Pedidos Google têm histórico privado.
- Pedidos feitos apenas com celular podem ser consultados pelo número informado, sem verificação por SMS. Qualquer pessoa que conheça o número pode consultar esses pedidos; pedidos Google não aparecem nessa busca.
- Retirada no balcão ou entrega; descontos de campanhas são aplicados pelo servidor.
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

`frontend/src/pages` contém vitrine, cardápio, conta, carrinho, pedidos e administração; `components` reúne elementos visuais. `state.tsx` mantém sessão, carrinho por loja e consultas periódicas. O Bootstrap e o CSS local reproduzem a paleta e a composição do protótipo. As classes de compatibilidade em `index.css` mantêm as telas internas enquanto seus próximos desenhos são fornecidos.

No backend, `auth.ts` cuida de identidade e permissões, `catalog.ts` da leitura relacional, `orders.ts` das transações, `admin.ts` da gestão, `domain.ts` das regras e `db.ts` do pool/transações.

| API | Função |
| --- | --- |
| `GET /api/health` | Processo disponível; não verifica banco |
| `GET /api/stores` | Diretório público de lojas, categorias e campanhas |
| `/api/stores/:slug/*` | Cardápio, pedidos, avaliações e administração da loja selecionada |
| `/api/global/auth/*`, `/api/global/favorites/*`, `/api/global/platform/stores` | Conta única, favoritos e cadastro de lojas |
| `GET /api/stores/:slug/menu` | Cardápio público e dados da loja |
| `/api/stores/:slug/orders/*` | Pedidos da loja, inclusive consultas por celular |
| `/api/stores/:slug/reviews` | Avaliações após pedido concluído |
| `/api/stores/:slug/admin/*` | Gestão da loja, campanhas e operação dos pedidos |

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

Builds ficam em `frontend/dist` e `backend/dist`. `npm run start -w backend` inicia a API compilada; o uso local conjunto é `npm run dev`. Hospedagem, pagamento online, GA4 e IoT ficam fora desta versão.
