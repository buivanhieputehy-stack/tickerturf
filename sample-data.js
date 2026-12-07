// TickerTurf — SAMPLE DATA ONLY
// This file contains a clearly-labeled, deterministic sample 30-day price
// series for demo purposes. These are NOT live prices and NOT real market
// data. They are generated in code with a fixed seed so the demo is
// reproducible offline.
//
// Do not present any number from this file as a real market price.

(function () {
  "use strict";

  // Deterministic PRNG (mulberry32) so the sample series is stable.
  function mulberry32(seed) {
    var a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function hashCode(str) {
    var h = 2166136261;
    for (var i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  // 12 tickers available in the squad builder.
  // basePrice / drift / vol only shape the SAMPLE series. They are
  // illustrative starting points for the demo, not market quotes.
  var TICKERS = [
    { symbol: "AAPL", name: "Apple", color: "#a8b8ff", basePrice: 232, drift: 0.0012, vol: 0.014 },
    { symbol: "NVDA", name: "NVIDIA", color: "#76ff9e", basePrice: 138, drift: 0.0038, vol: 0.028 },
    { symbol: "TSLA", name: "Tesla", color: "#ff7a7a", basePrice: 248, drift: -0.0015, vol: 0.034 },
    { symbol: "MSFT", name: "Microsoft", color: "#6fd3ff", basePrice: 428, drift: 0.0016, vol: 0.012 },
    { symbol: "AMZN", name: "Amazon", color: "#ffb86b", basePrice: 197, drift: 0.0021, vol: 0.017 },
    { symbol: "META", name: "Meta Platforms", color: "#8f9bff", basePrice: 585, drift: 0.0026, vol: 0.021 },
    { symbol: "GOOGL", name: "Alphabet", color: "#ffd166", basePrice: 166, drift: 0.0008, vol: 0.013 },
    { symbol: "COIN", name: "Coinbase", color: "#6f8dff", basePrice: 264, drift: 0.0045, vol: 0.038 },
    { symbol: "MSTR", name: "MicroStrategy", color: "#ff9de2", basePrice: 388, drift: 0.0031, vol: 0.042 },
    { symbol: "PLTR", name: "Palantir", color: "#c4b5fd", basePrice: 66, drift: 0.0041, vol: 0.03 },
    { symbol: "AMD", name: "AMD", color: "#7ee8d8", basePrice: 122, drift: -0.0006, vol: 0.024 },
    { symbol: "NFLX", name: "Netflix", color: "#ff8fa3", basePrice: 762, drift: 0.0019, vol: 0.018 }
  ];

  var DAYS = 30;

  function generateSeries(ticker) {
    var rand = mulberry32(hashCode("tickerturf-" + ticker.symbol));
    var series = [];
    var price = ticker.basePrice;
    for (var d = 0; d < DAYS; d++) {
      if (d === 0) {
        series.push(round2(price));
        continue;
      }
      // Two random draws averaged for a slightly smoother sample walk.
      var shock = (rand() + rand() - 1) * ticker.vol;
      var wave = Math.sin(d / 4.5 + hashCode(ticker.symbol) % 7) * ticker.vol * 0.35;
      price = price * (1 + ticker.drift + shock + wave);
      if (price < 1) price = 1;
      series.push(round2(price));
    }
    return series;
  }

  function round2(n) {
    return Math.round(n * 100) / 100;
  }

  var seriesBySymbol = {};
  TICKERS.forEach(function (t) {
    seriesBySymbol[t.symbol] = generateSeries(t);
  });

  var dayLabels = [];
  for (var i = 1; i <= DAYS; i++) {
    dayLabels.push("Day " + i);
  }

  // Seeded community squads for the leaderboard demo.
  // These are SAMPLE / DEMO squads, not real users or real results.
  var SEEDED_SQUADS = [
    { name: "Diamond Hands FC", tickers: ["NVDA", "COIN", "MSTR", "PLTR", "META"], sample: true },
    { name: "Blue Chip Bandits", tickers: ["AAPL", "MSFT", "GOOGL", "AMZN", "NFLX"], sample: true },
    { name: "Volatility Vikings", tickers: ["TSLA", "MSTR", "COIN", "AMD", "PLTR"], sample: true },
    { name: "Steady Eddies", tickers: ["MSFT", "AAPL", "GOOGL", "AMZN", "MSFT".replace("MSFT", "NFLX")], sample: true },
    { name: "AI Dream Team", tickers: ["NVDA", "MSFT", "META", "PLTR", "AMD"], sample: true },
    { name: "Meme Lords United", tickers: ["COIN", "TSLA", "MSTR", "NVDA", "PLTR"], sample: true }
  ];

  // Fix Steady Eddies to 5 unique tickers (kept explicit for clarity).
  SEEDED_SQUADS[3].tickers = ["MSFT", "AAPL", "GOOGL", "AMZN", "NFLX"];

  window.SAMPLE_DATA = {
    label: "Sample data for demo — not live prices",
    days: DAYS,
    dayLabels: dayLabels,
    tickers: TICKERS,
    seriesBySymbol: seriesBySymbol,
    seededSquads: SEEDED_SQUADS,
    startingPaperCash: 10000
  };
})();
