# Olive Intel

**Olive Intel reads the direction of the olive oil market before it moves — so producers and buyers make decisions, not guesses.**

🔗 [Live demo](https://olive-intel.ahmednegm86.workers.dev)

> **Status (December 2026):** the price, production and signal figures on the page are dated snapshots from primary sources (IMF via FRED, European Commission, International Olive Council, Spanish Ministry of Agriculture), each with a source link. They are not live feeds. The market outlook is written by Claude from this data, then edited and reviewed by Ahmed before it is published and stored in Cloudflare KV; visits never call Claude. The grove calculator works from the visitor's own grove figures and sourced assumptions; it does not call Claude.

---

## The problem

In late 2025 I paused an olive oil business I was building. The season I paused into was a paradox: the Kalamata region had a decent local harvest, but opening prices dropped from €10.20 to €7.85/kg as supply recovered across the Mediterranean. Good yield, collapsing prices.

Without visibility into what was driving that — Spain's harvest recovery, demand destruction from two years of record highs, global inventory pressure — the decision to push forward or wait was essentially a guess.

The signals were all in public data. Nobody had synthesised them into something readable.

This tool is built so that guess becomes a decision.

---

## What it does

### Market Intelligence Dashboard

A dashboard for olive oil market watchers: buyers, importers, traders and producers tracking where prices are heading. Figures are dated snapshots, not live feeds.

- **Market Signals ticker**: dated market events, each with a source link and a hand-written editorial impact tag (BEARISH PRICE / BULLISH PRICE / BEARISH MARGIN / WATCH / NEUTRAL)
- **KPI strip**: IMF benchmark price, Jaén extra virgin bulk price at origin, world production and Spain production
- **Price history chart**: IMF benchmark olive oil price (extra virgin, ex-tanker U.K.), monthly from January 2018, with markers for Spain's 2022/23 and 2024/25 harvests and the January 2024 peak
- **Production by country**: 2026/27 forecast vs 2025/26 estimate for Spain, Italy, Greece, Portugal, Tunisia, Türkiye and Morocco
- **Claude Market Outlook**: a directional call written by Claude from the dashboard's data, with key drivers, key risks and a plain-language summary. Reviewed and edited before publishing, stored in KV and served as is; visits never call Claude.

### Grove Calculator

Estimates olives, oil and the gross value of the oil at bulk prices, before harvest, milling and other costs.

- Location (Andalusian provinces, Bari, Messinia, Lakonia, Heraklion, Chania), number of trees and olives per tree as a low and high figure, with sourced trial examples to pick from
- Oil quality split between extra virgin, virgin and lampante
- Adjustable mill yield and prices, with changed values marked
- Results shown step by step (olives, oil, gross value) as ranges rounded to 2 significant figures
- Assumptions and their sources are in [`src/data/grove.js`](src/data/grove.js)

---

## What the AI does (and doesn't do)

Claude is the **market direction reading layer**, not a price predictor. This is a deliberate product decision.

The 2025 price collapse was not a surprise in hindsight — Spain's harvest recovery was visible in public IOC data months before prices moved. A tool that synthesises those signals into a plain-language directional call is genuinely useful. A tool claiming to predict €/kg with precision would be dishonest.

**Can do:** read market direction before it moves, flag leading indicators, surface macro risks to producer margins, give growers a yield range to plan around

**Cannot do:** predict exact prices or timing, detect unreported market distortions, replace agronomic expertise

---

## Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React + Vite |
| UI | shadcn/ui + Tailwind CSS |
| Charts | Recharts |
| AI | Anthropic Claude Haiku 4.5 |
| API proxy | Cloudflare Worker |
| Hosting | Cloudflare Workers |

The Cloudflare Worker sits between the React app and the Anthropic API — keeping the API key server-side and never exposed to the browser.

---

## Data sources

Shown on the page now:

| Figure | Source | Detail | As of |
|--------|--------|--------|-------|
| IMF benchmark olive oil price | [IMF Primary Commodity Prices via FRED](https://fred.stlouisfed.org/series/POLVOILUSDM) | `POLVOILUSDM`, extra virgin <1% free fatty acid, ex-tanker U.K., USD/t, monthly | FRED update of 1 Dec 2026 (latest month Oct 2026) |
| Jaén extra virgin and lampante | [European Commission, DG AGRI](https://agriculture.ec.europa.eu/data-and-analysis/markets/price-data/price-monitoring-sector/olive-oil_en) | Weekly bulk prices at origin, EUR per 100 kg | Week of 30 Nov to 6 Dec 2026 |
| Production by country and world | [International Olive Council balances](https://www.internationaloliveoil.org/wp-content/uploads/2026/12/Balances-FINAL-SWG.xlsx) | Thousand tonnes; 2026/27 forecast, 2025/26 estimate | Workbook of 25 Nov 2026 |
| Market signals | IOC, European Commission, Spanish Ministry of Agriculture | Each event links to its source | Dated per event |

All figures live in [`src/data/market.js`](src/data/market.js) with unit, period, status, source URL and as-of date; percentage changes are computed in code. They are snapshots, not live feeds. Published 2026/27 world growth rates differ by source (documented in the data module), so the dashboard shows the level without a percentage.

Planned, not yet integrated: live FRED price updates, Brent crude (`DCOILBRENTEU`), natural gas (`DHHNGSP`), the World Bank fertilizer index, Eurostat HICP and Open-Meteo weather.

---

## Running locally

```bash
git clone https://github.com/a-negm/olive_intel.git
cd olive_intel
npm install
```

Create a `.dev.vars` file (gitignored) with your key:
```
ANTHROPIC_API_KEY=your_key_here
```

Start the dev server. The Cloudflare Vite plugin runs `worker/index.js` in the Workers runtime, so `/api/*` requests locally use the same Worker code as production:
```bash
npm run dev
```

---

## Deploying

The app deploys to Cloudflare Workers via `wrangler`, configured in `wrangler.jsonc`. Set your API key as a Worker secret:

```bash
npx wrangler secret put ANTHROPIC_API_KEY
```

Then build and deploy (`vite build` writes the deploy config that `wrangler deploy` picks up):
```bash
npm run deploy
```

Check the config without deploying:
```bash
npm run build && npx wrangler deploy --dry-run
```

---

## Publishing a reviewed outlook

In production `OUTLOOK_AUTO_GENERATE` is `"false"` (`wrangler.jsonc`), so a visit never calls Claude. The Worker serves the record that matches the current market data, prompt version and model; if there is none, it shows the last good outlook marked as stale with its date and a note that newer data is awaiting review. The cache key is a hash of the market data input, `PROMPT_VERSION` and `MODEL`, so a reviewed record uploaded under that key is served as is.

1. **Generate locally.** Put `ANTHROPIC_API_KEY=...` and `OUTLOOK_AUTO_GENERATE=true` in `.dev.vars`, run `npm run dev` and open `http://localhost:5173/api/outlook` once. The record is stored in the local KV simulation, and the Worker log shows its `hash` and token usage.
2. **Review the text.** Read the direction, summary, drivers, risks and their evidence. If it is not acceptable, change the prompt, bump `PROMPT_VERSION` and generate again.
3. **Check the hash production will compute.** It must match the hash in the Worker log:
   ```bash
   node -e 'import("./worker/outlook.js").then(async m => console.log(await m.inputHash(m.buildOutlookInput())))'
   ```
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

Do not edit Claude's wording by hand and keep the "Written by Claude" label. If a text is edited, keep Claude's output in the record as `original_outlook`, set `"edited_by": "<name>"`, and run the edited text through `validateOutlook` before uploading; the panel then shows "Written by Claude Haiku 5.5, edited by <name>". The outlook published on 16 Dec 2026 is prompt v5 output edited by Ahmed.

---

## Roadmap

**v1 (current)**
- Market intelligence dashboard with a Claude-written outlook, reviewed before publishing
- Grove calculator: olives, oil and gross value at bulk prices, from sourced assumptions
- Price and production data as dated snapshots from primary sources, each with a source link

**v2 (planned)**
- Live FRED API integration for monthly price data
- Harvest stress map — Mediterranean region, colour-coded by drought/supply conditions
- 3D olive tree in the grove calculator — stylized game-prop aesthetic, responds to season and yield state
- Open-Meteo weather integration for location-specific grove conditions
- Session storage for grove profile

---

## Why this exists

Built in one day as an AI-native portfolio project — to demonstrate what product thinking looks like when Claude is the reasoning layer, not just an autocomplete.

The problem is real and the tool is live. Every figure on the page links to its source.

---

*Built with Claude Haiku 4.5 · Powered by Cloudflare Workers · Data from FRED, IOC, Eurostat*
