export type Variant = {
  id: string;
  produto_id: string;
  nome: string;
  preco_variante: string | null;
  ativo: number;
};
export type Extra = {
  id: string;
  nome: string;
  acrescimo_preco: string;
  ativo: number;
};
export type Group = {
  id: string;
  nome: string;
  minimo_selecoes: number;
  maximo_selecoes: number;
  ativo: number;
  extras: Extra[];
};
export type Product = {
  id: string;
  nome: string;
  descricao: string;
  preco_base: string;
  url_imagem: string | null;
  categoria_id: string | null;
  disponivel: number;
  categoryActive: number;
  variants: Variant[];
  groups: Group[];
};
export type Menu = {
  store: { nome: string; slug: string; telefone: string | null; descricao: string | null; url_imagem: string | null; tempo_min: number | null; tempo_max: number | null; taxa_entrega: string; pedido_minimo: string; frete_gratis_acima: string | null; avaliacoes: number; nota: string | null };
  products: Product[];
  categories: { id: string; nome: string }[];
  popularProductIds: string[];
};
export type User = {
  clientId: string;
  staffId: string | null;
  role: string | null;
  name: string;
  email: string;
  phone: string | null;
};
export type CartLine = {
  key: string;
  productId: string;
  variantId: string | null;
  extras: string[];
  quantity: number;
  notes: string;
  name: string;
  variantName: string;
  extraNames: string[];
  image: string | null;
  unit: number;
};
export type Order = {
  id: string;
  numero_pedido: number;
  situacao: string;
  criado_em: string;
  valor_total: string;
  celular_cliente: string;
  preferencia_pagamento: string;
  metodo_solicitado?: string | null;
  modalidade?: "retirada" | "entrega";
  endereco_entrega?: string | null;
  taxa_entrega?: string;
  observacoes: string;
  items?: {
    id: string;
    nome_produto_registrado: string;
    nome_variante_registrada: string;
    quantidade: number;
    valor_total_item: string;
    observacoes: string;
    extras: { id: string; nome_adicional_registrado: string }[];
  }[];
  history?: {
    id: string;
    situacao_nova: string;
    criado_em: string;
    observacao: string | null;
  }[];
  payments?: { id: string; situacao: string; metodo: string; valor: string }[];
};
