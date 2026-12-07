export type UserProfile = {
  name: string;
  email: string;
  college: string;
  city: string;
  companies: string[];
  skills: string[];
  interests: string[];
};

export type FounderFact = {
  id: string;
  subject: string;
  predicate: string;
  value: string;
  sourceUrl: string | null;
  verified: boolean;
};

export type Candidate = {
  id: string;
  address: string;
  pattern: string;
  status: string;
  method: string;
  checkedAt: string | null;
};

export type FounderCard = {
  id: string;
  name: string;
  title: string | null;
  education: string | null;
  bio: string | null;
  verified: boolean;
  facts: FounderFact[];
  candidates: Candidate[];
  startup: {
    id: string;
    name: string;
    city: string | null;
    sector: string | null;
    domain: string | null;
    verified: boolean;
    sourceUrl: string | null;
    facts: FounderFact[];
  };
};

export type MatchReason = {
  kind: "college" | "alumni" | "city" | "interest" | "skill";
  text: string;
  points: number;
};

export type RankedFounder = FounderCard & {
  score: number;
  reasons: MatchReason[];
};

export type DraftSentence = {
  text: string;
  source: string;
  sourceUrl?: string | null;
};

export type EmailDraft = {
  subject: string;
  sentences: DraftSentence[];
};

export const SAMPLE_PROFILE: UserProfile = {
  name: "Heril Mistry",
  email: "",
  college: "IIT Jodhpur",
  city: "Jodhpur",
  companies: ["My Sehat Sakhi", "Mount Sinai research collaboration"],
  skills: ["python", "kubernetes", "kafka", "machine learning", "fastapi", "distributed systems", "backend"],
  interests: ["healthcare", "machine learning", "devops"]
};

export const TAXONOMY = [
  "python", "c++", "java", "javascript", "typescript", "react", "node",
  "nestjs", "postgresql", "kubernetes", "docker", "kafka", "pytorch",
  "machine learning", "deep learning", "llm", "langgraph", "fastapi",
  "distributed systems", "healthcare", "nlp", "apis", "backend", "embedded",
  "devops", "data", "fintech", "healthtech", "ai", "infrastructure",
  "developer tools", "payments", "recommendations", "medical imaging"
];

const STOP_WORDS = new Set(
  "a an and are as at be been building by could for from have hello i in interested is it learning me my of on open our please short student the their this to would your".split(" ")
);

export function normalize(value: string): string {
  return value.trim().toLocaleLowerCase().replace(/\s+/g, " ");
}

function overlaps(left: string, right: string): boolean {
  const a = normalize(left);
  const b = normalize(right);
  return a.length > 2 && b.length > 2 && (a.includes(b) || b.includes(a));
}

export function rankFounders(profile: UserProfile, founders: FounderCard[]): RankedFounder[] {
  const college = normalize(profile.college);
  const city = normalize(profile.city);
  return founders.map((founder) => {
    let score = 0;
    const reasons: MatchReason[] = [];
    const education = normalize(founder.education ?? "");
    if (education && college && education === college) {
      score += 35;
      reasons.push({ kind: "college", text: `You both studied at ${founder.education}.`, points: 35 });
    } else if (education.startsWith("iit") && college.startsWith("iit")) {
      score += 15;
      reasons.push({
        kind: "alumni",
        text: `You share the IIT alumni network (${profile.college} and ${founder.education}).`,
        points: 15
      });
    }

    if (city && normalize(founder.startup.city ?? "") === city) {
      score += 15;
      reasons.push({ kind: "city", text: `You are both based in ${founder.startup.city}.`, points: 15 });
    }

    const topics = [founder.startup.sector ?? "", ...founder.startup.facts
      .filter((fact) => fact.predicate === "tag")
      .map((fact) => fact.value)];
    let interestCount = 0;
    let skillCount = 0;
    for (const topic of topics) {
      const interest = profile.interests.find((value) => overlaps(value, topic));
      if (interest && interestCount < 2) {
        interestCount += 1;
        score += 20;
        reasons.push({
          kind: "interest",
          text: `Your interest in ${interest} aligns with the listed ${topic} focus.`,
          points: 20
        });
        continue;
      }
      const skill = profile.skills.find((value) => overlaps(value, topic));
      if (skill && skillCount < 3) {
        skillCount += 1;
        score += 10;
        reasons.push({
          kind: "skill",
          text: `Your ${skill} skill overlaps the listed ${topic} focus.`,
          points: 10
        });
      }
    }
    return { ...founder, score: Math.min(score, 100), reasons };
  }).sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));
}

export function extractProfileText(text: string): Partial<UserProfile> {
  const lower = text.toLocaleLowerCase();
  const skills = TAXONOMY.filter((term) => new RegExp(`(^|[^a-z0-9])${escapeRegExp(term)}([^a-z0-9]|$)`, "i").test(text));
  const college = text.match(/\b(?:IIT|IIIT|NIT|BITS)\s+[A-Z][A-Za-z]+(?:\s+[A-Z][A-Za-z]+)?/);
  const cities = ["Bengaluru", "Mumbai", "Delhi", "Hyderabad", "Pune", "Chennai", "Jodhpur"];
  const city = cities.find((item) => lower.includes(item.toLocaleLowerCase()));
  const email = text.match(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/)?.[0];
  return { skills, ...(college ? { college: college[0] } : {}), ...(city ? { city } : {}), ...(email ? { email } : {}) };
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function generateEmailPatterns(name: string, domain: string): Array<{ address: string; pattern: string }> {
  const parts = name.toLocaleLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
    .split(/[^a-z0-9]+/).filter(Boolean);
  const cleanDomain = domain.toLocaleLowerCase().replace(/^https?:\/\//, "").replace(/\/.*$/, "");
  if (parts.length === 0 || !/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(cleanDomain)) return [];
  const first = parts[0];
  const last = parts.length > 1 ? parts[parts.length - 1] : "";
  const candidates = last ? [
    { local: `${first}.${last}`, pattern: "first.last" },
    { local: first, pattern: "first" },
    { local: `${first[0]}${last}`, pattern: "flast" },
    { local: `${first}.${last[0]}`, pattern: "first.l" }
  ] : [{ local: first, pattern: "first" }];
  const unique = new Map<string, { address: string; pattern: string }>();
  for (const candidate of candidates) {
    const address = `${candidate.local}@${cleanDomain}`;
    if (!unique.has(address)) unique.set(address, { address, pattern: candidate.pattern });
  }
  return [...unique.values()];
}

export function createTemplateDraft(profile: UserProfile, founder: FounderCard): EmailDraft {
  const sentences: DraftSentence[] = [
    { text: "Hello,", source: "Neutral greeting; no unsourced founder name used." },
    {
      text: `I’m ${profile.name}, ${profile.college ? `a student at ${profile.college}` : "working on my next step"}.`,
      source: `Your profile: ${[profile.name, profile.college].filter(Boolean).join(", ")}.`
    }
  ];

  const sharedVerified = founder.startup.facts.find((fact) =>
    fact.verified && fact.sourceUrl && profile.interests.some((interest) => overlaps(interest, fact.value))
  );
  if (sharedVerified) {
    sentences.push({
      text: `I’m interested in ${sharedVerified.value}, and your public materials describe that focus.`,
      source: `${sharedVerified.predicate}: ${sharedVerified.value}`,
      sourceUrl: sharedVerified.sourceUrl
    });
  } else {
    const interest = profile.interests[0];
    if (interest) {
      sentences.push({
        text: `I’m especially interested in ${interest} and am hoping to learn from people working in the field.`,
        source: `Your profile interest: ${interest}. No sourced founder/company fact is available yet.`
      });
    }
  }
  sentences.push({
    text: "Would you be open to a brief 15-minute conversation, or suggest a better way to learn more?",
    source: "A direct, low-pressure request; not a claim about the recipient."
  });
  sentences.push({
    text: `Thank you,\n${profile.name}`,
    source: `Your profile name: ${profile.name}.`
  });
  return {
    subject: profile.college ? `A question from ${profile.college}` : "A brief question",
    sentences
  };
}

export function checkGrounding(text: string, sourceFacts: string[]): { grounded: boolean; violations: string[] } {
  const allowed = new Set(
    sourceFacts.flatMap((fact) => fact.toLocaleLowerCase().match(/[a-z0-9]+/g) ?? [])
  );
  const violations = new Set<string>();
  const words = text.toLocaleLowerCase().match(/[a-z0-9]+/g) ?? [];
  for (const word of words) {
    if (STOP_WORDS.has(word) || allowed.has(word)) continue;
    violations.add(word);
  }
  return { grounded: violations.size === 0, violations: [...violations] };
}

export function mapDraftSentences(body: string, draft: EmailDraft): Array<DraftSentence & { grounded: boolean }> {
  const sourceFacts = draft.sentences.map((sentence) => sentence.source);
  return body.split(/\n{2,}/).filter((sentence) => sentence.trim()).map((sentence, index) => {
    const mapped = draft.sentences[index];
    return {
      text: sentence.trim(),
      source: mapped?.source ?? "Edited by you; verify this claim before sending.",
      sourceUrl: mapped?.sourceUrl,
      grounded: index < draft.sentences.length && checkGrounding(sentence, [...sourceFacts, ...draft.sentences.map((item) => item.text)]).grounded
    };
  });
}
