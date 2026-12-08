const SESSAO_S = 8 * 60 * 60;
const STATUS = ['novo', 'contato', 'proposta', 'fechado', 'perdido'];
const ETAPAS = ['orcamento', 'proposta', 'desenvolvimento', 'entrega', 'concluido'];
const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const ITERACOES = 100000; // máximo aceito pelo PBKDF2 nos Workers

const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
const bytes = (h) => new Uint8Array(h.match(/../g).map((x) => parseInt(x, 16)));
const sha256 = async (t) => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)));
const agora = () => Math.floor(Date.now() / 1000);

const json = (status, corpo, headers = {}) =>
  Response.json(corpo, { status, headers: { 'cache-control': 'no-store', ...headers } });

const ADMIN = { cookie: 'sessao', usuarios: 'usuarios', sessoes: 'sessoes', coluna: 'usuario_id', limite: '' };
const CLIENTE = { cookie: 'cliente', usuarios: 'clientes', sessoes: 'sessoes_cliente', coluna: 'cliente_id', limite: 'cli:' };

const cookie = (nome, valor, idade) =>
  `${nome}=${valor}; Path=/agencia; HttpOnly; Secure; SameSite=Strict; Max-Age=${idade}`;

const token = (request, nome) =>
  new RegExp(`(?:^|;\\s*)${nome}=([0-9a-f]{64})`).exec(request.headers.get('cookie') || '')?.[1];

async function derivar(senha, salt) {
  const chave = await crypto.subtle.importKey('raw', new TextEncoder().encode(senha), 'PBKDF2', false, ['deriveBits']);
  return hex(await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: bytes(salt), iterations: ITERACOES }, chave, 256));
}

async function usuarioDaSessao(request, env) {
  const t = token(request, ADMIN.cookie);
  if (!t) return null;
  return env.DB.prepare(
    'SELECT u.email, u.role FROM sessoes s JOIN usuarios u ON u.id = s.usuario_id WHERE s.token_hash = ? AND s.expira_em > ?',
  ).bind(await sha256(t), agora()).first();
}

async function entrar(request, env, tipo) {
  const ip = tipo.limite + (request.headers.get('cf-connecting-ip') || 'local');
  const limite = agora() - 15 * 60;
  await env.DB.prepare('DELETE FROM tentativas WHERE em < ?').bind(limite).run();
  // Registra antes de contar, para pedidos simultâneos não furarem o limite.
  await env.DB.prepare('INSERT INTO tentativas (ip, em) VALUES (?, ?)').bind(ip, agora()).run();
  const { n } = await env.DB.prepare('SELECT COUNT(*) AS n FROM tentativas WHERE ip = ?').bind(ip).first();
  if (n > 5) return json(429, { erro: 'Muitas tentativas. Aguarde 15 minutos.' });

  const d = await request.json().catch(() => null);
  const email = String(d?.email || '').trim().toLowerCase().slice(0, 120);
  const senha = String(d?.senha || '').slice(0, 200);
  const u = await env.DB.prepare(`SELECT id, salt, hash FROM ${tipo.usuarios} WHERE email = ?`).bind(email).first();
  // Deriva mesmo sem usuário, para o tempo de resposta não revelar quais e-mails existem.
  const hash = await derivar(senha, u?.salt || '00'.repeat(16));
  if (!u || hash !== u.hash) return json(401, { erro: 'E-mail ou senha incorretos.' });

  await env.DB.prepare('DELETE FROM tentativas WHERE ip = ?').bind(ip).run();
  return json(200, { ok: true }, { 'set-cookie': await abrirSessao(env, tipo, u.id) });
}

async function abrirSessao(env, tipo, id) {
  const novo = hex(crypto.getRandomValues(new Uint8Array(32)));
  await env.DB.batch([
    env.DB.prepare(`DELETE FROM ${tipo.sessoes} WHERE expira_em <= ?`).bind(agora()),
    env.DB.prepare(`INSERT INTO ${tipo.sessoes} (token_hash, ${tipo.coluna}, expira_em) VALUES (?, ?, ?)`)
      .bind(await sha256(novo), id, agora() + SESSAO_S),
  ]);
  return cookie(tipo.cookie, novo, SESSAO_S);
}

async function clienteDaSessao(request, env) {
  const t = token(request, CLIENTE.cookie);
  if (!t) return null;
  return env.DB.prepare(
    'SELECT c.id, c.email FROM sessoes_cliente s JOIN clientes c ON c.id = s.cliente_id WHERE s.token_hash = ? AND s.expira_em > ?',
  ).bind(await sha256(t), agora()).first();
}

// Conta de quem envia o formulário: a já logada, a existente (conferindo a senha) ou uma nova.
// Quem chama precisa limitar as tentativas por IP.
export async function contaDoPedido(request, env, d, nome) {
  const logado = await clienteDaSessao(request, env);
  if (logado) return { id: logado.id };

  const email = texto(d.email, 120).toLowerCase();
  const senha = typeof d.senha === 'string' ? d.senha : '';
  if (!EMAIL.test(email) || senha.length < 8 || senha.length > 200) {
    return { erro: 'Informe um e-mail válido e uma senha de 8 caracteres ou mais.' };
  }
  let conta = await env.DB.prepare('SELECT id, salt, hash FROM clientes WHERE email = ?').bind(email).first();
  if (conta) {
    if (await derivar(senha, conta.salt) !== conta.hash) {
      return { erro: 'Esse e-mail já tem conta. Use a mesma senha ou recupere o acesso na área do cliente.' };
    }
  } else {
    const salt = hex(crypto.getRandomValues(new Uint8Array(16)));
    conta = await env.DB.prepare('INSERT INTO clientes (email, nome, salt, hash) VALUES (?, ?, ?, ?) RETURNING id')
      .bind(email, nome, salt, await derivar(senha, salt)).first();
  }
  return { id: conta.id, cookie: await abrirSessao(env, CLIENTE, conta.id) };
}

// Recuperação pelo Cloudflare Email Sending. Desligada até EMAIL_ATIVO = "sim"; antes disso o site indica o WhatsApp.
async function recuperar(request, env) {
  if (env.EMAIL_ATIVO !== 'sim') return json(200, { whatsapp: true });
  const chave = 'rec:' + (request.headers.get('cf-connecting-ip') || 'local');
  await env.DB.prepare('INSERT INTO tentativas (ip, em) VALUES (?, ?)').bind(chave, agora()).run();
  const { n } = await env.DB.prepare('SELECT COUNT(*) AS n FROM tentativas WHERE ip = ? AND em > ?')
    .bind(chave, agora() - 900).first();
  if (n > 3) return json(429, { erro: 'Muitas tentativas. Aguarde 15 minutos.' });

  const d = await request.json().catch(() => null);
  const c = await env.DB.prepare('SELECT id, email FROM clientes WHERE email = ?')
    .bind(texto(d?.email, 120).toLowerCase()).first();
  if (c) {
    const t = hex(crypto.getRandomValues(new Uint8Array(32)));
    await env.DB.prepare('INSERT INTO recuperacoes (token_hash, cliente_id, expira_em) VALUES (?, ?, ?)')
      .bind(await sha256(t), c.id, agora() + 3600).run();
    await env.EMAIL.send({
      from: 'nao-responda@resolutoo.com',
      to: c.email,
      subject: 'Redefinir sua senha na Resolutoo',
      text: `Para criar uma nova senha, abra (vale por 1 hora):
https://resolutoo.com/agencia/cliente#redefinir=${t}

Se não foi você, ignore este e-mail.`,
    }).catch((e) => console.error('email', e.code, e.message));
  }
  return json(200, { ok: true }); // mesma resposta exista ou não a conta
}

async function redefinir(request, env) {
  const d = await request.json().catch(() => null);
  const senha = typeof d?.senha === 'string' ? d.senha : '';
  if (senha.length < 8 || senha.length > 200) return json(400, { erro: 'A senha precisa de 8 caracteres ou mais.' });
  // Apaga ao ler: cada link vale uma vez só.
  const r = await env.DB.prepare('DELETE FROM recuperacoes WHERE token_hash = ? AND expira_em > ? RETURNING cliente_id')
    .bind(await sha256(texto(d.token, 64)), agora()).first();
  if (!r) return json(400, { erro: 'Link vencido. Peça outro.' });
  const salt = hex(crypto.getRandomValues(new Uint8Array(16)));
  await env.DB.batch([
    env.DB.prepare('UPDATE clientes SET salt = ?, hash = ? WHERE id = ?').bind(salt, await derivar(senha, salt), r.cliente_id),
    env.DB.prepare('DELETE FROM sessoes_cliente WHERE cliente_id = ?').bind(r.cliente_id),
  ]);
  return json(200, { ok: true });
}

async function sair(request, env, tipo) {
  const t = token(request, tipo.cookie);
  if (t) await env.DB.prepare(`DELETE FROM ${tipo.sessoes} WHERE token_hash = ?`).bind(await sha256(t)).run();
  return json(200, { ok: true }, { 'set-cookie': cookie(tipo.cookie, '', 0) });
}

const origemErrada = (request) =>
  request.method !== 'GET' && request.headers.get('origin') !== new URL(request.url).origin;

const texto = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

async function novaSenha() {
  const senha = hex(crypto.getRandomValues(new Uint8Array(8)));
  const salt = hex(crypto.getRandomValues(new Uint8Array(16)));
  return { senha, salt, hash: await derivar(senha, salt) };
}

async function ordensCom(env, filtro, ...valores) {
  const [o, a] = await env.DB.batch([
    env.DB.prepare(`SELECT o.id, o.titulo, o.etapa, o.criado_em, o.cliente_id, c.nome, c.email FROM ordens o JOIN clientes c ON c.id = o.cliente_id ${filtro} ORDER BY o.id DESC LIMIT 500`).bind(...valores),
    env.DB.prepare(`SELECT a.ordem_id, a.etapa, a.texto, a.criado_em, a.id FROM avisos a JOIN ordens o ON o.id = a.ordem_id ${filtro} ORDER BY a.id DESC LIMIT 2000`).bind(...valores),
  ]);
  return o.results.map((ordem) => ({ ...ordem, avisos: a.results.filter((x) => x.ordem_id === ordem.id) }));
}

export async function apiAdmin(request, env, caminho) {
  const { method } = request;
  if (origemErrada(request)) return json(403, { erro: 'origem' });
  if (caminho === 'entrar' && method === 'POST') return entrar(request, env, ADMIN);
  if (caminho === 'sair' && method === 'POST') return sair(request, env, ADMIN);

  // Daqui para baixo tudo exige admin.
  const usuario = await usuarioDaSessao(request, env);
  if (!usuario) return json(401, { erro: 'Entre novamente.' });
  if (usuario.role !== 'admin') return json(403, { erro: 'Sem permissão.' });

  if (caminho === 'solicitacoes' && method === 'GET') {
    const { results } = await env.DB.prepare('SELECT l.*, c.email FROM leads l LEFT JOIN clientes c ON c.id = l.cliente_id ORDER BY l.id DESC LIMIT 500').all();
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
    if (!EMAIL.test(email) || !nome || !titulo) {
      return json(400, { erro: 'Preencha nome, e-mail e título.' });
    }
    let cliente = await env.DB.prepare('SELECT id FROM clientes WHERE email = ?').bind(email).first();
    let senha = null; // só aparece quando a conta é criada
    if (!cliente) {
      const n = await novaSenha();
      senha = n.senha;
      cliente = await env.DB.prepare('INSERT INTO clientes (email, nome, salt, hash) VALUES (?, ?, ?, ?) RETURNING id')
        .bind(email, nome, n.salt, n.hash).first();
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
    if (!Number.isInteger(d?.cliente_id)) return json(400, { erro: 'dados' });
    const n = await novaSenha();
    const c = await env.DB.prepare('UPDATE clientes SET salt = ?, hash = ? WHERE id = ? RETURNING email')
      .bind(n.salt, n.hash, d.cliente_id).first();
    if (!c) return json(404, { erro: 'Cliente não encontrado.' });
    await env.DB.prepare('DELETE FROM sessoes_cliente WHERE cliente_id = ?').bind(d.cliente_id).run();
    return json(200, { email: c.email, senha: n.senha });
  }
  return json(404, { erro: 'não encontrado' });
}

export async function apiCliente(request, env, caminho) {
  const { method } = request;
  if (origemErrada(request)) return json(403, { erro: 'origem' });
  if (caminho === 'entrar' && method === 'POST') return entrar(request, env, CLIENTE);
  if (caminho === 'sair' && method === 'POST') return sair(request, env, CLIENTE);
  if (caminho === 'recuperar' && method === 'POST') return recuperar(request, env);
  if (caminho === 'redefinir' && method === 'POST') return redefinir(request, env);

  const c = await clienteDaSessao(request, env);
  if (!c) return json(401, { erro: 'Entre novamente.' });
  if (caminho === 'eu' && method === 'GET') return json(200, { email: c.email });
  if (caminho === 'ordens' && method === 'GET') {
    const { results } = await env.DB.prepare(
      'SELECT id, servico, prazo, detalhes, status, criado_em FROM leads WHERE cliente_id = ? ORDER BY id DESC LIMIT 100',
    ).bind(c.id).all();
    return json(200, { solicitacoes: results, ordens: await ordensCom(env, 'WHERE o.cliente_id = ?', c.id) });
  }
  return json(404, { erro: 'não encontrado' });
}
