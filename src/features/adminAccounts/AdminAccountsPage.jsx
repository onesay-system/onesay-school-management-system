import { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  KeyRound,
  LoaderCircle,
  Plus,
  RefreshCw,
  ShieldCheck,
  UserCog,
  UserPlus,
  Users,
} from "lucide-react";
import "./adminAccounts.css";

const API_BASE = import.meta.env.VITE_ONESAY_DRIVE_API_URL || "http://localhost:8080";

const ROLE_OPTIONS = [
  { value: "admin_gtk", label: "Admin GTK" },
  { value: "waka_sarpras", label: "Admin Sarpras" },
  { value: "waka_kurikulum", label: "Admin Kurikulum" },
  { value: "waka_kesiswaan", label: "Admin Peserta Didik" },
];

const ROLE_LABELS = Object.fromEntries(ROLE_OPTIONS.map((item) => [item.value, item.label]));

async function apiRequest(user, path, options = {}) {
  if (!user) throw new Error("Sesi Admin Induk tidak ditemukan. Silakan login ulang.");
  const token = await user.getIdToken();
  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...options.headers,
    },
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok || result.success === false) {
    throw new Error(result.message || `Permintaan gagal (HTTP ${response.status}).`);
  }
  return result;
}

function generateTemporaryPassword() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%";
  const bytes = new Uint8Array(18);
  window.crypto.getRandomValues(bytes);
  return Array.from(bytes, (byte) => alphabet[byte % alphabet.length]).join("");
}

function formatDate(value) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("id-ID", { dateStyle: "medium" }).format(date);
}

export default function AdminAccountsPage({ user, onBack }) {
  const [accounts, setAccounts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState({ type: "", text: "" });
  const [showCreate, setShowCreate] = useState(false);
  const [resetTarget, setResetTarget] = useState(null);
  const [temporaryPassword, setTemporaryPassword] = useState("");
  const [form, setForm] = useState({ nama: "", username: "", role: "admin_gtk", temporaryPassword: "" });

  const loadAccounts = useCallback(async () => {
    setLoading(true);
    try {
      const result = await apiRequest(user, "/admin/accounts", { method: "GET", cache: "no-store" });
      setAccounts(Array.isArray(result.accounts) ? result.accounts : []);
    } catch (error) {
      setFeedback({ type: "error", text: error.message });
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => { loadAccounts(); }, [loadAccounts]);

  const createAccount = async (event) => {
    event.preventDefault();
    setFeedback({ type: "", text: "" });
    if (form.temporaryPassword.length < 12) {
      setFeedback({ type: "error", text: "Password sementara minimal 12 karakter." });
      return;
    }
    setSaving(true);
    try {
      await apiRequest(user, "/admin/accounts", {
        method: "POST",
        body: JSON.stringify({
          nama: form.nama.trim(),
          username: form.username.trim().toLowerCase(),
          role: form.role,
          temporaryPassword: form.temporaryPassword,
        }),
      });
      setFeedback({ type: "success", text: "Akun administrator berhasil dibuat. Simpan password sementara dan sampaikan melalui jalur aman." });
      setForm({ nama: "", username: "", role: "admin_gtk", temporaryPassword: "" });
      setShowCreate(false);
      await loadAccounts();
    } catch (error) {
      setFeedback({ type: "error", text: error.message });
    } finally {
      setSaving(false);
    }
  };

  const resetPassword = async (event) => {
    event.preventDefault();
    if (!resetTarget || temporaryPassword.length < 12) {
      setFeedback({ type: "error", text: "Password sementara minimal 12 karakter." });
      return;
    }
    setSaving(true);
    try {
      const result = await apiRequest(user, `/admin/accounts/${encodeURIComponent(resetTarget.uid)}/password`, {
        method: "PATCH",
        body: JSON.stringify({ temporaryPassword }),
      });
      setFeedback({ type: "success", text: `${result.message || "Password berhasil diatur ulang."} Berikan password baru melalui jalur aman.` });
      setResetTarget(null);
      setTemporaryPassword("");
    } catch (error) {
      setFeedback({ type: "error", text: error.message });
    } finally {
      setSaving(false);
    }
  };

  const changeStatus = async (account) => {
    const nextStatus = account.status === "aktif" ? "nonaktif" : "aktif";
    const action = nextStatus === "aktif" ? "mengaktifkan" : "menonaktifkan";
    if (!window.confirm(`Yakin ingin ${action} akun ${account.nama || account.username}?`)) return;
    setSaving(true);
    setFeedback({ type: "", text: "" });
    try {
      const result = await apiRequest(user, `/admin/accounts/${encodeURIComponent(account.uid)}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status: nextStatus }),
      });
      setFeedback({ type: "success", text: result.message || "Status akun diperbarui." });
      await loadAccounts();
    } catch (error) {
      setFeedback({ type: "error", text: error.message });
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="admin-accounts-page">
      <div className="admin-accounts-topbar">
        <button
          type="button"
          className="admin-accounts-back"
          onClick={() => (typeof onBack === "function" ? onBack() : window.history.back())}
          aria-label="Kembali ke portal ONESAY"
        >
          <ArrowLeft size={17} strokeWidth={2.4} />
          <span>Kembali ke Portal</span>
        </button>
        <span className="admin-accounts-topbar-label">ONESAY • ADMINISTRATION</span>
      </div>

      <div className="admin-accounts-heading">
        <div>
          <span className="admin-accounts-eyebrow">KONTROL AKSES ONESAY</span>
          <h1>Manajemen Akun Administrator</h1>
          <p>Buat dan kelola akun administrator modul untuk sekolah ini.</p>
        </div>
        <div className="admin-accounts-heading-actions">
          <button type="button" className="admin-accounts-primary" onClick={() => { setShowCreate((value) => !value); setFeedback({ type: "", text: "" }); }}>
            {showCreate ? <Plus className="rotate-plus" size={17} /> : <UserPlus size={17} />}
            {showCreate ? "Tutup Form" : "Tambah Administrator"}
          </button>
        </div>
      </div>

      <div className="admin-accounts-summary">
        <div className="admin-accounts-summary-icon"><Users size={24} /></div>
        <div><span>Total akun administrator modul</span><strong>{accounts.length}</strong></div>
        <div className="admin-accounts-summary-note"><ShieldCheck size={17} /> Dikelola oleh Admin Induk</div>
      </div>

      {feedback.text && (
        <div className={`admin-accounts-feedback ${feedback.type}`} role="status">
          {feedback.type === "success" ? <CheckCircle2 size={18} /> : <AlertCircle size={18} />}
          <span>{feedback.text}</span>
        </div>
      )}

      {showCreate && (
        <form className="admin-account-form" onSubmit={createAccount}>
          <div className="admin-account-form-title"><UserPlus size={20} /><div><h2>Buat Akun Administrator</h2><p>Username digunakan untuk login pada portal sesuai peran.</p></div></div>
          <div className="admin-account-form-grid">
            <label><span>Nama Lengkap</span><input required maxLength={100} value={form.nama} onChange={(e) => setForm({ ...form, nama: e.target.value })} placeholder="Nama administrator" /></label>
            <label><span>Username</span><input required minLength={3} maxLength={32} pattern="[a-zA-Z0-9][a-zA-Z0-9._-]{2,31}" value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value.toLowerCase() })} placeholder="contoh: admin.gtk" autoComplete="off" /></label>
            <label><span>Hak Akses</span><select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>{ROLE_OPTIONS.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select></label>
            <label className="admin-account-password-field"><span>Password Sementara (minimal 12 karakter)</span><div><input required minLength={12} maxLength={128} value={form.temporaryPassword} onChange={(e) => setForm({ ...form, temporaryPassword: e.target.value })} placeholder="Buat password sementara" autoComplete="new-password" /><button type="button" onClick={() => setForm({ ...form, temporaryPassword: generateTemporaryPassword() })}>Buat Otomatis</button></div></label>
          </div>
          <div className="admin-account-form-footer"><span>Password tidak ditampilkan kembali setelah form ditutup.</span><button type="submit" disabled={saving}>{saving ? <LoaderCircle className="admin-spin" size={17} /> : <Plus size={17} />}{saving ? "Membuat akun..." : "Simpan Akun"}</button></div>
        </form>
      )}

      {resetTarget && (
        <form className="admin-account-reset" onSubmit={resetPassword}>
          <div><KeyRound size={19} /><strong>Reset password: {resetTarget.nama || resetTarget.username}</strong></div>
          <label><span>Password sementara baru</span><input required minLength={12} maxLength={128} value={temporaryPassword} onChange={(e) => setTemporaryPassword(e.target.value)} placeholder="Minimal 12 karakter" autoComplete="new-password" /></label>
          <button type="button" className="admin-accounts-secondary" onClick={() => { setResetTarget(null); setTemporaryPassword(""); }}>Batal</button>
          <button type="submit" className="admin-accounts-primary" disabled={saving}>{saving ? "Memproses..." : "Simpan Password"}</button>
        </form>
      )}

      <div className="admin-accounts-table-card">
        <div className="admin-accounts-table-heading"><div><UserCog size={20} /><div><h2>Daftar Administrator</h2><p>Akun yang terdaftar pada sekolah ini.</p></div></div><button onClick={loadAccounts} disabled={loading}><RefreshCw size={16} className={loading ? "admin-spin" : ""} /> Muat Ulang</button></div>
        {loading ? <div className="admin-accounts-empty"><LoaderCircle className="admin-spin" size={22} /> Memuat data akun...</div> : accounts.length === 0 ? <div className="admin-accounts-empty">Belum ada akun administrator modul yang terdaftar.</div> : (
          <div className="admin-accounts-table-wrap"><table className="admin-accounts-table"><thead><tr><th>Administrator</th><th>Username</th><th>Hak Akses</th><th>Tanggal Dibuat</th><th>Status</th><th>Aksi</th></tr></thead><tbody>
            {accounts.map((account) => <tr key={account.uid}><td><strong>{account.nama || "Tanpa nama"}</strong><small>{account.uid}</small></td><td>{account.username || "—"}</td><td>{ROLE_LABELS[account.role] || account.role}</td><td>{formatDate(account.createdAt)}</td><td><span className={`admin-account-status ${account.status === "aktif" ? "is-active" : "is-inactive"}`}>{account.status || "tidak diketahui"}</span></td><td><div className="admin-account-row-actions"><button type="button" onClick={() => { setResetTarget(account); setTemporaryPassword(""); setFeedback({ type: "", text: "" }); }} disabled={saving}><KeyRound size={15} /> Reset</button><button type="button" className={account.status === "aktif" ? "deactivate" : "activate"} onClick={() => changeStatus(account)} disabled={saving}>{account.status === "aktif" ? "Nonaktifkan" : "Aktifkan"}</button></div></td></tr>)}
          </tbody></table></div>
        )}
      </div>
      <div className="admin-accounts-security-note"><ShieldCheck size={17} /><p>Data kredensial dan hash password diproses di backend. Jangan mengirim password sementara melalui grup atau kanal publik. Reset password mencabut refresh token, tetapi token ID yang sudah terbit dapat tetap berlaku sampai kedaluwarsa untuk akses langsung ke Firestore.</p></div>
    </section>
  );
}
