import { type DB, rows, storeId } from "./db.js";
export async function catalog(db: DB) {
  const sid = storeId();
  const products = await rows(
    db,
    "SELECT p.*, COALESCE(c.ativo,1) AS categoryActive FROM produtos p LEFT JOIN categorias c ON c.id=p.categoria_id AND c.estabelecimento_id=p.estabelecimento_id WHERE p.estabelecimento_id=? ORDER BY p.ordem_exibicao,p.id",
    [sid],
  );
  const variants = await rows(
    db,
    "SELECT * FROM variantes_produto WHERE estabelecimento_id=? ORDER BY ordem_exibicao,id",
    [sid],
  );
  const groups = await rows(
    db,
    "SELECT * FROM grupos_adicionais WHERE estabelecimento_id=?",
    [sid],
  );
  const extras = await rows(
    db,
    "SELECT * FROM adicionais WHERE estabelecimento_id=? ORDER BY ordem_exibicao,id",
    [sid],
  );
  const links = await rows(
    db,
    "SELECT * FROM produtos_grupos_adicionais WHERE estabelecimento_id=? ORDER BY ordem_exibicao",
    [sid],
  );
  return products.map((p) => ({
    ...p,
    variants: variants.filter((v) => v.produto_id === p.id),
    groups: links
      .filter((l) => l.produto_id === p.id)
      .map((l) => {
        const g = groups.find((g) => g.id === l.grupo_adicional_id);
        return {
          ...g,
          extras: extras.filter((e) => e.grupo_adicional_id === g.id),
        };
      }),
  }));
}
