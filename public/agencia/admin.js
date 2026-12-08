const lista = document.getElementById('lista');
const resumo = document.getElementById('resumo');
let todas = [];

// textContent em tudo: os dados vêm do formulário público.
function el(tag, texto, pai) {
  const n = document.createElement(tag);
  n.textContent = texto;
  pai.append(n);
  return n;
}

const COLUNAS = { novo: 'Novo', contato: 'Em contato', proposta: 'Proposta', fechado: 'Fechado', perdido: 'Perdido' };

async function mover(id, status) {
  const s = todas.find((x) => x.id === id);
  if (!s || s.status === status) return;
  const anterior = s.status;
  s.status = status;
  desenhar();
  try {
    const r = await fetch('/agencia/api/admin/status', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ id, status }),
    });
    if (r.status === 401) return location.replace('/agencia/login');
    if (!r.ok) throw new Error();
  } catch {
    s.status = anterior;
    desenhar();
    resumo.textContent = 'Não foi possível mover. Tente de novo.';
  }
}

function cartao(s, pai) {
  const card = el('article', '', pai);
  card.draggable = true;
  card.addEventListener('dragstart', (e) => e.dataTransfer.setData('text/plain', s.id));
  el('h3', s.nome, card);
  // O banco grava em UTC.
  el('p', new Date(s.criado_em.replace(' ', 'T') + 'Z').toLocaleString('pt-BR'), card);
  if (s.empresa) el('p', `Empresa: ${s.empresa}`, card);
  el('p', `Serviço: ${s.servico}`, card);
  if (s.prazo) el('p', `Prazo: ${s.prazo}`, card);
  if (s.detalhes) el('p', s.detalhes, card);
  if (s.email) {
    el('p', `Conta: ${s.email}${s.confirmado ? '' : ' (e-mail não confirmado)'}`, card);
    botaoSenha(card, s);
  }
  const a = el('a', `WhatsApp ${s.telefone}`, card);
  a.href = `https://wa.me/${s.telefone.length <= 11 ? '55' : ''}${s.telefone}`;
  a.target = '_blank';
  a.rel = 'noopener';
  // No celular não há arrastar: o seletor faz o mesmo.
  const sel = el('select', '', card);
  sel.setAttribute('aria-label', `Etapa de ${s.nome}`);
  for (const [v, nome] of Object.entries(COLUNAS)) el('option', nome, sel).value = v;
  sel.value = s.status;
  sel.addEventListener('change', () => mover(s.id, sel.value));
  const abrir = el('button', 'Abrir ordem de serviço', card);
  abrir.className = 'btn mini fantasma';
  abrir.addEventListener('click', () => {
    nova.nome.value = s.nome;
    nova.email.value = s.email || '';
    nova.titulo.value = `${s.servico}${s.empresa ? ` · ${s.empresa}` : ''}`;
    nova.scrollIntoView();
    nova.email.focus();
  });
}

function desenhar() {
  const q = document.getElementById('busca').value.trim().toLowerCase();
  const itens = todas.filter((s) =>
    [s.nome, s.empresa, s.telefone, s.servico].join(' ').toLowerCase().includes(q));
  resumo.textContent = `${itens.length} solicitação(ões)`;
  lista.replaceChildren();
  for (const [status, nome] of Object.entries(COLUNAS)) {
    const coluna = el('section', '', lista);
    const daqui = itens.filter((s) => s.status === status);
    el('h2', `${nome} (${daqui.length})`, coluna);
    coluna.addEventListener('dragover', (e) => e.preventDefault());
    coluna.addEventListener('drop', (e) => {
      e.preventDefault();
      mover(Number(e.dataTransfer.getData('text/plain')), status);
    });
    for (const s of daqui) cartao(s, coluna);
  }
}

async function carregar() {
  try {
    const r = await fetch('/agencia/api/admin/solicitacoes');
    if (r.status === 401 || r.status === 403) return location.replace('/agencia/login');
    if (!r.ok) throw new Error();
    todas = (await r.json()).solicitacoes;
    desenhar();
  } catch {
    resumo.textContent = 'Não foi possível carregar. Atualize a página.';
  }
}

const nova = document.getElementById('nova');
const acesso = document.getElementById('acesso');
const ETAPAS = { orcamento: 'Orçamento', proposta: 'Proposta e contrato', desenvolvimento: 'Desenvolvimento', entrega: 'Entrega e ajustes', concluido: 'Concluído (garantia)' };

async function enviar(caminho, dados) {
  const r = await fetch(`/agencia/api/admin/${caminho}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(dados),
  });
  if (r.status === 401) location.replace('/agencia/login');
  const corpo = await r.json();
  if (!r.ok) throw new Error(corpo.erro);
  return corpo;
}

// A senha só aparece uma vez: no banco fica apenas o hash.
function mostrarAcesso({ email, senha }) {
  acesso.textContent = senha
    ? `Envie ao cliente — Login: https://resolutoo.com/agencia/cliente | E-mail: ${email} | Senha: ${senha} (anote agora, não aparece de novo)`
    : `Ordem criada. ${email} já tinha conta e usa a mesma senha.`;
}

function botaoSenha(card, { email, cliente_id }) {
  const b = el('button', 'Gerar nova senha', card);
  b.className = 'btn mini fantasma';
  b.addEventListener('click', async () => {
    if (!confirm(`Gerar nova senha para ${email}? A atual deixa de funcionar.`)) return;
    try {
      mostrarAcesso(await enviar('senha', { cliente_id }));
      acesso.scrollIntoView();
    } catch (e) {
      acesso.textContent = e.message;
    }
  });
}

async function carregarOrdens() {
  const r = await fetch('/agencia/api/admin/ordens');
  if (!r.ok) return;
  const caixa = document.getElementById('ordens');
  caixa.replaceChildren();
  for (const o of (await r.json()).ordens) {
    const card = el('article', '', caixa);
    el('h3', `#${o.id} ${o.titulo}`, card);
    el('p', `${o.nome} · ${o.email}`, card);
    const sel = el('select', '', card);
    sel.setAttribute('aria-label', 'Etapa da ordem');
    for (const [v, nome] of Object.entries(ETAPAS)) el('option', nome, sel).value = v;
    sel.value = o.etapa;
    const msg = el('input', '', card);
    msg.placeholder = 'Aviso para o cliente (opcional)';
    msg.maxLength = 500;
    const publicar = el('button', 'Publicar andamento', card);
    publicar.className = 'btn mini';
    publicar.addEventListener('click', async () => {
      publicar.disabled = true;
      try {
        await enviar('andamento', { id: o.id, etapa: sel.value, texto: msg.value });
        await carregarOrdens();
      } catch (e) {
        acesso.textContent = e.message;
        publicar.disabled = false;
      }
    });
    botaoSenha(card, o);
  }
}

nova.addEventListener('submit', async (e) => {
  e.preventDefault();
  try {
    mostrarAcesso(await enviar('ordem', Object.fromEntries(new FormData(nova))));
    nova.reset();
    carregarOrdens();
  } catch (erro) {
    acesso.textContent = erro.message;
  }
});

carregarOrdens();
document.getElementById('busca').addEventListener('input', desenhar);
document.getElementById('sair').addEventListener('click', async () => {
  await fetch('/agencia/api/auth/sign-out', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' });
  location.assign('/agencia/login');
});
carregar();
