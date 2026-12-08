const form = document.getElementById('login');
const cadastro = document.getElementById('cadastro');
const area = document.getElementById('area');
const sair = document.getElementById('sair');
const avisar = document.getElementById('avisar');
const resumo = document.getElementById('resumo');
const ETAPAS = { orcamento: 'Orçamento', proposta: 'Proposta e contrato', desenvolvimento: 'Desenvolvimento', entrega: 'Entrega e ajustes', concluido: 'Concluído (garantia)' };
let ultimo = null; // maior aviso já visto, para notificar só os novos
let relogio;

function el(tag, texto, pai) {
  const n = document.createElement(tag);
  n.textContent = texto;
  pai.append(n);
  return n;
}
const data = (d) => new Date(d.replace(' ', 'T') + 'Z').toLocaleString('pt-BR');

function mostrarLogin() {
  clearInterval(relogio);
  area.hidden = sair.hidden = true;
  const criando = location.hash === '#cadastro';
  cadastro.hidden = !criando;
  form.hidden = criando;
}

const PEDIDO = { novo: 'Recebido', contato: 'Em contato', proposta: 'Proposta enviada', fechado: 'Aprovado', perdido: 'Encerrado' };

function desenharPedidos(lista) {
  const caixa = document.getElementById('pedidos');
  caixa.replaceChildren();
  for (const s of lista) {
    const card = el('article', '', caixa);
    el('h3', s.servico, card);
    el('p', `Enviado em ${data(s.criado_em)}`, card);
    el('p', `Situação: ${PEDIDO[s.status]}`, card);
    if (s.detalhes) el('p', s.detalhes, card);
  }
  if (!lista.length) el('p', 'Nenhum pedido ainda.', caixa);
}

function desenhar(ordens) {
  const caixa = document.getElementById('ordens');
  caixa.replaceChildren();
  resumo.textContent = ordens.length ? '' : 'Sua ordem de serviço aparece aqui quando o contrato for fechado.';
  for (const o of ordens) {
    const card = el('article', '', caixa);
    el('h3', `#${o.id} ${o.titulo}`, card);
    const trilha = el('ul', '', card);
    trilha.className = 'etapas';
    const atual = Object.keys(ETAPAS).indexOf(o.etapa);
    Object.values(ETAPAS).forEach((nome, i) => {
      el('li', nome, trilha).className = i < atual ? 'feita' : i === atual ? 'atual' : '';
    });
    const historico = el('ol', '', card);
    for (const a of o.avisos) el('li', `${data(a.criado_em)} — ${ETAPAS[a.etapa]}${a.texto ? `: ${a.texto}` : ''}`, historico);
  }
}

async function carregar() {
  try {
    const r = await fetch('/agencia/api/cliente/ordens');
    if (r.status === 401) return mostrarLogin();
    if (!r.ok) throw new Error();
    const { ordens, solicitacoes } = await r.json();
    desenharPedidos(solicitacoes);
    form.hidden = cadastro.hidden = true;
    area.hidden = sair.hidden = false;
    avisar.hidden = !('Notification' in window) || Notification.permission !== 'default';
    desenhar(ordens);
    const maior = Math.max(0, ...ordens.flatMap((o) => o.avisos.map((a) => a.id)));
    if (ultimo !== null && maior > ultimo && window.Notification?.permission === 'granted') {
      try { new Notification('Resolutoo', { body: 'Há uma novidade no seu serviço.' }); } catch { /* alguns celulares não permitem */ }
    }
    ultimo = maior;
  } catch {
    resumo.textContent = 'Não foi possível atualizar agora.';
  }
}

function iniciar() {
  clearInterval(relogio);
  carregar();
  relogio = setInterval(carregar, 20000);
}

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const erro = document.getElementById('erro');
  erro.textContent = '';
  try {
    const r = await postar('sign-in/email', { email: form.email.value.trim(), password: form.senha.value });
    if (!r.ok) return (erro.textContent = r.status === 429 ? 'Muitas tentativas. Aguarde 15 minutos.' : 'E-mail ou senha incorretos.');
    form.reset();
    ultimo = null;
    iniciar();
  } catch {
    erro.textContent = 'Não foi possível entrar. Tente de novo.';
  }
});
sair.addEventListener('click', async () => {
  await postar('sign-out', {});
  sessionStorage.removeItem('mensagem');
  location.reload();
});
avisar.addEventListener('click', async () => {
  await Notification.requestPermission();
  avisar.hidden = true;
});
const redefinir = document.getElementById('redefinir');
const erroLogin = document.getElementById('erro');
const SUPORTE = 'https://wa.me/5583987516699?text=Ol%C3%A1%2C%20Resolutoo!%20Esqueci%20a%20minha%20senha.';

const postar = (caminho, dados) => fetch(`/agencia/api/auth/${caminho}`, {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify(dados),
});

document.getElementById('esqueci').addEventListener('click', async () => {
  const email = form.email.value.trim();
  if (!email) return (erroLogin.textContent = 'Digite seu e-mail acima.');
  const { email: ativo } = await (await fetch('/agencia/api/config')).json();
  if (!ativo) return location.assign(SUPORTE);
  const r = await postar('request-password-reset', { email, redirectTo: '/agencia/cliente' });
  erroLogin.textContent = r.ok ? 'Se houver conta com esse e-mail, o link chega em instantes.' : 'Muitas tentativas. Aguarde 15 minutos.';
});

redefinir.addEventListener('submit', async (e) => {
  e.preventDefault();
  const r = await postar('reset-password', { token: redefinir.dataset.token, newPassword: redefinir.senha.value });
  if (!r.ok) return (document.getElementById('erro-nova').textContent = 'Link vencido ou senha curta. Peça outro link.');
  redefinir.hidden = true;
  mostrarLogin();
  erroLogin.textContent = 'Senha trocada. Entre com a nova.';
});

const mensagem = sessionStorage.getItem('mensagem');
if (mensagem) {
  document.getElementById('avisar-wa').href = `https://wa.me/5583987516699?text=${encodeURIComponent(mensagem)}`;
  document.getElementById('recebido').hidden = false;
}

document.getElementById('trocar').addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = e.target;
  const r = await postar('change-password', { currentPassword: f.atual.value, newPassword: f.nova.value, revokeOtherSessions: true });
  document.getElementById('troca-aviso').textContent = r.ok ? 'Senha trocada.' : 'Confira a senha atual.';
  if (r.ok) f.reset();
});

// Entrar e criar cadastro na mesma tela.
window.addEventListener('hashchange', () => {
  if (area.hidden && redefinir.hidden) mostrarLogin();
});

cadastro.addEventListener('submit', async (e) => {
  e.preventDefault();
  const erro = document.getElementById('erro-cadastro');
  erro.textContent = '';
  const r = await postar('sign-up/email', { name: cadastro.nome.value.trim(), email: cadastro.email.value.trim(), password: cadastro.senha.value });
  if (!r.ok) {
    erro.textContent = r.status === 422 ? 'Esse e-mail já tem cadastro. Toque em "Entrar".'
      : r.status === 429 ? 'Muitas tentativas. Aguarde 15 minutos.' : 'Confira o e-mail e a senha.';
    return;
  }
  cadastro.reset();
  history.replaceState(null, '', location.pathname);
  iniciar();
  abrirPedido(); // conta criada: já abre o pedido
});

// Novo pedido em etapas, numa janela da própria área.
const janela = document.getElementById('novo');
const pedido = document.getElementById('pedido');
const passos = [...pedido.querySelectorAll('[data-passo]')];
const voltar = document.getElementById('voltar');
const avancar = document.getElementById('avancar');
const erroPedido = document.getElementById('erro-pedido');
let passo = 0;

function mostrarPasso(n) {
  passo = n;
  passos.forEach((p, i) => (p.hidden = i !== n));
  voltar.hidden = n === 0;
  avancar.textContent = n === passos.length - 1 ? 'Enviar pedido' : 'Continuar';
  janela.querySelector('.barra i').style.width = `${((n + 1) / passos.length) * 100}%`;
  erroPedido.textContent = '';
}

async function abrirPedido() {
  pedido.reset();
  avancar.disabled = false;
  mostrarPasso(0);
  janela.showModal();
  const r = await fetch('/agencia/api/cliente/eu');
  if (r.ok && !pedido.nome.value) pedido.nome.value = (await r.json()).nome;
}

document.querySelectorAll('[data-novo]').forEach((b) => b.addEventListener('click', abrirPedido));
janela.querySelector('.fechar').addEventListener('click', () => janela.close());
voltar.addEventListener('click', () => mostrarPasso(passo - 1));

pedido.addEventListener('submit', async (e) => {
  e.preventDefault();
  const invalido = [...passos[passo].querySelectorAll('[required]')].find((x) => !x.checkValidity());
  if (passo === 0 && !pedido.querySelector('[name=servico]:checked')) {
    erroPedido.textContent = 'Marque pelo menos uma opção para continuar.';
    return;
  }
  if (invalido) {
    erroPedido.textContent = 'Preencha os campos obrigatórios e marque a autorização.';
    return invalido.focus();
  }
  if (passo < passos.length - 1) return mostrarPasso(passo + 1);

  const dados = Object.fromEntries(new FormData(pedido));
  dados.servico = new FormData(pedido).getAll('servico').join(', ');
  avancar.disabled = true;
  const r = await fetch('/agencia/api/lead', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(dados),
  }).catch(() => null);
  if (!r?.ok) {
    erroPedido.textContent = (await r?.json().catch(() => null))?.erro || 'Não foi possível enviar. Tente de novo.';
    avancar.disabled = false;
    return;
  }
  janela.close();
  const aviso = [
    'Olá! Fiz um pedido de orçamento no site da Resolutoo.',
    `Nome: ${dados.nome.trim()}`,
    `Preciso de: ${dados.servico}`,
    `Prazo: ${dados.prazo}`,
    dados.detalhes.trim() && `Detalhes: ${dados.detalhes.trim()}`,
  ].filter(Boolean).join('\n');
  sessionStorage.setItem('mensagem', aviso);
  document.getElementById('avisar-wa').href = `https://wa.me/5583987516699?text=${encodeURIComponent(aviso)}`;
  document.getElementById('recebido').hidden = false;
  await carregar();
  scrollTo({ top: 0 });
});

// O link do e-mail volta para cá com ?token=…
const token = new URLSearchParams(location.search).get('token');
if (location.hash === '#esqueci') document.getElementById('erro').textContent = 'Digite seu e-mail e toque em "Esqueci a senha".';
if (token) {
  history.replaceState(null, '', location.pathname);
  redefinir.dataset.token = token;
  redefinir.hidden = false;
} else {
  iniciar();
}
