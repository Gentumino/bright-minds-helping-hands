import { z } from "zod";

export const SUBJECTS = [
  "Mathematics",
  "Physics",
  "Chemistry",
  "Biology",
  "English",
  "History",
  "Geography",
  "Computer Science",
  "Economics",
  "Languages",
  "Other",
] as const;

export const SUBJECT_INFO: Record<(typeof SUBJECTS)[number], { description: string }> = {
  Mathematics: { description: "Algebra, geometry, statistics, calculus, and problem solving." },
  Physics: { description: "Motion, forces, energy, electricity, waves, and the physical world." },
  Chemistry: { description: "Atoms, reactions, equations, materials, and laboratory concepts." },
  Biology: { description: "Living things, cells, genetics, ecosystems, and human biology." },
  English: { description: "Reading, writing, grammar, literature, and communication." },
  History: { description: "People, cultures, events, societies, and historical analysis." },
  Geography: { description: "Places, maps, climates, environments, and global connections." },
  "Computer Science": { description: "Programming, algorithms, databases, systems, and computing." },
  Economics: { description: "Markets, money, trade, resources, and economic decisions." },
  Languages: { description: "Vocabulary, grammar, speaking, and second-language learning." },
  Other: { description: "Explore a different topic or ask for help across several subjects." },
};

export const LEVELS = ["Primary school", "High school", "College / University", "Other"] as const;

export const PAGE_SIZE = 20;

export const problemInputSchema = z.object({
  title: z.string().trim().min(5, "Give your problem a title of at least 5 characters").max(150),
  details: z.string().trim().min(10, "Describe the problem in at least 10 characters").max(5000),
  subject: z.string().min(1, "Pick a subject").max(40),
  level: z.string().min(1, "Pick a level").max(40),
});

export const replyInputSchema = z.object({
  body: z.string().trim().min(2, "Write a few words of help first").max(5000),
});

export const profileInputSchema = z.object({
  display_name: z.string().trim().min(1, "Enter a name").max(60),
  bio: z.string().trim().max(500),
  subjects: z.array(z.string().max(40)).max(SUBJECTS.length),
});

export type ProblemSummary = {
  id: string;
  title: string;
  preview: string;
  subject: string;
  level: string;
  isSolved: boolean;
  createdAt: string;
  authorName: string;
  replyCount: number;
};

export type ProblemReply = {
  id: string;
  body: string;
  createdAt: string;
  authorId: string;
  authorName: string;
  authorSubjects: string[];
};

export type ProblemDetail = Omit<ProblemSummary, "preview" | "replyCount"> & {
  details: string;
  authorId: string;
  replies: ProblemReply[];
};

export type ProblemPage = { problems: ProblemSummary[]; hasMore: boolean };

// Helpers pick the currency of their price; the first one is the default.
export const CURRENCIES = ["USD", "EUR", "GBP", "KES", "NGN", "ZAR", "INR", "CAD", "AUD"] as const;

export function formatPrice(price: number | null, currency: string): string {
  if (price === null) return "Free";
  try {
    return new Intl.NumberFormat("en", { style: "currency", currency, maximumFractionDigits: 2 }).format(price);
  } catch {
    return `${price} ${currency}`;
  }
}

export const offerInputSchema = z.object({
  message: z.string().trim().min(2, "Say how you can help").max(2000),
  // Empty means the help is free.
  price: z
    .string()
    .trim()
    .refine((v) => v === "" || (/^\d+(\.\d{1,2})?$/.test(v) && Number(v) > 0), "Enter a price above 0, or leave it empty for free help")
    .transform((v) => (v === "" ? null : Number(v))),
  currency: z.enum(CURRENCIES),
});

export type OfferStatus = "pending" | "accepted" | "declined";
