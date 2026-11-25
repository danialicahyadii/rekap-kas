import axios from "axios";

export const api = axios.create({
  baseURL: "/api",
  headers: { "Content-Type": "application/json" },
  timeout: 15000,
});

export function getErrorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as { error?: string } | undefined;
    if (data?.error) return data.error;
    if (error.code === "ERR_NETWORK") {
      return "Tidak dapat terhubung ke server. Pastikan aplikasinya sudah berjalan.";
    }
    return error.message;
  }

  return "Terjadi kesalahan. Silakan coba lagi.";
}
