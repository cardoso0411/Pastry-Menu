import { z } from "zod";
export class AppError extends Error {
  constructor(
    public status: number,
    message: string,
    public details?: unknown,
  ) {
    super(message);
  }
}
export const id = z.string().regex(/^\d+$/);
export const lineSchema = z.object({
  productId: id,
  variantId: id.nullable().optional(),
  extras: z.array(id).max(100),
  quantity: z.number().int().min(1).max(99),
  notes: z.string().max(500).default(""),
});
export const orderSchema = z.object({
  lines: z.array(lineSchema).min(1).max(50),
  phone: z.string().regex(/^\d{11}$/, "Informe celular com DDD (11 dígitos)."),
  preference: z.enum(["caixa", "maquininha"]),
  paymentMethod: z.enum(["dinheiro", "pix", "credito", "debito"]).optional(),
  modality: z.enum(["retirada", "entrega"]).default("retirada"),
  address: z.string().trim().max(500).optional(),
  campaignId: id.optional(),
  notes: z.string().max(1000).default(""),
  expectedTotal: z.number().int().nonnegative(),
  key: z.string().uuid(),
});
export type LineInput = z.infer<typeof lineSchema>;
export function cents(value: string | number): number {
  const s = String(value);
  if (!/^\d+(\.\d{1,2})?$/.test(s))
    throw new AppError(400, "Valor monetário inválido.");
  const [whole, fraction = ""] = s.split(".");
  const n = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
  if (!Number.isSafeInteger(n))
    throw new AppError(400, "Valor fora do limite.");
  return n;
}
export const decimal = (value: number) => (value / 100).toFixed(2);
export function priceLine(product: any, line: LineInput) {
  if (!product || !product.disponivel || product.categoryActive === 0)
    throw new AppError(
      409,
      "Um produto está indisponível. Atualize o carrinho.",
    );
  const variants = product.variants.filter((v: any) => v.ativo);
  const variant = line.variantId
    ? variants.find((v: any) => String(v.id) === line.variantId)
    : null;
  if ((line.variantId && !variant) || (variants.length && !variant))
    throw new AppError(409, "Selecione uma variante disponível.");
  if (new Set(line.extras).size !== line.extras.length)
    throw new AppError(400, "Adicional repetido.");
  const extras: any[] = [];
  for (const group of product.groups.filter((g: any) => g.ativo)) {
    const selected = group.extras.filter(
      (e: any) => e.ativo && line.extras.includes(String(e.id)),
    );
    if (
      selected.length < group.minimo_selecoes ||
      selected.length > group.maximo_selecoes
    )
      throw new AppError(409, `Confira as seleções de ${group.nome}.`);
    extras.push(...selected);
  }
  if (extras.length !== line.extras.length)
    throw new AppError(409, "Adicional indisponível ou não permitido.");
  const unit =
    cents(variant?.preco_variante ?? product.preco_base) +
    extras.reduce((sum, e) => sum + cents(e.acrescimo_preco), 0);
  return { product, variant, extras, unit, total: unit * line.quantity, line };
}
const transitions: Record<string, string[]> = {
  recebido: ["em_preparo", "cancelado"],
  em_preparo: ["pronto", "cancelado"],
  pronto: ["cliente_avisado", "em_entrega", "finalizado", "cancelado"],
  cliente_avisado: ["finalizado", "cancelado"],
  em_entrega: ["entregue", "cancelado"],
  entregue: ["finalizado", "cancelado"],
  finalizado: [],
  cancelado: [],
};
export function checkTransition(
  from: string,
  to: string,
  total: number,
  paid: number,
) {
  if (!transitions[from]?.includes(to))
    throw new AppError(409, "Mudança de status não permitida.");
  if (to === "finalizado" && total > paid)
    throw new AppError(409, "Confirme o pagamento antes de finalizar.");
  if (to === "cancelado" && paid > 0)
    throw new AppError(409, "Registre o estorno presencial antes de cancelar.");
}
