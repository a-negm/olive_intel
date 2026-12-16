# Development

Local setup, checks, deployment and how a reviewed outlook is published. For what the project is, see the [README](../README.md).

## Running locally

```bash
git clone https://github.com/a-negm/olive_intel.git
cd olive_intel
npm install
npm run dev
```

The Cloudflare Vite plugin runs the Worker (`worker/index.js`) locally, so `/api/*` requests use the same code as production. The dashboard and calculator need no API key. To generate an outlook locally, add `ANTHROPIC_API_KEY=...` to a `.dev.vars` file (gitignored); see "Publishing a reviewed outlook" below.

## Checks

```bash
npm test                                      # node --test: data modules, calculator, Worker
npm run build
npm run lint
npm run build && npx wrangler deploy --dry-run
```

Print the outlook input hash (it changes whenever market data, `PROMPT_VERSION` or `MODEL` change):

```bash
node -e 'import("./worker/outlook.js").then(async m => console.log(await m.inputHash(m.buildOutlookInput())))'
```

## Link preview and icons

`public/og-image.png` (1200x630) is rendered from `docs/brand/og-image.svg`, and the PNG icons from `public/favicon.svg`, with `sharp` (installed with the Cloudflare tooling):

```bash
node -e "require('sharp')('docs/brand/og-image.svg').png().toFile('public/og-image.png')"
node -e "require('sharp')('public/favicon.svg',{density:300}).resize(180,180).png().toFile('public/apple-touch-icon.png')"
node -e "require('sharp')('public/favicon.svg',{density:300}).resize(32,32).png().toFile('public/favicon-32.png')"
```

The preview image has no market figures, so it does not need updating when data changes. Check its text at about 400px wide, the size LinkedIn shows.

## Deploying

The app runs on Cloudflare Workers, configured in `wrangler.jsonc`. Merging to `main` deploys automatically. To deploy by hand, set the API key as a Worker secret, then build and deploy:

```bash
npx wrangler secret put ANTHROPIC_API_KEY
npm run deploy
```

## Publishing a reviewed outlook

In production `OUTLOOK_AUTO_GENERATE` is `"false"` (`wrangler.jsonc`), so a visit never calls Claude. The Worker serves the record that matches the current market data, prompt version and model. If there is none, it shows the last good outlook, marked as stale with its date. The cache key is a hash of the market data input, `PROMPT_VERSION` and `MODEL`, so a reviewed record uploaded under that key is served as is.

1. **Generate locally.** Put `ANTHROPIC_API_KEY=...` and `OUTLOOK_AUTO_GENERATE=true` in `.dev.vars`, run `npm run dev` and open `http://localhost:5173/api/outlook` once. The record is stored in the local KV simulation, and the Worker log shows its `hash` and token usage.
2. **Review the text.** Read the direction, summary, drivers, risks and their evidence. If it is not acceptable, change the prompt, bump `PROMPT_VERSION` and generate again.
3. **Check the hash production will compute.** It must match the hash in the Worker log (see "Checks" above).
4. **Export the record from local KV:**
   ```bash
   H=<hash>
   npx wrangler kv key get --local --binding OLIVE_INTEL_KV "outlook:record:$H" > record.json
   ```
5. **Upload it to production** under the record key and as the last good outlook:
   ```bash
   npx wrangler kv key put --remote --binding OLIVE_INTEL_KV "outlook:record:$H" --path record.json
   npx wrangler kv key put --remote --binding OLIVE_INTEL_KV "outlook:last_good" --path record.json
   ```
6. **Read both keys back** from production and compare them with `record.json` byte for byte, then deploy the same commit. Delete `record.json` afterwards.

If the text is edited, keep Claude's output in the record as `original_outlook`, set `"edited_by": "<name>"`, and run the edited text through `validateOutlook` before uploading. The panel then shows "Written by Claude Haiku 5.5, edited by <name>". The outlook published on 16 Dec 2026 is prompt v5 output edited by Ahmed.

New Commission prices change the hash, so a price update needs a newly reviewed outlook before it goes live.
