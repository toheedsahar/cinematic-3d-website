# Step 7. The link

`npm run build` writes a normal static website into `dist/`. It runs on any host, also in a sub-folder.

## Vercel

```bash
npx vercel            # a preview. The first time it asks you to sign in and to name the project
npx vercel --prod     # the public address. Only after the client said yes
```

Vercel recognises Vite by itself. `vercel.json` in the site already sets how long browsers keep the files.

**The client sees a Vercel login instead of the site?** New projects protect their preview addresses. In the deployment choose Share and create a shareable link, that one opens without an account. Details: https://vercel.com/docs/deployment-protection/methods-to-bypass-deployment-protection/sharable-links

**Own domain:** in the project under Settings, Domains. The client adds the DNS lines at the company where the domain was bought. Never ask for the password of that account.

**From GitHub:** push the site folder to a private repository and import it in Vercel. Every push then gets its own preview link.

## Before the public link

- [ ] the client said yes to the preview, in writing
- [ ] WhatsApp number, prices and names are the real ones, no `[Sample]` left
- [ ] `poster.jpg` shows this scene, `icon.svg` this brand
- [ ] title, description and `og:` lines in `index.html` are filled in. For the share picture put the full address: `https://client-domain.com/poster.jpg`
- [ ] `NOTICE.md` lists every file you did not make
- [ ] no key, password or `.env` file in the repository
- [ ] `npm run check` passes on the final version

## Hand-over

Give the client: the link, the repository or a zip of the site folder without `node_modules`, and three lines on how to change words and prices (`src/content.js`, then build and deploy again).
