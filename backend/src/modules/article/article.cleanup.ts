import fs from "fs";
import path from "path";
import { Prisma } from "@prisma/client";
import { removeUploadIfExists } from "../../utils/file";

type TxClient = Prisma.TransactionClient;

export interface CleanupPlan {
  filesToCheck: string[];
}

/**
 * Check whether a stored filename comes from the bundled seed-assets directory.
 * Seeded PDFs should never be unlinked from uploads/ by a delete operation.
 */
function isBundledSeedAsset(storedName: string): boolean {
  const seedPdfPath = path.join(__dirname, "..", "..", "..", "seed-assets", "ujgsm", storedName);
  return fs.existsSync(seedPdfPath);
}

/**
 * Clean up or revert submissions after their Article rows have been deleted
 * (directly or via cascade from deleting an Issue or Volume).
 *
 * - Direct admin entries (no peer reviews/revisions, marked by status history)
 *   are deleted completely along with orphaned unlinked Author records so they
 *   do not linger as phantom submissions in dashboards.
 * - Real author submissions (or seeded papers) are reverted from PUBLISHED back
 *   to ACCEPTED so the author's submission history is preserved and can be
 *   re-published into another issue.
 */
export async function cleanupSubmissionsAfterArticleDelete(
  tx: TxClient,
  articles: Array<{ submissionId: string; pdfUrl?: string | null }>
): Promise<CleanupPlan> {
  const filesToCheck = new Set<string>();

  for (const art of articles) {
    if (art.pdfUrl) {
      filesToCheck.add(path.basename(art.pdfUrl));
    }

    const submission = await tx.submission.findUnique({
      where: { id: art.submissionId },
      include: {
        authors: { include: { author: true } },
        files: true,
        revisions: true,
        reviewers: true,
        statusHistory: true,
      },
    });

    if (!submission) continue;

    const isDirectAdminEntry =
      submission.statusHistory.some((h) =>
        h.remarks?.startsWith("Direct article entry by Admin")
      ) &&
      submission.revisions.length === 0 &&
      submission.reviewers.length === 0;

    if (isDirectAdminEntry) {
      for (const f of submission.files) {
        if (f.storedName) filesToCheck.add(f.storedName);
      }

      const unlinkedAuthorIds = submission.authors
        .filter((sa) => !sa.author.userId)
        .map((sa) => sa.authorId);

      await tx.submission.delete({ where: { id: submission.id } });

      for (const authorId of unlinkedAuthorIds) {
        const [subCount, sugCount] = await Promise.all([
          tx.submissionAuthor.count({ where: { authorId } }),
          tx.journalSuggestion.count({ where: { authorId } }),
        ]);
        if (subCount === 0 && sugCount === 0) {
          await tx.author.delete({ where: { id: authorId } });
        }
      }
    } else if (submission.status === "PUBLISHED") {
      await tx.submission.update({
        where: { id: submission.id },
        data: { status: "ACCEPTED" },
      });
      await tx.submissionStatusHistory.create({
        data: {
          submissionId: submission.id,
          status: "ACCEPTED",
          remarks: "Article removed from issue; submission reverted to ACCEPTED",
        },
      });
    }
  }

  return { filesToCheck: Array.from(filesToCheck) };
}

/**
 * Remove any uploaded files from disk that are no longer referenced by any
 * Article or SubmissionFile row (and are not bundled seed assets).
 */
export async function removeUnreferencedFiles(
  prismaClient: {
    article: { count: (args: any) => Promise<number> };
    submissionFile: { count: (args: any) => Promise<number> };
  },
  filenames: string[]
): Promise<void> {
  for (const name of filenames) {
    if (!name || isBundledSeedAsset(name)) continue;
    const [articleRefs, fileRefs] = await Promise.all([
      prismaClient.article.count({ where: { pdfUrl: `/uploads/${name}` } }),
      prismaClient.submissionFile.count({ where: { storedName: name } }),
    ]);
    if (articleRefs === 0 && fileRefs === 0) {
      removeUploadIfExists(name);
    }
  }
}
