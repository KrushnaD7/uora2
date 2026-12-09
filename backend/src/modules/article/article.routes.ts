import { Router, Request, Response, NextFunction } from "express";

import { authenticate } from "../../middlewares/auth.middleware";
import { requirePermission } from "../../middlewares/permission.middleware";
import { upload } from "../../middlewares/upload.middleware";
import validate from "../../middlewares/validate.middleware";

import {
  publishArticle,
  createDirectArticle,
  getAllArticles,
  getArticleById,
  updateArticle,
  deleteArticle,
} from "./article.controller";

import {
  publishArticleSchema,
  createDirectArticleSchema,
  updateArticleSchema,
} from "./article.validation";

const router = Router();

/**
 * Parse JSON-encoded fields (like `authors`) and boolean strings sent via
 * multipart/form-data so both JSON and FormData payloads validate uniformly.
 */
const parseArticleFormData = (req: Request, _res: Response, next: NextFunction) => {
  if (typeof req.body?.authors === "string") {
    try {
      req.body.authors = JSON.parse(req.body.authors);
    } catch {
      // Let Zod validation report the invalid value
    }
  }
  if (req.body?.publishIssue === "true") req.body.publishIssue = true;
  if (req.body?.publishIssue === "false") req.body.publishIssue = false;
  next();
};

// Publish Article from Accepted Submission
router.post(
  "/publish",
  authenticate,
  requirePermission("publish_article"),
  validate(publishArticleSchema),
  publishArticle
);

// Create & Publish Article Directly (Admin/Editor)
router.post(
  "/direct",
  authenticate,
  requirePermission("publish_article"),
  upload.single("file"),
  parseArticleFormData,
  validate(createDirectArticleSchema),
  createDirectArticle
);

// Get All Articles
router.get(
  "/",
  authenticate,
  requirePermission("view_article"),
  getAllArticles
);

// Get Article By ID
router.get(
  "/:id",
  authenticate,
  getArticleById
);

// Update Article (supports JSON or multipart/form-data for replacing manuscript PDF)
router.patch(
  "/:id",
  authenticate,
  requirePermission("edit_article"),
  upload.single("file"),
  parseArticleFormData,
  validate(updateArticleSchema),
  updateArticle
);

// Delete Article
router.delete(
  "/:id",
  authenticate,
  requirePermission("delete_article"),
  deleteArticle
);

export default router;
