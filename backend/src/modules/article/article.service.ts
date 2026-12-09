import path from "path";
import { prisma } from "../../config/prisma";

import { ArticleRepository } from "./article.repository";
import { SubmissionRepository } from "../submission/submission.repository";
import { IssueRepository } from "../issue/issue.repository";
import { JournalRepository } from "../journal/journal.repository";
import {
  cleanupSubmissionsAfterArticleDelete,
  removeUnreferencedFiles,
} from "./article.cleanup";
import { buildQuery } from "../../shared/query/query-builder";
import { getPaginationMeta } from "../../shared/query/pagination";
import {
  ArticleAuthorInput,
  CreateDirectArticleInput,
  PublishArticleInput,
  UpdateArticleInput,
} from "./article.validation";

import { NotFoundError } from "../../errors/NotFoundError";
import { ConflictError } from "../../errors/ConflictError";
import { removeUploadIfExists } from "../../utils/file";
import { logActivity } from "../../utils/logger";

function normalizeOptional(val?: string | null): string | null {
  if (val === undefined || val === null) return null;
  const trimmed = val.trim();
  return trimmed.length > 0 ? trimmed : null;
}

async function generateUniquePaperId(shortName: string): Promise<string> {
  const year = new Date().getFullYear();
  for (let attempt = 0; attempt < 5; attempt++) {
    const random = Math.floor(100000 + Math.random() * 900000);
    const candidate = `${shortName}-${year}-${random}`;
    const existing = await prisma.submission.findUnique({
      where: { paperId: candidate },
      select: { id: true },
    });
    if (!existing) return candidate;
  }
  return `${shortName}-${year}-${Date.now()}`;
}

export class ArticleService {
  constructor(
    private repository = new ArticleRepository(),
    private submissionRepository = new SubmissionRepository(),
    private issueRepository = new IssueRepository(),
    private journalRepository = new JournalRepository()
  ) { }

  // Publish Article from Accepted Submission
  async publishArticle(data: PublishArticleInput) {
    const submission = await this.submissionRepository.findById(
      data.submissionId
    );

    if (!submission) {
      throw new NotFoundError("Submission not found");
    }

    if (submission.status !== "ACCEPTED") {
      throw new ConflictError(
        "Only accepted submissions can be published"
      );
    }

    const issue = await this.issueRepository.findById(data.issueId);

    if (!issue) {
      throw new NotFoundError("Issue not found");
    }

    if (issue.journalId !== data.journalId) {
      throw new ConflictError("Issue does not belong to the specified journal");
    }

    if (submission.journalId !== data.journalId) {
      throw new ConflictError("Submission does not belong to the specified journal");
    }

    const alreadyPublished = await this.repository.findBySubmission(
      data.submissionId
    );

    if (alreadyPublished) {
      throw new ConflictError("Article already published");
    }

    const cleanDoi = normalizeOptional(data.doi);
    const doi =
      cleanDoi ||
      `10.5678/uora.${new Date().getFullYear()}.${Date.now()}`;

    if (cleanDoi) {
      const doiConflict = await prisma.article.findUnique({
        where: { doi: cleanDoi },
        select: { id: true },
      });
      if (doiConflict) {
        throw new ConflictError("An article with this DOI already exists");
      }
    }

    const latestRevision =
      submission.revisions && submission.revisions.length > 0
        ? [...submission.revisions].sort(
          (a: any, b: any) => b.revisionNumber - a.revisionNumber
        )[0]
        : undefined;

    const revisionTypeFile = submission.files?.find(
      (f: any) => f.fileType === "REVISION"
    );
    const manuscriptFile = submission.files?.find(
      (f: any) => f.fileType === "MANUSCRIPT"
    );

    const finalFilePath =
      latestRevision?.filePath ||
      revisionTypeFile?.filePath ||
      manuscriptFile?.filePath;

    const pdfUrl =
      normalizeOptional(data.pdfUrl) ||
      (finalFilePath
        ? `/uploads/${path.basename(finalFilePath)}`
        : undefined);

    const scheduledPublishAt = data.scheduledPublishAt
      ? new Date(data.scheduledPublishAt)
      : null;

    const isScheduled = scheduledPublishAt && scheduledPublishAt > new Date();

    const article = await prisma.$transaction(async (tx) => {
      const created = await tx.article.create({
        data: {
          journalId: data.journalId,
          issueId: data.issueId,
          submissionId: data.submissionId,
          scheduledPublishAt: scheduledPublishAt as any,
          publishedAt: isScheduled ? null : new Date(),
          doi,
          title: normalizeOptional(data.title) || submission.title,
          pages: normalizeOptional(data.pages),
          pdfUrl,
        },
      });

      if (isScheduled) {
        await tx.submissionStatusHistory.create({
          data: {
            submissionId: data.submissionId,
            status: "ACCEPTED",
            remarks: `Article scheduled for publication on ${scheduledPublishAt!.toLocaleDateString()}`,
          },
        });
        return created;
      }

      await tx.submission.update({
        where: { id: data.submissionId },
        data: { status: "PUBLISHED" },
      });

      await tx.issue.update({
        where: { id: data.issueId },
        data: {
          status: "PUBLISHED",
          publishedAt: issue.publishedAt || new Date(),
        },
      });

      await tx.submissionStatusHistory.create({
        data: {
          submissionId: data.submissionId,
          status: "PUBLISHED",
          remarks: "Article published successfully",
        },
      });

      return created;
    });

    return article;
  }

  // Create & Publish Article Directly (Admin/Editor)
  async createDirectArticle(
    data: CreateDirectArticleInput,
    file?: Express.Multer.File,
    userId?: string
  ) {
    try {
      const journal = await this.journalRepository.findById(data.journalId);
      if (!journal || journal.deletedAt) {
        throw new NotFoundError("Journal not found");
      }

      const issue = await this.issueRepository.findById(data.issueId);
      if (!issue) {
        throw new NotFoundError("Issue not found");
      }
      if (issue.journalId !== data.journalId) {
        throw new ConflictError("Issue does not belong to the specified journal");
      }

      const requestedPaperId = normalizeOptional(data.paperId);
      let paperId: string;
      if (requestedPaperId) {
        const existingPaper = await prisma.submission.findUnique({
          where: { paperId: requestedPaperId },
          select: { id: true },
        });
        if (existingPaper) {
          throw new ConflictError(`Paper ID "${requestedPaperId}" already exists`);
        }
        paperId = requestedPaperId;
      } else {
        paperId = await generateUniquePaperId(journal.shortName);
      }

      const cleanDoi = normalizeOptional(data.doi);
      if (cleanDoi) {
        const existingDoi = await prisma.article.findUnique({
          where: { doi: cleanDoi },
          select: { id: true },
        });
        if (existingDoi) {
          throw new ConflictError(`An article with DOI "${cleanDoi}" already exists`);
        }
      }

      const scheduledPublishAt = data.scheduledPublishAt
        ? new Date(data.scheduledPublishAt)
        : null;
      const isScheduled = Boolean(scheduledPublishAt && scheduledPublishAt > new Date());
      const publishedAt = isScheduled
        ? null
        : data.publishedAt
          ? new Date(data.publishedAt)
          : new Date();

      const keywords = normalizeOptional(data.keywords);
      const fullAbstract = keywords
        ? `${data.abstract.trim()}\n\nKeywords: ${keywords}`
        : data.abstract.trim();

      const hasCorresponding = data.authors.some((a) => a.isCorresponding);
      const authors: ArticleAuthorInput[] = data.authors.map((a, idx) => ({
        ...a,
        isCorresponding: hasCorresponding ? Boolean(a.isCorresponding) : idx === 0,
      }));

      const pdfUrl = file ? `/uploads/${file.filename}` : null;

      const created = await prisma.$transaction(async (tx) => {
        const submission = await tx.submission.create({
          data: {
            journalId: data.journalId,
            paperId,
            title: data.title.trim(),
            abstract: fullAbstract,
            correspondingEmail: data.correspondingEmail.trim(),
            correspondingPhone: normalizeOptional(data.correspondingPhone),
            status: isScheduled ? "ACCEPTED" : "PUBLISHED",
          },
        });

        for (let i = 0; i < authors.length; i++) {
          const a = authors[i];
          const authorRecord = await tx.author.create({
            data: {
              fullName: a.fullName.trim(),
              email: normalizeOptional(a.email),
              mobile: normalizeOptional(a.mobile),
              designation: normalizeOptional(a.designation),
              institution: normalizeOptional(a.institution),
              country: normalizeOptional(a.country),
              orcid: normalizeOptional(a.orcid),
            },
          });

          await tx.submissionAuthor.create({
            data: {
              submissionId: submission.id,
              authorId: authorRecord.id,
              authorOrder: i + 1,
              isCorresponding: Boolean(a.isCorresponding),
            },
          });
        }

        if (file) {
          await tx.submissionFile.create({
            data: {
              submissionId: submission.id,
              fileType: "MANUSCRIPT",
              originalName: file.originalname,
              storedName: file.filename,
              filePath: `uploads/${file.filename}`,
              mimeType: file.mimetype,
              fileSize: file.size,
            },
          });
        }

        await tx.submissionStatusHistory.create({
          data: {
            submissionId: submission.id,
            status: isScheduled ? "ACCEPTED" : "PUBLISHED",
            remarks: isScheduled
              ? `Direct article entry by Admin (scheduled for ${scheduledPublishAt!.toLocaleDateString()})`
              : "Direct article entry by Admin",
          },
        });

        if (!isScheduled && data.publishIssue && issue.status !== "PUBLISHED") {
          await tx.issue.update({
            where: { id: data.issueId },
            data: {
              status: "PUBLISHED",
              publishedAt: issue.publishedAt || new Date(),
            },
          });
        }

        return tx.article.create({
          data: {
            journalId: data.journalId,
            issueId: data.issueId,
            submissionId: submission.id,
            title: data.title.trim(),
            doi: cleanDoi,
            pages: normalizeOptional(data.pages),
            pdfUrl,
            scheduledPublishAt: isScheduled ? scheduledPublishAt : null,
            publishedAt,
          },
          include: {
            journal: true,
            issue: true,
            submission: {
              include: {
                authors: {
                  orderBy: { authorOrder: "asc" },
                  include: { author: true },
                },
                files: true,
              },
            },
          },
        });
      });

      if (userId) {
        await logActivity(
          userId,
          "CREATE",
          "article",
          `Admin directly added article "${created.title}" (${paperId}).`
        );
      }

      return created;
    } catch (err) {
      if (file) {
        removeUploadIfExists(file.filename);
      }
      throw err;
    }
  }

  // Get All Articles
  async getAllArticles(query: any) {
    const prismaQuery = buildQuery({
      page: query.page,
      limit: query.limit,
      search: query.search,
      searchFields: ["title", "doi", "pages"],
      filters: {
        journalId: query.journalId,
        issueId: query.issueId,
      },
      sortBy: query.sortBy,
      sortOrder: query.sortOrder,
    });

    const result = await this.repository.findAll(prismaQuery);

    return {
      meta: getPaginationMeta(
        result.total,
        prismaQuery.page,
        prismaQuery.limit
      ),
      data: result.data,
    };
  }

  // Get Article
  async getArticleById(id: string) {
    const article = await this.repository.findById(id);

    if (!article) {
      throw new NotFoundError("Article not found");
    }

    return article;
  }

  // Update Article (full metadata, authors, issue placement, and optional PDF replacement)
  async updateArticle(
    id: string,
    data: UpdateArticleInput,
    file?: Express.Multer.File,
    userId?: string
  ) {
    try {
      const article = await this.repository.findById(id);
      if (!article) {
        throw new NotFoundError("Article not found");
      }

      if (data.issueId && data.issueId !== article.issueId) {
        const targetIssue = await this.issueRepository.findById(data.issueId);
        if (!targetIssue) {
          throw new NotFoundError("Target issue not found");
        }
        if (targetIssue.journalId !== article.journalId) {
          throw new ConflictError("Target issue does not belong to this journal");
        }
      }

      let cleanDoi: string | null | undefined = undefined;
      if (data.doi !== undefined) {
        cleanDoi = normalizeOptional(data.doi);
        if (cleanDoi && cleanDoi !== article.doi) {
          const existingDoi = await prisma.article.findUnique({
            where: { doi: cleanDoi },
            select: { id: true },
          });
          if (existingDoi && existingDoi.id !== id) {
            throw new ConflictError(`An article with DOI "${cleanDoi}" already exists`);
          }
        }
      }

      const nextPaperId =
        data.paperId !== undefined ? data.paperId.trim() : undefined;
      if (nextPaperId && nextPaperId !== article.submission.paperId) {
        const existingPaper = await prisma.submission.findUnique({
          where: { paperId: nextPaperId },
          select: { id: true },
        });
        if (existingPaper && existingPaper.id !== article.submissionId) {
          throw new ConflictError(`Paper ID "${nextPaperId}" already exists`);
        }
      }

      const oldPdfFilename =
        file && article.pdfUrl ? path.basename(article.pdfUrl) : null;

      // Resolve schedule / publish date updates
      let nextPublishedAt: Date | null | undefined = undefined;
      let nextScheduledAt: Date | null | undefined = undefined;
      let nextSubStatus: string | undefined = undefined;

      if (data.scheduledPublishAt !== undefined) {
        if (data.scheduledPublishAt && new Date(data.scheduledPublishAt) > new Date()) {
          nextScheduledAt = new Date(data.scheduledPublishAt);
          nextPublishedAt = null;
          nextSubStatus = "ACCEPTED";
        } else {
          nextScheduledAt = null;
          nextPublishedAt = data.publishedAt
            ? new Date(data.publishedAt)
            : article.publishedAt || new Date();
          nextSubStatus = "PUBLISHED";
        }
      } else if (data.publishedAt !== undefined) {
        if (data.publishedAt === null || data.publishedAt === "") {
          nextPublishedAt = null;
        } else {
          nextPublishedAt = new Date(data.publishedAt);
          nextScheduledAt = null;
          nextSubStatus = "PUBLISHED";
        }
      }

      const updated = await prisma.$transaction(async (tx) => {
        const submissionUpdate: Record<string, any> = {};
        if (data.title !== undefined) submissionUpdate.title = data.title.trim();
        if (data.abstract !== undefined) submissionUpdate.abstract = data.abstract.trim();
        if (nextPaperId !== undefined) submissionUpdate.paperId = nextPaperId;
        if (data.correspondingEmail !== undefined) {
          submissionUpdate.correspondingEmail = data.correspondingEmail.trim();
        }
        if (data.correspondingPhone !== undefined) {
          submissionUpdate.correspondingPhone = normalizeOptional(data.correspondingPhone);
        }
        if (nextSubStatus !== undefined) {
          submissionUpdate.status = nextSubStatus;
        }

        if (Object.keys(submissionUpdate).length > 0) {
          await tx.submission.update({
            where: { id: article.submissionId },
            data: submissionUpdate,
          });
        }

        if (data.authors && data.authors.length > 0) {
          const existingLinks = article.submission.authors || [];
          const existingById = new Map(
            existingLinks.map((sa: any) => [sa.authorId, sa.author])
          );

          const hasCorresponding = data.authors.some((a) => a.isCorresponding);
          const normalizedAuthors = data.authors.map((a, idx) => ({
            ...a,
            isCorresponding: hasCorresponding ? Boolean(a.isCorresponding) : idx === 0,
          }));

          await tx.submissionAuthor.deleteMany({
            where: { submissionId: article.submissionId },
          });

          const keptAuthorIds = new Set<string>();
          for (let i = 0; i < normalizedAuthors.length; i++) {
            const a = normalizedAuthors[i];
            const existingAuthor = a.id ? existingById.get(a.id) : undefined;
            let authorId: string;

            if (existingAuthor && !existingAuthor.userId && !keptAuthorIds.has(existingAuthor.id)) {
              await tx.author.update({
                where: { id: existingAuthor.id },
                data: {
                  fullName: a.fullName.trim(),
                  email: normalizeOptional(a.email),
                  mobile: normalizeOptional(a.mobile),
                  designation: normalizeOptional(a.designation),
                  institution: normalizeOptional(a.institution),
                  country: normalizeOptional(a.country),
                  orcid: normalizeOptional(a.orcid),
                },
              });
              authorId = existingAuthor.id;
            } else if (
              existingAuthor &&
              existingAuthor.userId &&
              existingAuthor.fullName === a.fullName.trim() &&
              !keptAuthorIds.has(existingAuthor.id)
            ) {
              // Preserve the registered user's global Author profile link
              authorId = existingAuthor.id;
            } else {
              const createdAuthor = await tx.author.create({
                data: {
                  fullName: a.fullName.trim(),
                  email: normalizeOptional(a.email),
                  mobile: normalizeOptional(a.mobile),
                  designation: normalizeOptional(a.designation),
                  institution: normalizeOptional(a.institution),
                  country: normalizeOptional(a.country),
                  orcid: normalizeOptional(a.orcid),
                },
              });
              authorId = createdAuthor.id;
            }

            keptAuthorIds.add(authorId);
            await tx.submissionAuthor.create({
              data: {
                submissionId: article.submissionId,
                authorId,
                authorOrder: i + 1,
                isCorresponding: Boolean(a.isCorresponding),
              },
            });
          }

          // Remove any unlinked Author rows that were detached from this submission
          for (const sa of existingLinks) {
            if (!sa.author.userId && !keptAuthorIds.has(sa.authorId)) {
              const [subCount, sugCount] = await Promise.all([
                tx.submissionAuthor.count({ where: { authorId: sa.authorId } }),
                tx.journalSuggestion.count({ where: { authorId: sa.authorId } }),
              ]);
              if (subCount === 0 && sugCount === 0) {
                await tx.author.delete({ where: { id: sa.authorId } });
              }
            }
          }
        }

        if (file) {
          await tx.submissionFile.create({
            data: {
              submissionId: article.submissionId,
              fileType: "MANUSCRIPT",
              originalName: file.originalname,
              storedName: file.filename,
              filePath: `uploads/${file.filename}`,
              mimeType: file.mimetype,
              fileSize: file.size,
            },
          });
        }

        const articleUpdate: Record<string, any> = {};
        if (data.issueId !== undefined) articleUpdate.issueId = data.issueId;
        if (data.title !== undefined) articleUpdate.title = data.title.trim();
        if (cleanDoi !== undefined) articleUpdate.doi = cleanDoi;
        if (data.pages !== undefined) articleUpdate.pages = normalizeOptional(data.pages);
        if (file) {
          articleUpdate.pdfUrl = `/uploads/${file.filename}`;
        } else if (data.pdfUrl !== undefined) {
          articleUpdate.pdfUrl = normalizeOptional(data.pdfUrl);
        }
        if (nextPublishedAt !== undefined) articleUpdate.publishedAt = nextPublishedAt;
        if (nextScheduledAt !== undefined) articleUpdate.scheduledPublishAt = nextScheduledAt;

        return tx.article.update({
          where: { id },
          data: articleUpdate,
          include: {
            journal: true,
            issue: true,
            submission: {
              include: {
                authors: {
                  orderBy: { authorOrder: "asc" },
                  include: { author: true },
                },
                files: {
                  orderBy: { uploadedAt: "desc" },
                },
              },
            },
          },
        });
      });

      if (oldPdfFilename) {
        await removeUnreferencedFiles(prisma, [oldPdfFilename]);
      }

      if (userId) {
        await logActivity(
          userId,
          "UPDATE",
          "article",
          `Updated article "${updated.title}" (${id}).`
        );
      }

      return updated;
    } catch (err) {
      if (file) {
        removeUploadIfExists(file.filename);
      }
      throw err;
    }
  }

  // Delete Article
  async deleteArticle(id: string, userId?: string) {
    const article = await this.repository.findById(id);

    if (!article) {
      throw new NotFoundError("Article not found");
    }

    const plan = await prisma.$transaction(async (tx) => {
      await tx.article.delete({ where: { id } });
      return cleanupSubmissionsAfterArticleDelete(tx, [
        { submissionId: article.submissionId, pdfUrl: article.pdfUrl },
      ]);
    });

    await removeUnreferencedFiles(prisma, plan.filesToCheck);

    if (userId) {
      await logActivity(
        userId,
        "DELETE",
        "article",
        `Deleted article "${article.title}" (${id}).`
      );
    }
  }

  // Publish Scheduled Articles (called by cron)
  async publishScheduledArticles() {
    const articles = await this.repository.findScheduledToPublish();

    for (const article of articles) {
      try {
        await prisma.$transaction(async (tx) => {
          await tx.submission.update({
            where: { id: article.submissionId },
            data: { status: "PUBLISHED" },
          });

          await tx.article.update({
            where: { id: article.id },
            data: {
              scheduledPublishAt: null,
              publishedAt: new Date(),
            },
          });

          await tx.issue.update({
            where: { id: article.issueId },
            data: {
              status: "PUBLISHED",
              publishedAt: new Date(),
            },
          });

          await tx.submissionStatusHistory.create({
            data: {
              submissionId: article.submissionId,
              status: "PUBLISHED",
              remarks: "Article auto-published on scheduled date",
            },
          });
        });
      } catch (err) {
        console.error(`Failed to auto-publish article ${article.id}:`, err);
      }
    }

    return articles.length;
  }
}
