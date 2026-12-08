// Cria um admin ou troca a senha. Uso: node scripts/criar-admin.mjs [--local]
import { execFileSync } from 'node:child_process';
import { pbkdf2Sync, randomBytes, randomUUID } from 'node:crypto';
import { createInterface } from 'node:readline';

const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: process.stdin.isTTY });
const linhas = rl[Symbol.asyncIterator]();
let oculto = false;
const escrever = rl._writeToOutput?.bind(rl);
rl._writeToOutput = (s) => { if (!oculto) escrever(s); };

async function perguntar(texto, secreto = false) {
  process.stdout.write(texto);
  oculto = secreto;
  const { value = '' } = await linhas.next();
  oculto = false;
  if (secreto) process.stdout.write('\n');
  return value;
}

const email = (await perguntar('E-mail do admin: ')).trim().toLowerCase();
const senha = await perguntar('Senha (mínimo 10 caracteres, não aparece na tela): ', true);
const repetida = await perguntar('Repita a senha: ', true);
rl.close();

function parar(msg) { console.error(msg); process.exit(1); }
if (!/^[a-z0-9._+-]+@[a-z0-9.-]+\.[a-z]{2,}$/.test(email)) parar('E-mail inválido.');
if (senha.length < 10) parar('Senha curta demais.');
if (senha !== repetida) parar('As senhas não conferem.');

const salt = randomBytes(16);
const hash = pbkdf2Sync(senha, salt, 100000, 32, 'sha256').toString('hex');
const senhaGuardada = salt.toString("hex") + ":" + hash;
const dono = "(SELECT id FROM \"user\" WHERE email = '" + email + "')";
// Trocar a senha também encerra as sessões abertas.
const sql = [
  "INSERT INTO \"user\" (id, name, email, emailVerified, createdAt, updatedAt, role) VALUES ('" + randomUUID() + "', 'Admin', '" + email + "', 1, datetime('now'), datetime('now'), 'admin') ON CONFLICT(email) DO UPDATE SET role = 'admin'",
  "DELETE FROM account WHERE userId = " + dono,
  "INSERT INTO account (id, accountId, providerId, userId, password, createdAt, updatedAt) SELECT '" + randomUUID() + "', id, 'credential', id, '" + senhaGuardada + "', datetime('now'), datetime('now') FROM \"user\" WHERE email = '" + email + "'",
  "DELETE FROM session WHERE userId = " + dono,
].join("; ") + ";";

execFileSync(process.execPath, ['node_modules/wrangler/bin/wrangler.js', 'd1', 'execute', 'resolutoo-leads',
  process.argv.includes('--local') ? '--local' : '--remote', '--yes', '--command', sql], { stdio: ['ignore', 'ignore', 'inherit'] });
console.log(`Pronto! Admin ${email} criado. Entre em https://resolutoo.com/agencia/login`);
