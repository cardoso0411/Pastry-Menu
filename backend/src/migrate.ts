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
  const addColumn = async (table: string, column: string, definition: string) => {
    if (!(await hasColumn(table, column))) await run(pool, `ALTER TABLE ${table} ADD ${column} ${definition}`);
  };
  await addColumn("estabelecimentos", "descricao", "VARCHAR(1000) NULL");
  await addColumn("estabelecimentos", "url_imagem", "VARCHAR(2048) NULL");
  await addColumn("estabelecimentos", "tempo_min", "SMALLINT UNSIGNED NULL");
  await addColumn("estabelecimentos", "tempo_max", "SMALLINT UNSIGNED NULL");
  await addColumn("estabelecimentos", "taxa_entrega", "DECIMAL(10,2) NOT NULL DEFAULT 0");
  await addColumn("estabelecimentos", "pedido_minimo", "DECIMAL(10,2) NOT NULL DEFAULT 0");
  await addColumn("estabelecimentos", "frete_gratis_acima", "DECIMAL(10,2) NULL");
  await addColumn("estabelecimentos", "recomendada", "TINYINT(1) NOT NULL DEFAULT 0");
  await addColumn("pedidos", "modalidade", "VARCHAR(16) NOT NULL DEFAULT 'retirada'");
  await addColumn("pedidos", "endereco_entrega", "VARCHAR(500) NULL");
  await addColumn("pedidos", "taxa_entrega", "DECIMAL(10,2) NOT NULL DEFAULT 0");
  await addColumn("pedidos", "campanha_id", "BIGINT UNSIGNED NULL");
  await addColumn("pedidos", "metodo_solicitado", "VARCHAR(16) NULL");
  await run(pool, "ALTER TABLE pedidos MODIFY situacao ENUM('recebido','em_preparo','pronto','cliente_avisado','em_entrega','entregue','finalizado','cancelado') NOT NULL DEFAULT 'recebido'");
  await run(pool, "ALTER TABLE historico_situacoes_pedido MODIFY situacao_anterior ENUM('recebido','em_preparo','pronto','cliente_avisado','em_entrega','entregue','finalizado','cancelado') NULL, MODIFY situacao_nova ENUM('recebido','em_preparo','pronto','cliente_avisado','em_entrega','entregue','finalizado','cancelado') NOT NULL");
  await run(pool, `CREATE TABLE IF NOT EXISTS contas (id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY, google_sub VARCHAR(255) NOT NULL UNIQUE, nome VARCHAR(160) NOT NULL, email VARCHAR(254) NOT NULL, celular CHAR(11) NULL, criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP) ENGINE=InnoDB`);
  await run(pool, `CREATE TABLE IF NOT EXISTS sessoes_globais (token_hash CHAR(64) PRIMARY KEY, conta_id BIGINT UNSIGNED NOT NULL, expira_em DATETIME NOT NULL, FOREIGN KEY (conta_id) REFERENCES contas(id)) ENGINE=InnoDB`);
  await run(pool, `CREATE TABLE IF NOT EXISTS favoritos (conta_id BIGINT UNSIGNED NOT NULL, estabelecimento_id BIGINT UNSIGNED NOT NULL, PRIMARY KEY (conta_id,estabelecimento_id), FOREIGN KEY (conta_id) REFERENCES contas(id), FOREIGN KEY (estabelecimento_id) REFERENCES estabelecimentos(id)) ENGINE=InnoDB`);
  await run(pool, `CREATE TABLE IF NOT EXISTS campanhas (id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY, estabelecimento_id BIGINT UNSIGNED NOT NULL, titulo VARCHAR(160) NOT NULL, descricao VARCHAR(500) NULL, url_imagem VARCHAR(2048) NULL, tipo ENUM('percentual','valor','frete_gratis') NOT NULL, valor DECIMAL(10,2) NOT NULL DEFAULT 0, pedido_minimo DECIMAL(10,2) NOT NULL DEFAULT 0, inicio DATETIME NOT NULL, fim DATETIME NOT NULL, ativo TINYINT(1) NOT NULL DEFAULT 1, criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP, KEY ix_campanhas_ativas (estabelecimento_id,ativo,inicio,fim), FOREIGN KEY (estabelecimento_id) REFERENCES estabelecimentos(id)) ENGINE=InnoDB`);
  await run(pool, `CREATE TABLE IF NOT EXISTS avaliacoes (id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY, estabelecimento_id BIGINT UNSIGNED NOT NULL, pedido_id BIGINT UNSIGNED NOT NULL UNIQUE, conta_id BIGINT UNSIGNED NOT NULL, nota TINYINT UNSIGNED NOT NULL, comentario VARCHAR(1000) NULL, criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP, CHECK (nota BETWEEN 1 AND 5), FOREIGN KEY (pedido_id,estabelecimento_id) REFERENCES pedidos(id,estabelecimento_id), FOREIGN KEY (conta_id) REFERENCES contas(id)) ENGINE=InnoDB`);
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
