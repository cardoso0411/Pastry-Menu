# Pastry Menu — Front-end para apresentação

Versão demonstrativa do Pastry Menu com React, TypeScript e Vite, sem back-end e sem banco de dados. As imagens foram recortadas das telas de referência fornecidas para manter a identidade visual do protótipo.

## Executar

É necessário ter Node.js 20.19+ ou 22.12+ instalado.

```bash
npm install
npm run dev
```

Abra o endereço indicado pelo Vite (normalmente http://localhost:5173).

## Preparar uma versão estática

```bash
npm run build
npm run preview
```

O diretório `dist` pode ser publicado em uma hospedagem estática. Para abrir sem servidor, use a versão HTML de apresentação separada, pois o build padrão do Vite usa caminhos de módulos.

## Funcionalidades demonstrativas

- Página inicial, categorias, lojas e cardápio
- Pesquisa, filtros e detalhes de produtos
- Carrinho com quantidades e cálculo de totais
- Login fictício apenas para apresentação
- Pedido fictício com linha de acompanhamento
- Perfil e avaliações demonstrativos

Não há autenticação real, persistência, pagamentos ou pedidos enviados. Os dados são fictícios e as imagens locais provêm dos protótipos.
