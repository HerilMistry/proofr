import { generateEmailPatterns } from "../src/lib/domain";
import { prisma } from "../src/lib/prisma";

const companies = [
  { name: "Razorpay", city: "Bengaluru", sector: "fintech", domain: "razorpay.com", tags: ["payments", "apis", "backend"], founders: [
    { name: "Harshil Mathur", title: "Co-founder and CEO", education: "IIT Roorkee" },
    { name: "Shashank Kumar", title: "Co-founder and CTO", education: "IIT Roorkee" }
  ] },
  { name: "Postman", city: "Bengaluru", sector: "developer tools", domain: "postman.com", tags: ["apis", "backend", "devops"], founders: [
    { name: "Abhinav Asthana", title: "Co-founder and CEO", education: "BITS Pilani" },
    { name: "Ankit Sobti", title: "Co-founder and CTO", education: null }
  ] },
  { name: "Ather Energy", city: "Bengaluru", sector: "electric vehicles", domain: "atherenergy.com", tags: ["embedded", "iot", "machine learning"], founders: [
    { name: "Tarun Mehta", title: "Co-founder and CEO", education: "IIT Madras" },
    { name: "Swapnil Jain", title: "Co-founder and CTO", education: "IIT Madras" }
  ] },
  { name: "Meesho", city: "Bengaluru", sector: "e-commerce", domain: "meesho.com", tags: ["machine learning", "recommendations", "backend"], founders: [
    { name: "Vidit Aatrey", title: "Co-founder and CEO", education: "IIT Delhi" },
    { name: "Sanjeev Barnwal", title: "Co-founder and CTO", education: "IIT Delhi" }
  ] },
  { name: "Groww", city: "Bengaluru", sector: "fintech", domain: "groww.in", tags: ["investing", "backend", "data"], founders: [
    { name: "Lalit Keshre", title: "Co-founder and CEO", education: "IIT Bombay" }
  ] },
  { name: "Qure.ai", city: "Mumbai", sector: "healthcare", domain: "qure.ai", tags: ["medical imaging", "deep learning", "healthcare ai"], founders: [
    { name: "Prashant Warier", title: "Co-founder and CEO", education: null },
    { name: "Pooja Rao", title: "Co-founder", education: null }
  ] },
  { name: "Sarvam AI", city: "Bengaluru", sector: "ai", domain: "sarvam.ai", tags: ["llm", "nlp", "machine learning"], founders: [
    { name: "Vivek Raghavan", title: "Co-founder", education: null },
    { name: "Pratyush Kumar", title: "Co-founder", education: null }
  ] },
  { name: "Zerodha", city: "Bengaluru", sector: "fintech", domain: "zerodha.com", tags: ["trading", "open source", "backend"], founders: [
    { name: "Nithin Kamath", title: "Founder and CEO", education: null }
  ] }
];

async function seed(): Promise<void> {
  const user = await prisma.user.upsert({
    where: { id: "local-user" },
    update: {},
    create: { id: "local-user", name: "Local user" }
  });
  await prisma.profile.upsert({
    where: { userId: user.id },
    update: {},
    create: { userId: user.id }
  });

  for (const company of companies) {
    const startup = await prisma.startup.upsert({
      where: { name: company.name },
      update: {
        city: company.city, sector: company.sector, domain: company.domain,
        verified: false, sourceUrl: null
      },
      create: {
        name: company.name, city: company.city, sector: company.sector,
        domain: company.domain, verified: false, sourceUrl: null
      }
    });
    await prisma.fact.deleteMany({ where: { startupId: startup.id } });
    await prisma.fact.createMany({
      data: [
        { subject: startup.name, predicate: "city", value: company.city, startupId: startup.id },
        { subject: startup.name, predicate: "sector", value: company.sector, startupId: startup.id },
        ...company.tags.map((tag) => ({ subject: startup.name, predicate: "tag", value: tag, startupId: startup.id }))
      ]
    });

    for (const person of company.founders) {
      const founder = await prisma.founder.upsert({
        where: { name_startupId: { name: person.name, startupId: startup.id } },
        update: { title: person.title, education: person.education, verified: false },
        create: {
          name: person.name, title: person.title, education: person.education,
          startupId: startup.id, verified: false
        }
      });
      await prisma.fact.deleteMany({ where: { founderId: founder.id } });
      const personFacts = [
        { subject: person.name, predicate: "title", value: person.title },
        ...(person.education ? [{ subject: person.name, predicate: "education", value: person.education }] : [])
      ];
      await prisma.fact.createMany({
        data: personFacts.map((fact) => ({ ...fact, founderId: founder.id })),
      });
      const patterns = generateEmailPatterns(person.name, company.domain);
      for (const candidate of patterns) {
        await prisma.emailCandidate.upsert({
          where: { founderId_address: { founderId: founder.id, address: candidate.address } },
          update: { pattern: candidate.pattern, status: "pattern-guess", method: "name pattern; not checked" },
          create: {
            founderId: founder.id, address: candidate.address, pattern: candidate.pattern,
            status: "pattern-guess", method: "name pattern; not checked"
          }
        });
      }
    }
  }
}

seed()
  .catch((error: unknown) => {
    console.error("Seed failed", error);
    process.exitCode = 1;
  })
  .finally(async () => prisma.$disconnect());
