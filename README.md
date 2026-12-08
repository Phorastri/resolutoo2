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

## Recuperação de senha por e-mail

1. No painel da Cloudflare, assine o Workers Paid (necessário para enviar a qualquer cliente).
2. Compute > Email Service > Email Sending > Onboard Domain > resolutoo.com.
   Atenção: se não houver DMARC, a Cloudflare cria um com `p=reject`. Confira antes se algum outro serviço envia e-mail como @resolutoo.com.
3. Em `wrangler.jsonc`, troque `EMAIL_ATIVO` para `sim` e publique (`npx.cmd wrangler deploy`).

Sem isso, "Esqueci a senha" abre o WhatsApp e o admin gera uma senha nova no painel (botão na ordem de serviço).
