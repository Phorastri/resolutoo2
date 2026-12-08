// Login, sessões, papéis e recuperação de senha (Better Auth sobre o D1).
import { betterAuth } from 'better-auth';

const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');

// PBKDF2 nativo: o scrypt padrão estoura o limite de CPU dos Workers. Formato "salt:hash".
async function derivar(senha, salt) {
  const chave = await crypto.subtle.importKey('raw', new TextEncoder().encode(senha), 'PBKDF2', false, ['deriveBits']);
  const bytes = new Uint8Array(salt.match(/../g).map((x) => parseInt(x, 16)));
  return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: bytes, iterations: 100000 }, chave, 256));
}
export const hashSenha = async (senha) => {
  const salt = hex(crypto.getRandomValues(new Uint8Array(16)));
  return `${salt}:${await derivar(senha, salt)}`;
};
const conferirSenha = async ({ hash, password }) => {
  const [salt, esperado] = hash.split(':');
  return (await derivar(password, salt)) === esperado;
};

export const emailAtivo = (env) => env.EMAIL_ATIVO === 'sim';

export function criarAuth(env, origem, ctx) {
  const enviar = async (para, assunto, texto) => {
    if (!emailAtivo(env)) return;
    await env.EMAIL.send({ from: 'nao-responda@resolutoo.com', to: para, subject: assunto, text: texto })
      .catch((e) => console.error('email', e.code, e.message));
  };
  return betterAuth({
    database: env.DB,
    secret: env.BETTER_AUTH_SECRET,
    baseURL: origem,
    basePath: '/agencia/api/auth',
    trustedOrigins: [origem],
    // "input: false": ninguém escolhe o próprio papel no cadastro.
    user: { additionalFields: { role: { type: 'string', defaultValue: 'cliente', input: false } } },
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 8,
      maxPasswordLength: 200,
      password: { hash: hashSenha, verify: conferirSenha },
      resetPasswordTokenExpiresIn: 3600,
      revokeSessionsOnPasswordReset: true,
      sendResetPassword: ({ user, url }) => enviar(user.email, 'Redefinir sua senha na Resolutoo',
        `Para criar uma nova senha, abra (vale por 1 hora):\n${url}\n\nSe não foi você, ignore este e-mail.`),
    },
    emailVerification: {
      sendOnSignUp: emailAtivo(env),
      sendVerificationEmail: ({ user, url }) => enviar(user.email, 'Confirme seu e-mail na Resolutoo',
        `Confirme seu e-mail:\n${url}`),
    },
    session: { expiresIn: 8 * 60 * 60, updateAge: 60 * 60 },
    rateLimit: {
      enabled: true,
      storage: 'database',
      customRules: {
        '/sign-in/email': { window: 900, max: 5 },
        '/sign-up/email': { window: 900, max: 5 },
        '/request-password-reset': { window: 900, max: 3 },
      },
    },
    advanced: {
      cookiePrefix: 'resolutoo',
      // O resto do domínio é outro sistema: o cookie fica só em /agencia.
      defaultCookieAttributes: { path: '/agencia', sameSite: 'strict' },
      ipAddress: { ipAddressHeaders: ['cf-connecting-ip'] },
      backgroundTasks: { handler: (p) => ctx.waitUntil(p) },
    },
  });
}
