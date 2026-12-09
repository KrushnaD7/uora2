import { z } from "zod";

export const articleAuthorSchema = z.object({
  id: z.string().uuid().optional(),
  fullName: z.string().trim().min(1, "Author name is required"),
  email: z.string().trim().email("Invalid author email").optional().or(z.literal("")),
  mobile: z.string().trim().optional().or(z.literal("")),
  designation: z.string().trim().optional().or(z.literal("")),
  institution: z.string().trim().optional().or(z.literal("")),
  country: z.string().trim().optional().or(z.literal("")),
  orcid: z.string().trim().optional().or(z.literal("")),
  isCorresponding: z.boolean().optional(),
});

export const publishArticleSchema = z.object({
  body: z.object({
    submissionId: z.string().uuid(),
    journalId: z.string().uuid(),
    issueId: z.string().uuid(),
    title: z.string().trim().optional(),
    doi: z.string().trim().optional(),
    pages: z.string().trim().optional(),
    pdfUrl: z.string().trim().optional(),
    scheduledPublishAt: z.union([z.string().datetime(), z.literal(""), z.null()]).optional(),
  }),
});

export const createDirectArticleSchema = z.object({
  body: z.object({
    journalId: z.string().uuid(),
    issueId: z.string().uuid(),
    title: z.string().trim().min(3, "Article title must be at least 3 characters"),
    abstract: z.string().trim().min(10, "Abstract must be at least 10 characters"),
    keywords: z.string().trim().optional().or(z.literal("")),
    paperId: z.string().trim().optional().or(z.literal("")),
    correspondingEmail: z.string().trim().email("Valid corresponding email is required"),
    correspondingPhone: z.string().trim().optional().or(z.literal("")),
    doi: z.string().trim().optional().or(z.literal("")),
    pages: z.string().trim().optional().or(z.literal("")),
    publishedAt: z.union([z.coerce.date(), z.literal(""), z.null()]).optional(),
    scheduledPublishAt: z.union([z.string().datetime(), z.literal(""), z.null()]).optional(),
    publishIssue: z.boolean().optional(),
    authors: z.array(articleAuthorSchema).min(1, "At least one author is required"),
  }),
});

export const updateArticleSchema = z.object({
  body: z.object({
    issueId: z.string().uuid().optional(),
    title: z.string().trim().min(3, "Article title must be at least 3 characters").optional(),
    abstract: z.string().trim().min(10, "Abstract must be at least 10 characters").optional(),
    paperId: z.string().trim().min(2).optional(),
    correspondingEmail: z.string().trim().email("Valid corresponding email is required").optional(),
    correspondingPhone: z.string().trim().nullable().optional(),
    doi: z.string().trim().nullable().optional(),
    pages: z.string().trim().nullable().optional(),
    pdfUrl: z.string().trim().nullable().optional(),
    publishedAt: z.union([z.coerce.date(), z.literal(""), z.null()]).optional(),
    scheduledPublishAt: z.union([z.string().datetime(), z.literal(""), z.null()]).optional(),
    authors: z.array(articleAuthorSchema).min(1, "At least one author is required").optional(),
  }),
});

export type ArticleAuthorInput = z.infer<typeof articleAuthorSchema>;
export type PublishArticleInput = z.infer<typeof publishArticleSchema>["body"];
export type CreateDirectArticleInput = z.infer<typeof createDirectArticleSchema>["body"];
export type UpdateArticleInput = z.infer<typeof updateArticleSchema>["body"];
