# Olive Intel

**Olive Intel reads the direction of the olive oil market before it moves — so producers and buyers make decisions, not guesses.**

🔗 [Live demo](https://olive-intel.ahmednegm86.workers.dev)

> **Status (December 2026):** the Claude market outlook and the grove calculator are paused while the market data is re-verified against primary sources. The price, production and signal figures currently on the page are a hardcoded snapshot that has not been re-verified yet.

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

- **Market Signals ticker**: scrolling feed of market events with hand-written editorial impact tags (BEARISH PRICE / BULLISH PRICE / BEARISH MARGIN / WATCH / NEUTRAL)
- **KPI strip** — global price, Jaén spot benchmark, world production, Spain harvest signal, and a directional outlook card
- **Price history chart** — global olive oil price from 2018 to present, annotated with key events (2022 drought, 2024 peak, harvest recovery)
- **Production by region** — current vs prior crop year across Spain, Italy, Greece, Tunisia, Turkey, Morocco
- **Claude Market Outlook**: a directional call written by Claude from the dashboard's data, with key drivers, key risks and a plain-language summary. Paused (see Status).

### Grove Calculator

A yield and revenue estimator for olive grove operators. Paused while the calculation is rebuilt (see Status).

- Location and olive variety selector (Koroneiki, Picual, Frantoio, Arbequina, Leccino, Coratina, Manzanilla)
- Tree count and age range
- Output allocation sliders (Premium EVOO / Bulk / Table olives) — auto-rebalance to 100%
- Yield range, revenue estimate and harvest timing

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

| Signal | Source | Series |
|--------|--------|--------|
| Global olive oil price | FRED / IMF | `POLVOILUSDM` |
| Jaén weekly spot price | International Olive Council | Weekly reports |
| World production forecasts | International Olive Council | Monthly PDFs |
| EU consumer price index | Eurostat HICP | Olive oil index |
| Brent crude | FRED / EIA | `DCOILBRENTEU` |
| Natural gas | FRED / EIA | `DHHNGSP` |
| Fertilizer index | World Bank Pink Sheet | Urea / DAP |
| Weather / drought | Open-Meteo | Free API — v2 (not yet integrated) |

KPI and chart data is hardcoded, not live, and is being re-verified against the sources above (see Status). Weather data is not integrated. Live FRED price data and Open-Meteo weather integration are planned for v2.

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

## Roadmap

**v1 (current)**
- Market intelligence dashboard with a Claude-written outlook (paused)
- Grove calculator with yield and revenue estimation (paused)
- Hardcoded price and production data (being re-verified)

**v2 (planned)**
- Live FRED API integration for monthly price data
- Harvest stress map — Mediterranean region, colour-coded by drought/supply conditions
- 3D olive tree in the grove calculator — stylized game-prop aesthetic, responds to season and yield state
- Open-Meteo weather integration for location-specific grove conditions
- Session storage for grove profile

---

## Why this exists

Built in one day as an AI-native portfolio project — to demonstrate what product thinking looks like when Claude is the reasoning layer, not just an autocomplete.

The problem is real and the tool is live. The data behind it is being re-verified.

---

*Built with Claude Haiku 4.5 · Powered by Cloudflare Workers · Data from FRED, IOC, Eurostat*
