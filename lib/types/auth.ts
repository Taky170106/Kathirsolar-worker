export type UserRole = "admin" | "worker";
export type AccountStatus = "pending" | "active" | "disabled";
export type AppLanguage = "en" | "ta";

export interface AccountProfile {
  user_id: string;
  username: string;
  full_name: string;
  email: string;
  phone: string | null;
  role: UserRole;
  status: AccountStatus;
  has_pin: boolean;
  last_login_at: string | null;
  created_at: string;
  employee_code?: string;
  designation?: string;
  department?: string;
  address?: string;
  emergency_contact?: string;
  joining_date?: string;
  notes?: string;
  profile_completed?: boolean;
  preferred_language?: AppLanguage;
  requested_role?: UserRole;
}

export interface AccessState {
  profile: AccountProfile | null;
  initial_admin_available: boolean;
  has_biometrics: boolean;
}

export interface WorkerFeedbackItem {
  id: string;
  user_id: string;
  category: string;
  rating: number;
  subject: string;
  message: string;
  status: "submitted" | "reviewed" | "resolved";
  created_at: string;
}
