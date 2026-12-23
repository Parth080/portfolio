import { z } from "zod";

export const contactInput = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Tell me your name.")
    .max(100, "Keep your name under 100 characters."),
  email: z
    .email("Check the email address, so I can reply.")
    .max(200, "That address is too long."),
  body: z
    .string()
    .trim()
    .min(10, "Write at least a sentence.")
    .max(5000, "Keep it under 5,000 characters, or email me instead."),
});

export type ContactFields = z.input<typeof contactInput>;
