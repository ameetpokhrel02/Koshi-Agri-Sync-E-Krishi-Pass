import { create } from "zustand";
import { persist } from "zustand/middleware";

export type Locale = "en" | "ne";
export type UserRole =
  | "OPERATOR"
  | "INSPECTOR"
  | "MUNICIPAL_ADMIN"
  | "WHOLESALER"
  | "SUPER_ADMIN";

export interface AuthUser {
  id: string;
  full_name_en: string;
  full_name_ne: string;
  phone: string;
  email?: string | null;
  role: UserRole;
  municipality_id: string;
  municipality_name_en?: string;
  municipality_name_ne?: string;
  ward_no?: number;
  hub_or_gate_name?: string;
  pan_vat_no?: string;
}

interface AppState {
  locale: Locale;
  isOnline: boolean;
  queuedCount: number;
  isSyncing: boolean;
  accessToken: string | null;
  user: AuthUser | null;
  rememberMe: boolean;
  rememberedPhone: string;
  rememberedEmail: string;
  setLocale: (locale: Locale) => void;
  toggleLocale: () => void;
  setOnline: (online: boolean) => void;
  setQueuedCount: (count: number) => void;
  setIsSyncing: (syncing: boolean) => void;
  setRememberMe: (remember: boolean, phone?: string) => void;
  setAuth: (token: string, user: AuthUser) => void;
  logout: () => void;
}

export const useAppStore = create<AppState>()(
  persist(
    (set) => ({
      locale: "en",
      isOnline: true,
      queuedCount: 0,
      isSyncing: false,
      accessToken: null,
      user: null,
      rememberMe: true,
      rememberedPhone: "9800000001",
      rememberedEmail: "operator.laligurans@agrisync.koshi.gov.np",
      setLocale: (locale) => set({ locale }),
      toggleLocale: () =>
        set((s) => ({ locale: s.locale === "en" ? "ne" : "en" })),
      setOnline: (isOnline) => set({ isOnline }),
      setQueuedCount: (queuedCount) => set({ queuedCount }),
      setIsSyncing: (isSyncing) => set({ isSyncing }),
      setRememberMe: (rememberMe, identifier) =>
        set((s) => ({
          rememberMe,
          rememberedPhone: rememberMe ? identifier ?? s.rememberedPhone : "",
          rememberedEmail: rememberMe ? identifier ?? s.rememberedEmail : "",
        })),
      setAuth: (accessToken, user) =>
        set((s) => ({
          accessToken,
          user,
          rememberedPhone: s.rememberMe ? user.phone : "",
          rememberedEmail: s.rememberMe ? user.email ?? s.rememberedEmail : "",
        })),
      logout: () => set({ accessToken: null, user: null }),
    }),
    {
      name: "koshi-agrisync-store",
      partialize: (state) => ({
        locale: state.locale,
        accessToken: state.accessToken,
        user: state.user,
        rememberMe: state.rememberMe,
        rememberedPhone: state.rememberedPhone,
        rememberedEmail: state.rememberedEmail,
      }),
    }
  )
);
