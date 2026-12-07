// TickerTurf — Meme Stock Squads on Base
// Paper-only squad game + rule-based agent + read-only Base integration.
// All prices/returns come from SAMPLE_DATA (sample data for demo — not live prices).
// No wallet connection, no signing, no transactions, no trading.
(function () {
  "use strict";

  var DATA = window.SAMPLE_DATA;
  var RPC_URL = "https://mainnet.base.org";
  var SQUAD_SIZE = 5;

  var state = {
    selected: new Set(["NVDA", "AAPL", "COIN", "PLTR", "MSFT"]),
    squadName: "Tora Turbo Squad",
    agentVariant: 0,
    lastResult: null,
    lastRank: null
  };

  // ---------- helpers ----------
  function $(id) { return document.getElementById(id); }

  function tickerMeta(symbol) {
    for (var i = 0; i < DATA.tickers.length; i++) {
      if (DATA.tickers[i].symbol === symbol) return DATA.tickers[i];
    }
    return { symbol: symbol, name: symbol, color: "#ffffff" };
  }

  function tickerReturn(symbol) {
    var s = DATA.seriesBySymbol[symbol];
    return s[s.length - 1] / s[0] - 1;
  }

  function fmtPct(r) {
    var sign = r > 0 ? "+" : "";
    return sign + (r * 100).toFixed(2) + "%";
  }

  function fmtMoney(n) {
    return "$" + n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  function pctClass(r) { return r >= 0 ? "pos" : "neg"; }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  // ---------- paper portfolio engine ----------
  function runSquad(symbols) {
    var startCash = DATA.startingPaperCash;
    var perTicker = startCash / symbols.length;
    var dailyValues = [];
    for (var d = 0; d < DATA.days; d++) {
      var value = 0;
      symbols.forEach(function (sym) {
        var s = DATA.seriesBySymbol[sym];
        value += perTicker * (s[d] / s[0]);
      });
      dailyValues.push(value);
    }
    var holdings = symbols.map(function (sym) {
      var s = DATA.seriesBySymbol[sym];
      var r = tickerReturn(sym);
      return {
        symbol: sym,
        start: s[0],
        end: s[s.length - 1],
        ret: r,
        contribution: r / symbols.length // equal weight contribution to squad return
      };
    });
    var squadReturn = holdings.reduce(function (acc, h) { return acc + h.contribution; }, 0);
    var sorted = holdings.slice().sort(function (a, b) { return b.ret - a.ret; });

    // Daily portfolio returns -> volatility (sample stdev)
    var dailyRets = [];
    for (var i = 1; i < dailyValues.length; i++) {
      dailyRets.push(dailyValues[i] / dailyValues[i - 1] - 1);
    }
    var mean = dailyRets.reduce(function (a, b) { return a + b; }, 0) / dailyRets.length;
    var variance = dailyRets.reduce(function (a, b) { return a + Math.pow(b - mean, 2); }, 0) / dailyRets.length;
    var volatility = Math.sqrt(variance);

    // Momentum: last 7 sample days vs first 7 sample days (portfolio level)
    var firstWeek = dailyValues[6] / dailyValues[0] - 1;
    var lastWeek = dailyValues[dailyValues.length - 1] / dailyValues[dailyValues.length - 8] - 1;

    return {
      symbols: symbols.slice(),
      dailyValues: dailyValues,
      holdings: holdings,
      squadReturn: squadReturn,
      finalValue: dailyValues[dailyValues.length - 1],
      best: sorted[0],
      worst: sorted[sorted.length - 1],
      volatility: volatility,
      firstWeek: firstWeek,
      lastWeek: lastWeek
    };
  }

  function bestUnpicked(selectedSet) {
    var candidates = DATA.tickers
      .map(function (t) { return t.symbol; })
      .filter(function (sym) { return !selectedSet.has(sym); })
      .map(function (sym) { return { symbol: sym, ret: tickerReturn(sym) }; })
      .sort(function (a, b) { return b.ret - a.ret; });
    return candidates[0] || null;
  }

  // ---------- ticker picker ----------
  function renderTickerGrid() {
    var grid = $("tickerGrid");
    grid.innerHTML = "";
    DATA.tickers.forEach(function (t) {
      var r = tickerReturn(t.symbol);
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "ticker-card" + (state.selected.has(t.symbol) ? " selected" : "");
      btn.setAttribute("aria-pressed", state.selected.has(t.symbol) ? "true" : "false");
      btn.innerHTML =
        '<div class="ticker-top"><span class="ticker-symbol">' + t.symbol + '</span>' +
        '<span class="ticker-dot" style="background:' + t.color + '"></span></div>' +
        '<div class="ticker-name">' + escapeHtml(t.name) + "</div>" +
        '<div class="ticker-ret ' + pctClass(r) + '">' + fmtPct(r) + ' <span style="color:var(--muted);font-weight:600">sample 30d</span></div>' +
        '<div class="ticker-check">' + (state.selected.has(t.symbol) ? "In squad" : "") + "</div>";
      btn.addEventListener("click", function () {
        toggleTicker(t.symbol);
      });
      grid.appendChild(btn);
    });
    $("pickCount").textContent = state.selected.size + " / " + SQUAD_SIZE + " picked";
  }

  function toggleTicker(symbol) {
    if (state.selected.has(symbol)) {
      state.selected.delete(symbol);
    } else {
      if (state.selected.size >= SQUAD_SIZE) {
        $("builderHint").textContent = "Your squad is full (5 tickers). Remove one ticker before adding " + symbol + ".";
        return;
      }
      state.selected.add(symbol);
    }
    $("builderHint").textContent = "Tip: tap a ticker card to add or remove it. The season re-runs instantly on sample data.";
    renderTickerGrid();
    if (state.selected.size === SQUAD_SIZE) {
      runSeason();
    } else {
      $("builderHint").textContent = "Pick " + (SQUAD_SIZE - state.selected.size) + " more ticker(s) to run the paper season.";
    }
  }

  // ---------- chart ----------
  function drawChart(result) {
    var canvas = $("seasonChart");
    var ctx = canvas.getContext("2d");
    var W = canvas.width;
    var H = canvas.height;
    ctx.clearRect(0, 0, W, H);

    var values = result.dailyValues;
    var min = Math.min.apply(null, values);
    var max = Math.max.apply(null, values);
    var pad = (max - min) * 0.15 || 100;
    min -= pad;
    max += pad;

    var left = 64, right = 16, top = 18, bottom = 36;
    var plotW = W - left - right;
    var plotH = H - top - bottom;

    function x(i) { return left + (i / (values.length - 1)) * plotW; }
    function y(v) { return top + (1 - (v - min) / (max - min)) * plotH; }

    // Grid + y labels
    ctx.font = "12px sans-serif";
    ctx.textAlign = "right";
    for (var g = 0; g <= 4; g++) {
      var gv = min + ((max - min) * g) / 4;
      var gy = y(gv);
      ctx.strokeStyle = "rgba(170,179,214,0.18)";
      ctx.beginPath();
      ctx.moveTo(left, gy);
      ctx.lineTo(W - right, gy);
      ctx.stroke();
      ctx.fillStyle = "#aab3d6";
      ctx.fillText("$" + Math.round(gv).toLocaleString("en-US"), left - 8, gy + 4);
    }

    // X labels
    ctx.fillStyle = "#aab3d6";
    ctx.textAlign = "left";
    ctx.fillText("Day 1", x(0), H - 12);
    ctx.textAlign = "center";
    ctx.fillText("Day 15", x(14), H - 12);
    ctx.textAlign = "right";
    ctx.fillText("Day 30", x(values.length - 1), H - 12);

    // Starting line ($10,000)
    ctx.strokeStyle = "rgba(255,209,102,0.55)";
    ctx.setLineDash([5, 5]);
    ctx.beginPath();
    ctx.moveTo(left, y(DATA.startingPaperCash));
    ctx.lineTo(W - right, y(DATA.startingPaperCash));
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.textAlign = "left";
    ctx.fillStyle = "#ffd166";
    ctx.fillText("Start $10,000 (paper)", left + 6, y(DATA.startingPaperCash) - 6);

    // Area fill
    var grad = ctx.createLinearGradient(0, top, 0, H - bottom);
    grad.addColorStop(0, "rgba(77,124,255,0.45)");
    grad.addColorStop(1, "rgba(77,124,255,0.02)");
    ctx.beginPath();
    values.forEach(function (v, i) {
      if (i === 0) ctx.moveTo(x(i), y(v));
      else ctx.lineTo(x(i), y(v));
    });
    ctx.lineTo(x(values.length - 1), H - bottom);
    ctx.lineTo(x(0), H - bottom);
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.fill();

    // Line
    ctx.beginPath();
    values.forEach(function (v, i) {
      if (i === 0) ctx.moveTo(x(i), y(v));
      else ctx.lineTo(x(i), y(v));
    });
    ctx.strokeStyle = result.squadReturn >= 0 ? "#3ddc97" : "#ff6b81";
    ctx.lineWidth = 3;
    ctx.lineJoin = "round";
    ctx.stroke();

    // End dot + label
    var lastX = x(values.length - 1);
    var lastY = y(values[values.length - 1]);
    ctx.beginPath();
    ctx.arc(lastX, lastY, 5, 0, Math.PI * 2);
    ctx.fillStyle = "#ffffff";
    ctx.fill();
    ctx.strokeStyle = result.squadReturn >= 0 ? "#3ddc97" : "#ff6b81";
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.textAlign = "right";
    ctx.fillStyle = "#f2f4ff";
    ctx.font = "bold 13px sans-serif";
    ctx.fillText(fmtMoney(values[values.length - 1]), lastX - 2, lastY - 12);
  }

  // ---------- Tora agent (rule-based, paper only) ----------
  function agentRecap(result, rank, totalSquads) {
    var v = state.agentVariant % 3;
    var ret = fmtPct(result.squadReturn);
    var best = result.best;
    var worst = result.worst;
    var volPct = (result.volatility * 100).toFixed(2);
    var volWord = result.volatility > 0.02 ? "wild" : result.volatility > 0.012 ? "bumpy" : "steady";
    var momentumWord = result.lastWeek > result.firstWeek ? "finished stronger than it started" : "cooled off late in the season";
    var rankLine = rank ? " That puts you at #" + rank + " of " + totalSquads + " squads on the demo leaderboard." : "";

    var openers = [
      "Season wrapped, coach. " + state.squadName + " closed the sample 30-day season at " + ret + " (" + fmtMoney(result.finalValue) + " in paper value)." + rankLine,
      "Final whistle on the sample season: " + state.squadName + " posted " + ret + " and turned $10,000 paper cash into " + fmtMoney(result.finalValue) + "." + rankLine,
      "Tora here with your squad debrief. " + state.squadName + " finished at " + ret + " across the sample 30 days." + rankLine
    ];

    var middle =
      " Your MVP was " + best.symbol + " (" + fmtPct(best.ret) + " sample return), while " + worst.symbol +
      " (" + fmtPct(worst.ret) + ") dragged the turf. The ride was " + volWord +
      " (daily volatility about " + volPct + "%), and your squad " + momentumWord +
      " — first week " + fmtPct(result.firstWeek) + ", final week " + fmtPct(result.lastWeek) + ".";

    var closer = result.squadReturn >= 0
      ? " Net-net, this squad protected its turf. Remember: sample data, paper game, bragging rights only."
      : " A tough season on sample data — every squad learns. Paper losses cost nothing but pride, and pride is refillable.";

    return openers[v] + middle + closer;
  }

  function agentSuggestion(result) {
    var worst = result.worst;
    var candidate = bestUnpicked(state.selected);
    if (!candidate) {
      return "Paper idea: hold the current five and re-run the season — your bench is empty in this demo roster.";
    }
    if (worst.ret < 0 && candidate.ret > worst.ret) {
      return "Paper idea: consider benching " + worst.symbol + " (" + fmtPct(worst.ret) + ") and drafting " +
        candidate.symbol + " (" + fmtPct(candidate.ret) + " sample return, the strongest ticker you left out) for your next paper squad. This is a game suggestion on sample data only — not financial advice, and no trade will be placed.";
    }
    if (result.volatility > 0.02) {
      return "Paper idea: your squad rode high volatility (" + (result.volatility * 100).toFixed(2) + "% daily). For a calmer paper season, swap your most volatile pick for a steadier name like " +
        candidate.symbol + " and compare the ride. Paper only — not financial advice.";
    }
    return "Paper idea: " + worst.symbol + " was your softest spot at " + fmtPct(worst.ret) + ". Testing " +
      candidate.symbol + " (" + fmtPct(candidate.ret) + ") in its place is the cleanest one-change experiment for next season. Paper only — not financial advice.";
  }

  // ---------- leaderboard ----------
  function buildLeaderboard(userResult) {
    var rows = DATA.seededSquads.map(function (sq) {
      var r = runSquad(sq.tickers);
      return { name: sq.name, tickers: sq.tickers, ret: r.squadReturn, sample: true, you: false };
    });
    if (userResult) {
      rows.push({ name: state.squadName, tickers: userResult.symbols, ret: userResult.squadReturn, sample: false, you: true });
    }
    rows.sort(function (a, b) { return b.ret - a.ret; });
    var rank = null;
    rows.forEach(function (row, i) { if (row.you) rank = i + 1; });

    var tbody = $("leaderboardTable").querySelector("tbody");
    tbody.innerHTML = "";
    rows.forEach(function (row, i) {
      var tr = document.createElement("tr");
      if (row.you) tr.className = "you-row";
      var chips = row.tickers.map(function (s) { return '<span class="chip">' + s + "</span>"; }).join("");
      var tag = row.you ? ' <span class="tag-you">YOU</span>' : ' <span class="tag-sample">SAMPLE</span>';
      tr.innerHTML =
        "<td>#" + (i + 1) + "</td>" +
        "<td>" + escapeHtml(row.name) + tag + "</td>" +
        "<td>" + chips + "</td>" +
        '<td class="' + pctClass(row.ret) + '">' + fmtPct(row.ret) + "</td>";
      tbody.appendChild(tr);
    });
    return { rank: rank, total: rows.length };
  }

  // ---------- share card ----------
  function drawShareCard(result, rank, total) {
    var canvas = $("shareCanvas");
    var ctx = canvas.getContext("2d");
    var W = canvas.width;
    var H = canvas.height;

    var bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, "#0b1e5b");
    bg.addColorStop(0.55, "#10172e");
    bg.addColorStop(1, "#2a1450");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Decorative circles
    ctx.globalAlpha = 0.16;
    ctx.fillStyle = "#4d7cff";
    ctx.beginPath(); ctx.arc(1060, 80, 190, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#ff9de2";
    ctx.beginPath(); ctx.arc(90, 560, 150, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;

    ctx.fillStyle = "#9db9ff";
    ctx.font = "bold 30px sans-serif";
    ctx.fillText("TICKERTURF", 64, 84);
    ctx.fillStyle = "#aab3d6";
    ctx.font = "24px sans-serif";
    ctx.fillText("Meme Stock Squads on Base · Paper Season", 64, 122);

    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 62px sans-serif";
    var name = state.squadName || "My Squad";
    ctx.fillText(name.length > 26 ? name.slice(0, 26) + "…" : name, 64, 212);

    // Ticker chips
    var chipX = 64;
    result.symbols.forEach(function (sym) {
      var meta = tickerMeta(sym);
      ctx.font = "bold 28px sans-serif";
      var w = ctx.measureText(sym).width + 44;
      ctx.fillStyle = "rgba(255,255,255,0.10)";
      roundRect(ctx, chipX, 242, w, 52, 26);
      ctx.fill();
      ctx.fillStyle = meta.color;
      ctx.beginPath(); ctx.arc(chipX + 22, 268, 7, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.fillText(sym, chipX + 38, 278);
      chipX += w + 14;
    });

    // Big return
    ctx.fillStyle = result.squadReturn >= 0 ? "#3ddc97" : "#ff6b81";
    ctx.font = "bold 110px sans-serif";
    ctx.fillText(fmtPct(result.squadReturn), 64, 420);
    ctx.fillStyle = "#d7dcff";
    ctx.font = "28px sans-serif";
    ctx.fillText("paper return · sample 30-day season", 64, 462);
    ctx.font = "26px sans-serif";
    ctx.fillStyle = "#aab3d6";
    var rankText = rank ? "Demo leaderboard rank #" + rank + " of " + total + "  ·  " : "";
    ctx.fillText(rankText + "MVP: " + result.best.symbol + " " + fmtPct(result.best.ret), 64, 504);

    // Mini chart (right side)
    var values = result.dailyValues;
    var min = Math.min.apply(null, values);
    var max = Math.max.apply(null, values);
    var cx0 = 720, cy0 = 300, cw = 400, ch = 170;
    ctx.strokeStyle = "rgba(170,179,214,0.35)";
    ctx.lineWidth = 2;
    ctx.strokeRect(cx0, cy0, cw, ch);
    ctx.beginPath();
    values.forEach(function (v, i) {
      var px = cx0 + (i / (values.length - 1)) * cw;
      var py = cy0 + (1 - (v - min) / ((max - min) || 1)) * ch;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.strokeStyle = result.squadReturn >= 0 ? "#3ddc97" : "#ff6b81";
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.fillStyle = "#aab3d6";
    ctx.font = "20px sans-serif";
    ctx.fillText("Paper value: " + fmtMoney(result.finalValue), cx0, cy0 + ch + 34);

    ctx.fillStyle = "#aab3d6";
    ctx.font = "22px sans-serif";
    ctx.fillText("Paper game · Sample data — not live prices · Not financial advice", 64, 572);
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 22px sans-serif";
    ctx.fillText("Built by Hiep Bui × Tora168 (AI agent) · Read-only Base demo", 64, 602);
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function downloadCard() {
    var canvas = $("shareCanvas");
    var slug = (state.squadName || "tickerturf-squad").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    if (canvas.toBlob) {
      canvas.toBlob(function (blob) {
        var url = URL.createObjectURL(blob);
        triggerDownload(url, slug + "-tickerturf-card.png");
        setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
      }, "image/png");
    } else {
      triggerDownload(canvas.toDataURL("image/png"), slug + "-tickerturf-card.png");
    }
  }

  function triggerDownload(url, filename) {
    var a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  // ---------- season run ----------
  function runSeason() {
    if (state.selected.size !== SQUAD_SIZE) return;
    state.squadName = $("squadName").value.trim() || "Unnamed Squad";
    var symbols = Array.from(state.selected);
    var result = runSquad(symbols);
    state.lastResult = result;

    // Summary
    $("summarySquadName").textContent = state.squadName;
    var retEl = $("summaryReturn");
    retEl.textContent = fmtPct(result.squadReturn);
    retEl.className = "summary-value " + pctClass(result.squadReturn);
    $("summaryValue").textContent = fmtMoney(result.finalValue);

    // Hero stats
    var heroRet = $("heroReturn");
    heroRet.textContent = fmtPct(result.squadReturn);
    heroRet.className = "stat-value " + pctClass(result.squadReturn);
    $("heroBest").textContent = result.best.symbol + " " + fmtPct(result.best.ret);

    // Chart
    drawChart(result);

    // Holdings table
    var tbody = $("holdingsTable").querySelector("tbody");
    tbody.innerHTML = "";
    result.holdings
      .slice()
      .sort(function (a, b) { return b.ret - a.ret; })
      .forEach(function (h) {
        var meta = tickerMeta(h.symbol);
        var tr = document.createElement("tr");
        tr.innerHTML =
          "<td><strong>" + h.symbol + "</strong><div class=\"ticker-sub\">" + escapeHtml(meta.name) + "</div></td>" +
          "<td>" + fmtMoney(h.start) + "</td>" +
          "<td>" + fmtMoney(h.end) + "</td>" +
          '<td class="' + pctClass(h.ret) + '">' + fmtPct(h.ret) + "</td>" +
          '<td class="' + pctClass(h.contribution) + '">' + fmtPct(h.contribution) + "</td>";
        tbody.appendChild(tr);
      });

    // Leaderboard + agent + share card
    var lb = buildLeaderboard(result);
    state.lastRank = lb.rank;
    $("heroRank").textContent = lb.rank ? "#" + lb.rank + " / " + lb.total : "—";
    $("agentRecap").textContent = agentRecap(result, lb.rank, lb.total);
    $("agentSuggestion").textContent = agentSuggestion(result);
    drawShareCard(result, lb.rank, lb.total);
  }

  // ---------- Base read-only RPC ----------
  function rpcCall(method, params) {
    var controller = (typeof AbortController !== "undefined") ? new AbortController() : null;
    var timer = controller ? setTimeout(function () { controller.abort(); }, 7000) : null;
    return fetch(RPC_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: method, params: params || [] }),
      signal: controller ? controller.signal : undefined
    }).then(function (res) {
      if (timer) clearTimeout(timer);
      if (!res.ok) throw new Error("HTTP " + res.status);
      return res.json();
    }).then(function (json) {
      if (json.error) throw new Error(json.error.message || "RPC error");
      return json.result;
    });
  }

  function refreshBaseStatus() {
    var statusEl = $("baseStatus");
    var pill = $("basePill");
    statusEl.textContent = "Checking Base mainnet via public RPC…";
    pill.textContent = "Base: checking…";

    Promise.all([rpcCall("eth_blockNumber", []), rpcCall("eth_gasPrice", [])])
      .then(function (results) {
        var block = parseInt(results[0], 16);
        var gasWei = BigInt(results[1]);
        var gasGwei = Number(gasWei) / 1e9;
        $("baseBlock").textContent = "#" + block.toLocaleString("en-US");
        $("baseGas").textContent = gasGwei.toFixed(4) + " gwei";
        $("baseChain").textContent = "8453 (Base)";
        statusEl.textContent = "Live read-only check succeeded: Base mainnet block #" + block.toLocaleString("en-US") +
          ", gas " + gasGwei.toFixed(4) + " gwei. Source: public RPC " + RPC_URL + " (eth_blockNumber + eth_gasPrice). No wallet was connected.";
        pill.textContent = "Base: live · block #" + block.toLocaleString("en-US");
        $("heroBaseLine").textContent = "Block #" + block.toLocaleString("en-US") + " · " + gasGwei.toFixed(4) + " gwei";
      })
      .catch(function () {
        $("baseBlock").textContent = "Offline";
        $("baseGas").textContent = "Offline";
        statusEl.textContent = "Could not reach the Base public RPC right now (you may be offline, or the RPC is busy). " +
          "TickerTurf still works fully offline on sample data — the paper season, agent recap, leaderboard, and share card need no network. " +
          "Tap “Refresh Base status” to try the live read-only check again.";
        pill.textContent = "Base: offline fallback";
        $("heroBaseLine").textContent = "Base RPC unreachable — offline demo mode";
      });
  }

  function checkWallet() {
    var input = $("walletInput").value.trim();
    var out = $("walletResult");
    if (!/^0x[0-9a-fA-F]{40}$/.test(input)) {
      out.innerHTML = "That does not look like a valid address. Paste a 42-character address starting with <code>0x</code> (for example, any public Base address). This is a read-only lookup — no connection or signature is requested.";
      return;
    }
    out.textContent = "Reading public balance on Base (eth_getBalance)…";
    rpcCall("eth_getBalance", [input, "latest"])
      .then(function (hexWei) {
        var wei = BigInt(hexWei);
        var eth = Number(wei) / 1e18;
        var ethText = eth === 0 ? "0" : eth.toFixed(6).replace(/0+$/, "").replace(/\.$/, "");
        out.innerHTML = "Read-only result for <code>" + escapeHtml(input) + "</code>: <strong>" + ethText + " ETH</strong> on Base mainnet (public balance via eth_getBalance). " +
          (wei === 0n
            ? "A zero balance is fine for TickerTurf — the game is paper-only and needs no funds."
            : "This address holds funds on Base. TickerTurf never asks you to connect, sign, or send anything.");
      })
      .catch(function () {
        out.textContent = "Could not complete the read-only balance lookup (offline or RPC busy). Your address was not connected or stored — this check only reads public chain data. Please check your connection and try again.";
      });
  }

  // ---------- events ----------
  function bindEvents() {
    $("buildBtn").addEventListener("click", function () {
      if (state.selected.size !== SQUAD_SIZE) {
        $("builderHint").textContent = "Pick exactly 5 tickers first — you have " + state.selected.size + " right now.";
        return;
      }
      runSeason();
      document.getElementById("portfolio").scrollIntoView({ behavior: "smooth", block: "start" });
    });

    $("squadName").addEventListener("input", function () {
      state.squadName = this.value.trim() || "Unnamed Squad";
      if (state.lastResult) {
        $("summarySquadName").textContent = state.squadName;
        drawShareCard(state.lastResult, state.lastRank, DATA.seededSquads.length + 1);
      }
    });

    $("randomBtn").addEventListener("click", function () {
      var symbols = DATA.tickers.map(function (t) { return t.symbol; });
      // Fisher-Yates shuffle
      for (var i = symbols.length - 1; i > 0; i--) {
        var j = Math.floor(Math.random() * (i + 1));
        var tmp = symbols[i]; symbols[i] = symbols[j]; symbols[j] = tmp;
      }
      state.selected = new Set(symbols.slice(0, SQUAD_SIZE));
      renderTickerGrid();
      runSeason();
    });

    $("clearBtn").addEventListener("click", function () {
      state.selected = new Set();
      renderTickerGrid();
      $("builderHint").textContent = "Squad cleared. Pick 5 tickers to run a new paper season.";
    });

    $("agentRefreshBtn").addEventListener("click", function () {
      if (!state.lastResult) return;
      state.agentVariant += 1;
      var lb = buildLeaderboard(state.lastResult);
      $("agentRecap").textContent = agentRecap(state.lastResult, lb.rank, lb.total);
      $("agentSuggestion").textContent = agentSuggestion(state.lastResult);
    });

    $("downloadCardBtn").addEventListener("click", downloadCard);
    $("redrawCardBtn").addEventListener("click", function () {
      if (state.lastResult) drawShareCard(state.lastResult, state.lastRank, DATA.seededSquads.length + 1);
    });

    $("baseRefreshBtn").addEventListener("click", refreshBaseStatus);
    $("walletCheckBtn").addEventListener("click", checkWallet);
    $("walletInput").addEventListener("keydown", function (e) {
      if (e.key === "Enter") checkWallet();
    });
  }

  // ---------- init ----------
  function init() {
    if (!DATA) {
      document.body.innerHTML = "<p style=\"padding:24px\">Sample data failed to load. Please make sure sample-data.js sits next to index.html.</p>";
      return;
    }
    state.squadName = $("squadName").value.trim() || "Tora Turbo Squad";
    renderTickerGrid();
    bindEvents();
    runSeason();
    refreshBaseStatus();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
