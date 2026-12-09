import { prisma } from "../../config/prisma";
import { IssueRepository } from "./issue.repository";
import { JournalRepository } from "../journal/journal.repository";
import { VolumeRepository } from "../volume/volume.repository";
import {
  cleanupSubmissionsAfterArticleDelete,
  removeUnreferencedFiles,
} from "../article/article.cleanup";

import {
  CreateIssueInput,
  UpdateIssueInput,
} from "./issue.validation";

import { NotFoundError } from "../../errors/NotFoundError";
import { ConflictError } from "../../errors/ConflictError";

export class IssueService {
  constructor(
    private repository = new IssueRepository(),
    private journalRepository = new JournalRepository(),
    private volumeRepository = new VolumeRepository()
  ) { }

  // Create Issue
  async createIssue(data: CreateIssueInput) {
    const journal = await this.journalRepository.findById(
      data.journalId
    );

    if (!journal || journal.deletedAt) {
      throw new NotFoundError("Journal not found");
    }

    const volume = await this.volumeRepository.findById(
      data.volumeId
    );

    if (!volume) {
      throw new NotFoundError("Volume not found");
    }

    if (volume.journalId !== data.journalId) {
      throw new ConflictError("Volume does not belong to the specified journal");
    }

    const issueNumber = Number(data.issueNumber);

    const existing =
      await this.repository.findByVolumeAndNumber(
        data.volumeId,
        issueNumber
      );

    if (existing) {
      throw new ConflictError(
        "Issue already exists in this volume"
      );
    }

    const status = data.status === "PUBLISHED" ? "PUBLISHED" : "UPCOMING";
    const publishedAt =
      status === "PUBLISHED"
        ? data.publishedAt
          ? new Date(data.publishedAt)
          : new Date()
        : null;

    return this.repository.create({
      journalId: data.journalId,
      volumeId: data.volumeId,
      issueNumber,
      title: data.title?.trim() || null,
      status,
      publishedAt,
    });
  }

  // Get All Issues
  async getAllIssues() {
    return this.repository.findAll();
  }

  // Get Issue By ID
  async getIssueById(id: string) {
    const issue = await this.repository.findById(id);

    if (!issue) {
      throw new NotFoundError("Issue not found");
    }

    return issue;
  }

  // Update Issue
  async updateIssue(
    id: string,
    data: UpdateIssueInput
  ) {
    const issue = await this.repository.findById(id);

    if (!issue) {
      throw new NotFoundError("Issue not found");
    }

    const updatePayload: {
      issueNumber?: number;
      title?: string | null;
      status?: string;
      publishedAt?: Date | null;
    } = {};

    if (data.issueNumber !== undefined) {
      const nextNum = Number(data.issueNumber);
      if (nextNum !== issue.issueNumber) {
        const existing = await this.repository.findByVolumeAndNumber(
          issue.volumeId,
          nextNum
        );
        if (existing && existing.id !== id) {
          throw new ConflictError(
            "Issue number already exists in this volume"
          );
        }
      }
      updatePayload.issueNumber = nextNum;
    }

    if (data.title !== undefined) {
      updatePayload.title = data.title?.trim() || null;
    }

    if (data.status !== undefined) {
      updatePayload.status = data.status;
    }

    if (data.publishedAt === null || data.publishedAt === "") {
      updatePayload.publishedAt = null;
    } else if (data.publishedAt !== undefined) {
      updatePayload.publishedAt = new Date(data.publishedAt);
    } else if (data.status === "PUBLISHED" && !issue.publishedAt) {
      updatePayload.publishedAt = new Date();
    } else if (data.status === "UPCOMING") {
      updatePayload.publishedAt = null;
    }

    return this.repository.update(id, updatePayload);
  }

  // Publish Issue
  async publishIssue(
    id: string,
    data: { publishedAt?: Date }
  ) {
    const issue = await this.repository.findById(id);

    if (!issue) {
      throw new NotFoundError("Issue not found");
    }

    return this.repository.update(id, {
      status: "PUBLISHED",
      publishedAt: data.publishedAt || new Date(),
    });
  }

  // Delete Issue
  async deleteIssue(id: string) {
    const issue = await this.repository.findById(id);

    if (!issue) {
      throw new NotFoundError("Issue not found");
    }

    const plan = await prisma.$transaction(async (tx) => {
      const articles = await tx.article.findMany({
        where: { issueId: id },
        select: { submissionId: true, pdfUrl: true },
      });

      await tx.issue.delete({ where: { id } });

      return cleanupSubmissionsAfterArticleDelete(tx, articles);
    });

    await removeUnreferencedFiles(prisma, plan.filesToCheck);
  }
}