export type DispatchStage =
  | "packed"
  | "eway_generated"
  | "dispatched"
  | "in_transit"
  | "delivered"
  | "installed";

export interface DispatchStageEvent {
  stage: DispatchStage;
  at: string;
  note?: string;
}

export interface TeamAssigneeOption {
  user_id: string;
  full_name: string;
  username: string | null;
  role: "admin" | "worker";
}

export interface SiteWorkRow {
  id: string;
  tracking_token: string;
  dispatch_number: string;
  invoice_id: string | null;
  ebn: string;
  customer_name: string;
  customer_phone: string;
  customer_whatsapp: string;
  site_address: string;
  dispatch_from: string;
  items_summary: string;
  stage: DispatchStage;
  stage_history: DispatchStageEvent[];
  notes: string;
  delivery_otp?: string;
  delivery_otp_verified_at?: string | null;
  expected_delivery_window?: string;
  maturity_at?: string | null;
  overdue_notified_at?: string | null;
  assigned_to?: string | null;
  assigned_by?: string | null;
  whatsapp_notified_at: string | null;
  dispatched_at: string | null;
  delivered_at: string | null;
  customer_rating: number | null;
  customer_feedback: string;
  rated_at: string | null;
  created_at: string;
  updated_at: string;
}

export const SITE_WORK_STAGES: Array<{
  key: DispatchStage;
  label: string;
  customerLabel: string;
}> = [
  { key: "packed", label: "Work Scheduled", customerLabel: "Site Work Scheduled" },
  { key: "eway_generated", label: "Staff Assigned", customerLabel: "Solar Technician Assigned" },
  { key: "dispatched", label: "Team En Route", customerLabel: "Team On the Way to Site" },
  { key: "in_transit", label: "Work In Progress", customerLabel: "Solar Site Work In Progress" },
  { key: "delivered", label: "Ready for OTP Check", customerLabel: "Inspection & OTP Verification Ready" },
  { key: "installed", label: "Work Completed", customerLabel: "Solar Site Work Completed" },
];

export function stageIndex(stage: DispatchStage): number {
  const idx = SITE_WORK_STAGES.findIndex((s) => s.key === stage);
  return idx >= 0 ? idx : 0;
}

export function nextStageAfter(stage: DispatchStage): DispatchStage | null {
  const idx = stageIndex(stage);
  return idx < SITE_WORK_STAGES.length - 1 ? SITE_WORK_STAGES[idx + 1].key : null;
}

export function stageLabel(stage: DispatchStage): string {
  return SITE_WORK_STAGES.find((s) => s.key === stage)?.label ?? stage;
}

export function isSiteWorkCompleted(
  row: Pick<SiteWorkRow, "stage" | "delivery_otp_verified_at">
): boolean {
  return row.stage === "installed" || Boolean(row.delivery_otp_verified_at);
}

export function isSiteWorkOverdue(
  row: Pick<SiteWorkRow, "stage" | "delivery_otp_verified_at" | "maturity_at">,
  nowMs: number = Date.now()
): boolean {
  if (isSiteWorkCompleted(row) || !row.maturity_at) return false;
  const due = new Date(row.maturity_at).getTime();
  return Number.isFinite(due) && due < nowMs;
}

export function autoTargetStageFor(
  row: Pick<
    SiteWorkRow,
    "stage" | "delivery_otp_verified_at" | "assigned_to" | "created_at" | "dispatched_at" | "maturity_at"
  >,
  nowMs: number = Date.now(),
  isWorkerSession = false
): { target: DispatchStage; note: string } | null {
  if (isSiteWorkCompleted(row) || !row.assigned_to) return null;

  const createdMs = new Date(row.created_at).getTime();
  if (row.stage === "packed" || row.stage === "eway_generated") {
    if (isWorkerSession || (Number.isFinite(createdMs) && nowMs - createdMs >= 10 * 60_000)) {
      return {
        target: "dispatched",
        note: "Auto-progressed: Team On the Way to Site after technician assignment",
      };
    }
    return null;
  }

  if (row.stage === "dispatched" && row.maturity_at) {
    const dueMs = new Date(row.maturity_at).getTime();
    const refMs = new Date(row.dispatched_at || row.created_at).getTime();
    if (
      Number.isFinite(dueMs) &&
      nowMs >= dueMs - 90 * 60_000 &&
      Number.isFinite(refMs) &&
      nowMs - refMs >= 15 * 60_000
    ) {
      return {
        target: "in_transit",
        note: "Auto-progressed: Solar Site Work In Progress (Scheduled Window)",
      };
    }
  }

  return null;
}

export function buildWhatsAppOverdueCustomerUrl(
  row: Pick<
    SiteWorkRow,
    | "customer_name"
    | "customer_phone"
    | "customer_whatsapp"
    | "dispatch_number"
    | "items_summary"
    | "expected_delivery_window"
    | "tracking_token"
  >,
  origin: string,
  assigneeName?: string
): string {
  const workDesc = row.items_summary ? `${row.dispatch_number} (${row.items_summary})` : row.dispatch_number;
  const lines = [
    `Kathir Solar Priority Update: Your solar site work ${workDesc} for ${row.customer_name} missed its scheduled window (${row.expected_delivery_window || "today"}) and is prioritized for immediate completion.`,
    assigneeName ? `Assigned Technician: ${assigneeName}` : null,
    `Track live status & verify completion OTP once finished: ${trackingUrlFor(row.tracking_token, origin)}`,
  ].filter(Boolean);

  return buildWaHref(row.customer_whatsapp || row.customer_phone, lines.join("\n"));
}

export function normalizeWhatsAppDigits(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (digits.length === 10) return `91${digits}`;
  if (digits.startsWith("0") && digits.length === 11) return `91${digits.slice(1)}`;
  return digits;
}

function buildWaHref(phone: string, message: string): string {
  return `https://wa.me/${normalizeWhatsAppDigits(phone)}?text=${encodeURIComponent(message)}`;
}

export function trackingUrlFor(token: string, origin: string): string {
  return `${origin.replace(/\/$/, "")}/track/${token}`;
}

export function buildWhatsAppScheduleUrl(
  row: Pick<
    SiteWorkRow,
    | "customer_name"
    | "customer_phone"
    | "customer_whatsapp"
    | "dispatch_number"
    | "items_summary"
    | "expected_delivery_window"
    | "site_address"
    | "tracking_token"
  >,
  origin: string,
  assigneeName?: string
): string {
  const workDesc = row.items_summary ? `${row.dispatch_number} (${row.items_summary})` : row.dispatch_number;
  const windowText = row.expected_delivery_window?.trim() || "by 7pm today";
  const lines = [
    `Kathir Solar Update: Solar site work ${workDesc} for ${row.customer_name} will be completed ${windowText}.`,
    assigneeName ? `Assigned Technician: ${assigneeName}` : null,
    `Site: ${row.site_address}`,
    `Track: ${trackingUrlFor(row.tracking_token, origin)}`,
  ].filter(Boolean);

  return buildWaHref(row.customer_whatsapp || row.customer_phone, lines.join("\n"));
}

export function buildWhatsAppOtpUrl(
  row: Pick<
    SiteWorkRow,
    | "customer_name"
    | "customer_phone"
    | "customer_whatsapp"
    | "dispatch_number"
    | "items_summary"
    | "delivery_otp"
  >
): string {
  const otp = row.delivery_otp || "------";
  const workDesc = row.items_summary || "Solar Site Work";
  const msg =
    `Kathir Solar Update: OTP ${otp} for your site work ${workDesc} with tracking id ${row.dispatch_number}. ` +
    `Share the OTP only after checking for damages, incomplete work or missing items. ` +
    `Work cannot be reopened as unverified once OTP is accepted except for service defects.`;

  return buildWaHref(row.customer_whatsapp || row.customer_phone, msg);
}

export function buildWhatsAppCompletedRatingUrl(
  row: Pick<
    SiteWorkRow,
    | "customer_name"
    | "customer_phone"
    | "customer_whatsapp"
    | "dispatch_number"
    | "tracking_token"
  >,
  origin: string
): string {
  const msg = [
    `Kathir Solar Update: Hi ${row.customer_name}, your solar site work (${row.dispatch_number}) has been successfully completed!`,
    ``,
    `Please take a moment to share your feedback & rate us (1-5 stars):`,
    trackingUrlFor(row.tracking_token, origin),
    ``,
    `Confidential Notice: Your feedback goes directly to Kathir Solar Admin / Management only and is not shared with field workers.`,
    `Thank you for choosing Kathir Solar!`,
  ].join("\n");

  return buildWaHref(row.customer_whatsapp || row.customer_phone, msg);
}

export function haversineMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function extractSiteCoords(
  row: Pick<SiteWorkRow, "stage_history">
): { lat: number; lng: number } | null {
  if (!Array.isArray(row.stage_history)) return null;
  for (let i = row.stage_history.length - 1; i >= 0; i -= 1) {
    const note = row.stage_history[i]?.note || "";
    const match = note.match(/SITE_COORDS:\s*(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)/);
    if (match) {
      const lat = Number(match[1]);
      const lng = Number(match[2]);
      if (Number.isFinite(lat) && Number.isFinite(lng)) return { lat, lng };
    }
  }
  return null;
}

export function hasHistoryFlag(
  row: Pick<SiteWorkRow, "stage_history">,
  flag: string
): boolean {
  if (!Array.isArray(row.stage_history)) return false;
  return row.stage_history.some((ev) => (ev.note || "").includes(flag));
}

export function buildWhatsAppTechnicianArrivedUrl(
  row: Pick<
    SiteWorkRow,
    | "customer_name"
    | "customer_phone"
    | "customer_whatsapp"
    | "dispatch_number"
    | "site_address"
    | "tracking_token"
  >,
  origin: string,
  assigneeName?: string
): string {
  const trackUrl = trackingUrlFor(row.tracking_token, origin);
  const lines = [
    `Kathir Solar Arrival Alert: Hi ${row.customer_name}, our Solar Technician${assigneeName ? ` (${assigneeName})` : ""} has arrived near your solar site (${row.site_address} · Ref: ${row.dispatch_number}).`,
    ``,
    `Please confirm technician arrival (Arrived / Not Arrived) using your tracking link:`,
    trackUrl,
    ``,
    `Once you select Arrived, work in progress status & your 6-digit Completion OTP will activate.`,
  ];
  return buildWaHref(row.customer_whatsapp || row.customer_phone, lines.join("\n"));
}

export function buildWhatsAppWorkInProgressOtpUrl(
  row: Pick<
    SiteWorkRow,
    | "customer_name"
    | "customer_phone"
    | "customer_whatsapp"
    | "dispatch_number"
    | "items_summary"
    | "delivery_otp"
    | "tracking_token"
  >,
  origin: string
): string {
  const otp = row.delivery_otp || "------";
  const workDesc = row.items_summary || "Solar Site Work";
  const lines = [
    `Kathir Solar Work In Progress: Hi ${row.customer_name}, thank you for confirming technician arrival! Your solar work (${row.dispatch_number} · ${workDesc}) is now IN PROGRESS.`,
    ``,
    `Completion OTP: ${otp}`,
    `Share this OTP with the technician ONLY after verifying the completed installation.`,
    `Track live status: ${trackingUrlFor(row.tracking_token, origin)}`,
  ];
  return buildWaHref(row.customer_whatsapp || row.customer_phone, lines.join("\n"));
}
