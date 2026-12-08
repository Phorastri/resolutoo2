const form = document.getElementById('login');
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
  form.hidden = false;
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
    form.hidden = true;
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
    const r = await fetch('/agencia/api/cliente/entrar', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(Object.fromEntries(new FormData(form))),
    });
    if (!r.ok) return (erro.textContent = (await r.json()).erro);
    form.reset();
    ultimo = null;
    iniciar();
  } catch {
    erro.textContent = 'Não foi possível entrar. Tente de novo.';
  }
});
sair.addEventListener('click', async () => {
  await fetch('/agencia/api/cliente/sair', { method: 'POST' });
  sessionStorage.removeItem('mensagem');
  location.reload();
});
avisar.addEventListener('click', async () => {
  await Notification.requestPermission();
  avisar.hidden = true;
});
const redefinir = document.getElementById('redefinir');
const erroLogin = document.getElementById('erro');
const SUPORTE = 'https://wa.me/5583987516699?text=Ol%C3%A1%2C%20Resolutoo!%20Esqueci%20a%20senha%20da%20%C3%A1rea%20do%20cliente.';

const postar = (caminho, dados) => fetch(`/agencia/api/cliente/${caminho}`, {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify(dados),
});

document.getElementById('esqueci').addEventListener('click', async () => {
  const email = form.email.value.trim();
  if (!email) return (erroLogin.textContent = 'Digite seu e-mail acima.');
  const r = await postar('recuperar', { email });
  const corpo = await r.json();
  if (corpo.whatsapp) return location.assign(SUPORTE);
  erroLogin.textContent = r.ok ? 'Se houver conta com esse e-mail, o link chega em instantes.' : corpo.erro;
});

redefinir.addEventListener('submit', async (e) => {
  e.preventDefault();
  const r = await postar('redefinir', { token: redefinir.dataset.token, senha: redefinir.senha.value });
  if (!r.ok) return (document.getElementById('erro-nova').textContent = (await r.json()).erro);
  redefinir.hidden = true;
  mostrarLogin();
  erroLogin.textContent = 'Senha trocada. Entre com a nova.';
});

const mensagem = sessionStorage.getItem('mensagem');
if (mensagem) {
  document.getElementById('avisar-wa').href = `https://wa.me/5583987516699?text=${encodeURIComponent(mensagem)}`;
  document.getElementById('recebido').hidden = false;
}

const token = /^#redefinir=([0-9a-f]{64})$/.exec(location.hash)?.[1];
if (token) {
  history.replaceState(null, '', location.pathname);
  redefinir.dataset.token = token;
  redefinir.hidden = false;
} else {
  iniciar();
}
