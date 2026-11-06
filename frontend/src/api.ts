export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public details?: { code?: string; total?: number },
  ) {
    super(message);
  }
}
export async function api<T = any>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  let response: Response;
  try {
    const slug = window.location.pathname.match(/^\/lojas\/([a-z0-9-]+)/)?.[1];
    response = await fetch(`/api${path.startsWith("/global/") || !slug ? "" : `/stores/${slug}`}${path}`, {
      credentials: "same-origin",
      ...options,
      headers:
        options.body instanceof FormData
          ? options.headers
          : { "Content-Type": "application/json", ...options.headers },
    });
  } catch {
    throw new ApiError(
      "Não foi possível conectar. Confira sua conexão e tente novamente.",
      0,
    );
  }
  const data = await response
    .json()
    .catch(() => ({ message: "Resposta inválida do servidor." }));
  if (!response.ok)
    throw new ApiError(
      data.message || "Não foi possível concluir.",
      response.status,
      data.details,
    );
  return data;
}
export const send = (method: string, data: unknown): RequestInit => ({
  method,
  body: JSON.stringify(data),
});
export const money = (cents: number) =>
  (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
export const toCents = (value: string | number) =>
  Math.round(Number(value) * 100);
export const labels: Record<string, string> = {
  recebido: "Recebido",
  em_preparo: "Em preparo",
  pronto: "Pronto para retirar",
  cliente_avisado: "Cliente avisado",
  em_entrega: "Em entrega",
  entregue: "Entregue",
  finalizado: "Finalizado",
  cancelado: "Cancelado",
};
