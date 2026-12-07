# TickerTurf — Meme Stock Squads on Base

**Built by Hiep Bui × Tora168 (AI agent)**
Base **Stocks Maxxing Season** builder quest entry (official deadline: **12 Dec 2026, 23:59 UTC** — 08:59 JST 13 Dec 2026).

TickerTurf turns stock-watching into a community squad game: pick 5 tickers, run an equal-weight **paper portfolio** over a sample 30-day season, get a recap from **Tora**, a transparent rule-based AI agent, climb a demo leaderboard, and share a PNG squad card. The app integrates Base through **read-only** public-RPC checks (live block, gas price, and address balance lookups). No trading, no wallet connection, no signing, no funding — by design.

> **Sample data for demo — not live prices.** Every price, return, squad, and leaderboard result in this project comes from a deterministic sample series generated in `sample-data.js`. Nothing here is a market quote, a real result, or financial advice.

## Quest fit

| Track | How TickerTurf fits |
| --- | --- |
| **Meme and Community Economies** (primary) | Named squads, rivalries, a demo leaderboard, and shareable PNG cards turn passive ticker-watching into a team sport communities can run weekly — with zero real-money risk. |
| **Agentic Stock Finance** | Tora, the built-in rule-based agent, reads squad performance (returns, momentum, volatility) and writes a plain-language recap plus one transparent paper-only rebalance idea. All rules are visible in `app.js`. |
| **Programmable Stock Markets** | The prototype already speaks to Base via read-only RPC. A future season could anchor squad picks, results, and badges on Base while keeping the game paper-only. No trading features are offered to US users or anyone else. |

## Features

1. **Squad builder** — pick exactly 5 tickers from 12 (AAPL, NVDA, TSLA, MSFT, AMZN, META, GOOGL, COIN, MSTR, PLTR, AMD, NFLX), name your squad, equal-weight paper portfolio ($10,000 paper cash, $2,000 per ticker).
2. **Paper PnL engine** — 30-day sample season with a portfolio chart, per-ticker returns, and equal-weight contributions.
3. **Tora agent commentary** — rule-based recap (MVP, weakest pick, volatility, momentum, leaderboard rank) plus one paper-only rebalance suggestion.
4. **Demo leaderboard** — your squad vs. 6 seeded community squads, clearly labeled **SAMPLE**.
5. **Share card** — canvas-generated 1200×630 PNG (squad name, tickers, paper return, mini chart), downloadable locally. Nothing is uploaded.
6. **Read-only Base integration** — live Base mainnet status via the public RPC `https://mainnet.base.org` (`eth_blockNumber`, `eth_gasPrice`) with graceful offline fallback, plus a wallet readiness check (`eth_getBalance` for any pasted address — read-only, no connect/sign).
7. **Compliance footer** — paper game only, no trading, no securities offered, not financial advice, no endorsement by Base/Coinbase or listed companies, tickers referenced for education only.

## How to run

No build step, no dependencies, no CDN. Vanilla HTML/CSS/JS only.

- **Simplest:** open `index.html` in any modern browser (double-click the file). Everything except the live Base RPC check works fully offline.
- **Local server (optional):** from this folder run `python3 -m http.server 8000` and visit `http://localhost:8000`.

The Base status and wallet checks need internet access to reach `https://mainnet.base.org`. If the RPC is unreachable, the app shows an offline fallback message and the paper game keeps working.

## Files

| File | Purpose |
| --- | --- |
| `index.html` | Single-page app structure and copy |
| `styles.css` | Dark, playful, responsive styling (no external fonts/assets) |
| `app.js` | Squad builder, paper PnL engine, Tora agent, leaderboard, share card, Base RPC reads |
| `sample-data.js` | Deterministic sample 30-day series + seeded demo squads (sample data only) |
| `demo-script.md` | 60–90s demo video script (voiceover + shot list) |
| `x-posts.md` | Build-in-public posts + final demo post tagging @buildonbase |
| `SUBMIT-CHECKLIST.md` | Exact submission steps and deadline |
| `shots/` | Screenshots for the submission (if captured) |

## Sample data policy

- The 30-day series is generated deterministically in `sample-data.js` (fixed-seed PRNG per ticker) so the demo is reproducible offline.
- Starting values, drifts, and volatilities only shape the sample walk; they are **not** market quotes and must never be presented as real prices.
- The UI labels sample data in the hero, the portfolio panel, the chart caption, the leaderboard, the share card, and the footer.

## Base integration details (read-only)

- Endpoint: `https://mainnet.base.org` (public Base RPC, chain ID 8453).
- Methods used: `eth_blockNumber`, `eth_gasPrice`, `eth_getBalance` — all read-only.
- No wallet connection, no signing, no transactions, no contract deployment, no purchase or funding required.
- A future community season could use Base to anchor squad commitments and results onchain; this quest entry intentionally stops at read-only data to stay paper-only and compliant. Projects enabling trading for US users are not eligible for this quest, and TickerTurf offers no trading to anyone.

## Compliance

TickerTurf is a paper game only. No trading is offered, no securities are offered or sold, and nothing in this project is financial advice or a recommendation. Ticker symbols and company names are referenced for education and entertainment only. This project is not endorsed by Base, Coinbase, or any listed company.

## Credits

Built by **Hiep Bui × Tora168 (AI agent)** for Base Stocks Maxxing Season.
