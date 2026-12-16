# Olive Intel

Olive Intel is a one-page dashboard for the olive oil market. It shows sourced prices, production figures and market signals, a short market outlook written by Claude and reviewed by me, and a calculator that estimates a grove's olives, oil and their gross value.

**Live:** https://olive-intel.ahmednegm86.workers.dev

![Olive Intel dashboard with the market outlook and four key figures](docs/screenshot.png)

---

## Why I built it

I was building a small olive oil business, with a brand and an online shop, and paused it at the end of 2025. The season I paused into confused me. From what I saw locally, the Kalamata region had a decent harvest, yet opening prices for bottled extra virgin olive oil sold to consumers were about €7.85 per kg, down from €10.20 the year before. A good harvest and falling prices at the same time.

Looking back, the likely reasons, such as Spain's harvest recovering, were in public data spread across ministry PDFs, spreadsheets and weekly price files. I wanted one page with the main figures side by side, each with its source.

The Kalamata figures are my own experience, not data from the sources below. They are retail prices for bottled oil, so they aren't comparable with the bulk prices at origin on the dashboard.

---

## What it does

- **Prices:** the IMF benchmark price since 2018 and weekly bulk prices at origin in Jaén, Spain.
- **Production:** International Olive Council figures by country, 2026/27 forecast against 2025/26.
- **Market signals:** dated events linked to their sources, with an editorial impact tag, written in advance and not generated live.
- **Market outlook:** a directional call with drivers and risks, written by Claude from the page's figures, then edited and reviewed by me before publishing.
- **Grove calculator:** from a location, tree count and olives per tree, it shows olives, oil and the gross value of the oil at bulk prices, as a range.

---

## What I learned

I built the first version in a day in April 2026. In December 2026 I reviewed it with Claude, checking the code and every figure against its source. We found three problems.

**1. Figures without sources.** The price chart used hand-entered values about 20% off the IMF series, and the outlook card showed a fixed "Bearish 55%".
*Fix:* every figure now has a source link and date in one data module, checked by tests. Anything that couldn't be sourced was removed.

**2. An open API endpoint.** The Worker forwarded any request to Claude, with any model and prompt, from any website, so anyone could run up costs on my key.
*Fix:* the only API route now serves a stored outlook, refuses other sites and is rate limited. Visits never call Claude.

**3. A calculator that priced olives as oil.** The old calculator had Claude estimate tonnes of olives and price them at an oil price. But mills extract only about 16 to 21% of the olive weight as oil (Junta de Andalucía, 2026/27 forecast).
*Fix:* the calculator is now tested arithmetic: olives × mill yield = oil, oil × bulk price = gross value. No Claude.

The first version looked finished, and that was the problem. A polished interface made wrong numbers look right. Now I check where a figure comes from before I design how it looks.

---

## Design decisions

- **Every figure has a source and a date.** Unsourced numbers aren't shown. Where sources disagree, the page says so.
- **AI text is reviewed before publishing.** Code checks that every number in Claude's draft comes from the input; then I read and edit it. The panel says who wrote and who edited it.
- **The calculator uses arithmetic, not AI.** It needs no model, and arithmetic can be tested.
- **Uncertainty is shown as ranges,** rounded to "about" 2 significant figures. Olives per tree has no default.

---

## How Claude is used

- **In the app:** only for the market outlook. Claude Haiku 5.5 drafts it from the data module; after checks and my review it is stored in Cloudflare KV and served as is. Visits never call Claude. Signal tags and the calculator don't use Claude.
- **How it was built.** I set the direction, made the product decisions and approved each step. Claude reviewed the work and Claude Code wrote the code.

**Live or snapshot?** Prices, production and signals are dated snapshots, updated by hand. The outlook is a stored, reviewed record; if the data changes first, the last one is shown, marked as out of date. The calculator runs in your browser.

---

## Data sources

| Figure | Source | As of |
|---|---|---|
| IMF benchmark price (extra virgin, ex-tanker U.K., USD/t) | [IMF via FRED, `POLVOILUSDM`](https://fred.stlouisfed.org/series/POLVOILUSDM) | Oct 2026 |
| Weekly bulk prices at origin (Spain, Italy, Greece) | [European Commission, DG AGRI](https://agriculture.ec.europa.eu/data-and-analysis/markets/price-data/price-monitoring-sector/olive-oil_en) | Jaén: 30 Nov to 6 Dec 2026 |
| Production by country and world | [International Olive Council balances](https://www.internationaloliveoil.org/wp-content/uploads/2026/12/Balances-FINAL-SWG.xlsx) | 25 Nov 2026 |
| Market signals | IOC, European Commission, Spanish Ministry of Agriculture | Per event |
| Mill yield, Andalusian provinces | [Junta de Andalucía, aforo 2026/27](https://www.juntadeandalucia.es/sites/default/files/inline-files/2026/09/Estimacion_ACEITE_MESA_2026_27.pdf) | 29 Sep 2026 |
| Olives per tree examples, Greek oil shares | Trials in *Plants* (2026) and *Horticulturae* (2025); [IOC World Catalogue of Olive Varieties](https://worldolivecatalogue.internationaloliveoil.org/en/document/module-2-variability/fruit-yield) | Per example |

Each figure's source and date are in [`src/data/market.js`](src/data/market.js) and [`src/data/grove.js`](src/data/grove.js).

---

## Limitations

- Snapshots fall behind between manual updates.
- The outlook reads direction from a few figures. It is not a price forecast.
- The calculator shows gross value before costs, for ten locations and oil only. Its trial examples are small, Greek mill yields come from a lab mill, and Bari has no sourced mill yield.
- The production chart is hidden on mobile.

---

## Development

Local setup, checks, deployment and publishing a reviewed outlook: [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md).

## Roadmap

- **Scheduled FRED data,** fetched automatically instead of updated by hand.
- **A researched outlook with sources,** still reviewed before it is published.
- **Maintenance and accessibility:** package updates, unused code, the production chart on mobile, colour contrast, and reduced motion for the ticker.

---

Built with React, Vite, Tailwind CSS, shadcn/ui and Recharts, on Cloudflare Workers.
