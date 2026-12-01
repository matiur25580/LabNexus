import { FormEvent, useEffect, useRef, useState } from "react";
import App from "./App";
import "./auth.css";

const API = import.meta.env.VITE_API_URL ?? "http://localhost:4000/api/v1";
type Organization = { id: string; name: string; slug: string; role: string; membershipId: string };
type Profile = { user: { id: string; name: string; email: string }; memberships: Array<{ id: string; role: string; organization: { id: string; name: string; slug: string } }> };
type ApiError = { error?: { message?: string } };

async function api(path: string, token?: string, init: RequestInit = {}) {
  const headers = new Headers(init.headers);
  if (init.body && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");
  if (token) headers.set("Authorization", `Bearer ${token}`);
  const response = await fetch(`${API}${path}`, { ...init, credentials: "include", headers });
  const body = response.status === 204 ? null : await response.json().catch(() => null);
  if (!response.ok) throw new Error((body as ApiError | null)?.error?.message ?? "The request could not be completed.");
  return body as Record<string, unknown> | null;
}

export default function AuthShell() {
  const started = useRef(false);
  const [token, setToken] = useState("");
  const [profile, setProfile] = useState<Profile | null>(null);
  const [selected, setSelected] = useState<Organization | null>(null);
  const [mode, setMode] = useState<"login" | "register">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [orgName, setOrgName] = useState("");
  const [slug, setSlug] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function loadProfile(accessToken: string) {
    const result = await api("/auth/me", accessToken) as unknown as Profile;
    setProfile(result);
    const memberships = result.memberships.map(item => ({
      id: item.organization.id, name: item.organization.name, slug: item.organization.slug,
      role: item.role, membershipId: item.id
    }));
    setSelected(current => current && memberships.some(item => item.id === current.id)
      ? current : memberships[0] ?? null);
  }

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void (async () => {
      try {
        const result = await api("/auth/refresh", undefined, { method: "POST", body: "{}" });
        const accessToken = String(result?.accessToken ?? "");
        if (accessToken) {
          setToken(accessToken);
          await loadProfile(accessToken);
        }
      } catch {
        // No active refresh cookie: show the sign-in screen.
      } finally { setLoading(false); }
    })();
  }, []);

  useEffect(() => {
    if (!token) return;
    let active = true;
    const renew = async () => {
      try {
        const result = await api("/auth/refresh", undefined, { method: "POST", body: "{}" });
        const nextToken = String(result?.accessToken ?? "");
        if (active && nextToken) setToken(nextToken);
      } catch {
        if (active) { setToken(""); setProfile(null); setSelected(null); }
      }
    };
    const timer = window.setInterval(() => { void renew(); }, 10 * 60 * 1000);
    window.addEventListener("focus", renew);
    return () => {
      active = false;
      window.clearInterval(timer);
      window.removeEventListener("focus", renew);
    };
  }, [token]);

  async function submitAuth(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError("");
    try {
      const path = mode === "register" ? "/auth/register" : "/auth/login";
      const body = mode === "register" ? { name, email, password } : { email, password };
      const result = await api(path, undefined, { method: "POST", body: JSON.stringify(body) });
      const accessToken = String(result?.accessToken ?? "");
      setToken(accessToken); await loadProfile(accessToken); setPassword("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Authentication failed.");
    } finally { setBusy(false); }
  }

  async function createOrganization(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError("");
    try {
      await api("/organizations", token, { method: "POST", body: JSON.stringify({ name: orgName, slug }) });
      await loadProfile(token);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Workspace creation failed.");
    } finally { setBusy(false); }
  }

  async function logout() {
    try { await api("/auth/logout", undefined, { method: "POST", body: "{}" }); } catch { /* clear local state even if the network is unavailable */ }
    setToken(""); setProfile(null); setSelected(null); setPassword(""); setError("");
  }

  if (loading) return <div className="auth-loading">Loading your secure LabNexus session…</div>;
  if (!token || !profile) return <main className="auth-page">
    <section className="auth-card">
      <div className="auth-brand"><span>LN</span><div><b>LabNexus</b><small>LABORATORY OPERATIONS</small></div></div>
      <p className="auth-kicker">SECURE WORKSPACE ACCESS</p>
      <h1>{mode === "login" ? "Welcome back" : "Create your account"}</h1>
      <p className="auth-description">Sign in to your laboratory workspace. Access is granted through your active organization membership.</p>
      <form onSubmit={submitAuth}>
        {mode === "register" && <label>Full name<input value={name} onChange={event => setName(event.target.value)} minLength={2} maxLength={100} required autoComplete="name" /></label>}
        <label>Email address<input type="email" value={email} onChange={event => setEmail(event.target.value)} required autoComplete="email" /></label>
        <label>Password<input type="password" value={password} onChange={event => setPassword(event.target.value)} minLength={mode === "register" ? 12 : 1} maxLength={128} required autoComplete={mode === "register" ? "new-password" : "current-password"} /></label>
        {error && <p className="auth-error" role="alert">{error}</p>}
        <button className="auth-submit" disabled={busy}>{busy ? "Please wait…" : mode === "login" ? "Sign in" : "Create account"}</button>
      </form>
      <p className="auth-switch">{mode === "login" ? "New to LabNexus?" : "Already have an account?"} <button onClick={() => { setMode(mode === "login" ? "register" : "login"); setError(""); }}>{mode === "login" ? "Create an account" : "Sign in"}</button></p>
      <p className="auth-boundary">This is an engineering preview. Use fictional data only; it is not a validated LIMS and must not be used for patient specimens or reportable results.</p>
    </section>
  </main>;

  if (!selected) return <main className="auth-page"><section className="auth-card">
    <div className="auth-brand"><span>LN</span><div><b>LabNexus</b><small>LABORATORY OPERATIONS</small></div></div>
    <p className="auth-kicker">YOUR ORGANIZATION</p><h1>Create a workspace</h1>
    <p className="auth-description">Your account is ready. Create an organization to establish its owner membership and start the workspace.</p>
    <form onSubmit={createOrganization}>
      <label>Organization name<input value={orgName} onChange={event => setOrgName(event.target.value)} minLength={2} maxLength={120} required /></label>
      <label>Workspace URL slug<input value={slug} onChange={event => setSlug(event.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-"))} pattern="[a-z0-9]+(?:-[a-z0-9]+)*" minLength={3} maxLength={80} required /></label>
      {error && <p className="auth-error" role="alert">{error}</p>}
      <button className="auth-submit" disabled={busy}>{busy ? "Creating…" : "Create workspace"}</button>
    </form>
    <button className="auth-link" onClick={logout}>Sign out</button>
  </section></main>;

  const organizations: Organization[] = profile.memberships.map(item => ({
    id: item.organization.id, name: item.organization.name, slug: item.organization.slug,
    role: item.role, membershipId: item.id
  }));
  return <div className="authenticated-shell">
    <div className="session-strip"><span><b>{selected.name}</b><small>{profile.user.name} · {selected.role.replaceAll("_", " ")}</small></span>
      {organizations.length > 1 && <select aria-label="Switch organization" value={selected.id} onChange={event => setSelected(organizations.find(item => item.id === event.target.value) ?? selected)}>
        {organizations.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
      </select>}
      <button onClick={logout}>Sign out</button>
    </div>
    <App organizationId={selected.id} accessToken={token} role={selected.role} userId={profile.user.id} />
  </div>;
}
