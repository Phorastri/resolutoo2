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
    if (r.status === 401) return location.replace('/agencia/login');
    if (!r.ok) throw new Error();
    todas = (await r.json()).solicitacoes;
    desenhar();
  } catch {
    resumo.textContent = 'Não foi possível carregar. Atualize a página.';
  }
}

document.getElementById('busca').addEventListener('input', desenhar);
document.getElementById('sair').addEventListener('click', async () => {
  await fetch('/agencia/api/admin/sair', { method: 'POST' });
  location.assign('/agencia/login');
});
carregar();
