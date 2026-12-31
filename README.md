# Pastry-Menu
Pastry Menu — Solução Inteligente para Digitalização de Cardápios, Pedidos e Gestão de Produtos.

Para desenvolver localmente, instale as dependências com `npm ci --prefix backend`
e `npm ci --prefix frontend`. Configure `backend/.env` com `BACKEND_PORT=3001`
e as variáveis `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER` e `DB_PASSWORD`
do MySQL em execução.

Execute `npm run dev` na raiz para iniciar backend e frontend juntos.
Abra http://127.0.0.1:5174. O Vite encaminha `/api` para
http://127.0.0.1:3001. Se alterar `BACKEND_PORT`, ajuste também o destino
em `frontend/vite.config.ts`. Reinicie o desenvolvimento após mudar a configuração.
O backend só inicia após conseguir conectar ao banco de dados.
