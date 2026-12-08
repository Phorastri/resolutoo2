// Gera páginas de serviço, privacidade, sitemap, robots, llms.txt e o SEO da inicial.
// Uso: node scripts/seo.mjs  (rodar de novo após editar os textos)
import { readFileSync, writeFileSync } from 'node:fs';
import { S } from './servicos.mjs';

const BASE = 'https://resolutoo.com';
const HOJE = new Date().toISOString().slice(0, 10);

const url = (slug) => `${BASE}/agencia/${slug}`;
const ld = (o) => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, '\\u003c')}</script>`;
const ORG = { '@type': 'ProfessionalService', '@id': `${BASE}/#empresa`, name: 'Resolutoo', url: `${BASE}/`,
  taxID: '57.602.927/0001-19', logo: `${BASE}/agencia/marca.png`, image: `${BASE}/agencia/logo.jpg`, telephone: '+55-83-98751-6699', areaServed: 'BR', sameAs: ['https://www.instagram.com/resolutoo_solucooes/'] };

const meta = (title, desc, link) => `<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<meta name="description" content="${desc}">
<meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1">
<link rel="canonical" href="${link}">
<meta property="og:type" content="website">
<meta property="og:locale" content="pt_BR">
<meta property="og:site_name" content="Resolutoo">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${desc}">
<meta property="og:url" content="${link}">
<meta property="og:image" content="${BASE}/agencia/logo.jpg">
<meta property="og:image:width" content="900">
<meta property="og:image:height" content="900">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#0a1740">
<link rel="icon" href="/agencia/marca.png">
<link rel="apple-touch-icon" href="/agencia/marca.png">
<link rel="stylesheet" href="/agencia/v/escuro.css">
<script async src="https://www.googletagmanager.com/gtag/js?id=G-WPPFXS1CG1"></script>
<script src="/agencia/ga.js" defer></script>`;

const pagina = (cabeca, corpo) => `<!doctype html>
<html lang="pt-BR">
<head>
${cabeca}
</head>
<body>
<header class="topo"><div class="wrap">
<a class="marca" href="/"><img src="/agencia/marca.png" alt="Resolutoo" width="40" height="40"><span>resolutoo</span></a>
<a class="btn pequeno" href="/#orcamento">Orçamento</a>
</div></header>
<main class="wrap texto">
${corpo}
</main>
<footer><div class="wrap">
<span>© Resolutoo · CNPJ 57.602.927/0001-19</span>
${S.map((s) => `<a href="/agencia/${s.slug}">${s.nome}</a>`).join('\n')}
<a href="/agencia/privacidade">Política de privacidade</a>
</div></footer>
<details class="contatos">
<summary>Contatos</summary>
<div>
<a href="https://wa.me/5583987516699?text=Ol%C3%A1%2C%20Resolutoo!%20Vim%20pelo%20site%20e%20quero%20conversar%20sobre%20um%20projeto%20para%20minha%20empresa." target="_blank" rel="noopener">WhatsApp</a>
<a href="https://www.instagram.com/resolutoo_solucooes/" target="_blank" rel="noopener">Instagram @resolutoo_solucooes</a>
</div>
</details>
</body>
</html>
`;

S.forEach((s, i) => {
  const outros = [S[(i + 1) % S.length], S[(i + 2) % S.length]];
  writeFileSync(`public/agencia/${s.slug}.html`, pagina(
    `${meta(s.title, s.desc, url(s.slug))}
${ld({ '@context': 'https://schema.org', '@graph': [ORG,
  { '@type': 'Service', name: s.nome, description: s.desc, url: url(s.slug), provider: { '@id': ORG['@id'] }, areaServed: 'BR' },
  { '@type': 'BreadcrumbList', itemListElement: [
    { '@type': 'ListItem', position: 1, name: 'Início', item: `${BASE}/` },
    { '@type': 'ListItem', position: 2, name: s.nome, item: url(s.slug) }] }] })}`,
    `<p><a href="/">Início</a> › ${s.nome}</p>
<h1>${s.h1}</h1>
<p class="lead">${s.intro}</p>
<h2>O que entregamos em ${s.nome.toLowerCase()}</h2>
<ul>${s.itens.map((x) => `<li>${x}</li>`).join('')}</ul>
<h2>Quando faz sentido</h2>
<p>${s.quando}</p>
<h2>Como começamos</h2>
<p>Você preenche o formulário, marcamos uma reunião online e enviamos o orçamento. O desenvolvimento só começa depois do contrato. <a href="/#orcamento">Peça seu orçamento pelo formulário</a>.</p>
<div class="acoes"><a class="btn" href="/#orcamento">Quero um orçamento</a></div>
<h2>Veja também</h2>
<p>${outros.map((o) => `<a href="/agencia/${o.slug}">${o.nome}</a>`).join(' · ')}</p>`));
});

const P = [
  ['Quem somos', 'A Resolutoo, agência de desenvolvimento de software, CNPJ 57.602.927/0001-19, é a responsável pelo tratamento dos dados deste site, nos termos da Lei Geral de Proteção de Dados (Lei 13.709/2018). Esta política vale para o site da agência. A plataforma de lojas tem <a href="/politicas-de-privacidade">políticas próprias</a>.'],
  ['Dados que coletamos', 'No formulário: nome, empresa (opcional), WhatsApp, serviço desejado, prazo e a descrição que você escrever. Para a área do cliente: seu e-mail e uma senha (guardada apenas de forma cifrada), além do andamento dos seus pedidos e ordens de serviço. De forma automática: endereço IP, usado temporariamente para limitar abusos, e dados de navegação medidos pelo Google Analytics.'],
  ['Finalidades e bases legais', 'Responder ao seu pedido e preparar uma proposta (consentimento e procedimentos anteriores a um contrato); proteger o site contra spam e ataques (legítimo interesse); medir o uso das páginas (legítimo interesse).'],
  ['Cookies', 'O Google Analytics grava cookies para contar visitas. Você pode bloqueá-los ou apagá-los no navegador sem perder acesso ao site. A área do cliente e a do administrador usam um cookie de sessão, necessário para o login.'],
  ['Com quem compartilhamos', 'Cloudflare (hospedagem e banco de dados), Google (estatísticas), o provedor de envio de e-mails (recuperação de senha) e WhatsApp/Meta (quando você escolhe conversar por lá). Esses fornecedores podem tratar dados fora do Brasil. Não vendemos dados pessoais.'],
  ['Por quanto tempo guardamos', 'Enquanto forem necessários para o atendimento e a relação comercial, ou para cumprir obrigações legais. Você pode pedir a exclusão a qualquer momento.'],
  ['Segurança', 'Usamos conexão criptografada (HTTPS), acesso restrito por senha ao painel e limite de tentativas. Nenhum sistema é totalmente imune a incidentes.'],
  ['Seus direitos', 'Você pode pedir confirmação do tratamento, acesso, correção, anonimização, portabilidade, exclusão, informação sobre compartilhamento e revogar o consentimento. Também pode reclamar à Autoridade Nacional de Proteção de Dados (ANPD).'],
  ['Contato', `Para exercer seus direitos, fale pelo <a href="https://wa.me/5583987516699?text=Ol%C3%A1%2C%20Resolutoo!%20Vim%20pelo%20site%20e%20quero%20conversar%20sobre%20um%20projeto%20para%20minha%20empresa.">WhatsApp (83) 98751-6699</a>.`],
];
writeFileSync('public/agencia/privacidade.html', pagina(
  meta('Política de Privacidade | Resolutoo', 'Como a Resolutoo coleta, usa e protege os dados enviados pelo site, conforme a LGPD.', url('privacidade')),
  `<h1>Política de Privacidade</h1>
<p>Atualizada em 08/12/2026.</p>
${P.map(([t, x]) => `<h2>${t}</h2><p>${x}</p>`).join('\n')}`));

// Página inicial: SEO no <head> e links para os serviços.
let h = readFileSync('public/agencia/index.html', 'utf8').replace(/\r\n/g, '\n');
const TITLE = 'Software sob Medida, Integrações e Manutenção | Resolutoo';
const DESC = 'Sua empresa presa em planilhas e sistemas que não conversam? Criamos software sob medida, integrações, sites, apps e automação. Peça um orçamento.';
const faq = [...h.matchAll(/<details><summary>(.*?)<\/summary><p>(.*?)<\/p><\/details>/g)]
  .map(([, q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } }));
const cabeca = `<head>
${meta(TITLE, DESC, `${BASE}/`).split('<script')[0].trimEnd()}
${ld({ '@context': 'https://schema.org', '@graph': [ORG,
  { '@type': 'WebSite', url: `${BASE}/`, name: 'Resolutoo', inLanguage: 'pt-BR' },
  { '@type': 'ItemList', itemListElement: S.map((s, i) => ({ '@type': 'ListItem', position: i + 1, name: s.nome, url: url(s.slug) })) },
  { '@type': 'FAQPage', mainEntity: faq }] })}
<script async src="https://www.googletagmanager.com/gtag/js?id=G-WPPFXS1CG1"></script>
<script src="/agencia/app.js" defer></script>
</head>`;
h = h.replace(/<head>[\s\S]*<\/head>/, () => cabeca);
writeFileSync('public/agencia/index.html', h);

writeFileSync('public/agencia/sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${[`${BASE}/`, ...S.map((s) => url(s.slug)), url('privacidade'), `${BASE}/planos`]
  .map((u) => `  <url><loc>${u}</loc><lastmod>${HOJE}</lastmod></url>`).join('\n')}
</urlset>
`);
writeFileSync('public/agencia/robots.txt', `User-agent: *
Allow: /
Disallow: /agencia/admin
Disallow: /agencia/login
Disallow: /agencia/cliente
Disallow: /agencia/api/
Disallow: /dashboard

Sitemap: ${BASE}/sitemap.xml
`);
writeFileSync('public/agencia/llms.txt', `# Resolutoo

> Agência brasileira de desenvolvimento de software personalizado: sistemas, integrações, manutenção, sites, aplicativos Android, SaaS e automação com IA. Atendimento em português.

## Serviços
${S.map((s) => `- [${s.nome}](${url(s.slug)}): ${s.desc}`).join('\n')}

## Contato
- [Pedir orçamento](${BASE}/#orcamento)
- WhatsApp: +55 83 98751-6699
- [Instagram](https://www.instagram.com/resolutoo_solucooes/)

## Outros
- [Plataforma de lojas](${BASE}/planos)
- [Política de privacidade](${url('privacidade')})
`);
console.log(`ok: ${S.length} serviços, ${faq.length} perguntas`);
