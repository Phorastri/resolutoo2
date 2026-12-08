-- Contas, sessões e recuperação de senha (Better Auth)
CREATE TABLE IF NOT EXISTS "user" ("id" text NOT NULL PRIMARY KEY, "name" text NOT NULL, "email" text NOT NULL UNIQUE, "emailVerified" integer NOT NULL, "image" text, "createdAt" date NOT NULL, "updatedAt" date NOT NULL, "role" text NOT NULL DEFAULT 'cliente' CHECK ("role" IN ('admin','cliente')));
CREATE TABLE IF NOT EXISTS "session" ("id" text NOT NULL PRIMARY KEY, "expiresAt" date NOT NULL, "token" text NOT NULL UNIQUE, "createdAt" date NOT NULL, "updatedAt" date NOT NULL, "ipAddress" text, "userAgent" text, "userId" text NOT NULL REFERENCES "user" ("id") ON DELETE CASCADE);
CREATE TABLE IF NOT EXISTS "account" ("id" text NOT NULL PRIMARY KEY, "accountId" text NOT NULL, "providerId" text NOT NULL, "userId" text NOT NULL REFERENCES "user" ("id") ON DELETE CASCADE, "accessToken" text, "refreshToken" text, "idToken" text, "accessTokenExpiresAt" date, "refreshTokenExpiresAt" date, "scope" text, "password" text, "createdAt" date NOT NULL, "updatedAt" date NOT NULL);
CREATE TABLE IF NOT EXISTS "verification" ("id" text NOT NULL PRIMARY KEY, "identifier" text NOT NULL, "value" text NOT NULL, "expiresAt" date NOT NULL, "createdAt" date NOT NULL, "updatedAt" date NOT NULL);
CREATE TABLE IF NOT EXISTS "rateLimit" ("id" text NOT NULL PRIMARY KEY, "key" text NOT NULL UNIQUE, "count" integer NOT NULL, "lastRequest" bigint NOT NULL);
CREATE INDEX IF NOT EXISTS "session_userId_idx" ON "session" ("userId");
CREATE INDEX IF NOT EXISTS "account_userId_idx" ON "account" ("userId");
CREATE INDEX IF NOT EXISTS "verification_identifier_idx" ON "verification" ("identifier");

-- Pedidos de orçamento e ordens de serviço
CREATE TABLE IF NOT EXISTS leads (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  criado_em  TEXT NOT NULL DEFAULT (datetime('now')),
  nome       TEXT NOT NULL,
  empresa    TEXT,
  telefone   TEXT NOT NULL,
  servico    TEXT NOT NULL,
  prazo      TEXT,
  detalhes   TEXT,
  status     TEXT NOT NULL DEFAULT 'novo',
  cliente_id TEXT
);
CREATE TABLE IF NOT EXISTS ordens (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  cliente_id TEXT NOT NULL,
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

-- Limite de envios do formulário
CREATE TABLE IF NOT EXISTS tentativas (
  ip TEXT NOT NULL,
  em INTEGER NOT NULL
);
