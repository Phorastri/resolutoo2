const SESSAO_S = 8 * 60 * 60;
const STATUS = ['novo', 'contato', 'proposta', 'fechado', 'perdido'];
const ITERACOES = 100000; // máximo aceito pelo PBKDF2 nos Workers

const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
const bytes = (h) => new Uint8Array(h.match(/../g).map((x) => parseInt(x, 16)));
const sha256 = async (t) => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)));
const agora = () => Math.floor(Date.now() / 1000);

const json = (status, corpo, headers = {}) =>
  Response.json(corpo, { status, headers: { 'cache-control': 'no-store', ...headers } });

const cookie = (valor, idade) =>
  `sessao=${valor}; Path=/agencia; HttpOnly; Secure; SameSite=Strict; Max-Age=${idade}`;

const token = (request) => /(?:^|;\s*)sessao=([0-9a-f]{64})/.exec(request.headers.get('cookie') || '')?.[1];

async function derivar(senha, salt) {
  const chave = await crypto.subtle.importKey('raw', new TextEncoder().encode(senha), 'PBKDF2', false, ['deriveBits']);
  return hex(await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: bytes(salt), iterations: ITERACOES }, chave, 256));
}

async function usuarioDaSessao(request, env) {
  const t = token(request);
  if (!t) return null;
  return env.DB.prepare(
    'SELECT u.email, u.role FROM sessoes s JOIN usuarios u ON u.id = s.usuario_id WHERE s.token_hash = ? AND s.expira_em > ?',
  ).bind(await sha256(t), agora()).first();
}

async function entrar(request, env) {
  const ip = request.headers.get('cf-connecting-ip') || 'local';
  const limite = agora() - 15 * 60;
  await env.DB.prepare('DELETE FROM tentativas WHERE em < ?').bind(limite).run();
  // Registra antes de contar, para pedidos simultâneos não furarem o limite.
  await env.DB.prepare('INSERT INTO tentativas (ip, em) VALUES (?, ?)').bind(ip, agora()).run();
  const { n } = await env.DB.prepare('SELECT COUNT(*) AS n FROM tentativas WHERE ip = ?').bind(ip).first();
  if (n > 5) return json(429, { erro: 'Muitas tentativas. Aguarde 15 minutos.' });

  const d = await request.json().catch(() => null);
  const email = String(d?.email || '').trim().toLowerCase().slice(0, 120);
  const senha = String(d?.senha || '').slice(0, 200);
  const u = await env.DB.prepare('SELECT id, salt, hash FROM usuarios WHERE email = ?').bind(email).first();
  // Deriva mesmo sem usuário, para o tempo de resposta não revelar quais e-mails existem.
  const hash = await derivar(senha, u?.salt || '00'.repeat(16));
  if (!u || hash !== u.hash) return json(401, { erro: 'E-mail ou senha incorretos.' });

  const novo = hex(crypto.getRandomValues(new Uint8Array(32)));
  await env.DB.batch([
    env.DB.prepare('DELETE FROM tentativas WHERE ip = ?').bind(ip),
    env.DB.prepare('DELETE FROM sessoes WHERE expira_em <= ?').bind(agora()),
    env.DB.prepare('INSERT INTO sessoes (token_hash, usuario_id, expira_em) VALUES (?, ?, ?)')
      .bind(await sha256(novo), u.id, agora() + SESSAO_S),
  ]);
  return json(200, { ok: true }, { 'set-cookie': cookie(novo, SESSAO_S) });
}

export async function apiAdmin(request, env, caminho) {
  const { method } = request;
  const origem = request.headers.get('origin');
  if (method !== 'GET' && origem !== new URL(request.url).origin) return json(403, { erro: 'origem' });

  if (caminho === 'entrar' && method === 'POST') return entrar(request, env);
  if (caminho === 'sair' && method === 'POST') {
    const t = token(request);
    if (t) await env.DB.prepare('DELETE FROM sessoes WHERE token_hash = ?').bind(await sha256(t)).run();
    return json(200, { ok: true }, { 'set-cookie': cookie('', 0) });
  }
  if (caminho === 'solicitacoes' && method === 'GET') {
    const usuario = await usuarioDaSessao(request, env);
    if (!usuario) return json(401, { erro: 'Entre novamente.' });
    if (usuario.role !== 'admin') return json(403, { erro: 'Sem permissão.' });
    const { results } = await env.DB.prepare('SELECT * FROM leads ORDER BY id DESC LIMIT 500').all();
    return json(200, { email: usuario.email, solicitacoes: results });
  }
  if (caminho === 'status' && method === 'POST') {
    const usuario = await usuarioDaSessao(request, env);
    if (!usuario) return json(401, { erro: 'Entre novamente.' });
    if (usuario.role !== 'admin') return json(403, { erro: 'Sem permissão.' });
    const d = await request.json().catch(() => null);
    if (!Number.isInteger(d?.id) || !STATUS.includes(d.status)) return json(400, { erro: 'dados' });
    await env.DB.prepare('UPDATE leads SET status = ? WHERE id = ?').bind(d.status, d.id).run();
    return json(200, { ok: true });
  }
  return json(404, { erro: 'não encontrado' });
}
