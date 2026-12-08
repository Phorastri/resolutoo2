// Gera as duas versões visuais (escuro e claro) a partir dos blocos da página atual.
// Uso: node scripts/versoes.mjs
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';

const atual = readFileSync('public/agencia/index.html', 'utf8').replace(/\r\n/g, '\n');
const pegar = (re) => {
  const m = atual.match(re);
  if (!m) throw new Error('bloco não encontrado: ' + re);
  return m[0];
};
const FUNIL = pegar(/<section id="orcamento"[\s\S]*?<\/section>/)
  .replace('class="wrap"', 'class="sec"')
  .replace('<h2>Peça seu orçamento</h2>', '<p class="rotulo">Diagnóstico gratuito</p>\n    <h2>Conte o problema. A gente devolve o caminho.</h2>')
  .replace(/Três passos rápidos\.[^<]*/, 'Três passos rápidos, sem compromisso. No fim, a conversa abre no WhatsApp com tudo preenchido.');
const CONTATOS = pegar(/<details class="contatos">[\s\S]*?<\/details>/);
const FAQ = [...atual.matchAll(/<details><summary>[\s\S]*?<\/details>/g)].map((m) => m[0]).join('\n');

const SERV = [
  ['software-sob-medida', 'Software sob medida', 'Sistemas de gestão, painéis e portais no formato do seu processo.'],
  ['integracao-de-sistemas', 'Integrações', 'ERP, pagamentos, WhatsApp e marketplaces conversando sozinhos.'],
  ['manutencao-de-software', 'Manutenção', 'Assumimos, corrigimos e evoluímos sistemas, inclusive de terceiros.'],
  ['criacao-de-sites-e-lojas', 'Sites e lojas', 'Páginas e lojas rápidas no celular, feitas para gerar conversa.'],
  ['desenvolvimento-de-aplicativos', 'Aplicativos', 'Apps para clientes, equipe em campo e entregadores.'],
  ['automacao-e-inteligencia-artificial', 'Automação e IA', 'Atendimento, relatórios e tarefas repetitivas rodando sozinhos.'],
];
const PROJ = [
  ['Go Live Commerce', 'golivecommerce.com.br'],
  ['Zee.Dog', 'zeedog.com.br'],
  ['Jova Virtual · Lumini', 'jovavirtual.lumini.com.br'],
  ['Hub Simbiótica', 'hub.simbiotica.com.br'],
];
const PASSOS = [
  ['Diagnóstico', 'Entendemos o problema e o que já existe.', 'Você recebe: um retrato claro do que resolver primeiro.'],
  ['Proposta', 'Escopo, prazo e valor por escrito.', 'Você recebe: o plano antes de qualquer cobrança.'],
  ['Desenvolvimento', 'Entregas em etapas, com você validando.', 'Você recebe: telas funcionando ao longo do caminho.'],
  ['Entrega e suporte', 'Publicamos e seguimos cuidando.', 'Você recebe: o sistema no ar e alguém para chamar.'],
];

const cabeca = (nome, titulo) => `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>${titulo}</title>
<meta name="description" content="Software sob medida, integrações, manutenção, sites, apps e automação. Peça um diagnóstico gratuito.">
<link rel="icon" href="/agencia/marca.png">
<link rel="stylesheet" href="/agencia/v/${nome}.css">
<script async src="https://www.googletagmanager.com/gtag/js?id=G-WPPFXS1CG1"></script>
<script src="/agencia/app.js" defer></script>
</head>
<body>`;

const rodape = `<footer class="rodape"><div class="sec">
<span>© Resolutoo · CNPJ 57.602.927/0001-19</span>
${SERV.map(([s, n]) => `<a href="/agencia/${s}">${n}</a>`).join('\n')}
<a href="/planos">Plataforma de lojas</a>
<a href="/agencia/privacidade">Privacidade</a>
</div></footer>
${CONTATOS}
</body>
</html>
`;

const topo = `<header class="topo"><div class="sec">
<a class="marca" href="/"><img src="/agencia/marca.png" alt="" width="36" height="36"><span>resolutoo</span></a>
<nav><a href="#servicos">Serviços</a><a href="#processo">Processo</a><a href="#projetos">Projetos</a><a href="#duvidas">Dúvidas</a></nav>
<a class="btn mini" href="#orcamento">Diagnóstico gratuito</a>
</div></header>`;

const faixa = `<section class="faixa" aria-label="Projetos"><div class="sec">
<span>Projetos que já colocamos no ar</span>
<ul>${PROJ.map(([n]) => `<li>${n}</li>`).join('')}</ul>
</div></section>`;

const projetos = `<section id="projetos" class="sec">
<p class="rotulo">Projetos</p>
<h2>Em produção, com gente usando.</h2>
<div class="projetos">
${PROJ.map(([n, d]) => `<a class="projeto" href="https://${d}" target="_blank" rel="noopener"><span class="dominio">${d}</span><strong>${n}</strong><span class="ver">Ver no ar ↗</span></a>`).join('\n')}
</div>
</section>`;

const duvidas = `<section id="duvidas" class="sec estreita">
<p class="rotulo">Dúvidas</p>
<h2>Perguntas que todo mundo faz.</h2>
${FAQ}
</section>`;

const final = `<section class="sec chamada">
<h2>Seu próximo sistema começa com uma conversa.</h2>
<p>O diagnóstico é gratuito e não obriga a nada.</p>
<a class="btn" href="#orcamento">Quero meu diagnóstico</a>
</section>`;

// ---------- ESCURO: estúdio de software com IA ----------
const HEAD_SEO = pegar(/<head>[\s\S]*?<\/head>/).replace('/agencia/styles.css', '/agencia/v/escuro.css');
const escuro = `<!doctype html>
<html lang="pt-BR">
${HEAD_SEO}
<body>
<div class="ceu" aria-hidden="true"><i></i><i></i><i></i></div>
${topo}
<main>
<section class="hero sec">
  <div class="hero-txt">
    <p class="pilula"><b></b> Agência de software sob medida</p>
    <h1>Do problema ao <span>sistema funcionando.</span></h1>
    <p class="lead">Criamos sistemas, integrações, apps e automações com IA para empresas que cansaram de planilha e de ferramenta que não conversa.</p>
    <div class="acoes"><a class="btn" href="#orcamento">Diagnóstico gratuito</a><a class="btn fantasma" href="#processo">Como trabalhamos</a></div>
  </div>
  <div class="painel" aria-hidden="true">
    <div class="janela">
      <div class="barra-jan"><i></i><i></i><i></i><span>painel.resolutoo</span></div>
      <div class="jan-corpo">
        <div class="kpis"><div><small>Pedidos hoje</small><b>128</b></div><div><small>Integrações</small><b>OK</b></div><div><small>Tarefas auto.</small><b>42</b></div></div>
        <div class="grafico">${Array.from({ length: 12 }, (_, i) => `<i style="--h:${[38, 52, 45, 60, 58, 72, 66, 80, 74, 88, 84, 96][i]}%"></i>`).join('')}</div>
        <div class="quadro">
          <div><small>Novo</small><p>Integrar ERP</p><p>App entregador</p></div>
          <div><small>Fazendo</small><p class="ativo">Checkout Pix</p></div>
          <div><small>No ar</small><p>Painel vendas</p><p>Bot WhatsApp</p></div>
        </div>
      </div>
    </div>
    <div class="aviso">✓ Pedido sincronizado com o ERP</div>
    <div class="aviso dois">Nova mensagem no WhatsApp</div>
  </div>
  <p class="legenda">Ilustração de um painel que construímos sob medida.</p>
</section>
${faixa}
<section id="servicos" class="sec">
  <p class="rotulo">O que fazemos</p>
  <h2>Tecnologia que encaixa no seu negócio.</h2>
  <div class="bento">
${SERV.map(([s, n, d], i) => `    <a class="cel c${i}" href="/agencia/${s}"><span class="num">0${i + 1}</span><h3>${n}</h3><p>${d}</p><span class="seta">→</span></a>`).join('\n')}
  </div>
</section>
<section id="processo" class="sec">
  <p class="rotulo">Processo</p>
  <h2>Quatro etapas. Nenhuma surpresa.</h2>
  <ol class="linha">
${PASSOS.map(([t, d, r]) => `    <li><h3>${t}</h3><p>${d}</p><p class="recebe">${r}</p></li>`).join('\n')}
  </ol>
</section>
${projetos}
${FUNIL}
${duvidas}
${final}
</main>
${rodape}`;

// ---------- CLARO: consultoria premium ----------
const DORES = [
  ['Planilha para tudo', 'Ninguém sabe qual é a versão certa e os erros aparecem tarde.', 'Um sistema único, com os dados no lugar certo.'],
  ['Sistemas que não conversam', 'Alguém copia pedido de uma tela para outra o dia todo.', 'Integrações que levam a informação sozinhas.'],
  ['Sistema abandonado', 'Quem fez sumiu e cada mudança vira um risco.', 'Assumimos o código, estabilizamos e evoluímos.'],
];
const claro = `${cabeca('claro', 'Resolutoo — software sob medida para a sua empresa')}
${topo}
<main>
<section class="hero sec">
  <div>
    <p class="rotulo">Software sob medida · Integrações · Manutenção</p>
    <h1>Sua empresa não precisa se adaptar ao sistema.</h1>
    <p class="lead">A Resolutoo desenha e desenvolve a tecnologia no formato do seu processo, e continua cuidando depois da entrega.</p>
    <div class="acoes"><a class="btn" href="#orcamento">Diagnóstico gratuito</a><a class="link" href="#processo">Ver como trabalhamos →</a></div>
    <ul class="garantias"><li>Proposta antes de qualquer cobrança</li><li>Atendimento remoto em todo o Brasil</li><li>Você acompanha cada entrega</li></ul>
  </div>
  <div class="telas" aria-hidden="true">
    <div class="tela site"><div class="t-barra"></div><div class="t-hero"></div><div class="t-linhas"><i></i><i></i><i></i></div><div class="t-cards"><i></i><i></i><i></i></div></div>
    <div class="tela painel"><div class="t-lado"></div><div class="t-graf">${Array.from({ length: 7 }, (_, i) => `<i style="--h:${[40, 65, 50, 80, 60, 90, 75][i]}%"></i>`).join('')}</div></div>
    <div class="tela app"><div class="t-notch"></div><div class="t-item"></div><div class="t-item"></div><div class="t-item curto"></div><div class="t-botao"></div></div>
  </div>
</section>
${faixa}
<section class="sec dores">
  <p class="rotulo">Reconhece alguma?</p>
  <h2>Os problemas que mais resolvemos.</h2>
  <div class="dor-grade">
${DORES.map(([t, d, s]) => `    <article><h3>${t}</h3><p class="d">${d}</p><p class="s">${s}</p></article>`).join('\n')}
  </div>
</section>
<section id="servicos" class="sec">
  <div class="dupla">
    <div><p class="rotulo">Serviços</p><h2>Tudo o que sua operação precisa, num só parceiro.</h2><p class="lead">Do primeiro rascunho à manutenção, sem passar o problema de mão em mão.</p></div>
    <ul class="lista">
${SERV.map(([s, n, d], i) => `      <li><a href="/agencia/${s}"><span class="ico">${['◧', '⇄', '⚙', '▭', '▯', '✦'][i]}</span><span><strong>${n}</strong><small>${d}</small></span><span class="seta">→</span></a></li>`).join('\n')}
    </ul>
  </div>
</section>
<section id="processo" class="sec">
  <p class="rotulo">Como trabalhamos</p>
  <h2>Clareza em cada etapa.</h2>
  <ol class="etapas">
${PASSOS.map(([t, d, r], i) => `    <li><span class="n">${i + 1}</span><h3>${t}</h3><p>${d}</p><p class="recebe">${r}</p></li>`).join('\n')}
  </ol>
</section>
${projetos}
${FUNIL}
${duvidas}
${final}
</main>
${rodape}`;

mkdirSync('public/agencia/v', { recursive: true });
writeFileSync('public/agencia/v/escuro.html', escuro);
writeFileSync('public/agencia/v/claro.html', claro);
console.log('ok: escuro e claro');
