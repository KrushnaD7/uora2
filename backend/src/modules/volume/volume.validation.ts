import { z } from "zod";

export const createVolumeSchema = z.object({
  body: z.object({
    journalId: z.string().uuid(),

    volumeNumber: z.coerce.number().int().min(1),

    year: z.coerce.number().int().min(1900).max(2100),
  }),
});

export const updateVolumeSchema = z.object({
  body: z.object({
    volumeNumber: z.coerce.number().int().min(1).optional(),

    year: z.coerce.number().int().min(1900).max(2100).optional(),
  }),
});

export type CreateVolumeInput =
  z.infer<typeof createVolumeSchema>["body"];

export type UpdateVolumeInput =
  z.infer<typeof updateVolumeSchema>["body"];