import { apiAdmin, apiCliente, json, origemErrada, texto, usuarioDaSessao } from './admin.js';
import { criarAuth, emailAtivo } from './auth.js';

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
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const { pathname } = url;

    if (pathname === '/agencia/api/config') return proteger(json(200, { email: emailAtivo(env) }));
    if (pathname.startsWith('/agencia/api/')) {
      const auth = criarAuth(env, url.origin, ctx);
      if (pathname.startsWith('/agencia/api/auth/')) return proteger(await auth.handler(request));
      if (pathname === '/agencia/api/lead') return proteger(await salvarLead(request, env, auth));
      if (pathname.startsWith('/agencia/api/admin/')) return proteger(await apiAdmin(request, env, auth, pathname.slice(19)));
      if (pathname.startsWith('/agencia/api/cliente/')) return proteger(await apiCliente(request, env, auth, pathname.slice(21)));
      return proteger(json(404, { erro: 'não encontrado' }));
    }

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

async function salvarLead(request, env, auth) {
  if (request.method !== 'POST') return json(405, { erro: 'método' });
  if (origemErrada(request)) return json(403, { erro: 'origem' });
  const usuario = await usuarioDaSessao(request, auth);
  if (!usuario) return json(401, { erro: 'Entre na sua conta para enviar.' });

  const bruto = await request.text();
  if (bruto.length > 5000) return json(413, { erro: 'tamanho' });
  let d;
  try {
    d = JSON.parse(bruto);
  } catch {
    return json(400, { erro: 'json' });
  }
  if (d?.site) return json(200, { ok: true }); // campo isca preenchido = robô

  const nome = texto(d?.nome, 80);
  const telefone = texto(d?.telefone, 20).replace(/\D/g, '');
  const servico = texto(d?.servico, 200);
  if (!nome || telefone.length < 10 || telefone.length > 13 || !servico || d.consentimento !== 'on') {
    return json(400, { erro: 'Confira os campos do formulário.' });
  }

  // Limite de envios por IP, contra spam.
  const agora = Math.floor(Date.now() / 1000);
  const chave = 'lead:' + (request.headers.get('cf-connecting-ip') || 'local');
  await env.DB.prepare('DELETE FROM tentativas WHERE em < ?').bind(agora - 900).run();
  await env.DB.prepare('INSERT INTO tentativas (ip, em) VALUES (?, ?)').bind(chave, agora).run();
  const { n } = await env.DB.prepare('SELECT COUNT(*) AS n FROM tentativas WHERE ip = ?').bind(chave).first();
  if (n > 5) return json(429, { erro: 'Muitos envios. Aguarde 15 minutos.' });

  await env.DB.prepare(
    'INSERT INTO leads (nome, empresa, telefone, servico, prazo, detalhes, cliente_id) VALUES (?, ?, ?, ?, ?, ?, ?)',
  )
    .bind(nome, texto(d.empresa, 100), telefone, servico, texto(d.prazo, 40), texto(d.detalhes, 800), usuario.id)
    .run();
  return json(201, { ok: true });
}
