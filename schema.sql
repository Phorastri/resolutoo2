CREATE TABLE IF NOT EXISTS leads (
  id        INTEGER PRIMARY KEY AUTOINCREMENT,
  criado_em TEXT NOT NULL DEFAULT (datetime('now')),
  nome      TEXT NOT NULL,
  empresa   TEXT,
  telefone  TEXT NOT NULL,
  servico   TEXT NOT NULL,
  prazo     TEXT,
  detalhes  TEXT,
  status    TEXT NOT NULL DEFAULT 'novo'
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
