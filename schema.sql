CREATE TABLE IF NOT EXISTS leads (
  id        INTEGER PRIMARY KEY AUTOINCREMENT,
  criado_em TEXT NOT NULL DEFAULT (datetime('now')),
  nome      TEXT NOT NULL,
  empresa   TEXT,
  telefone  TEXT NOT NULL,
  servico   TEXT NOT NULL,
  prazo     TEXT,
  detalhes  TEXT,
  status    TEXT NOT NULL DEFAULT 'novo',
  cliente_id INTEGER -- em bancos antigos: ALTER TABLE leads ADD COLUMN cliente_id INTEGER
);

CREATE TABLE IF NOT EXISTS usuarios (
  id    INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT NOT NULL UNIQUE,
  role  TEXT NOT NULL DEFAULT 'admin' CHECK (role IN ('admin')),
  salt  TEXT NOT NULL,
  hash  TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sessoes (
  token_hash TEXT PRIMARY KEY,
  usuario_id INTEGER NOT NULL,
  expira_em  INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS tentativas (
  ip TEXT NOT NULL,
  em INTEGER NOT NULL
);

-- Área do cliente. Tabelas separadas das do admin: um cliente nunca vira admin.
CREATE TABLE IF NOT EXISTS clientes (
  id    INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT NOT NULL UNIQUE,
  nome  TEXT NOT NULL,
  salt  TEXT NOT NULL,
  hash  TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sessoes_cliente (
  token_hash TEXT PRIMARY KEY,
  cliente_id INTEGER NOT NULL,
  expira_em  INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS ordens (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  cliente_id INTEGER NOT NULL,
  titulo     TEXT NOT NULL,
  etapa      TEXT NOT NULL DEFAULT 'orcamento',
  criado_em  TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS avisos (
  id        INTEGER PRIMARY KEY AUTOINCREMENT,
  ordem_id  INTEGER NOT NULL,
  etapa     TEXT NOT NULL,
  texto     TEXT,
  criado_em TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS recuperacoes (
  token_hash TEXT PRIMARY KEY,
  cliente_id INTEGER NOT NULL,
  expira_em  INTEGER NOT NULL
);
