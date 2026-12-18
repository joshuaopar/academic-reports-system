import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

const CSS = `
.lg-page{position:relative;min-height:100vh;display:flex;align-items:center;justify-content:center;padding:1rem;overflow:hidden;background:#f5f5f7}
.lg-orb{position:absolute;border-radius:50%;pointer-events:none;will-change:transform}
.lg-wrap{position:relative;width:100%;max-width:24rem}
.lg-input{width:100%;border-radius:.75rem;background:#f5f5f7;border:1px solid transparent;padding:.8rem 1rem;font-size:1rem;transition:box-shadow .2s,background .2s,border-color .2s}
.lg-input:focus{outline:none;background:#fff;border-color:rgba(0,113,227,.45);box-shadow:0 0 0 4px rgba(0,113,227,.14)}
.lg-eye{position:absolute;right:.4rem;top:50%;transform:translateY(-50%);display:grid;place-items:center;width:2.4rem;height:2.4rem;border-radius:.6rem;color:#6e6e73;transition:background .15s,color .15s}
.lg-eye:hover{background:rgba(0,0,0,.06);color:#1d1d1f}
.lg-eye:focus-visible{outline:2px solid #0071e3}
.lg-medal{position:relative;z-index:1;width:5rem;height:5rem;border-radius:50%;background:#fff;box-shadow:0 8px 24px rgba(0,0,0,.12),0 0 0 1px rgba(0,0,0,.05);display:grid;place-items:center;overflow:hidden}
.lg-words{position:relative;display:block;height:1.5em;margin-top:.1rem}
.lg-words span{position:absolute;left:0;right:0;text-align:center;opacity:0;color:#0071e3;font-weight:600}
@media (prefers-reduced-motion:no-preference){
  @keyframes lg-rise{from{opacity:0;transform:translateY(14px) scale(.98)}}
  @keyframes lg-float{50%{transform:translateY(-7px)}}
  @keyframes lg-ring{0%{transform:scale(.9);opacity:.55}100%{transform:scale(1.7);opacity:0}}
  @keyframes lg-drift{50%{transform:translate(4%,-5%) scale(1.12)}}
  @keyframes lg-shake{20%{transform:translateX(-8px)}40%{transform:translateX(7px)}60%{transform:translateX(-5px)}80%{transform:translateX(3px)}}
  @keyframes lg-spin{to{transform:rotate(360deg)}}
  @keyframes lg-zoom{0%{transform:scale(1);opacity:1}60%{opacity:1}100%{transform:scale(7);opacity:0}}
  .lg-zoom{pointer-events:none}
  .lg-zoom .lg-wrap{will-change:transform,opacity;animation:lg-zoom .48s cubic-bezier(.55,0,.85,.35) forwards} /* lg-wrap-zoom */
  .lg-zoom .lg-orb{animation:none;opacity:0;transition:opacity .35s}
  .lg-zoom .lg-badge,.lg-zoom .lg-ringfx,.lg-zoom .lg-words span{animation:none}
  @keyframes lg-cycle{0%{opacity:0;transform:translateY(8px)}6%,28%{opacity:1;transform:none}34%,100%{opacity:0;transform:translateY(-8px)}}
  .lg-card{animation:lg-rise .45s cubic-bezier(.2,.8,.2,1) both}
  .lg-head{animation:lg-rise .45s .05s cubic-bezier(.2,.8,.2,1) both}
  .lg-badge{animation:lg-float 4.5s ease-in-out infinite}
  .lg-ringfx{position:absolute;inset:0;border-radius:50%;border:2px solid rgba(0,113,227,.5);animation:lg-ring 2.8s ease-out infinite}
  .lg-orb{animation:lg-drift 14s ease-in-out infinite}
  .lg-shake{animation:lg-shake .4s}
  .lg-spin{animation:lg-spin .7s linear infinite}
  .lg-words span{animation:lg-cycle 9s infinite}
  .lg-words span:nth-child(2){animation-delay:3s}
  .lg-words span:nth-child(3){animation-delay:6s}
  .lg-btn{transition:transform .12s,background .15s,box-shadow .2s}
  .lg-btn:hover:not(:disabled){box-shadow:0 8px 20px rgba(0,113,227,.28);transform:translateY(-1px)}
  .lg-btn:active:not(:disabled){transform:scale(.98)}
}
@media (prefers-reduced-motion:reduce){.lg-words span:first-child{opacity:1}}
`;

const Eye = ({ off }) => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" />
    <circle cx="12" cy="12" r="3" />
    {off && <path d="M4 4l16 16" />}
  </svg>
);

export default function Login() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [caps, setCaps] = useState(false);
  const [error, setError] = useState("");
  const [shake, setShake] = useState(0);
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();
  const page = useRef(null);
  const badge = useRef(null);
  const [zoom, setZoom] = useState(false);
  const wrap = useRef(null);
  const [origin, setOrigin] = useState("50% 30%");

  useEffect(() => {
    const el = page.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce), (pointer: coarse)").matches) return;
    let frame = 0;
    const move = (e) => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        el.style.setProperty("--mx", (e.clientX / window.innerWidth - 0.5).toFixed(3));
        el.style.setProperty("--my", (e.clientY / window.innerHeight - 0.5).toFixed(3));
      });
    };
    window.addEventListener("mousemove", move);
    return () => { window.removeEventListener("mousemove", move); cancelAnimationFrame(frame); };
  }, []);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await login(username, password);
      if (/^\/(enter|sheet)\//.test(window.location.pathname)) return;
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || !badge.current) return navigate("/");
      const box = badge.current.getBoundingClientRect();
      const area = wrap.current.getBoundingClientRect();
      setOrigin(`${box.left + box.width / 2 - area.left}px ${box.top + box.height / 2 - area.top}px`);
      setZoom(true);
      setTimeout(() => navigate("/"), 440);
    } catch (err) {
      setError(err.message);
      setShake((n) => n + 1);
    } finally {
      setLoading(false);
    }
  }

  const orb = (style, depth) => (
    <div className="lg-orb" style={{ ...style, background: `radial-gradient(circle, ${style.background} 0%, rgba(255,255,255,0) 68%)`, translate: `calc(var(--mx, 0) * ${depth}px) calc(var(--my, 0) * ${depth}px)` }} />
  );

  return (
    <div className={`lg-page ${zoom ? "lg-zoom" : ""}`} ref={page}>
      <style>{CSS}</style>
      {orb({ width: 420, height: 420, top: "-8%", left: "-6%", background: "rgba(0,113,227,.30)" }, -50)}
      {orb({ width: 360, height: 360, bottom: "-10%", right: "-4%", background: "rgba(201,167,90,.34)", animationDelay: "-5s" }, 40)}
      {orb({ width: 300, height: 300, top: "35%", right: "28%", background: "rgba(74,31,36,.16)", animationDelay: "-9s" }, 70)}

      <div className="lg-wrap" ref={wrap} style={{ transformOrigin: origin }}>
        <div className="text-center mb-7 lg-head">
          <div ref={badge} className="relative w-20 h-20 mx-auto mb-3 lg-badge">
            <span className="lg-ringfx" />
            <div className="lg-medal"><img src="/badge.jpg" alt="School badge" className="w-14 h-14 object-contain" /></div>
          </div>
          <h1 className="text-2xl font-semibold text-ink tracking-tight">Novic Day and Boarding Primary School</h1>
          <p className="text-muted text-sm mt-1">Report Card System</p>
          <p className="text-sm lg-words" aria-hidden="true"><span>Enter marks</span><span>Approve results</span><span>Print report cards</span></p>
        </div>

        <form key={shake} onSubmit={handleSubmit} className={`lg-card bg-surface rounded-3xl shadow-card p-6 space-y-4 ${shake ? "lg-shake" : ""}`}>
          {error && <div role="alert" className="bg-red-50 text-red-600 text-sm rounded-xl px-3 py-2">{error}</div>}

          <div>
            <label htmlFor="lg-user" className="block text-sm font-medium text-ink mb-1.5">Username</label>
            <input id="lg-user" className="lg-input" type="text" value={username} onChange={(e) => setUsername(e.target.value)}
              autoComplete="username" autoCapitalize="none" autoFocus required />
          </div>

          <div>
            <label htmlFor="lg-pass" className="block text-sm font-medium text-ink mb-1.5">Password</label>
            <div className="relative">
              <input id="lg-pass" className="lg-input pr-12" type={show ? "text" : "password"} value={password}
                onChange={(e) => setPassword(e.target.value)} autoComplete="current-password"
                onKeyUp={(e) => setCaps(e.getModifierState?.("CapsLock") || false)} required />
              <button type="button" className="lg-eye" onClick={() => setShow(!show)} aria-pressed={show}
                aria-label={show ? "Hide password" : "Show password"} title={show ? "Hide password" : "Show password"}>
                <Eye off={show} />
              </button>
            </div>
            {caps && <p className="text-xs text-amber-700 mt-1.5">Caps Lock is on.</p>}
          </div>

          <button type="submit" disabled={loading || zoom}
            className="lg-btn w-full bg-school hover:bg-school-dark text-white rounded-xl py-3 text-base font-medium disabled:opacity-60 flex items-center justify-center gap-2">
            {loading && <span className="lg-spin inline-block w-4 h-4 rounded-full border-2 border-white/40 border-t-white" />}
            {loading ? "Signing in..." : "Sign in"}
          </button>
        </form>
      </div>
    </div>
  );
}
