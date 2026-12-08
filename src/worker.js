import { apiAdmin, apiCliente, contaDoPedido } from './admin.js';

// Só a página inicial e /agencia/* são nossos. Todo o resto de resolutoo.com
// segue para a origem (o SaaS na Vercel), sem alteração.
// Cabeçalhos só nas nossas páginas; o SaaS repassado fica como está.
const SEGURANCA = {
  'content-security-policy': [
    "default-src 'self'",
    "script-src 'self' https://www.googletagmanager.com",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' https://*.google-analytics.com https://*.googletagmanager.com",
    "connect-src 'self' https://*.google-analytics.com https://*.analytics.google.com https://*.googletagmanager.com",
    "object-src 'none'", "base-uri 'none'", "form-action 'self'", "frame-ancestors 'none'",
  ].join('; '),
  'strict-transport-security': 'max-age=63072000',
  'x-content-type-options': 'nosniff',
  'x-frame-options': 'DENY',
  'referrer-policy': 'strict-origin-when-cross-origin',
  'permissions-policy': 'camera=(), microphone=(), geolocation=()',
};

function proteger(resposta) {
  const r = new Response(resposta.body, resposta);
  for (const [k, v] of Object.entries(SEGURANCA)) r.headers.set(k, v);
  return r;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const { pathname } = url;

    if (pathname === '/agencia/api/lead') return proteger(await salvarLead(request, env));
    if (pathname.startsWith('/agencia/api/admin/')) return proteger(await apiAdmin(request, env, pathname.slice(19)));
    if (pathname.startsWith('/agencia/api/cliente/')) return proteger(await apiCliente(request, env, pathname.slice(21)));

    if (['/robots.txt', '/sitemap.xml', '/llms.txt'].includes(pathname)) {
      return proteger(await env.ASSETS.fetch(new URL('/agencia' + pathname, url)));
    }
    // Só existe uma versão: os endereços antigos e de teste levam à inicial.
    if (/^\/agencia(\/|\/index(\.html)?|\/v\/[^/]*?(\.html)?)?$/.test(pathname) && !pathname.endsWith('.css')) {
      if (pathname !== '/agencia') return Response.redirect(new URL('/', url), 301);
    }
    if (pathname === '/' || pathname === '/agencia' || pathname.startsWith('/agencia/')) {
      const caminho = pathname === '/' || pathname === '/agencia' ? '/agencia/v/escuro' : pathname;
      return proteger(await env.ASSETS.fetch(new Request(new URL(caminho + url.search, url), request)));
    }

    // Em *.workers.dev ou local não existe origem atrás do Worker.
    if (!url.hostname.endsWith('resolutoo.com')) {
      return new Response('Não encontrado', { status: 404 });
    }
    return fetch(request);
  },
};

const resposta = (status, corpo) => Response.json(corpo, { status });

async function salvarLead(request, env) {
  if (request.method !== 'POST') return resposta(405, { erro: 'método' });
  const origem = request.headers.get('origin');
  if (origem && origem !== new URL(request.url).origin) return resposta(403, { erro: 'origem' });

  const bruto = await request.text();
  if (bruto.length > 5000) return resposta(413, { erro: 'tamanho' });
  let d;
  try {
    d = JSON.parse(bruto);
  } catch {
    return resposta(400, { erro: 'json' });
  }
  if (d?.site) return resposta(200, { ok: true }); // campo isca preenchido = robô

  const texto = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
  const nome = texto(d?.nome, 80);
  const telefone = texto(d?.telefone, 20).replace(/\D/g, '');
  const servico = texto(d?.servico, 60);
  if (!nome || telefone.length < 10 || telefone.length > 13 || !servico || d.consentimento !== 'on') {
    return resposta(400, { erro: 'campos' });
  }

  // Limite de envios por IP, contra spam.
  await env.DB.prepare('DELETE FROM tentativas WHERE em < ?').bind(Math.floor(Date.now() / 1000) - 900).run();
  const chave = 'lead:' + (request.headers.get('cf-connecting-ip') || 'local');
  const agora = Math.floor(Date.now() / 1000);
  await env.DB.prepare('INSERT INTO tentativas (ip, em) VALUES (?, ?)').bind(chave, agora).run();
  const { n } = await env.DB.prepare('SELECT COUNT(*) AS n FROM tentativas WHERE ip = ? AND em > ?')
    .bind(chave, agora - 900).first();
  if (n > 5) return resposta(429, { erro: 'limite' });

  const conta = await contaDoPedido(request, env, d, nome);
  if (conta.erro) return resposta(400, { erro: conta.erro });

  await env.DB.prepare(
    'INSERT INTO leads (nome, empresa, telefone, servico, prazo, detalhes, cliente_id) VALUES (?, ?, ?, ?, ?, ?, ?)',
  )
    .bind(nome, texto(d.empresa, 100), telefone, servico, texto(d.prazo, 40), texto(d.detalhes, 800), conta.id)
    .run();
  const r = resposta(201, { ok: true });
  if (conta.cookie) r.headers.set('set-cookie', conta.cookie);
  return r;
}
