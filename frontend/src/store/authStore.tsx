import { create } from "zustand";
import { api,getCsrfCookie } from "../config/axiosInstance";
import { isUserRole, type UserRole } from "../types/userRole";

interface User {
  id: number;
  name: string;
  email: string;
  role: string;
}

interface RegisterData {
  name: string;
  email: string;
  password: string;
  password_confirmation: string;
}

interface AuthState {
  user: User | null;
  userRole: UserRole | null;
  isAuthenticated: boolean;
  isCheckingAuth: boolean;
  checkAuth: () => Promise<void>;
  login: (email: string, password: string) => Promise<void>;
  register: (data: RegisterData) => Promise<void>;
  clearAuth: () => Promise<void>;
  clearAuthLocal: () => void;
}

const signedOutState = { user: null, userRole: null, isAuthenticated: false };

let checkAuthPromise: Promise<void> | null = null;

export const useAuthStore = create<AuthState>((set, get) => ({
  ...signedOutState,
  isCheckingAuth: true,

  checkAuth: () => {
    checkAuthPromise ??= (async () => {
      try {
        const { data } = await api.get<User>("/api/user");
        if (isUserRole(data.role)) {
          set({ user: data, userRole: data.role, isAuthenticated: true });
        } else {
          set(signedOutState);
        }
      } catch {
        set(signedOutState);
      } finally {
        set({ isCheckingAuth: false });
        checkAuthPromise = null;
      }
    })();

    return checkAuthPromise;
  },

  login: async (email, password) => {
    await getCsrfCookie();
    try {
  await api.post("/login", { email, password });
    await get().checkAuth();
    } catch(error) {
 console.warn("Logout request failed:", error);
    }
  
    if (!get().isAuthenticated) throw new Error("Could not load your account");
  },

  register: async (data) => {
    await getCsrfCookie();
    await api.post("/register", data);
    await get().checkAuth();
  },

  clearAuth: async () => {
    try {
      await api.post("/logout");
    } catch (error) {
      console.warn("Logout request failed:", error);
    } finally {
      get().clearAuthLocal();
    }
  },

  clearAuthLocal: () => set(signedOutState),
}));