# Site da Resolutoo

Site da agência em https://resolutoo.com: Cloudflare Worker + D1.

- `/` e `/agencia/*`: site, formulário e painel admin (kanban). O restante do domínio segue para a origem.
- `src/`: Worker e API. `public/agencia/`: páginas. `schema.sql`: banco.

## Comandos
```
npm install
npx wrangler d1 execute resolutoo-leads --local --file=schema.sql
npx wrangler dev
node scripts/seo.mjs          # regenera páginas de serviço, sitemap, llms.txt
node scripts/criar-admin.mjs  # cria admin ou troca a senha
npx wrangler deploy
```

Para publicar em outra conta, troque `account_id` e `database_id` em `wrangler.jsonc`.

## Autenticação

Better Auth sobre o D1 (src/auth.js). Papéis: admin e cliente. O segredo BETTER_AUTH_SECRET fica em
`wrangler secret put` (local: .dev.vars). Admin novo ou senha: `node scripts/criar-admin.mjs`.

## Recuperação de senha por e-mail (conta Killerkoll, Workers Paid)

1. Com o domínio ativo na conta: Compute > Email Service > Email Sending > Onboard Domain > resolutoo.com.
2. Em wrangler.jsonc, troque EMAIL_ATIVO para "sim" e publique.
