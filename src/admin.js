// API do painel e da área do cliente. A autenticação é do Better Auth (auth.js).
import { hashSenha } from './auth.js';

const STATUS = ['novo', 'contato', 'proposta', 'fechado', 'perdido'];
const ETAPAS = ['orcamento', 'proposta', 'desenvolvimento', 'entrega', 'concluido'];
const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

export const json = (status, corpo) => Response.json(corpo, { status, headers: { 'cache-control': 'no-store' } });
export const texto = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
export const origemErrada = (request) =>
  request.method !== 'GET' && request.headers.get('origin') !== new URL(request.url).origin;
export const usuarioDaSessao = async (request, auth) =>
  (await auth.api.getSession({ headers: request.headers }))?.user || null;

async function novaSenha() {
  const senha = [...crypto.getRandomValues(new Uint8Array(8))].map((b) => b.toString(16).padStart(2, '0')).join('');
  return { senha, hash: await hashSenha(senha) };
}

async function ordensCom(env, filtro, ...valores) {
  const [o, a] = await env.DB.batch([
    env.DB.prepare(`SELECT o.id, o.titulo, o.etapa, o.criado_em, o.cliente_id, u.name AS nome, u.email FROM ordens o JOIN "user" u ON u.id = o.cliente_id ${filtro} ORDER BY o.id DESC LIMIT 500`).bind(...valores),
    env.DB.prepare(`SELECT a.ordem_id, a.etapa, a.texto, a.criado_em, a.id FROM avisos a JOIN ordens o ON o.id = a.ordem_id ${filtro} ORDER BY a.id DESC LIMIT 2000`).bind(...valores),
  ]);
  return o.results.map((ordem) => ({ ...ordem, avisos: a.results.filter((x) => x.ordem_id === ordem.id) }));
}

export async function apiAdmin(request, env, auth, caminho) {
  if (origemErrada(request)) return json(403, { erro: 'origem' });
  const usuario = await usuarioDaSessao(request, auth);
  if (!usuario) return json(401, { erro: 'Entre novamente.' });
  if (usuario.role !== 'admin') return json(403, { erro: 'Sem permissão.' });
  const { method } = request;

  if (caminho === 'solicitacoes' && method === 'GET') {
    const { results } = await env.DB.prepare(
      'SELECT l.*, u.email, u.emailVerified AS confirmado FROM leads l LEFT JOIN "user" u ON u.id = l.cliente_id ORDER BY l.id DESC LIMIT 500',
    ).all();
    return json(200, { email: usuario.email, solicitacoes: results });
  }
  if (caminho === 'ordens' && method === 'GET') return json(200, { ordens: await ordensCom(env, '') });
  if (method !== 'POST') return json(404, { erro: 'não encontrado' });
  const d = await request.json().catch(() => null);

  if (caminho === 'status') {
    if (!Number.isInteger(d?.id) || !STATUS.includes(d.status)) return json(400, { erro: 'dados' });
    await env.DB.prepare('UPDATE leads SET status = ? WHERE id = ?').bind(d.status, d.id).run();
    return json(200, { ok: true });
  }
  if (caminho === 'ordem') {
    const email = texto(d?.email, 120).toLowerCase();
    const nome = texto(d?.nome, 80);
    const titulo = texto(d?.titulo, 120);
    if (!EMAIL.test(email) || !nome || !titulo) return json(400, { erro: 'Preencha nome, e-mail e título.' });
    const { internalAdapter } = await auth.$context;
    let cliente = (await internalAdapter.findUserByEmail(email))?.user;
    let senha = null; // só aparece quando a conta é criada
    if (!cliente) {
      const n = await novaSenha();
      senha = n.senha;
      cliente = await internalAdapter.createUser({ email, name: nome, emailVerified: false, role: 'cliente' });
      await internalAdapter.linkAccount({ userId: cliente.id, providerId: 'credential', accountId: cliente.id, password: n.hash });
    }
    await env.DB.prepare('INSERT INTO ordens (cliente_id, titulo) VALUES (?, ?)').bind(cliente.id, titulo).run();
    return json(201, { email, senha });
  }
  if (caminho === 'andamento') {
    if (!Number.isInteger(d?.id) || !ETAPAS.includes(d.etapa)) return json(400, { erro: 'dados' });
    const r = await env.DB.prepare('UPDATE ordens SET etapa = ? WHERE id = ?').bind(d.etapa, d.id).run();
    if (!r.meta.changes) return json(404, { erro: 'Ordem não encontrada.' });
    await env.DB.prepare('INSERT INTO avisos (ordem_id, etapa, texto) VALUES (?, ?, ?)')
      .bind(d.id, d.etapa, texto(d.texto, 500)).run();
    return json(200, { ok: true });
  }
  if (caminho === 'senha') {
    // Só contas de cliente: a de um admin se recupera por e-mail.
    const c = await env.DB.prepare(`SELECT id, email FROM "user" WHERE id = ? AND role = 'cliente'`)
      .bind(texto(d?.cliente_id, 64)).first();
    if (!c) return json(404, { erro: 'Cliente não encontrado.' });
    const n = await novaSenha();
    await env.DB.batch([
      env.DB.prepare(`UPDATE account SET password = ? WHERE userId = ? AND providerId = 'credential'`).bind(n.hash, c.id),
      env.DB.prepare('DELETE FROM session WHERE userId = ?').bind(c.id),
    ]);
    return json(200, { email: c.email, senha: n.senha });
  }
  return json(404, { erro: 'não encontrado' });
}

export async function apiCliente(request, env, auth, caminho) {
  const c = await usuarioDaSessao(request, auth);
  if (!c) return json(401, { erro: 'Entre novamente.' });
  if (caminho === 'eu' && request.method === 'GET') return json(200, { email: c.email, nome: c.name, role: c.role });
  if (caminho === 'ordens' && request.method === 'GET') {
    const { results } = await env.DB.prepare(
      'SELECT id, servico, prazo, detalhes, status, criado_em FROM leads WHERE cliente_id = ? ORDER BY id DESC LIMIT 100',
    ).bind(c.id).all();
    return json(200, { solicitacoes: results, ordens: await ordensCom(env, 'WHERE o.cliente_id = ?', c.id) });
  }
  return json(404, { erro: 'não encontrado' });
}
