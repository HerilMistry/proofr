import { describe, expect, it } from "vitest";
import {
  checkGrounding,
  createTemplateDraft,
  generateEmailPatterns,
  rankFounders,
  SAMPLE_PROFILE,
  type FounderCard
} from "./domain";

const founder: FounderCard = {
  id: "f1",
  name: "Test Founder",
  title: "Co-founder",
  education: "IIT Jodhpur",
  bio: null,
  verified: false,
  facts: [],
  candidates: [],
  startup: {
    id: "s1", name: "Sample", city: "Jodhpur", sector: "healthcare", domain: "sample.invalid",
    verified: false, sourceUrl: null,
    facts: [{ id: "tag-1", subject: "Sample", predicate: "tag", value: "machine learning", sourceUrl: null, verified: false }]
  }
};

describe("rankFounders", () => {
  it("explains college, city, and topic overlaps", () => {
    const ranked = rankFounders(SAMPLE_PROFILE, [founder])[0];
    expect(ranked.score).toBe(90);
    expect(ranked.reasons.map((reason) => reason.kind)).toEqual(["college", "city", "interest", "interest"]);
    expect(ranked.reasons.every((reason) => reason.text.length > 0)).toBe(true);
  });

  it("returns an explicit zero score when no match exists", () => {
    const ranked = rankFounders({ ...SAMPLE_PROFILE, college: "", city: "", interests: [], skills: [] }, [founder])[0];
    expect(ranked.score).toBe(0);
    expect(ranked.reasons).toEqual([]);
  });
});

describe("checkGrounding", () => {
  it("accepts words supported by source facts and rejects added claims", () => {
    expect(checkGrounding("I study at IIT Jodhpur.", ["I study at IIT Jodhpur"]).grounded).toBe(true);
    const result = checkGrounding("I built a unicorn company.", ["I study at IIT Jodhpur"]);
    expect(result.grounded).toBe(false);
    expect(result.violations).toContain("unicorn");
  });

  it("keeps unverified founder claims out of template drafts", () => {
    const draft = createTemplateDraft(SAMPLE_PROFILE, founder);
    const body = draft.sentences.map((sentence) => sentence.text).join(" ");
    expect(body).not.toContain(founder.name);
    expect(body).not.toContain(founder.startup.name);
    expect(draft.sentences.every((sentence) => sentence.source.length > 0)).toBe(true);
  });

  it("personalizes only when a source-backed company fact is verified", () => {
    const sourcedFounder = {
      ...founder,
      startup: {
        ...founder.startup,
        facts: [{
          id: "verified-healthcare",
          subject: "Sample",
          predicate: "focus",
          value: "healthcare",
          sourceUrl: "https://sample.example/about",
          verified: true
        }]
      }
    };
    const draft = createTemplateDraft(SAMPLE_PROFILE, sourcedFounder);
    const personalized = draft.sentences.find((sentence) => sentence.sourceUrl);
    expect(personalized?.sourceUrl).toBe("https://sample.example/about");
  });
});

describe("generateEmailPatterns", () => {
  it("generates four distinct conventional candidates from first and last names", () => {
    expect(generateEmailPatterns("Asha Rao", "https://example.com/team")).toEqual([
      { address: "asha.rao@example.com", pattern: "first.last" },
      { address: "asha@example.com", pattern: "first" },
      { address: "arao@example.com", pattern: "flast" },
      { address: "asha.r@example.com", pattern: "first.l" }
    ]);
  });

  it("handles single names and refuses malformed domains", () => {
    expect(generateEmailPatterns("Rao", "company.in")).toEqual([{ address: "rao@company.in", pattern: "first" }]);
    expect(generateEmailPatterns("Asha Rao", "not a domain")).toEqual([]);
  });
});
