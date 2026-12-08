const form = document.getElementById('login');
form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const botao = form.querySelector('button');
  const erro = document.getElementById('erro');
  botao.disabled = true;
  erro.textContent = '';
  try {
    const dados = new FormData(form);
    const r = await fetch('/agencia/api/auth/sign-in/email', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: dados.get('email'), password: dados.get('senha') }),
    });
    if (r.ok) {
      const eu = await (await fetch('/agencia/api/cliente/eu')).json();
      return location.assign(eu.role === 'admin' ? '/agencia/admin' : '/agencia/cliente');
    }
    erro.textContent = r.status === 429 ? 'Muitas tentativas. Aguarde 15 minutos.' : 'E-mail ou senha incorretos.';
  } catch {
    erro.textContent = 'Não foi possível entrar. Tente de novo.';
  }
  botao.disabled = false;
});
