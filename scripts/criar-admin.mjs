// Cria um admin ou troca a senha. Uso: node scripts/criar-admin.mjs [--local]
import { execFileSync } from 'node:child_process';
import { pbkdf2Sync, randomBytes } from 'node:crypto';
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
// Trocar a senha também encerra as sessões abertas.
const sql = `INSERT INTO usuarios (email, role, salt, hash) VALUES ('${email}', 'admin', '${salt.toString('hex')}', '${hash}') ON CONFLICT(email) DO UPDATE SET salt = excluded.salt, hash = excluded.hash; DELETE FROM sessoes WHERE usuario_id = (SELECT id FROM usuarios WHERE email = '${email}');`;

execFileSync(process.execPath, ['node_modules/wrangler/bin/wrangler.js', 'd1', 'execute', 'resolutoo-leads',
  process.argv.includes('--local') ? '--local' : '--remote', '--yes', '--command', sql], { stdio: ['ignore', 'ignore', 'inherit'] });
console.log(`Pronto! Admin ${email} criado. Entre em https://resolutoo.com/agencia/login`);
