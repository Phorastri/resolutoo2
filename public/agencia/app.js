window.dataLayer = window.dataLayer || [];
function gtag() { dataLayer.push(arguments); }
gtag('js', new Date());
gtag('config', 'G-WPPFXS1CG1');

const form = document.getElementById('form');
const passos = [...form.querySelectorAll('[data-passo]')];
const voltar = document.getElementById('voltar');
const avancar = document.getElementById('avancar');
const erro = document.getElementById('erro');
let atual = 0;

function mostrar(n) {
  atual = n;
  passos.forEach((p, i) => (p.hidden = i !== n));
  voltar.hidden = n === 0;
  avancar.textContent = n === passos.length - 1 ? 'Enviar pedido' : 'Continuar';
  document.getElementById('progresso').style.width = `${((n + 1) / passos.length) * 100}%`;
  erro.textContent = '';
}

function validar() {
  if (atual === 0 && !form.querySelector('[name=servico]:checked')) {
    erro.textContent = 'Marque pelo menos uma opção para continuar.';
    return false;
  }
  const invalido = [...passos[atual].querySelectorAll('[required]')].find((c) => !c.checkValidity());
  if (invalido) {
    erro.textContent =
      invalido.type === 'checkbox' ? 'Marque a autorização para enviar.'
      : invalido.name === 'email' || invalido.name === 'senha' ? 'Informe um e-mail válido e uma senha de 8 caracteres ou mais.'
      : 'Preencha os campos obrigatórios.';
    invalido.focus();
    return false;
  }
  if (atual === 2) {
    const digitos = form.telefone.value.replace(/\D/g, '');
    if (!form.nome.value.trim() || digitos.length < 10 || digitos.length > 13) {
      erro.textContent = 'Confira seu nome e o WhatsApp com DDD.';
      return false;
    }
  }
  return true;
}

async function entrarOuCadastrar(email, password, name) {
  const chamar = (caminho, corpo) => fetch(`/agencia/api/auth/${caminho}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(corpo),
  });
  let r = await chamar('sign-in/email', { email, password });
  if (r.status === 401) r = await chamar('sign-up/email', { email, password, name });
  if (r.ok) return null;
  if (r.status === 429) return 'Muitas tentativas. Aguarde 15 minutos.';
  if (r.status === 422) return 'Esse e-mail já tem conta. Use a mesma senha ou recupere o acesso na área do cliente.';
  return 'Não foi possível criar a conta. Confira o e-mail e a senha.';
}

// Quem já está logado não precisa preencher a conta de novo.
fetch('/agencia/api/cliente/eu').then((r) => (r.ok ? r.json() : null)).then((c) => {
  if (!c) return;
  document.getElementById('conta').hidden = true;
  document.querySelectorAll('#conta input').forEach((i) => (i.disabled = true, i.required = false));
  const aviso = document.getElementById('ja-logado');
  aviso.textContent = `O pedido vai para a sua conta (${c.email}). É só enviar.`;
  aviso.hidden = false;
}).catch(() => {});

voltar.addEventListener('click', () => mostrar(atual - 1));

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (!validar()) return;
  if (atual < passos.length - 1) return mostrar(atual + 1);

  const dados = Object.fromEntries(new FormData(form));
  dados.servico = new FormData(form).getAll('servico').join(', ');
  const mensagem = [
    'Olá! Vim pelo site da Resolutoo e quero um orçamento.',
    `Nome: ${dados.nome.trim()}`,
    dados.empresa.trim() && `Empresa: ${dados.empresa.trim()}`,
    `Preciso de: ${dados.servico}`,
    `Prazo: ${dados.prazo}`,
    dados.detalhes.trim() && `Detalhes: ${dados.detalhes.trim()}`,
  ].filter(Boolean).join('\n');

  avancar.disabled = true;
  erro.textContent = '';
  try {
    // A senha vai só para o login, nunca junto com o pedido.
    const { email, senha, ...pedido } = dados;
    if (email) {
      const recusa = await entrarOuCadastrar(email.trim(), senha, dados.nome.trim());
      if (recusa) {
        erro.textContent = recusa;
        avancar.disabled = false;
        return;
      }
    }
    const r = await fetch('/agencia/api/lead', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(pedido),
    });
    if (!r.ok) {
      const { erro: motivo } = await r.json();
      erro.textContent = motivo;
      avancar.disabled = false;
      return;
    }
  } catch {
    erro.textContent = 'Não foi possível enviar. Tente de novo ou chame no WhatsApp.';
    avancar.disabled = false;
    return;
  }
  gtag('event', 'generate_lead', { servico: dados.servico });
  // A área do cliente oferece o aviso pelo WhatsApp com esta mensagem.
  sessionStorage.setItem('mensagem', mensagem);
  location.assign('/agencia/cliente');
});

document.querySelectorAll('[data-wa]').forEach((a) =>
  a.addEventListener('click', () => gtag('event', 'clique_whatsapp')),
);

// Cards de serviço abrem uma janela na própria página. O link continua no HTML para os buscadores.
document.querySelectorAll('[data-modal]').forEach((card) =>
  card.addEventListener('click', (e) => {
    if (e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault();
    document.getElementById(card.dataset.modal).showModal();
  }),
);
document.querySelectorAll('dialog.modal').forEach((d) =>
  d.addEventListener('click', (e) => e.target === d && d.close()),
);
// Pedir orçamento pela janela já marca o serviço no formulário.
document.querySelectorAll('[data-opcao]').forEach((a) =>
  a.addEventListener('click', () => {
    a.closest('dialog').close();
    const opcao = form.querySelector(`input[name="servico"][value="${a.dataset.opcao}"]`);
    if (opcao) opcao.checked = true;
    if (!form.hidden) mostrar(0);
  }),
);
