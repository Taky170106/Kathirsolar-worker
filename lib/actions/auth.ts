"use server";

import { headers } from "next/headers";
import { z } from "zod";
import { createServerSupabaseClient } from "@/lib/supabase-server";

export type ActionResult<T = undefined> =
  | { ok: true; data?: T }
  | { ok: false; error: string; field?: "identifier" | "password" };

const USERNAME_RE = /^[a-z0-9._-]{3,32}$/;

const signInSchema = z.object({
  identifier: z.string().trim().min(1),
  password: z.string().min(1),
});

const workerSignupSchema = z
  .object({
    username: z
      .string()
      .trim()
      .toLowerCase()
      .regex(
        USERNAME_RE,
        "Username must be 3-32 characters using letters, numbers, dots, underscores, or hyphens."
      ),
    fullName: z.string().trim().min(2, "Enter your full name.").max(120),
    email: z.string().trim().email("Enter a valid email address."),
    phone: z.string().trim().min(7, "Enter a valid phone number.").max(30),
    designation: z.string().trim().min(2, "Enter your job role / designation.").max(80),
    department: z.string().trim().max(80).optional().default(""),
    employeeCode: z.string().trim().max(40).optional().default(""),
    joiningDate: z.string().trim().max(40).optional().default(""),
    emergencyContact: z.string().trim().max(120).optional().default(""),
    address: z.string().trim().min(4, "Enter your full address.").max(500),
    notes: z.string().trim().max(1000).optional().default(""),
    password: z
      .string()
      .min(8, "Password must be at least 8 characters using letters, numbers, or symbols.")
      .max(128),
    confirmPassword: z.string(),
  })
  .refine((v) => v.password === v.confirmPassword, {
    message: "Passwords do not match.",
    path: ["confirmPassword"],
  });

const workerProfileSchema = z.object({
  full_name: z.string().trim().min(2, "Full name is required.").max(120),
  phone: z.string().trim().min(7, "Phone number is required.").max(30),
  employee_code: z.string().trim().max(40).optional().default(""),
  designation: z.string().trim().min(2, "Designation is required.").max(80),
  department: z.string().trim().max(80).optional().default(""),
  address: z.string().trim().min(4, "Address is required.").max(500),
  emergency_contact: z.string().trim().max(120).optional().default(""),
  joining_date: z.string().trim().max(40).optional().default(""),
  notes: z.string().trim().max(1000).optional().default(""),
});

const feedbackSchema = z.object({
  category: z.string().trim().min(1).max(60),
  rating: z.number().int().min(1).max(5),
  subject: z.string().trim().min(2, "Enter a feedback subject.").max(160),
  message: z.string().trim().min(4, "Enter your feedback message.").max(2000),
});

async function requestOrigin() {
  const headerStore = await headers();
  const host =
    headerStore.get("x-forwarded-host")?.split(",")[0]?.trim() ||
    headerStore.get("host")?.split(",")[0]?.trim() ||
    "localhost:3001";
  const proto =
    headerStore.get("x-forwarded-proto")?.split(",")[0]?.trim() ||
    (host.startsWith("localhost") || host.startsWith("127.0.0.1") ? "http" : "https");
  return `${proto}://${host}`;
}

export async function signInWorker(
  input: z.infer<typeof signInSchema>
): Promise<ActionResult<{ redirectTo: string }>> {
  const parsed = signInSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "Enter your worker username/email and password." };
  }

  try {
    const supabase = await createServerSupabaseClient();
    const { data: resolved, error: resolveErr } = await supabase.rpc("resolve_login_email", {
      p_identifier: parsed.data.identifier,
    });

    if (resolveErr || !resolved) {
      return {
        ok: false,
        error: "Invalid worker username or email. Account not found.",
        field: "identifier",
      };
    }

    const { error } = await supabase.auth.signInWithPassword({
      email: resolved,
      password: parsed.data.password,
    });

    if (error) {
      const rawMsg = error.message && error.message !== "{}" ? error.message : "";
      if (/invalid login credentials/i.test(rawMsg)) {
        return {
          ok: false,
          error: "Invalid password. Please check your password and try again.",
          field: "password",
        };
      }
      if (/email not confirmed/i.test(rawMsg)) {
        return {
          ok: false,
          error: "Email not confirmed yet. Check your inbox or ask Admin.",
          field: "identifier",
        };
      }
      return {
        ok: false,
        error: rawMsg || "Invalid password. Please check your password and try again.",
        field: "password",
      };
    }

    const { data: access } = await supabase.rpc("get_access_state");
    const profile = access?.profile;

    if (!profile) {
      return { ok: true, data: { redirectTo: "/pending" } };
    }

    const origin = await requestOrigin();
    const isLocalOrigin = origin.includes("localhost") || origin.includes("127.0.0.1");
    const envCrmUrl = (process.env.NEXT_PUBLIC_CRM_URL || "").trim().replace(/\/$/, "");
    const crmUrl =
      envCrmUrl && (isLocalOrigin || !envCrmUrl.includes("localhost"))
        ? envCrmUrl
        : isLocalOrigin
        ? "http://localhost:3000"
        : "https://kathir-solar-crm.vercel.app";
    const emailLower = (profile.email || resolved || "").toLowerCase();

    if (profile.role === "admin" || emailLower.includes(".staff@")) {
      await supabase.auth.signOut();
      if (crmUrl) {
        return {
          ok: true,
          data: {
            redirectTo: `${crmUrl}/login?username=${encodeURIComponent(profile.username || parsed.data.identifier)}`,
          },
        };
      }
      return {
        ok: false,
        error: "Admin & Staff accounts must sign in at the main KSCRM portal.",
      };
    }

    if (profile.status !== "active") {
      return { ok: true, data: { redirectTo: "/pending" } };
    }

    return { ok: true, data: { redirectTo: "/site-work" } };
  } catch (err) {
    const raw = err instanceof Error ? err.message : "";
    return {
      ok: false,
      error: raw && raw !== "{}" ? raw : "Unable to reach Supabase right now. Check connection and retry.",
    };
  }
}

export async function signUpWorker(
  input: z.input<typeof workerSignupSchema>
): Promise<ActionResult<{ confirmationRequired: boolean }>> {
  const parsed = workerSignupSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message || "Invalid profile details." };
  }

  const supabase = await createServerSupabaseClient();
  const { data: availability } = await supabase.rpc("check_signup_availability", {
    p_username: parsed.data.username,
    p_email: parsed.data.email,
  });

  if (availability) {
    if (availability.username_available === false) {
      return { ok: false, error: "That username is already taken." };
    }
    if (availability.email_available === false) {
      return { ok: false, error: "An account with this email already exists. Try signing in." };
    }
  }

  const origin = await requestOrigin();
  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      emailRedirectTo: `${origin}/auth/callback?next=/pending`,
      data: {
        username: parsed.data.username,
        full_name: parsed.data.fullName,
        phone: parsed.data.phone,
        employee_code: "",
        designation: parsed.data.designation,
        department: parsed.data.department || "",
        address: parsed.data.address,
        emergency_contact: parsed.data.emergencyContact || "",
        joining_date: parsed.data.joiningDate || "",
        notes: parsed.data.notes || "",
        requested_role: "worker",
      },
    },
  });

  if (error) {
    const rawMsg = error.message || "";
    if (/database error saving new user/i.test(rawMsg)) {
      return {
        ok: false,
        error:
          "Database rejected signup: apply migration 20261228_worker_username_flexible_length.sql in Supabase SQL Editor (or try a unique username/email).",
      };
    }
    if (/confirmation email|sending.*email|rate limit|smtp/i.test(rawMsg)) {
      return {
        ok: false,
        error:
          "Supabase confirmation email failed (email rate limit / SMTP). In Supabase → Authentication → Providers → Email, turn OFF 'Confirm email' (Admin approval still protects login) or set up Custom SMTP.",
      };
    }
    return { ok: false, error: rawMsg || "Could not create worker account." };
  }

  return { ok: true, data: { confirmationRequired: !data.session } };
}

export async function signOutWorker() {
  const supabase = await createServerSupabaseClient();
  await supabase.rpc("log_my_event", { p_event_type: "logout" });
  await supabase.auth.signOut();
  return { ok: true as const };
}

export async function updateMyWorkerProfile(
  input: z.infer<typeof workerProfileSchema>
): Promise<ActionResult> {
  const parsed = workerProfileSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message || "Invalid profile details." };
  }

  const supabase = await createServerSupabaseClient();
  const { data: access } = await supabase.rpc("get_access_state");
  const currentCode =
    ((access as { profile?: { employee_code?: string } } | null)?.profile?.employee_code || "").trim();

  const { error } = await supabase.rpc("update_my_worker_profile", {
    p_full_name: parsed.data.full_name,
    p_phone: parsed.data.phone,
    p_employee_code: currentCode,
    p_designation: parsed.data.designation,
    p_department: parsed.data.department || "",
    p_address: parsed.data.address,
    p_emergency_contact: parsed.data.emergency_contact || "",
    p_joining_date: parsed.data.joining_date || "",
    p_notes: parsed.data.notes || "",
  });

  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

export async function submitWorkerFeedback(
  input: z.infer<typeof feedbackSchema>
): Promise<ActionResult<{ id: string; created_at: string }>> {
  const parsed = feedbackSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message || "Invalid feedback." };
  }

  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Sign in required." };

  const { data, error } = await supabase
    .from("worker_feedback")
    .insert({
      user_id: user.id,
      category: parsed.data.category,
      rating: parsed.data.rating,
      subject: parsed.data.subject,
      message: parsed.data.message,
      status: "submitted",
    })
    .select("id, created_at")
    .single();

  if (error) return { ok: false, error: error.message };

  await supabase.rpc("log_my_event", { p_event_type: "feedback_submitted" });
  return { ok: true, data: data as { id: string; created_at: string } };
}

export async function setWorkerPin(input: {
  hasPin: boolean;
  currentPin?: string;
  newPin: string;
}): Promise<ActionResult> {
  if (!/^\d{6}$/.test(input.newPin)) {
    return { ok: false, error: "PIN must be 6 digits." };
  }

  const supabase = await createServerSupabaseClient();
  if (input.hasPin) {
    const { data, error } = await supabase.rpc("change_my_pin", {
      p_current_pin: input.currentPin || "",
      p_new_pin: input.newPin,
    });
    if (error || data === false) {
      return { ok: false, error: error?.message || "Current PIN did not match." };
    }
    return { ok: true };
  }

  const { error } = await supabase.rpc("set_my_pin", { p_pin: input.newPin });
  if (error) return { ok: false, error: error.message };
  return { ok: true };
}
