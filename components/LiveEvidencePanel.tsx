"use client";

import { useMemo } from "react";
import { getLastDigit, type TickPoint } from "@/lib/digits";

type Props = { ticks: TickPoint[]; connection: string };

const pct = (n: number, d: number) => d ? (n / d * 100).toFixed(1) + "%" : "—";

export default function LiveEvidencePanel({ ticks, connection }: Props) {
  const evidence = useMemo(() => {
    const window = ticks.slice(-100);
    const digits = window.map((tick) => getLastDigit(tick.quote, tick.pipSize ?? 2));
    const counts = Array<number>(10).fill(0);
    digits.forEach((digit) => counts[digit]++);
    const n = digits.length;
    const even = digits.filter((digit) => digit % 2 === 0).length;
    const over = digits.filter((digit) => digit > 5).length;
    const under = digits.filter((digit) => digit < 5).length;
    const five = counts[5];
    const repeats = digits.slice(1).filter((digit, index) => digit === digits[index]).length;
    const expected = n / 10;
    const chiSquare = n ? counts.reduce((sum, count) => sum + ((count - expected) ** 2) / expected, 0) : 0;
    const expectedSd = Math.sqrt(n * 0.1 * 0.9);
    const largestDeviation = n ? Math.max(...counts.map((count) => Math.abs(count - expected))) : 0;
    return { digits, counts, n, even, odd: n - even, over, under, five, repeats, chiSquare, expectedSd, largestDeviation };
  }, [ticks]);

  return (
    <section className="panel evidence-panel" aria-labelledby="evidence-title">
      <div className="compact-section-heading">
        <div><span>LIVE DESCRIPTIVE ANALYTICS</span><h2 id="evidence-title">Rolling 100-tick evidence</h2></div>
        <small>{evidence.n}/100 OBSERVED</small>
      </div>
      <div className="evidence-window-head"><span>OLDEST ← OBSERVED SAMPLE → NEWEST</span><span>{connection === "LIVE" ? "● LIVE UPDATES" : "○ WAITING FOR LIVE FEED"}</span></div>
      <div className="evidence-tape" aria-label="Last 100 observed digits, oldest first and newest last">
        {evidence.digits.map((digit, index) => <span className={"evidence-bubble" + (index === evidence.digits.length - 1 ? " newest" : "")} key={index} title={"Observation " + (index + 1) + ": digit " + digit}>{digit}</span>)}
        {!evidence.n && <p className="muted">Connect to Deriv to populate the rolling sample.</p>}
      </div>
      <div className="evidence-grid">
        <div className="evidence-card">
          <span>DIGIT DISTRIBUTION</span>
          <div className="evidence-counts">{evidence.counts.map((count, digit) => <div key={digit}><b>{digit}</b><strong>{count}</strong><small>{pct(count, evidence.n)}</small><i><em style={{width: pct(count, evidence.n)}} /></i></div>)}</div>
          <p className="muted">Uniform reference: 10% per digit, or {evidence.n ? (evidence.n / 10).toFixed(1) : "—"} expected appearances in this sample.</p>
        </div>
        <div className="evidence-card">
          <span>CONTRACT GROUPS · OBSERVED</span>
          <div className="evidence-split"><b>EVEN <strong>{pct(evidence.even, evidence.n)}</strong></b><b>ODD <strong>{pct(evidence.odd, evidence.n)}</strong></b></div>
          <div className="evidence-split"><b>OVER 5 <strong>{pct(evidence.over, evidence.n)}</strong></b><b>UNDER 5 <strong>{pct(evidence.under, evidence.n)}</strong></b></div>
          <p className="muted">Over 5 = 6–9 (40% baseline). Under 5 = 0–4 (50% baseline). Digit 5 is excluded from both (10%).</p>
        </div>
      </div>
      <div className="evidence-metrics">
        <div><span>CHI-SQUARE · 9 DF</span><b>{evidence.n === 100 ? evidence.chiSquare.toFixed(2) : "BUILDING"}</b></div>
        <div><span>EXPECTED COUNT SD</span><b>{evidence.n ? evidence.expectedSd.toFixed(2) : "—"}</b></div>
        <div><span>LARGEST COUNT GAP</span><b>{evidence.n ? evidence.largestDeviation.toFixed(1) : "—"}</b></div>
        <div><span>ADJACENT REPEATS</span><b>{evidence.n > 1 ? pct(evidence.repeats, evidence.n - 1) : "—"}</b></div>
      </div>
      <p className="analysis-footnote">Descriptive statistics only. A deviation, streak or frequent digit does not predict the next tick. The 100-tick window is exploratory; repeated inspection of rolling windows creates multiple-testing risk. Do not treat this panel as a trade signal.</p>
    </section>
  );
}
