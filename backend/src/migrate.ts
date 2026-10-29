import { pool, rows, run } from "./db.js";
export async function migrate() {
  // Each step checks schema state, allowing safe resumption after MySQL DDL auto-commits.
  const hasColumn = async (table: string, column: string) =>
    (
      await rows(
        pool,
        "SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME=? AND COLUMN_NAME=?",
        [table, column],
      )
    ).length > 0;
  await run(
    pool,
    `CREATE TABLE IF NOT EXISTS clientes (id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY, estabelecimento_id BIGINT UNSIGNED NOT NULL, google_sub VARCHAR(255) NOT NULL, nome VARCHAR(160) NOT NULL, email VARCHAR(254) NOT NULL, celular CHAR(11) NULL, criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP, atualizado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP, UNIQUE KEY uk_cliente_google (estabelecimento_id,google_sub), UNIQUE KEY uk_cliente_est (id,estabelecimento_id), FOREIGN KEY (estabelecimento_id) REFERENCES estabelecimentos(id)) ENGINE=InnoDB`,
  );
  await run(pool, "ALTER TABLE usuarios MODIFY hash_senha VARCHAR(255) NULL");
  if (!(await hasColumn("usuarios", "google_sub")))
    await run(
      pool,
      "ALTER TABLE usuarios ADD google_sub VARCHAR(255) NULL, ADD UNIQUE KEY uk_usuario_google (estabelecimento_id,google_sub)",
    );
  if (!(await hasColumn("pedidos", "cliente_id")))
    await run(
      pool,
      "ALTER TABLE pedidos ADD cliente_id BIGINT UNSIGNED NULL, ADD CONSTRAINT fk_pedido_cliente FOREIGN KEY (cliente_id,estabelecimento_id) REFERENCES clientes(id,estabelecimento_id)",
    );
  if (!(await hasColumn("pedidos", "chave_idempotencia")))
    await run(
      pool,
      "ALTER TABLE pedidos ADD chave_idempotencia CHAR(36) NULL, ADD requisicao_hash CHAR(64) NULL, ADD UNIQUE KEY uk_pedido_idempotencia (estabelecimento_id,chave_idempotencia)",
    );
  await run(
    pool,
    `CREATE TABLE IF NOT EXISTS sessoes (token_hash CHAR(64) PRIMARY KEY, cliente_id BIGINT UNSIGNED NOT NULL, usuario_id BIGINT UNSIGNED NULL, estabelecimento_id BIGINT UNSIGNED NOT NULL, expira_em DATETIME NOT NULL, KEY ix_sessao_expira (expira_em), FOREIGN KEY (cliente_id,estabelecimento_id) REFERENCES clientes(id,estabelecimento_id), FOREIGN KEY (usuario_id,estabelecimento_id) REFERENCES usuarios(id,estabelecimento_id)) ENGINE=InnoDB`,
  );
  console.log(
    "Migrações incrementais concluídas. Dados existentes preservados.",
  );
}
if (
  process.argv[1]?.endsWith("migrate.ts") ||
  process.argv[1]?.endsWith("migrate.js")
) {
  migrate()
    .catch((e) => {
      console.error(e.message);
      process.exitCode = 1;
    })
    .finally(() => pool.end());
}
