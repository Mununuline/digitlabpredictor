"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import LiveEvidencePanel from "@/components/LiveEvidencePanel";
import { getLastDigit, type TickPoint } from "@/lib/digits";

const MARKETS = [
  { symbol: "1HZ10V", label: "Volatility 10 (1s)" },
  { symbol: "1HZ25V", label: "Volatility 25 (1s)" },
  { symbol: "1HZ50V", label: "Volatility 50 (1s)" },
  { symbol: "1HZ75V", label: "Volatility 75 (1s)" },
  { symbol: "1HZ100V", label: "Volatility 100 (1s)" },
  { symbol: "1HZ150V", label: "Volatility 150 (1s)" },
  { symbol: "1HZ250V", label: "Volatility 250 (1s)" },
];
const WS = "wss://api.derivws.com/trading/v1/options/ws/public";
const precision = (quote: number | string, reported?: number) => Number.isInteger(reported) && reported! >= 0 && reported! <= 10 ? reported! : Math.max(0, Math.min(10, String(quote).split(".")[1]?.length ?? 0));

export default function EvidencePage() {
  const [market, setMarket] = useState("1HZ100V");
  const [ticks, setTicks] = useState<TickPoint[]>([]);
  const [connection, setConnection] = useState("CONNECTING");
  const [error, setError] = useState("");
  const [lastUpdated, setLastUpdated] = useState<number | null>(null);

  useEffect(() => {
    let active = true;
    const socket = new WebSocket(WS);
    setConnection("CONNECTING");
    setError("");
    socket.onopen = () => {
      if (!active) return;
      setConnection("LOADING HISTORY");
      socket.send(JSON.stringify({ ticks_history: market, count: 1000, end: "latest", style: "ticks", req_id: 101 }));
      socket.send(JSON.stringify({ ticks: market, subscribe: 1, req_id: 102 }));
    };
    socket.onmessage = (event) => {
      if (!active) return;
      try {
        const message = JSON.parse(event.data);
        if (message.error) {
          setError(message.error.message || "Deriv rejected the market-data request.");
          setConnection("FEED ERROR");
          return;
        }
        if (message.msg_type === "history" && message.history?.prices && message.history?.times) {
          const prices = message.history.prices as Array<number | string>;
          const times = message.history.times as number[];
          const pip = Number.isInteger(message.pip_size) ? message.pip_size : undefined;
          const rows = prices.map((quote, index) => ({ quote: Number(quote), epoch: Number(times[index]), pipSize: precision(quote, pip) })).filter((row) => Number.isFinite(row.quote) && Number.isFinite(row.epoch));
          setTicks((current) => {
            const merged = new Map<string, TickPoint>();
            rows.forEach((row) => merged.set(row.epoch + ":" + row.quote, row));
            current.forEach((row) => merged.set(row.epoch + ":" + row.quote, row));
            return [...merged.values()].sort((a, b) => a.epoch - b.epoch).slice(-1000);
          });
          setConnection("HISTORY LOADED · WAITING FOR LIVE");
        }
        if (message.msg_type === "tick" && message.tick) {
          const raw = message.tick;
          const row = { quote: Number(raw.quote), epoch: Number(raw.epoch), pipSize: precision(raw.quote, raw.pip_size) };
          if (!Number.isFinite(row.quote) || !Number.isFinite(row.epoch)) return;
          setTicks((current) => [...current.filter((old) => old.epoch !== row.epoch || old.quote !== row.quote), row].sort((a, b) => a.epoch - b.epoch).slice(-1000));
          setLastUpdated(Date.now());
          setConnection("LIVE");
        }
      } catch {
        setError("Could not parse a Deriv market-data response.");
      }
    };
    socket.onerror = () => { if (active) { setConnection("CONNECTION ERROR"); setError("The browser could not maintain the Deriv WebSocket. Check network access and retry."); } };
    socket.onclose = () => { if (active) setConnection("DISCONNECTED"); };
    return () => { active = false; socket.close(1000, "Market changed or page closed"); };
  }, [market]);

  const latest = ticks[ticks.length - 1];
  const latestDigit = latest ? getLastDigit(latest.quote, latest.pipSize ?? 2) : null;
  const age = lastUpdated === null ? "—" : Math.floor((Date.now() - lastUpdated) / 1000) + "s ago";

  return (
    <main className="shell evidence-page">
      <header className="topbar">
        <Link className="brand" href="/"><span className="brand-mark">D</span><span>DIGITLAB <b>PREDICTOR</b><small>LIVE STATISTICAL EVIDENCE</small></span></Link>
        <span className="status"><i /> {connection}</span>
      </header>
      <section className="evidence-hero">
        <p className="eyebrow">DESCRIPTIVE FIRST · NO ASSUMED EDGE</p>
        <h1>Observe the data.<br/><em>Test the evidence.</em></h1>
        <p className="intro">A live, read-only view of Deriv last-digit observations. It describes the rolling sample; it does not forecast or place trades.</p>
      </section>
      <section className="panel evidence-controls">
        <label htmlFor="evidence-market">SELECT SYNTHETIC MARKET</label>
        <select id="evidence-market" value={market} onChange={(event) => { setTicks([]); setLastUpdated(null); setMarket(event.target.value); }}>
          {MARKETS.map((item) => <option key={item.symbol} value={item.symbol}>{item.label}</option>)}
        </select>
        <div><span>LIVE SAMPLE</span><b>{ticks.length.toLocaleString()} / 1,000</b></div>
        <div><span>LATEST DIGIT</span><b>{latestDigit ?? "—"}</b></div>
        <div><span>LAST UPDATE</span><b>{age}</b></div>
      </section>
      {error && <p className="feed-error">{error}</p>}
      <LiveEvidencePanel ticks={ticks} connection={connection} />
      <section className="panel evidence-method">
        <p className="eyebrow">HOW TO READ THIS PAGE</p>
        <h2>Observation is not prediction.</h2>
        <p>Each bubble represents one observed last digit. New ticks enter at the right and the oldest observations leave the 100-tick window on the left. Even/Odd and Over/Under values are historical proportions, not next-tick probabilities. Over 5 means 6–9; Under 5 means 0–4; digit 5 is neither.</p>
        <p>Under an ideal independent uniform-digit model, each exact digit has a 10% chance, Even and Odd each have 50%, Over 5 has 40%, and Under 5 has 50%. Actual contract payouts and break-even rates must be checked separately.</p>
      </section>
      <footer><span>DIGITLAB PREDICTOR · EVIDENCE VIEW</span><span>READ-ONLY MARKET DATA · NO TRADE EXECUTION</span></footer>
    </main>
  );
}
