import { auth } from "../config/firebase";

const API = (import.meta.env.VITE_ONESAY_DRIVE_API_URL || "http://localhost:8080").replace(/\/$/, "");

export async function uploadPublicContentImage(type, file) {
  if (!file) return "";
  const allowed = ["image/jpeg", "image/png", "image/webp"];
  if (!allowed.includes(file.type)) throw new Error("Gambar harus berformat JPG, PNG, atau WEBP.");
  if (file.size > 5 * 1024 * 1024) throw new Error("Ukuran gambar maksimal 5 MB.");
  const user = auth.currentUser;
  if (!user) throw new Error("Sesi login berakhir. Silakan login kembali.");
  const token = await user.getIdToken();
  const body = new FormData(); body.append("asset", file);
  const response = await fetch(`${API}/public-content/assets/${encodeURIComponent(type)}`, { method: "POST", headers: { Authorization: `Bearer ${token}` }, body });
  const data = await response.json().catch(() => ({}));
  if (!response.ok || !data.success || !data.url) throw new Error(data.message || "Gagal mengunggah gambar.");
  return data.url;
}
