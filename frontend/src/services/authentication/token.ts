{/* import { authApi } from "./authApi";

export const refreshToken = async (): Promise<{
  access_token: string;
  role?: string;
} | null> => {
  try {
    return await authApi.post("/refresh-token");
  } catch (error: any) {
    if (error.response?.status === 401) {
      return null;
    }
    throw error;
  }
};*/}


