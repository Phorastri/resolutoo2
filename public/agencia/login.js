const form = document.getElementById('login');
form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const botao = form.querySelector('button');
  const erro = document.getElementById('erro');
  botao.disabled = true;
  erro.textContent = '';
  try {
    const r = await fetch('/agencia/api/admin/entrar', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(Object.fromEntries(new FormData(form))),
    });
    if (r.ok) return location.assign('/agencia/admin');
    erro.textContent = (await r.json()).erro;
  } catch {
    erro.textContent = 'Não foi possível entrar. Tente de novo.';
  }
  botao.disabled = false;
});
