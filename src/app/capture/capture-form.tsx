"use client";

import { useState } from "react";
import Link from "next/link";

type CaptureFormProps = {
  company: string;
  founder: string;
  title: string;
  pageTitle: string;
  sourceUrl: string;
};

export default function CaptureForm(props: CaptureFormProps) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setBusy(true);
    setError("");

    const form = new FormData(event.currentTarget);
    try {
      const response = await fetch("/api/capture", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          companyName: form.get("companyName"),
          founderName: form.get("founderName"),
          founderTitle: form.get("founderTitle"),
          pageTitle: form.get("pageTitle"),
          sourceUrl: form.get("sourceUrl")
        })
      });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error ?? "Could not save this capture.");
      setSaved(true);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not save this capture.");
    } finally {
      setBusy(false);
    }
  }

  if (saved) {
    return (
      <div className="capture-result" role="status">
        <strong>Saved as unverified.</strong>
        <p>The company, founder, and source reference are now in your workspace.</p>
        <Link className="button" href="/">Open your workspace</Link>
      </div>
    );
  }

  return (
    <form onSubmit={(event) => void submit(event)}>
      <div className="field">
        <label htmlFor="companyName">Company name</label>
        <input id="companyName" name="companyName" required maxLength={160} defaultValue={props.company} />
      </div>
      <div className="field-grid">
        <div className="field">
          <label htmlFor="founderName">Founder name</label>
          <input id="founderName" name="founderName" required maxLength={120} defaultValue={props.founder} />
        </div>
        <div className="field">
          <label htmlFor="founderTitle">Role <span className="muted">(optional)</span></label>
          <input id="founderTitle" name="founderTitle" maxLength={120} defaultValue={props.title} />
        </div>
      </div>
      <div className="field">
        <label htmlFor="pageTitle">Page title</label>
        <input id="pageTitle" name="pageTitle" required maxLength={300} defaultValue={props.pageTitle} />
      </div>
      <div className="field">
        <label htmlFor="sourceUrl">Source URL</label>
        <input id="sourceUrl" name="sourceUrl" type="url" required maxLength={2048} defaultValue={props.sourceUrl} />
      </div>
      <div className="status-banner capture-warning">This capture creates an unverified founder and company record. Review the source and facts yourself before relying on them.</div>
      {error && <p role="alert" className="source-state">{error}</p>}
      <div className="button-row">
        <button className="button" type="submit" disabled={busy}>{busy ? "Saving…" : "Confirm and save"}</button>
        <Link className="button button-secondary" href="/">Cancel</Link>
      </div>
    </form>
  );
}
