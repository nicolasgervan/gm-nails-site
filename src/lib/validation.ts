import { z } from "zod";

export const phoneRegex = /^[+()\-.\s\d]{7,20}$/;

export const appointmentSchema = z.object({
  serviceId: z.coerce.number().int().positive(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  time: z.string().regex(/^\d{2}:\d{2}$/),
  customerName: z.string().trim().min(2, "Ingresá tu nombre").max(100),
  customerPhone: z.string().trim().regex(phoneRegex, "Ingresá un WhatsApp válido").max(25),
  customerEmail: z.string().trim().email("Ingresá un email válido").max(150),
  notes: z.string().trim().max(500).optional().default(""),
  acceptPolicy: z.literal(true, { errorMap: () => ({ message: "Tenés que aceptar la política de tolerancia" }) }),
  website: z.string().max(0).optional().or(z.literal("")),
});

export const loginSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(1),
});

export const serviceSchema = z.object({
  name: z.string().trim().min(2).max(100),
  description: z.string().trim().max(500).default(""),
  duration_min: z.coerce.number().int().min(10).max(600),
  price_ars: z.coerce.number().int().min(0).nullable().optional(),
  active: z.coerce.boolean().default(true),
  sort_order: z.coerce.number().int().default(0),
});

export const testimonialSchema = z.object({
  author: z.string().trim().min(2).max(100),
  text: z.string().trim().min(5).max(500),
  rating: z.coerce.number().int().min(1).max(5).default(5),
  active: z.coerce.boolean().default(true),
});
