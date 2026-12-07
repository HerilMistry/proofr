"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

export default function LoginPage() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const needsSetup = typeof window !== "undefined" && new URLSearchParams(window.location.search).get("setup") === "required";

  async function submit(event: React.FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ password })
      });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error ?? "Could not sign in.");
      const next = new URLSearchParams(window.location.search).get("next");
      const returnPath = next?.startsWith("/") && !next.startsWith("//") && !next.includes("\\") && !next.startsWith("/login")
        ? next
        : "/";
      router.push(returnPath);
    } catch (reason) {
      setError((reason as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="workspace" style={{ display: "block", maxWidth: 620, paddingTop: "12vh" }}>
      <Link className="brand" href="/" aria-label="Reachout home"><span className="brand-mark">r</span><span>reachout<span style={{ color: "var(--muted)", fontWeight: 450 }}>.in</span></span></Link>
      <section className="surface panel" style={{ marginTop: 32 }}>
        <div className="eyebrow">Private workspace</div>
        <h1 style={{ font: "500 38px Georgia, serif", margin: "9px 0" }}>Sign in to Reachout</h1>
        {needsSetup ? (
          <div className="status-banner">This deployment is not ready yet. Set a strong <code>APP_PASSWORD</code> environment variable and a private database before inviting anyone.</div>
        ) : (
          <form onSubmit={(event) => void submit(event)}>
            <p className="muted">This single-user workspace is protected by its deployment password.</p>
            <div className="field"><label htmlFor="password">Workspace password</label><input id="password" type="password" autoComplete="current-password" required value={password} onChange={(event) => setPassword(event.target.value)} /></div>
            {error && <p role="alert" className="source-state">{error}</p>}
            <div className="button-row"><button className="button" type="submit" disabled={busy}>{busy ? "Signing in…" : "Continue"}</button></div>
          </form>
        )}
      </section>
    </main>
  );
}
