"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  createTemplateDraft,
  mapDraftSentences,
  rankFounders,
  SAMPLE_PROFILE,
  type EmailDraft,
  type FounderCard,
  type UserProfile
} from "@/lib/domain";

type Outreach = {
  id: string;
  founderId: string;
  founderName: string;
  startupName: string;
  status: string;
  subject: string;
  body: string;
  notes: string;
  sentAt: string | null;
  followUpAt: string | null;
  createdAt: string;
};

type WorkspaceData = {
  profile: UserProfile;
  founders: FounderCard[];
  outreaches: Outreach[];
  authRequired: boolean;
};

type Step = "background" | "people" | "profile" | "email" | "tracker";
const steps: Array<{ id: Step; title: string; short: string }> = [
  { id: "background", title: "Your background", short: "Background" },
  { id: "people", title: "Find people", short: "People" },
  { id: "profile", title: "Founder profile", short: "Profile" },
  { id: "email", title: "Write an email", short: "Email" },
  { id: "tracker", title: "Outreach tracker", short: "Tracker" }
];
const statuses = ["drafted", "sent (test)", "replied", "follow-up", "closed"];

function splitList(value: string): string[] {
  return value.split(",").map((item) => item.trim()).filter(Boolean);
}

async function responseJson<T>(response: Response): Promise<T> {
  const data = await response.json() as T & { error?: string };
  if (!response.ok) throw new Error(data.error ?? "The request could not be completed.");
  return data;
}

export default function Home() {
  const router = useRouter();
  const [data, setData] = useState<WorkspaceData | null>(null);
  const [profile, setProfile] = useState<UserProfile>({
    name: "", email: "", college: "", city: "", companies: [], skills: [], interests: []
  });
  const [step, setStep] = useState<Step>("background");
  const [selectedId, setSelectedId] = useState("");
  const [draft, setDraft] = useState<EmailDraft | null>(null);
  const [editedBody, setEditedBody] = useState("");
  const [editedSubject, setEditedSubject] = useState("");
  const [savedDraft, setSavedDraft] = useState(false);
  const [toast, setToast] = useState<{ message: string; error: boolean } | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [cvText, setCvText] = useState("");
  const [file, setFile] = useState<File | null>(null);

  const refresh = useCallback(async () => {
    const response = await fetch("/api/data", { cache: "no-store" });
    const result = await responseJson<WorkspaceData>(response);
    setData(result);
    setProfile(result.profile);
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/data", { cache: "no-store" })
      .then((response) => responseJson<WorkspaceData>(response))
      .then((result) => {
        if (!active) return;
        setData(result);
        setProfile(result.profile);
      })
      .catch((error: unknown) => {
        if (active) notify((error as Error).message, true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  useEffect(() => {
    if (!toast) return;
    const timeout = window.setTimeout(() => setToast(null), 4200);
    return () => window.clearTimeout(timeout);
  }, [toast]);

  function notify(message: string, error = false): void {
    setToast({ message, error });
  }

  const ranked = useMemo(() => rankFounders(profile, data?.founders ?? []), [profile, data?.founders]);
  const selected = data?.founders.find((founder) => founder.id === selectedId) ?? null;

  async function saveProfile(): Promise<boolean> {
    try {
      await responseJson(await fetch("/api/profile", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(profile)
      }));
      if (data) setData({ ...data, profile });
      return true;
    } catch (error) {
      notify((error as Error).message, true);
      return false;
    }
  }

  async function navigate(next: Step): Promise<void> {
    if (next !== "background" && !await saveProfile()) return;
    setStep(next);
  }

  function updateProfile<K extends keyof UserProfile>(key: K, value: UserProfile[K]): void {
    setProfile((current) => ({ ...current, [key]: value }));
  }

  function chooseFounder(founder: FounderCard, next: Step): void {
    setSelectedId(founder.id);
    setDraft(null);
    setEditedBody("");
    setSavedDraft(false);
    setStep(next);
  }

  async function extract(): Promise<void> {
    setBusy(true);
    try {
      const form = new FormData();
      form.set("text", cvText);
      if (file) form.set("file", file);
      const response = await fetch("/api/extract", { method: "POST", body: form });
      const result = await responseJson<{
        extracted: Partial<UserProfile>;
        characterCount: number;
        method: "rules" | "ollama";
        notice?: string;
      }>(response);
      setProfile((current) => ({
        ...current,
        ...result.extracted,
        skills: [...new Set([...current.skills, ...(result.extracted.skills ?? [])])]
      }));
      notify(result.notice ?? `Extracted profile clues from ${result.characterCount.toLocaleString()} characters using ${result.method === "ollama" ? "local Ollama + rule-based taxonomy" : "the rule-based taxonomy"}. Review before saving.`);
    } catch (error) {
      notify((error as Error).message, true);
    } finally {
      setBusy(false);
    }
  }

  function loadSample(): void {
    setProfile(SAMPLE_PROFILE);
    notify("Sample profile loaded. Add your own address to enable test-to-self email.");
  }

  async function beginDraft(): Promise<void> {
    if (!selected) return;
    if (!await saveProfile()) return;
    const nextDraft = createTemplateDraft(profile, selected);
    setDraft(nextDraft);
    setEditedSubject(nextDraft.subject);
    setEditedBody(nextDraft.sentences.map((sentence) => sentence.text).join("\n\n"));
    setSavedDraft(false);
    setStep("email");
  }

  async function saveOutreach(): Promise<void> {
    if (!selected || !editedSubject.trim() || !editedBody.trim()) {
      notify("Choose a founder and add a subject and body first.", true);
      return;
    }
    setBusy(true);
    try {
      await responseJson(await fetch("/api/outreach", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ founderId: selected.id, subject: editedSubject, body: editedBody })
      }));
      await refresh();
      setSavedDraft(true);
      notify("Draft saved to your outreach tracker.");
    } catch (error) {
      notify((error as Error).message, true);
    } finally {
      setBusy(false);
    }
  }

  async function sendTest(): Promise<void> {
    if (!profile.email) {
      notify("Add your own email address in Background before using test send.", true);
      setStep("background");
      return;
    }
    if (!selected) return;
    setBusy(true);
    try {
      const result = await responseJson<{ trackingWarning?: string }>(await fetch("/api/test-send", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ founderId: selected.id, to: profile.email, subject: editedSubject, body: editedBody })
      }));
      await refresh();
      setSavedDraft(true);
      notify(result.trackingWarning ?? "Test email sent only to your saved address and added to the tracker.", Boolean(result.trackingWarning));
    } catch (error) {
      notify(`${(error as Error).message} You can still use the safe mailto or .eml fallback.`, true);
    } finally {
      setBusy(false);
    }
  }

  async function polishWithOllama(): Promise<void> {
    if (!draft) return;
    setBusy(true);
    try {
      const result = await responseJson<{ accepted: boolean; body?: string; error?: string }>(
        await fetch("/api/polish", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            body: editedBody,
            allowedFacts: draft.sentences.flatMap((sentence) => [sentence.text, sentence.source])
          })
        })
      );
      if (!result.accepted || !result.body) {
        notify(`${result.error ?? "Local polish was not accepted."} The original template is unchanged.`, true);
        return;
      }
      setEditedBody(result.body);
      setSavedDraft(false);
      notify("Local Ollama polish passed the length and lexical checks. Review every source mapping.");
    } catch (error) {
      notify(`${(error as Error).message} The original template is unchanged.`, true);
    } finally {
      setBusy(false);
    }
  }

  async function updateOutreach(id: string, values: Partial<Pick<Outreach, "status" | "notes">>): Promise<void> {
    try {
      await responseJson(await fetch("/api/outreach", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ id, ...values })
      }));
      await refresh();
      notify("Tracker updated.");
    } catch (error) {
      notify((error as Error).message, true);
    }
  }

  function downloadEml(): void {
    if (!profile.email) {
      notify("Enter your own email address in Background before creating the self-addressed draft.", true);
      return;
    }
    const content = [
      `To: ${profile.email}`,
      `Subject: ${editedSubject.replace(/[\r\n]/g, " ")}`,
      "X-Unsent: 1",
      "Content-Type: text/plain; charset=UTF-8",
      "",
      editedBody
    ].join("\r\n");
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([content], { type: "message/rfc822" }));
    link.download = "reachout-test-to-self.eml";
    link.click();
    URL.revokeObjectURL(link.href);
    notify("Self-addressed .eml draft downloaded; it has not been sent.");
  }

  function mailtoSelf(): void {
    if (!profile.email) {
      notify("Enter your own email address in Background before opening a self-addressed draft.", true);
      return;
    }
    window.location.href = `mailto:${encodeURIComponent(profile.email)}?subject=${encodeURIComponent(editedSubject)}&body=${encodeURIComponent(editedBody)}`;
    notify("Your mail app opened with a draft addressed to your own profile address.");
  }

  const headings: Record<Step, { kicker: string; title: string; detail: string }> = {
    background: { kicker: "Step 01 · Start with you", title: "A better intro starts with your story.", detail: "Add the background that makes an introduction feel genuinely relevant. Everything here stays in your workspace." },
    people: { kicker: "Step 02 · Thoughtful matches", title: "Find a reason to reach out.", detail: "A transparent match score surfaces shared signals; every point comes with a human-readable explanation." },
    profile: { kicker: "Step 03 · Check the context", title: "Know what is known — and what is not.", detail: "Review the founder and company record before writing. Missing source links are deliberately shown, not filled in." },
    email: { kicker: "Step 04 · Write with care", title: "Make the ask personal, not presumptuous.", detail: "The template uses your supplied background and only source-verified company facts. Review every line before saving." },
    tracker: { kicker: "Step 05 · Keep your word", title: "A small, respectful follow-up system.", detail: "Keep notes, update outcomes, and see reminders five days after a test send." }
  };
  const heading = headings[step];

  return (
    <div className="app-shell">
      <header className="topbar">
        <Link className="brand" href="/" aria-label="Reachout home" onClick={(event) => { event.preventDefault(); setStep("background"); }}>
          <span className="brand-mark" aria-hidden="true">r</span>
          <span>reachout<span style={{ color: "var(--muted)", fontWeight: 450 }}>.in</span></span>
        </Link>
        <div className="top-actions">
          <span className="privacy-pill"><span className="privacy-dot" /> Local-first workspace</span>
          {data?.authRequired && <button className="button button-secondary button-small" onClick={() => void fetch("/api/logout", { method: "POST" }).then(() => router.push("/login"))}>Sign out</button>}
          <button className="icon-button" aria-label={`Switch to ${theme === "light" ? "dark" : "light"} theme`} title="Toggle color theme" onClick={() => setTheme(theme === "light" ? "dark" : "light")}>
            {theme === "light" ? "◐" : "☼"}
          </button>
        </div>
      </header>

      <div className="workspace">
        <aside className="sidebar" aria-label="Outreach steps">
          <div className="eyebrow">Your workspace</div>
          <div className="sidebar-title">From first hello<br />to follow-through.</div>
          <nav className="steps" aria-label="Five-step workflow">
            {steps.map((item, index) => (
              <button key={item.id} className="step-link" aria-current={step === item.id ? "step" : undefined} onClick={() => void navigate(item.id)}>
                <span className="step-number">{String(index + 1).padStart(2, "0")}</span>
                <span className="step-label">{item.short}</span>
              </button>
            ))}
          </nav>
          <div className="sidebar-note">
            <strong>People first, always.</strong>
            No founder emails are sent by this app. Test delivery is restricted to the address in your own profile.
          </div>
        </aside>

        <main className="main-column">
          <section className="page-heading" aria-live="polite">
            <div className="eyebrow">{heading.kicker}</div>
            <h1>{heading.title}</h1>
            <p>{heading.detail}</p>
          </section>

          {loading ? (
            <div className="loading-grid" aria-label="Loading workspace">
              <div className="skeleton" /><div className="skeleton" />
            </div>
          ) : !data ? (
            <section className="surface panel empty-state">
              <div className="empty-icon" aria-hidden="true">!</div>
              <h2>Could not load your workspace</h2>
              <p>Check that the local database is available, then try again.</p>
              <button className="button" onClick={() => { setLoading(true); refresh().catch((error: unknown) => notify((error as Error).message, true)).finally(() => setLoading(false)); }}>Try again</button>
            </section>
          ) : (
            <>
              {step === "background" && (
                <>
                  <section className="surface panel">
                    <div className="panel-title">
                      <div><h2>Bring your background</h2><p>Paste CV text or upload a PDF, DOCX, or TXT. Extraction is a starting point, not a source of truth.</p></div>
                      <span className="tag tag-green">Private by default</span>
                    </div>
                    <div className="field">
                      <label htmlFor="cvText">CV text</label>
                      <textarea id="cvText" placeholder="Paste your CV, bio, or a few lines about your experience…" value={cvText} onChange={(event) => setCvText(event.target.value)} />
                    </div>
                    <input className="file-input" aria-label="Upload CV as PDF, DOCX, or TXT" type="file" accept=".pdf,.docx,.txt,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain" onChange={(event) => setFile(event.target.files?.[0] ?? null)} />
                    <div className="button-row">
                      <button className="button" disabled={busy || (!cvText.trim() && !file)} onClick={() => void extract()}>{busy ? "Reading…" : "Extract profile clues"}</button>
                      <button className="button button-secondary" onClick={loadSample}>Load sample profile</button>
                    </div>
                    <p className="field-help">Files are parsed on this server and are not saved. Max file size: 5 MB.</p>
                  </section>

                  <section className="surface panel">
                    <div className="panel-title"><div><h2>Your editable profile</h2><p>These are self-reported details; correct anything extraction got wrong.</p></div></div>
                    <div className="field-grid">
                      <Field label="Your name" value={profile.name} onChange={(value) => updateProfile("name", value)} />
                      <Field label="Your email (test-to-self only)" type="email" value={profile.email} onChange={(value) => updateProfile("email", value)} />
                      <Field label="College / alumni network" value={profile.college} onChange={(value) => updateProfile("college", value)} />
                      <Field label="Your city" value={profile.city} onChange={(value) => updateProfile("city", value)} />
                    </div>
                    <Field label="Companies, labs, or projects (comma separated)" value={profile.companies.join(", ")} onChange={(value) => updateProfile("companies", splitList(value))} />
                    <Field label="Skills (comma separated)" value={profile.skills.join(", ")} onChange={(value) => updateProfile("skills", splitList(value))} />
                    <Field label="Interests or sectors (comma separated)" value={profile.interests.join(", ")} onChange={(value) => updateProfile("interests", splitList(value))} />
                    <div className="button-row">
                      <button className="button" onClick={() => void navigate("people")}>Save profile &amp; find people <span aria-hidden="true">→</span></button>
                      <button className="button button-quiet" onClick={() => void saveProfile()}>Save for later</button>
                    </div>
                  </section>
                  <div className="status-banner"><strong>Honest by design.</strong> The included founder sample is from the original prototype and is marked unverified until individually sourced.</div>
                </>
              )}

              {step === "people" && (
                <>
                  <div className="status-banner" style={{ marginBottom: 14 }}><strong>How ranking works:</strong> same college +35, IIT alumni network +15, same city +15, interest overlap +20 (up to 2), skill overlap +10 (up to 3). Scores cap at 100. No embedding model is enabled.</div>
                  {ranked.length === 0 ? <Empty title="No founder records yet" detail="Seed the local database to add the eight sample companies." /> : (
                    <div className="rank-list">
                      {ranked.map((founder) => (
                        <article className="rank-card" key={founder.id}>
                          <div className="rank-top">
                            <div>
                              <h3>{founder.name}</h3>
                              <div className="muted small">{founder.title ?? "Founder"} · {founder.startup.name} · {founder.startup.city ?? "Location unknown"}</div>
                            </div>
                            <div className="rank-score" aria-label={`Match score ${founder.score} out of 100`}>{founder.score}<small> / 100</small></div>
                          </div>
                          {founder.reasons.length ? <ul className="reason-list">{founder.reasons.map((reason, index) => <li key={`${reason.kind}-${index}`}>{reason.text}</li>)}</ul> : <p className="muted small">No shared signals yet. Add more background details to get a useful match.</p>}
                          <div className="card-actions">
                            <button className="button button-secondary button-small" onClick={() => chooseFounder(founder, "profile")}>Review profile</button>
                            <button className="button button-small" onClick={() => chooseFounder(founder, "profile")}>Explore this match <span aria-hidden="true">→</span></button>
                          </div>
                        </article>
                      ))}
                    </div>
                  )}
                  <div className="button-row"><button className="button button-secondary" onClick={() => void navigate("background")}>← Edit background</button></div>
                </>
              )}

              {step === "profile" && (
                selected ? (
                  <>
                    <section className="surface panel">
                      <div className="panel-title">
                        <div>
                          <h2>{selected.name}</h2>
                          <p>{selected.title ?? "Founder"} · {selected.startup.name}</p>
                        </div>
                        <span className={selected.verified && selected.startup.verified ? "tag tag-green" : "tag tag-warning"}>{selected.verified && selected.startup.verified ? "Sourced record" : "Unverified sample"}</span>
                      </div>
                      <div className="profile-facts">
                        <div className="fact-box"><span>Education</span><strong>{selected.education ?? "Not in the sample"}</strong></div>
                        <div className="fact-box"><span>Company focus</span><strong>{selected.startup.sector ?? "Not listed"}</strong></div>
                        <div className="fact-box"><span>Company location</span><strong>{selected.startup.city ?? "Not listed"}</strong></div>
                        <div className="fact-box"><span>Public bio</span><strong>{selected.bio ?? "No sourced bio available"}</strong></div>
                      </div>
                      <div className="source-list">
                        {[...selected.facts, ...selected.startup.facts].map((fact) => (
                          <div className="source-row" key={fact.id}>
                            <span><strong>{fact.predicate}:</strong> {fact.value}</span>
                            {fact.sourceUrl ? <a href={fact.sourceUrl} target="_blank" rel="noreferrer">Source ↗</a> : <span className="source-state">No source URL · unverified</span>}
                          </div>
                        ))}
                      </div>
                    </section>
                    <section className="surface panel">
                      <div className="panel-title"><div><h2>Email candidates</h2><p>Generated patterns are possibilities, not deliverable or verified addresses.</p></div></div>
                      {selected.candidates.length ? selected.candidates.map((candidate) => (
                        <div className="source-row" key={candidate.id}>
                          <span>{candidate.address} <span className="muted">({candidate.pattern})</span></span>
                          <span className="source-state">{candidate.status} · not checked</span>
                        </div>
                      )) : <p className="muted small">No candidates generated because this sample has no company domain.</p>}
                      <div className="status-banner" style={{ marginTop: 16 }}>No LinkedIn scraping or SMTP probing. We do not send to founder candidates.</div>
                    </section>
                    <div className="button-row">
                      <button className="button" onClick={() => void beginDraft()}>Write a respectful intro <span aria-hidden="true">→</span></button>
                      <button className="button button-secondary" onClick={() => setStep("people")}>← Back to matches</button>
                    </div>
                  </>
                ) : <Empty title="Choose a founder first" detail="Go to People and open a match to review its profile and sources." action={() => setStep("people")} actionText="Browse people" />
              )}

              {step === "email" && (
                selected && draft ? (
                  <>
                    <section className="surface panel">
                      <div className="panel-title">
                        <div><h2>Draft for {selected.name}</h2><p>To: <strong>{profile.email || "Add your own address in Background"}</strong></p></div>
                        <span className="tag tag-green">Template generated</span>
                      </div>
                      {!selected.facts.some((fact) => fact.verified && fact.sourceUrl) && !selected.startup.facts.some((fact) => fact.verified && fact.sourceUrl) && (
                        <div className="status-banner"><strong>No sourced shared fact is available.</strong> This draft avoids unverified claims about the founder or company and uses only your self-reported profile.</div>
                      )}
                      <Field label="Subject" value={editedSubject} onChange={setEditedSubject} />
                      <div className="field">
                        <label htmlFor="emailBody">Email body</label>
                        <textarea id="emailBody" className="email-body" value={editedBody} onChange={(event) => { setEditedBody(event.target.value); setSavedDraft(false); }} />
                        <p className="field-help">{editedBody.trim().split(/\s+/).filter(Boolean).length} words · Keep your ask specific, kind, and easy to decline.</p>
                      </div>
                      <div className="button-row">
                        <button className="button" disabled={busy} onClick={() => void saveOutreach()}>{busy ? "Saving…" : savedDraft ? "Saved to tracker" : "Save draft"}</button>
                        <button className="button button-secondary" disabled={busy || !profile.email} onClick={() => void sendTest()}>Test send to myself</button>
                        <button className="button button-secondary" disabled={busy} onClick={() => void polishWithOllama()}>Polish locally</button>
                        <button className="button button-secondary" onClick={mailtoSelf}>Open mail app</button>
                        <button className="button button-quiet" onClick={downloadEml}>Download .eml</button>
                      </div>
                      <p className="field-help">Test delivery is blocked unless the recipient exactly matches your saved profile address. No founder candidate can be selected as a recipient.</p>
                    </section>
                    <section className="surface panel">
                      <div className="panel-title"><div><h2>Grounding check</h2><p>Each original template sentence is mapped to its input. Edited lines should be checked by you before sending.</p></div></div>
                      <div className="sentence-map">
                        {mapDraftSentences(editedBody, draft).map((sentence, index) => (
                          <div className="sentence-item" data-grounded={sentence.grounded} key={`${index}-${sentence.text}`}>
                            <div className="sentence-text">{sentence.text}</div>
                            <div className="sentence-source">↳ {sentence.source}{sentence.sourceUrl ? <> · <a href={sentence.sourceUrl} target="_blank" rel="noreferrer">source ↗</a></> : null}</div>
                          </div>
                        ))}
                      </div>
                    </section>
                  </>
                ) : <Empty title="Start from a match" detail="Choose a founder first so the draft can show where its facts came from." action={() => setStep("people")} actionText="Find people" />
              )}

              {step === "tracker" && (
                <section className="surface panel">
                  <div className="panel-title"><div><h2>Your outreach</h2><p>Test sends are labeled explicitly. Follow-up reminders are five days after the test-send date.</p></div><span className="tag">{data.outreaches.length} {data.outreaches.length === 1 ? "item" : "items"}</span></div>
                  {data.outreaches.length ? (
                    <div className="tracker-wrap">
                      <table className="tracker-table">
                        <thead><tr><th>Founder</th><th>Company</th><th>Added</th><th>Status</th><th>Follow-up</th><th>Notes</th></tr></thead>
                        <tbody>{data.outreaches.map((item) => {
                          const due = item.followUpAt ? new Date(item.followUpAt) : null;
                          const isDue = due && due.getTime() <= Date.now() && item.status !== "closed" && item.status !== "replied";
                          return (
                            <tr key={item.id}>
                              <td><strong>{item.founderName}</strong></td>
                              <td>{item.startupName}</td>
                              <td>{new Date(item.createdAt).toLocaleDateString()}</td>
                              <td>
                                <label className="sr-only" htmlFor={`status-${item.id}`}>Status for {item.founderName}</label>
                                <select id={`status-${item.id}`} value={item.status} onChange={(event) => void updateOutreach(item.id, { status: event.target.value })}>
                                  {statuses.filter((status) => status !== "sent (test)" || status === item.status).map((status) => <option key={status} value={status} disabled={status === "sent (test)"}>{status}</option>)}
                                </select>
                              </td>
                              <td className={isDue ? "source-state" : "muted"}>{due ? `${isDue ? "Due · " : ""}${due.toLocaleDateString()}` : "—"}</td>
                              <td><label className="sr-only" htmlFor={`note-${item.id}`}>Notes for {item.founderName}</label><input id={`note-${item.id}`} key={`${item.id}-${item.notes}`} defaultValue={item.notes} placeholder="Add a note" onBlur={(event) => { if (event.target.value !== item.notes) void updateOutreach(item.id, { notes: event.target.value }); }} /></td>
                            </tr>
                          );
                        })}</tbody>
                      </table>
                    </div>
                  ) : <Empty title="A thoughtful start" detail="Save a draft to track it here. A reminder will appear five days after a test send." action={() => setStep("people")} actionText="Find your first match" />}
                </section>
              )}
              <p className="footnote">Built for deliberate outreach. All seed founders and company details are explicitly unverified until a source URL is attached.</p>
            </>
          )}
        </main>
      </div>
      {toast && <div className="toast" data-error={toast.error} role={toast.error ? "alert" : "status"}>{toast.message}</div>}
    </div>
  );
}

function Field({ label, value, onChange, type = "text" }: { label: string; value: string; onChange: (value: string) => void; type?: string }) {
  const id = `field-${label.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <input id={id} type={type} value={value} onChange={(event) => onChange(event.target.value)} />
    </div>
  );
}

function Empty({ title, detail, action, actionText }: { title: string; detail: string; action?: () => void; actionText?: string }) {
  return (
    <section className="surface panel empty-state">
      <div className="empty-icon" aria-hidden="true">↗</div>
      <h2>{title}</h2>
      <p>{detail}</p>
      {action && <button className="button button-secondary" onClick={action}>{actionText}</button>}
    </section>
  );
}
