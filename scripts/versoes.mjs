// Gera a página inicial (layout escuro) a partir dos blocos da página atual.
// Uso: node scripts/versoes.mjs
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { S } from './servicos.mjs';

const atual = readFileSync('public/agencia/index.html', 'utf8').replace(/\r\n/g, '\n');
const pegar = (re) => {
  const m = atual.match(re);
  if (!m) throw new Error('bloco não encontrado: ' + re);
  return m[0];
};
const FUNIL = pegar(/<section id="orcamento"[\s\S]*?<\/section>/)
  .replace('class="wrap"', 'class="sec"')
  .replace('<h2>Peça seu orçamento</h2>', '<p class="rotulo">Orçamento gratuito</p>\n    <h2>Conte o que precisa. A gente monta o orçamento.</h2>')
  .replace('Quatro passos rápidos.', 'Quatro passos rápidos, sem compromisso. No fim você já entra na sua área e acompanha o pedido.');
const CONTATOS = pegar(/<details class="contatos">[\s\S]*?<\/details>/);
const FAQ = [...atual.matchAll(/<details><summary>[\s\S]*?<\/details>/g)].map((m) => m[0]).join('\n');

const PROJ = [
  ['Go Live Commerce', 'golivecommerce.com.br'],
  ['Zee.Dog', 'zeedog.com.br'],
  ['Loja Virtual · Lumini', 'lojavirtual.lumini.com.br'],
  ['Hub Simbiótica', 'hub.simbiotica.com.br'],
];
const PASSOS = [
  ['Orçamento', 'Preencha o formulário. Depois marcamos uma reunião online para entender o projeto e gerar o seu orçamento.', '<a class="btn mini" href="#orcamento">Orçamento gratuito</a>'],
  ['Proposta e contrato', 'Você recebe por escrito o escopo, o prazo e o valor. Com tudo aprovado, assinamos o contrato.', ''],
  ['Desenvolvimento', 'Acompanhe sua ordem de serviço em tempo real na nossa plataforma, com avisos a cada etapa. Precisou de ajuda? Fale com o nosso suporte.', '<a class="btn mini fantasma" href="/agencia/cliente">Acompanhar minhas solicitações</a>'],
  ['Entrega e garantia', 'Publicamos e fazemos uma reunião para demonstrar o produto. Ajustamos detalhes dentro do escopo e você fica com 90 dias de garantia.', ''],
];

const rodape = `<footer class="rodape"><div class="sec">
<span>© Resolutoo · CNPJ 57.602.927/0001-19</span>
${S.map((s) => `<a href="/agencia/${s.slug}">${s.curto}</a>`).join('\n')}
<a href="/agencia/cliente">Acompanhar minhas solicitações</a>
<a href="/planos">Plataforma de lojas</a>
<a href="/agencia/privacidade">Privacidade</a>
</div></footer>
${CONTATOS}
</body>
</html>
`;

const topo = `<header class="topo"><div class="sec">
<a class="marca" href="/"><img src="/agencia/marca.png" alt="" width="36" height="36"><span>resolutoo</span></a>
<nav><a href="#servicos">Serviços</a><a href="#processo">Como funciona</a><a href="#projetos">Projetos</a><a href="#duvidas">Dúvidas</a><a href="/agencia/cliente">Acompanhar minhas solicitações</a></nav>
<a class="btn mini" href="#orcamento">Orçamento gratuito</a>
</div></header>`;

const faixa = `<section class="faixa" aria-label="Projetos"><div class="sec">
<span>Projetos que já colocamos no ar</span>
<ul>${PROJ.map(([n]) => `<li>${n}</li>`).join('')}</ul>
</div></section>`;

const projetos = `<section id="projetos" class="sec">
<p class="rotulo">Projetos</p>
<h2>Empresas reais usando sistemas desenvolvidos por nós.</h2>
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
<p>O orçamento é gratuito e sem compromisso.</p>
<a class="btn" href="#orcamento">Quero meu orçamento</a>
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
    <p class="lead">Criamos software sob medida, SaaS e produtos digitais, integrações, aplicativos Android e automações com IA, para qualquer tipo de negócio.</p>
    <div class="acoes"><a class="btn" href="#orcamento">Orçamento gratuito</a><a class="btn fantasma" href="#processo">Como funciona</a></div>
  </div>
  <div class="painel" aria-hidden="true">
    <div class="janela">
      <div class="barra-jan"><i></i><i></i><i></i><span>painel.resolutoo</span></div>
      <div class="jan-corpo">
        <div class="kpis"><div><small>Pedidos hoje</small><b>128</b></div><div><small>Integrações</small><b>OK</b></div><div><small>Tarefas auto.</small><b>42</b></div></div>
        <div class="grafico">${Array.from({ length: 12 }, (_, i) => `<i style="--h:${[38, 52, 45, 60, 58, 72, 66, 80, 74, 88, 84, 96][i]}%"></i>`).join('')}</div>
        <div class="quadro">
          <div><small>Novo</small><p>Integrar ERP</p><p>App Android</p></div>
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
${S.map((s, i) => `    <a class="cel c${i}" href="/agencia/${s.slug}" data-modal="m-${s.slug}"><span class="num">0${i + 1}</span><h3>${s.curto}</h3><p>${s.resumo}</p><span class="seta">→</span></a>`).join('\n')}
  </div>
${S.map((s) => `  <dialog id="m-${s.slug}" class="modal" aria-labelledby="t-${s.slug}">
    <form method="dialog"><button class="fechar" aria-label="Fechar">×</button></form>
    <h3 id="t-${s.slug}">${s.nome}</h3>
    <p>${s.intro}</p>
    <ul>${s.itens.map((x) => `<li>${x}</li>`).join('')}</ul>
    <div class="acoes"><a class="btn" href="#orcamento" data-opcao="${s.opcao}">Orçamento gratuito</a><a class="btn fantasma" href="/agencia/${s.slug}">Ver página completa</a></div>
  </dialog>`).join('\n')}
</section>
<section id="processo" class="sec">
  <p class="rotulo">Como funciona</p>
  <h2>Do pedido à entrega, em quatro passos.</h2>
  <ol class="linha">
${PASSOS.map(([t, d, b]) => `    <li><h3>${t}</h3><p>${d}</p>${b && `<p class="recebe">${b}</p>`}</li>`).join('\n')}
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
console.log('ok: página inicial');
