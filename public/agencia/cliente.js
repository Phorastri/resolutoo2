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

function desenhar(ordens) {
  const caixa = document.getElementById('ordens');
  caixa.replaceChildren();
  resumo.textContent = ordens.length ? '' : 'Nenhuma ordem de serviço por enquanto.';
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
    const { ordens } = await r.json();
    form.hidden = true;
    area.hidden = sair.hidden = false;
    avisar.hidden = !('Notification' in window) || Notification.permission !== 'default';
    desenhar(ordens);
    const maior = Math.max(0, ...ordens.flatMap((o) => o.avisos.map((a) => a.id)));
    if (ultimo !== null && maior > ultimo && window.Notification?.permission === 'granted') {
      try { new Notification('Resolutoo', { body: 'Sua ordem de serviço foi atualizada.' }); } catch { /* alguns celulares não permitem */ }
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
  location.reload();
});
avisar.addEventListener('click', async () => {
  await Notification.requestPermission();
  avisar.hidden = true;
});
iniciar();
