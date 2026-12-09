import { prisma } from "../../config/prisma";
import { PublishArticleInput } from "./article.validation";

const SUBMISSION_DETAIL_SELECT = {
  id: true,
  title: true,
  abstract: true,
  paperId: true,
  correspondingEmail: true,
  correspondingPhone: true,
  status: true,
  authors: {
    orderBy: { authorOrder: "asc" as const },
    include: {
      author: true,
    },
  },
  files: {
    orderBy: { uploadedAt: "desc" as const },
  },
};

export class ArticleRepository {
  create(
    data: PublishArticleInput & {
      doi: string;
      title: string;
      scheduledPublishAt?: Date | null;
      publishedAt?: Date | null;
    }
  ) {
    return prisma.article.create({
      data,
    });
  }

  async findAll(query: any) {
    const [data, total] = await Promise.all([
      prisma.article.findMany({
        where: query.where,
        orderBy: query.orderBy,
        skip: query.skip,
        take: query.take,
        include: {
          journal: true,
          issue: true,
          submission: {
            select: SUBMISSION_DETAIL_SELECT,
          },
        },
      }),
      prisma.article.count({
        where: query.where,
      }),
    ]);

    return {
      data,
      total,
    };
  }

  findById(id: string) {
    return prisma.article.findUnique({
      where: {
        id,
      },
      include: {
        journal: true,
        issue: true,
        submission: {
          select: SUBMISSION_DETAIL_SELECT,
        },
      },
    });
  }

  findBySubmission(submissionId: string) {
    return prisma.article.findUnique({
      where: {
        submissionId,
      },
    });
  }

  delete(id: string) {
    return prisma.article.delete({
      where: {
        id,
      },
    });
  }

  findScheduledToPublish() {
    return prisma.article.findMany({
      where: {
        scheduledPublishAt: {
          not: null,
          lte: new Date(),
        },
      },
      include: {
        submission: true,
      },
    });
  }
}
