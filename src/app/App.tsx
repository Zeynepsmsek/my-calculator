import { useState, useEffect } from "react";

type Mode = "basic" | "scientific";
type AngleMode = "DEG" | "RAD";
type HistoryEntry = { expr: string; result: string };

// ── Pure math helpers ────────────────────────────────────────────────
function toRad(x: number, mode: AngleMode) {
  return mode === "DEG" ? (x * Math.PI) / 180 : x;
}
function fromRad(x: number, mode: AngleMode) {
  return mode === "DEG" ? (x * 180) / Math.PI : x;
}
function factorial(n: number): number {
  if (n < 0 || !Number.isInteger(n) || n > 170) return NaN;
  if (n <= 1) return 1;
  return n * factorial(n - 1);
}
function fmtNum(s: string): string {
  const n = parseFloat(s);
  if (isNaN(n)) return s;
  if (!isFinite(n)) return "∞";
  if (Math.abs(n) >= 1e15 || (n !== 0 && Math.abs(n) < 1e-9)) {
    return n.toExponential(6);
  }
  // up to 10 significant digits, strip trailing zeros
  const r = parseFloat(n.toPrecision(10)).toString();
  return r;
}

// Heart SVG path for clip-path (100×100 viewBox)
const HEART_PATH =
  "M50 80 C20 60, 0 45, 0 28 C0 12 12 4 25 4 C34 4 43 9 50 18 C57 9 66 4 75 4 C88 4 100 12 100 28 C100 45 80 60 50 80Z";

// ── HeartButton ──────────────────────────────────────────────────────
interface HBProps {
  label: string;
  display: string;
  onClick: () => void;
  wide?: boolean;
  color?: "pink" | "hot" | "white" | "gold" | "red";
}

const COLOR_MAP = {
  pink: {
    bg: "linear-gradient(160deg,#ffb6d9 0%,#ff85c2 60%,#ff69b4 100%)",
    text: "#6b0040",
    shadow: "rgba(255,105,180,0.5)",
    border: "rgba(255,255,255,0.6)",
  },
  hot: {
    bg: "linear-gradient(160deg,#ff5faa 0%,#ff1493 60%,#c2185b 100%)",
    text: "#ffffff",
    shadow: "rgba(255,20,147,0.6)",
    border: "rgba(255,255,255,0.4)",
  },
  white: {
    bg: "linear-gradient(160deg,#ffffff 0%,#ffe4f0 60%,#ffc8e0 100%)",
    text: "#8b0057",
    shadow: "rgba(255,182,217,0.6)",
    border: "rgba(255,20,147,0.3)",
  },
  gold: {
    bg: "linear-gradient(160deg,#fffde7 0%,#ffd54f 60%,#ffb300 100%)",
    text: "#5d1a00",
    shadow: "rgba(255,200,0,0.5)",
    border: "rgba(255,255,255,0.5)",
  },
  red: {
    bg: "linear-gradient(160deg,#ff6b9d 0%,#e91e63 60%,#ad1457 100%)",
    text: "#ffffff",
    shadow: "rgba(233,30,99,0.6)",
    border: "rgba(255,255,255,0.3)",
  },
};

function HeartButton({ label, onClick, wide, color = "pink" }: HBProps) {
  const [pressed, setPressed] = useState(false);
  const c = COLOR_MAP[color];

  // Heart shape via SVG clip-path defined inline
  const clipId = `heart-${label.replace(/[^a-zA-Z0-9]/g, "x")}`;

  return (
    <div
      className={wide ? "col-span-2" : ""}
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "4px",
      }}
    >
      <svg width="0" height="0" style={{ position: "absolute" }}>
        <defs>
          <clipPath id={clipId} clipPathUnits="objectBoundingBox">
            <path d="M0.5 0.8 C0.2 0.6, 0 0.45, 0 0.28 C0 0.12 0.12 0.04 0.25 0.04 C0.34 0.04 0.43 0.09 0.5 0.18 C0.57 0.09 0.66 0.04 0.75 0.04 C0.88 0.04 1 0.12 1 0.28 C1 0.45 0.8 0.6 0.5 0.8Z" />
          </clipPath>
        </defs>
      </svg>
      <button
        onPointerDown={() => setPressed(true)}
        onPointerUp={() => { setPressed(false); onClick(); }}
        onPointerLeave={() => setPressed(false)}
        style={{
          width: wide ? "100%" : "62px",
          height: "62px",
          background: c.bg,
          clipPath: `url(#${clipId})`,
          border: "none",
          cursor: "pointer",
          color: c.text,
          fontFamily: "'Nunito', sans-serif",
          fontWeight: 800,
          fontSize: label.length > 3 ? "11px" : label.length > 2 ? "13px" : "16px",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          paddingBottom: "14px",
          transform: pressed ? "scale(0.9)" : "scale(1)",
          transition: "transform 0.1s, filter 0.1s",
          filter: pressed
            ? "brightness(0.8)"
            : `drop-shadow(0 4px 8px ${c.shadow})`,
          boxSizing: "border-box",
        }}
      >
        {label}
      </button>
    </div>
  );
}

// ── Main App ─────────────────────────────────────────────────────────
export default function App() {
  const [mode, setMode] = useState<Mode>("basic");
  const [angleMode, setAngleMode] = useState<AngleMode>("DEG");
  const [display, setDisplay] = useState("0");
  const [firstOp, setFirstOp] = useState<number | null>(null);
  const [operator, setOperator] = useState<string | null>(null);
  const [waitingForSecond, setWaitingForSecond] = useState(false);
  const [justEvaled, setJustEvaled] = useState(false);
  const [exprLine, setExprLine] = useState("");
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [showHistory, setShowHistory] = useState(false);
  const [memory, setMemory] = useState(0);

  // ── Input helpers ──────────────────────────────────────────────────
  function inputDigit(d: string) {
    if (waitingForSecond || justEvaled) {
      setDisplay(d === "." ? "0." : d);
      setWaitingForSecond(false);
      setJustEvaled(false);
    } else {
      if (d === "." && display.includes(".")) return;
      setDisplay(prev => prev === "0" && d !== "." ? d : prev + d);
    }
  }

  function applyOperator(op: string) {
    const current = parseFloat(display);
    if (operator !== null && !waitingForSecond && !justEvaled) {
      const result = compute(firstOp!, operator, current);
      const rs = fmtNum(String(result));
      setDisplay(rs);
      setFirstOp(result);
      setExprLine(rs + " " + opSym(op) + " ");
    } else {
      setFirstOp(current);
      setExprLine(fmtNum(display) + " " + opSym(op) + " ");
    }
    setOperator(op);
    setWaitingForSecond(true);
    setJustEvaled(false);
  }

  function opSym(op: string) {
    return op === "*" ? "×" : op === "/" ? "÷" : op === "-" ? "−" : op;
  }

  function compute(a: number, op: string, b: number): number {
    switch (op) {
      case "+": return a + b;
      case "-": return a - b;
      case "*": return a * b;
      case "/": return b === 0 ? NaN : a / b;
      case "^": return Math.pow(a, b);
      default: return b;
    }
  }

  function pressEquals() {
    const current = parseFloat(display);
    if (operator !== null && firstOp !== null) {
      const result = compute(firstOp, operator, current);
      const rs = fmtNum(String(result));
      const expr = exprLine + fmtNum(display);
      setHistory(h => [{ expr, result: rs }, ...h].slice(0, 30));
      setDisplay(rs);
      setExprLine(expr + " =");
      setFirstOp(null);
      setOperator(null);
      setWaitingForSecond(false);
      setJustEvaled(true);
    }
  }

  function clearAll() {
    setDisplay("0");
    setFirstOp(null);
    setOperator(null);
    setWaitingForSecond(false);
    setJustEvaled(false);
    setExprLine("");
  }

  function toggleSign() {
    setDisplay(prev => {
      const n = parseFloat(prev);
      return fmtNum(String(-n));
    });
  }

  function pressPercent() {
    const n = parseFloat(display);
    if (operator && firstOp !== null) {
      const p = firstOp * (n / 100);
      setDisplay(fmtNum(String(p)));
    } else {
      setDisplay(fmtNum(String(n / 100)));
    }
  }

  // ── Scientific operations ──────────────────────────────────────────
  function applySci(label: string) {
    const n = parseFloat(display);
    let result: number;
    let exprStr = "";
    switch (label) {
      case "sin": result = Math.sin(toRad(n, angleMode)); exprStr = `sin(${n})`; break;
      case "cos": result = Math.cos(toRad(n, angleMode)); exprStr = `cos(${n})`; break;
      case "tan": result = Math.tan(toRad(n, angleMode)); exprStr = `tan(${n})`; break;
      case "asin": result = fromRad(Math.asin(n), angleMode); exprStr = `asin(${n})`; break;
      case "acos": result = fromRad(Math.acos(n), angleMode); exprStr = `acos(${n})`; break;
      case "atan": result = fromRad(Math.atan(n), angleMode); exprStr = `atan(${n})`; break;
      case "log": result = Math.log10(n); exprStr = `log(${n})`; break;
      case "ln": result = Math.log(n); exprStr = `ln(${n})`; break;
      case "√": result = Math.sqrt(n); exprStr = `√(${n})`; break;
      case "x²": result = n * n; exprStr = `${n}²`; break;
      case "x³": result = n * n * n; exprStr = `${n}³`; break;
      case "1/x": result = 1 / n; exprStr = `1/${n}`; break;
      case "n!": result = factorial(n); exprStr = `${n}!`; break;
      case "π": setDisplay(fmtNum(String(Math.PI))); setJustEvaled(true); setExprLine("π"); return;
      case "e": setDisplay(fmtNum(String(Math.E))); setJustEvaled(true); setExprLine("e"); return;
      case "10ˣ": result = Math.pow(10, n); exprStr = `10^${n}`; break;
      case "eˣ": result = Math.exp(n); exprStr = `e^${n}`; break;
      case "abs": result = Math.abs(n); exprStr = `|${n}|`; break;
      default: return;
    }
    const rs = fmtNum(String(result));
    setHistory(h => [{ expr: exprStr, result: rs }, ...h].slice(0, 30));
    setDisplay(rs);
    setExprLine(exprStr + " =");
    setFirstOp(null);
    setOperator(null);
    setWaitingForSecond(false);
    setJustEvaled(true);
  }

  // ── Keyboard ───────────────────────────────────────────────────────
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      const k = e.key;
      if (k >= "0" && k <= "9") { inputDigit(k); return; }
      if (k === ".") { inputDigit("."); return; }
      if (k === "+") { applyOperator("+"); return; }
      if (k === "-") { applyOperator("-"); return; }
      if (k === "*") { applyOperator("*"); return; }
      if (k === "/") { e.preventDefault(); applyOperator("/"); return; }
      if (k === "Enter" || k === "=") { pressEquals(); return; }
      if (k === "Escape") { clearAll(); return; }
      if (k === "Backspace") {
        setDisplay(prev => prev.length > 1 ? prev.slice(0, -1) : "0");
      }
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  });

  // ── Render ─────────────────────────────────────────────────────────
  const displayLen = display.length;
  const displaySize = displayLen > 14 ? "text-xl" : displayLen > 10 ? "text-2xl" : displayLen > 7 ? "text-3xl" : "text-4xl";

  // Scientific button rows
  const sciRows = [
    [
      { label: "sin", color: "hot" as const },
      { label: "cos", color: "hot" as const },
      { label: "tan", color: "hot" as const },
      { label: "π", color: "gold" as const },
    ],
    [
      { label: "asin", color: "hot" as const },
      { label: "acos", color: "hot" as const },
      { label: "atan", color: "hot" as const },
      { label: "e", color: "gold" as const },
    ],
    [
      { label: "log", color: "pink" as const },
      { label: "ln", color: "pink" as const },
      { label: "√", color: "pink" as const },
      { label: "x²", color: "pink" as const },
    ],
    [
      { label: "x³", color: "pink" as const },
      { label: "10ˣ", color: "pink" as const },
      { label: "eˣ", color: "pink" as const },
      { label: "n!", color: "pink" as const },
    ],
    [
      { label: "1/x", color: "pink" as const },
      { label: "abs", color: "pink" as const },
      { label: "M+", color: "white" as const },
      { label: "MR", color: "white" as const },
    ],
  ];

  return (
    <div
      style={{
        minHeight: "100vh",
        width: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "16px",
        fontFamily: "'Nunito', sans-serif",
        background:
          "radial-gradient(ellipse at 30% 20%, #ff85c2 0%, transparent 50%), " +
          "radial-gradient(ellipse at 70% 80%, #ff1493 0%, transparent 50%), " +
          "radial-gradient(ellipse at 50% 50%, #ffb6d9 0%, #ff69b4 100%)",
        position: "relative",
        overflow: "hidden",
      }}
    >
      {/* Floating sparkles */}
      {["✦", "✧", "✦", "✧", "✦", "✦", "✧"].map((s, i) => (
        <div
          key={i}
          style={{
            position: "fixed",
            top: `${10 + i * 13}%`,
            left: `${5 + i * 14}%`,
            color: i % 2 === 0 ? "#fff" : "#ff85c2",
            fontSize: i % 3 === 0 ? "24px" : "16px",
            opacity: 0.4,
            pointerEvents: "none",
            userSelect: "none",
            animation: `float${i % 3} ${3 + i * 0.5}s ease-in-out infinite alternate`,
          }}
        >
          {s}
        </div>
      ))}

      <style>{`
        @keyframes float0 { from { transform: translateY(0px) rotate(0deg); } to { transform: translateY(-12px) rotate(10deg); } }
        @keyframes float1 { from { transform: translateY(0px) rotate(0deg); } to { transform: translateY(-8px) rotate(-8deg); } }
        @keyframes float2 { from { transform: translateY(0px) rotate(0deg); } to { transform: translateY(-16px) rotate(5deg); } }
        @keyframes heartbeat { 0%,100%{transform:scale(1);} 14%{transform:scale(1.1);} 28%{transform:scale(1);} 42%{transform:scale(1.08);} 70%{transform:scale(1);} }
      `}</style>

      <div style={{ display: "flex", gap: "16px", alignItems: "flex-start" }}>
        {/* History panel */}
        {showHistory && (
          <div
            style={{
              width: "220px",
              height: "560px",
              borderRadius: "24px",
              background: "rgba(255,240,248,0.92)",
              backdropFilter: "blur(20px)",
              border: "2px solid rgba(255,20,147,0.3)",
              boxShadow: "0 8px 40px rgba(255,20,147,0.2)",
              display: "flex",
              flexDirection: "column",
              overflow: "hidden",
            }}
          >
            <div style={{ padding: "16px 16px 8px", borderBottom: "1px solid rgba(255,20,147,0.15)", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span style={{ fontSize: "11px", fontWeight: 800, color: "#ff1493", letterSpacing: "2px" }}>GEÇMİŞ 💖</span>
              {history.length > 0 && (
                <button onClick={() => setHistory([])} style={{ fontSize: "10px", color: "#c2185b", background: "none", border: "none", cursor: "pointer", fontWeight: 700 }}>Temizle</button>
              )}
            </div>
            <div style={{ flex: 1, overflowY: "auto", padding: "8px" }}>
              {history.length === 0 ? (
                <div style={{ textAlign: "center", color: "#ffb6d9", fontSize: "12px", marginTop: "40px" }}>Henüz işlem yok 🌸</div>
              ) : (
                history.map((h, i) => (
                  <button
                    key={i}
                    onClick={() => { setDisplay(h.result); setJustEvaled(true); setExprLine(h.expr); }}
                    style={{ width: "100%", textAlign: "left", background: "rgba(255,182,217,0.2)", border: "1px solid rgba(255,20,147,0.15)", borderRadius: "12px", padding: "8px 10px", marginBottom: "6px", cursor: "pointer" }}
                  >
                    <div style={{ fontSize: "10px", color: "#c0607a", fontFamily: "'JetBrains Mono',monospace", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{h.expr}</div>
                    <div style={{ fontSize: "14px", color: "#8b0057", fontFamily: "'JetBrains Mono',monospace", fontWeight: 700 }}>= {h.result}</div>
                  </button>
                ))
              )}
            </div>
          </div>
        )}

        {/* Calculator body */}
        <div
          style={{
            width: mode === "scientific" ? "360px" : "300px",
            borderRadius: "32px",
            background: "rgba(255,240,248,0.88)",
            backdropFilter: "blur(28px)",
            border: "2px solid rgba(255,255,255,0.7)",
            boxShadow: "0 20px 60px rgba(255,20,147,0.3), 0 0 0 1px rgba(255,20,147,0.1), inset 0 1px 0 rgba(255,255,255,0.8)",
            padding: "20px 16px 20px",
            transition: "width 0.3s ease",
          }}
        >
          {/* Top controls */}
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "12px" }}>
            <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
              {/* Mode toggle */}
              <button
                onClick={() => setMode(m => m === "basic" ? "scientific" : "basic")}
                style={{
                  fontSize: "10px", fontWeight: 800, padding: "4px 10px", borderRadius: "20px",
                  background: mode === "scientific" ? "linear-gradient(135deg,#ff85c2,#ff1493)" : "rgba(255,182,217,0.4)",
                  color: mode === "scientific" ? "#fff" : "#c0607a",
                  border: "1px solid rgba(255,20,147,0.3)",
                  cursor: "pointer", letterSpacing: "1px",
                  boxShadow: mode === "scientific" ? "0 2px 8px rgba(255,20,147,0.4)" : "none",
                }}
              >
                SCI ✨
              </button>
              {mode === "scientific" && (
                <button
                  onClick={() => setAngleMode(m => m === "DEG" ? "RAD" : "DEG")}
                  style={{
                    fontSize: "10px", fontWeight: 800, padding: "4px 10px", borderRadius: "20px",
                    background: "linear-gradient(135deg,#ffd54f,#ff9800)",
                    color: "#5d1a00", border: "none", cursor: "pointer", letterSpacing: "1px",
                    boxShadow: "0 2px 8px rgba(255,152,0,0.4)",
                  }}
                >
                  {angleMode}
                </button>
              )}
            </div>
            <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
              <span style={{ fontSize: "20px", animation: "heartbeat 2.5s ease-in-out infinite" }}>💗</span>
              <button
                onClick={() => setShowHistory(h => !h)}
                style={{
                  fontSize: "16px", background: "none", border: "none", cursor: "pointer",
                  filter: showHistory ? "none" : "grayscale(0.5)",
                }}
              >
                📋
              </button>
            </div>
          </div>

          {/* Display */}
          <div
            style={{
              borderRadius: "20px",
              background: "linear-gradient(145deg, rgba(255,182,217,0.5) 0%, rgba(255,240,248,0.8) 100%)",
              border: "1.5px solid rgba(255,20,147,0.2)",
              padding: "14px 18px",
              marginBottom: "16px",
              minHeight: "90px",
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
              boxShadow: "inset 0 2px 8px rgba(255,20,147,0.1)",
            }}
          >
            <div style={{ fontSize: "11px", color: "#c0607a", fontFamily: "'JetBrains Mono',monospace", textAlign: "right", minHeight: "16px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
              {exprLine}
            </div>
            <div
              style={{
                fontSize: displaySize === "text-4xl" ? "36px" : displaySize === "text-3xl" ? "28px" : displaySize === "text-2xl" ? "22px" : "18px",
                fontFamily: "'JetBrains Mono',monospace",
                fontWeight: 700,
                color: "#6b0040",
                textAlign: "right",
                wordBreak: "break-all",
                lineHeight: 1.2,
              }}
            >
              {display}
            </div>
          </div>

          {/* Scientific grid */}
          {mode === "scientific" && (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", marginBottom: "8px" }}>
              {sciRows.flat().map((btn, i) => (
                <HeartButton
                  key={i}
                  label={btn.label}
                  display={display}
                  color={btn.color}
                  onClick={() => {
                    if (btn.label === "M+") { setMemory(memory + parseFloat(display)); return; }
                    if (btn.label === "MR") { setDisplay(fmtNum(String(memory))); setJustEvaled(true); return; }
                    applySci(btn.label);
                  }}
                />
              ))}
            </div>
          )}

          {/* Divider */}
          {mode === "scientific" && (
            <div style={{ height: "1px", background: "rgba(255,20,147,0.15)", margin: "4px 8px 8px" }} />
          )}

          {/* Basic grid */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)" }}>
            {/* Row 1 */}
            <HeartButton label="AC" display={display} color="red" onClick={clearAll} />
            <HeartButton label="±" display={display} color="white" onClick={toggleSign} />
            <HeartButton label="%" display={display} color="white" onClick={pressPercent} />
            <HeartButton label="÷" display={display} color="hot" onClick={() => applyOperator("/")} />
            {/* Row 2 */}
            <HeartButton label="7" display={display} color="pink" onClick={() => inputDigit("7")} />
            <HeartButton label="8" display={display} color="pink" onClick={() => inputDigit("8")} />
            <HeartButton label="9" display={display} color="pink" onClick={() => inputDigit("9")} />
            <HeartButton label="×" display={display} color="hot" onClick={() => applyOperator("*")} />
            {/* Row 3 */}
            <HeartButton label="4" display={display} color="pink" onClick={() => inputDigit("4")} />
            <HeartButton label="5" display={display} color="pink" onClick={() => inputDigit("5")} />
            <HeartButton label="6" display={display} color="pink" onClick={() => inputDigit("6")} />
            <HeartButton label="−" display={display} color="hot" onClick={() => applyOperator("-")} />
            {/* Row 4 */}
            <HeartButton label="1" display={display} color="pink" onClick={() => inputDigit("1")} />
            <HeartButton label="2" display={display} color="pink" onClick={() => inputDigit("2")} />
            <HeartButton label="3" display={display} color="pink" onClick={() => inputDigit("3")} />
            <HeartButton label="+" display={display} color="hot" onClick={() => applyOperator("+")} />
            {/* Row 5: 0 wide, ., = */}
            <div style={{ gridColumn: "span 2", display: "flex", alignItems: "center", justifyContent: "center", padding: "4px" }}>
              <button
                onPointerDown={() => inputDigit("0")}
                style={{
                  width: "100%", height: "62px",
                  background: "linear-gradient(160deg,#ffb6d9 0%,#ff85c2 60%,#ff69b4 100%)",
                  borderRadius: "31px",
                  border: "none",
                  cursor: "pointer",
                  color: "#6b0040",
                  fontFamily: "'Nunito',sans-serif",
                  fontWeight: 800,
                  fontSize: "18px",
                  boxShadow: "0 4px 12px rgba(255,105,180,0.5)",
                  transition: "transform 0.1s",
                }}
              >
                0
              </button>
            </div>
            <HeartButton label="." display={display} color="pink" onClick={() => inputDigit(".")} />
            <HeartButton label="=" display={display} color="gold" onClick={pressEquals} />
          </div>
        </div>
      </div>

      {/* Barbie label */}
      <div style={{
        position: "fixed", bottom: "16px", left: "50%", transform: "translateX(-50%)",
        fontSize: "10px", fontWeight: 800, color: "rgba(255,255,255,0.7)",
        letterSpacing: "4px", fontFamily: "'Nunito',sans-serif",
      }}>
        ✦ MY CALCULATOR ✦
      </div>
    </div>
  );
}
