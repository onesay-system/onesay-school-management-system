import { useState } from "react";
import { loginUser } from "../../services/authService";
import {
  ArrowLeft, ArrowRight, BookOpen, Building2, Eye, EyeOff,
  GraduationCap, KeyRound, LockKeyhole, Mail, ShieldCheck, Users, Globe,
} from "lucide-react";
import "./login.css";

// Role internal mempertahankan kompatibilitas dengan Firestore Rules dan data lama.
// Label tampilan menggunakan nama administrator yang dipilih.
const ACCESS_OPTIONS = [
  { role: "admin_induk", title: "Admin Induk", subtitle: "Administrasi seluruh sistem", icon: ShieldCheck, loginType: "email" },
  { role: "admin_gtk", title: "Admin GTK", subtitle: "Guru dan tenaga kependidikan", icon: Users, loginType: "username" },
  { role: "waka_sarpras", title: "Admin Sarpras", subtitle: "Sarana dan prasarana", icon: Building2, loginType: "username" },
  { role: "waka_kurikulum", title: "Admin Kurikulum", subtitle: "Akademik dan pembelajaran", icon: BookOpen, loginType: "username" },
  { role: "waka_kesiswaan", title: "Admin Peserta Didik", subtitle: "Data dan administrasi peserta didik", icon: GraduationCap, loginType: "username" },
];

function LoginPage({ onRoleSelected, initialError = "" }) {
  const [selectedRole, setSelectedRole] = useState("");
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(initialError);

  const selectedOption = ACCESS_OPTIONS.find((item) => item.role === selectedRole);
  const isEmailLogin = selectedOption?.loginType === "email";

  const chooseRole = (role) => {
    setSelectedRole(role);
    setIdentifier("");
    setPassword("");
    setError("");
    onRoleSelected?.(role);
  };

  const handleLogin = async (event) => {
    event.preventDefault();
    if (!selectedOption) {
      setError("Pilih jenis administrator sebelum masuk.");
      return;
    }

    setError("");
    setLoading(true);
    onRoleSelected?.(selectedRole);

    try {
      await loginUser(identifier, password, selectedRole);
      // Status autentikasi dan role diverifikasi ulang oleh AuthGate.
    } catch (err) {
      console.error("Login error:", err);
      const messages = {
        "auth/invalid-credential": "Username/email atau password tidak sesuai.",
        "auth/user-not-found": "Akun pengguna tidak ditemukan.",
        "auth/wrong-password": "Password yang dimasukkan salah.",
        "auth/too-many-requests": "Terlalu banyak percobaan. Coba kembali nanti.",
        "auth/network-request-failed": "Koneksi internet bermasalah. Periksa jaringan.",
        "auth/invalid-email": "Format email tidak valid.",
        "auth/user-disabled": "Akun ini telah dinonaktifkan.",
      };
      setError(messages[err.code] || err.message || "Login gagal. Periksa kembali data akun.");
      setLoading(false);
    }
  };

  return (
    <main className="login-page">
      <div
        className="login-hero-background"
        style={{
          backgroundImage: `url("${import.meta.env.BASE_URL}assets/images/hero-beground.png")`,
        }}
        aria-hidden="true"
      />
      <div className="login-aurora login-aurora-one" />
      <div className="login-aurora login-aurora-two" />
      <div className="login-shell">
        <header className="login-brand">
          <img src={`${import.meta.env.BASE_URL}assets/images/logo-onesay.png`} alt="Logo ONESAY" />
          <div><strong>ONESAY</strong><span>SCHOOL MANAGEMENT SYSTEM</span></div>
        </header>

        <section className="login-card">
          <div className="login-card-topline"><ShieldCheck size={16} /> SECURE ACCESS PORTAL</div>
          {!selectedRole ? (
            <>
              <div className="login-heading">
                <h1>Selamat Datang</h1>
                <p>Pilih portal administrator sesuai tanggung jawab Anda.</p>
              </div>
              <div className="login-role-grid">
                {ACCESS_OPTIONS.map(({ role, title, subtitle, icon: Icon }) => (
                  <button className="login-role-option" type="button" key={role} onClick={() => chooseRole(role)}>
                    <span className="login-role-icon"><Icon size={21} /></span>
                    <span className="login-role-copy"><strong>{title}</strong><small>{subtitle}</small></span>
                    <ArrowRight className="login-role-arrow" size={17} />
                  </button>
                ))}
                <a
                  className="login-role-option login-public-option"
                  href={import.meta.env.BASE_URL}
                  aria-label="Kembali ke halaman publik ONESAY"
                >
                  <span className="login-role-icon"><Globe size={21} /></span>
                  <span className="login-role-copy"><strong>Publik</strong><small>Kembali ke halaman publik ONESAY</small></span>
                  <ArrowRight className="login-role-arrow" size={17} />
                </a>
              </div>
            </>
          ) : (
            <>
              <button className="login-back" type="button" onClick={() => { setSelectedRole(""); setIdentifier(""); setPassword(""); setError(""); }}>
                <ArrowLeft size={16} /> Ganti jenis akses
              </button>
              <div className="login-heading login-heading-form">
                <span className="login-selected-label">PORTAL TERPILIH</span>
                <h1>{selectedOption.title}</h1>
                <p>Masukkan kredensial akun untuk melanjutkan.</p>
              </div>
              <form onSubmit={handleLogin}>
                <label htmlFor="login-identifier">{isEmailLogin ? "Alamat Email" : "Username"}</label>
                <div className="login-input-wrap">
                  {isEmailLogin ? <Mail size={18} /> : <KeyRound size={18} />}
                  <input
                    id="login-identifier"
                    type={isEmailLogin ? "email" : "text"}
                    placeholder={isEmailLogin ? "nama@sekolah.id" : "Masukkan username"}
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    autoComplete="username"
                    autoCapitalize="none"
                    spellCheck="false"
                    required
                  />
                </div>
                <label htmlFor="login-password">Password</label>
                <div className="login-input-wrap"><LockKeyhole size={18} /><input id="login-password" type={showPassword ? "text" : "password"} placeholder="Masukkan password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required /><button className="login-password-toggle" type="button" onClick={() => setShowPassword((value) => !value)} aria-label={showPassword ? "Sembunyikan password" : "Tampilkan password"}>{showPassword ? <EyeOff size={18} /> : <Eye size={18} />}</button></div>
                {error && <div className="login-error" role="alert">{error}</div>}
                <button className="login-submit" type="submit" disabled={loading}>{loading ? "Memverifikasi akun..." : "Masuk ke ONESAY"}{!loading && <ArrowRight size={19} />}</button>
              </form>
              <p className="login-role-security">
                {isEmailLogin
                  ? "Akun Admin Induk diverifikasi melalui Firebase Authentication."
                  : "Username diverifikasi oleh server ONESAY dan dilanjutkan dengan Firebase Custom Authentication."}
              </p>
            </>
          )}
          {!selectedRole && error && <div className="login-error" role="alert">{error}</div>}
          <div className="login-security"><ShieldCheck size={15} /><span>Akses dilindungi Firebase Authentication</span></div>
        </section>
        <footer className="login-footer"><strong>ONESAY</strong> · School Management System</footer>
      </div>
    </main>
  );
}

export default LoginPage;
