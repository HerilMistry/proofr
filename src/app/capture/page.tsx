import type { Metadata } from "next";
import Link from "next/link";
import CaptureForm from "./capture-form";

export const metadata: Metadata = {
  title: "Review page capture — Reachout",
  description: "Review a founder page reference before saving it to Reachout."
};

type CapturePageProps = {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
};

function first(value: string | string[] | undefined): string {
  return typeof value === "string" ? value : "";
}

export default async function CapturePage({ searchParams }: CapturePageProps) {
  const params = await searchParams;

  return (
    <main className="capture-layout">
      <Link className="brand" href="/">
        <span className="brand-mark" aria-hidden="true">r</span>
        <span>reachout<span style={{ color: "var(--muted)", fontWeight: 450 }}>.in</span></span>
      </Link>
      <section className="surface panel capture-panel">
        <div className="eyebrow">Browser capture · Review before saving</div>
        <h1 className="capture-title">Save a page reference.</h1>
        <p className="muted">Confirm who and which company this page is about. Reachout stores the source URL as an unverified reference; capturing a page does not verify its claims.</p>
        <CaptureForm
          company={first(params.company)}
          founder={first(params.founder)}
          title={first(params.title)}
          pageTitle={first(params.pageTitle)}
          sourceUrl={first(params.sourceUrl)}
        />
        <p className="field-help">Only a page title and URL are passed by the extension. It does not read page contents or contact anyone.</p>
      </section>
    </main>
  );
}
