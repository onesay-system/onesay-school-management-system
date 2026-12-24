import PortalInduk from "./features/portal-induk/PortalInduk";
import PublicManagementPage from "./features/portal-induk/PublicManagementPage";
import "./features/portal-induk/public-management.css";
import GtkModule from "./features/gtk/GtkModule";
import SarprasModule from "./features/sarpras/SarprasModule";
import KurikulumModule from "./features/kurikulum/KurikulumModule";
import PesertaDidikModule from "./features/peserta-didik/PesertaDidikModule";
import AdminAccountsPage from "./features/adminAccounts/AdminAccountsPage";
import AdminSchoolProfilePage from "./features/portal-induk/AdminSchoolProfilePage";
import AdminPublicGtkPage from "./features/portal-induk/AdminPublicGtkPage";
import AdminPublicNewsPage from "./features/portal-induk/AdminPublicNewsPage";
import AdminPublicAchievementsPage from "./features/portal-induk/AdminPublicAchievementsPage";
import AdminPublicAcademicPage from "./features/portal-induk/AdminPublicAcademicPage";
import AdminPublicGalleryPage from "./features/portal-induk/AdminPublicGalleryPage";
import AdminPublicSarprasPage from "./features/portal-induk/AdminPublicSarprasPage";
import AdminPublicKesiswaanPage from "./features/portal-induk/AdminPublicKesiswaanPage";
import { useCallback, useEffect, useRef, useState } from "react";
import { useAuth } from "./features/auth/AuthGate";
import {
  EmailAuthProvider,
  reauthenticateWithCredential,
  updatePassword,
} from "firebase/auth";
import {
  Activity,
  Camera,
  ArrowRight,
  ArrowUpRight,
  Bell,
  BookOpen,
  Building2,
  CalendarDays,
  Check,
  ChevronDown,
  CircleHelp,
  Database,
  Eye,
  EyeOff,
  GraduationCap,
  Home,
  Globe2,
  Images,
  LayoutDashboard,
  LogOut,
  Menu,
  Newspaper,
  Trophy,
  MoreVertical,
  RefreshCw,
  Search,
  Settings,
  ShieldCheck,
  Users,
  X,
  ChartNoAxesColumn,
  UserRound,
  Wifi,
  Clock3,
  Layers3,
  Cloud,
  Link2,
  Unlink,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";

const ONESAY_DRIVE_API =
  import.meta.env.VITE_ONESAY_DRIVE_API_URL || "http://localhost:8080";

const ROLE_LABELS = {
  admin_induk: "Administrator Induk",
  admin_gtk: "Administrator GTK",
  waka_sarpras: "Wakil Kepala Sekolah Bidang Sarpras",
  waka_kurikulum: "Wakil Kepala Sekolah Bidang Kurikulum",
  waka_kesiswaan: "Wakil Kepala Sekolah Bidang Kesiswaan",
  viewer: "Pengguna Viewer",
};

const MODULE_PERMISSIONS = {
  gtk: ["admin_induk", "admin_gtk"],
  sarpras: ["admin_induk", "waka_sarpras"],
  kurikulum: ["admin_induk", "waka_kurikulum"],
  "peserta-didik": ["admin_induk", "waka_kesiswaan"],
};

const modules = [
  {
    id: "gtk",
    title: "Sistem PTK",
    description: "Guru dan Tenaga Kependidikan",
    role: "Administrator GTK",
    icon: Users,
    color: "blue",
    symbol: "PTK",
  },
  {
    id: "sarpras",
    title: "Sistem Sarpras",
    description: "Sarana dan Prasarana Sekolah",
    role: "Waka Sarpras",
    icon: Building2,
    color: "teal",
    symbol: "SARPRAS",
  },
  {
    id: "kurikulum",
    title: "Sistem Kurikulum",
    description: "Akademik dan Pembelajaran",
    role: "Waka Kurikulum",
    icon: BookOpen,
    color: "purple",
    symbol: "KURIKULUM",
  },
  {
    id: "peserta-didik",
    title: "Sistem Peserta Didik",
    description: "Data dan Administrasi Peserta Didik",
    role: "Waka Kesiswaan",
    icon: GraduationCap,
    color: "orange",
    symbol: "PESERTA DIDIK",
  },
];

const navigation = [
  { id: "portal", label: "Portal", icon: Home },
  { id: "public", label: "Publik", icon: Globe2 },
  { id: "gtk", label: "PTK", icon: Users },
  { id: "sarpras", label: "Sarpras", icon: Building2 },
  { id: "kurikulum", label: "Kurikulum", icon: BookOpen },
  { id: "peserta-didik", label: "Peserta Didik", icon: GraduationCap },
  { id: "laporan", label: "Laporan", icon: ChartNoAxesColumn },
  { id: "pengaturan", label: "Pengaturan", icon: Settings },
  { id: "accounts", label: "Manajemen Akun", icon: ShieldCheck },
];

function App() {
  const { user, profile, claims, logout } = useAuth();

  const [profilePhotoURL, setProfilePhotoURL] = useState("");
  const [photoRefresh, setPhotoRefresh] = useState(0);
  const role = claims?.role;
  const modulesAccess = claims?.modules || {};

  const [activeMenu, setActiveMenu] = useState("portal");
  const [activePublicSection, setActivePublicSection] = useState("dashboard");
  const [mobileMenu, setMobileMenu] = useState(false);
  const [showToken, setShowToken] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [showProfile, setShowProfile] = useState(false);
  const [showActivityMenu, setShowActivityMenu] = useState(false);
  const [notice, setNotice] = useState("");

  const openAccountPage = (page) => {
    setActiveMenu(page);
    setShowProfile(false);
    setShowNotifications(false);
    setNotice("");
  };

  const canAccessModule = (moduleId) => {
    if (role === "admin_induk") return true;

    const allowedRoles = MODULE_PERMISSIONS[moduleId] || [];

    const roleAllowed = allowedRoles.includes(role);
    const moduleGranted = modulesAccess[moduleId === "peserta-didik"
      ? "peserta_didik"
      : moduleId];

    return roleAllowed && moduleGranted === true;
  };

  const visibleModules = modules.filter((module) =>
    canAccessModule(module.id)
  );

  const visibleNavigation = navigation.filter((item) => {
    if (["portal", "public", "laporan", "pengaturan", "accounts"].includes(item.id)) {
      return role === "admin_induk";
    }

    return canAccessModule(item.id);
  });

  const displayName = profile?.nama || user?.email || "Pengguna";
  const displayRole = ROLE_LABELS[role] || "Pengguna";

  const handleLogout = async () => {
    try {
      await logout();
    } catch (error) {
      console.error("Logout gagal:", error);
      setNotice("Gagal keluar dari sistem. Silakan coba kembali.");
    }
  };

  const openModule = (id, label) => {
    if (id === "portal") {
      setActiveMenu("portal");
      setNotice("");
      return;
    }

    if (id === "public") {
      if (role !== "admin_induk") {
        setNotice("Hanya Admin Induk yang dapat mengelola portal publik.");
        return;
      }
      setActivePublicSection("dashboard");
      setActiveMenu("public");
      setNotice("");
      return;
    }

    if (MODULE_PERMISSIONS[id]) {
      if (!canAccessModule(id)) {
        setNotice("Anda tidak memiliki izin untuk mengakses modul ini.");
        return;
      }
      setActiveMenu(id);
      setNotice("");
      return;
    }

    if (id === "laporan" || id === "pengaturan" || id === "accounts") {
      if (role !== "admin_induk") {
        setNotice("Anda tidak memiliki izin untuk mengakses halaman ini.");
        return;
      }
    }

    if (id === "pengaturan") {
      setActiveMenu("pengaturan");
      setNotice("");
      return;
    }

    setActiveMenu(id);
    setNotice(`Halaman ${label} akan tersedia pada tahap pengembangan berikutnya.`);
  };

  const handleSearch = () => {
    setNotice("Fitur pencarian global akan dihubungkan dengan data ONESAY.");
  };

    useEffect(() => {
    let active = true;
    let objectURL = "";

    const loadProfilePhoto = async () => {
      if (!user?.uid) {
        setProfilePhotoURL("");
        return;
      }

      try {
        const token = await user.getIdToken();

        const response = await fetch(
          `${ONESAY_DRIVE_API}/profile/photo`,
          {
            method: "GET",
            headers: {
              Authorization: `Bearer ${token}`,
            },
            cache: "no-store",
          }
        );

        if (!response.ok) {
          // Akun yang belum bermigrasi tetap memakai foto lama.
          if (response.status !== 404) {
            throw new Error(
              `Gagal mengambil foto profil. HTTP ${response.status}`
            );
          }

          if (active) {
            setProfilePhotoURL(
              profile?.photoURL || user?.photoURL || ""
            );
          }
          return;
        }

        const imageBlob = await response.blob();

        if (!imageBlob.type.startsWith("image/")) {
          throw new Error("Respons API bukan file gambar.");
        }

        objectURL = URL.createObjectURL(imageBlob);

        if (active) {
          setProfilePhotoURL(objectURL);
        } else {
          URL.revokeObjectURL(objectURL);
        }
      } catch (error) {
        console.error("Gagal memuat foto profil Google Drive:", error);

        if (active) {
          setProfilePhotoURL(
            profile?.photoURL || user?.photoURL || ""
          );
        }
      }
    };

    loadProfilePhoto();

    return () => {
      active = false;
      if (objectURL) URL.revokeObjectURL(objectURL);
    };
  }, [
    user?.uid,
    profile?.photoURL,
    user?.photoURL,
    photoRefresh,
  ]);

  return (
    <div className="onesay-app">
      <header className="topbar">
        <a
          href="#portal"
          className="brand"
          onClick={(event) => {
            event.preventDefault();
            openModule("portal", "Portal");
          }}
        >
          <div className="brand-mark">
            <img
              src={`${import.meta.env.BASE_URL}assets/images/logo-onesay.png`}
              alt="Logo ONESAY"
            />
          </div>
          <div className="brand-copy">
            <strong>ONESAY</strong>
            <span>SCHOOL MANAGEMENT SYSTEM</span>
          </div>
        </a>

        <button
          className="mobile-toggle"
          onClick={() => setMobileMenu(!mobileMenu)}
          aria-label="Buka navigasi"
        >
          {mobileMenu ? <X /> : <Menu />}
        </button>

        <nav className={`main-navigation ${mobileMenu ? "open" : ""}`}>
          {visibleNavigation.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                className={`nav-item ${activeMenu === item.id ? "active" : ""}`}
                onClick={() => {
                  openModule(item.id, item.label);
                  setMobileMenu(false);
                }}
              >
                <Icon size={19} strokeWidth={2.4} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="header-actions">
          <button
            className="header-icon"
            aria-label="Cari"
            onClick={handleSearch}
          >
            <Search size={21} />
          </button>

          <div className="header-popover-wrap">
            <button
              className="header-icon notification-trigger"
              aria-label="Notifikasi"
              onClick={() => {
                setShowNotifications(!showNotifications);
                setShowProfile(false);
              }}
            >
              <Bell size={21} />
              <span className="notification-badge" />
            </button>

            {showNotifications && (
              <div className="header-popover">
                <strong>Notifikasi</strong>
                <p>Belum ada notifikasi baru.</p>
              </div>
            )}
          </div>

          <div className="header-popover-wrap">
            <button
              className="user-profile"
              onClick={() => {
                setShowProfile(!showProfile);
                setShowNotifications(false);
              }}
            >
              <div className="user-avatar">
                {profilePhotoURL ? (
                  <img
                    src={profilePhotoURL}
                    alt="Foto profil pengguna"
                  />
                ) : (
                  <UserRound size={26} />
                )}
              </div>
              <div className="user-details">
                <strong>{displayName}</strong>
                <span>{displayRole}</span>
              </div>
              <ChevronDown size={17} />
            </button>

            {showProfile && (
              <div className="header-popover profile-popover">
                <strong>{displayName}</strong>
                <button onClick={() => openAccountPage("profile")}>
                  <UserRound size={15} /> Profil Saya
                </button>
                <button onClick={() => openAccountPage("account")}>
                  <Settings size={15} /> Pengaturan Akun
                </button>
                <button onClick={handleLogout}>
                  <LogOut size={15} /> Keluar
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      <main id="portal" className="dashboard">
        {activeMenu === "profile" ? (
          <ProfilePage
            user={user}
            profile={profile}
            roleLabel={displayRole}
            schoolId={claims?.schoolId || profile?.schoolId}
            photoURL={profilePhotoURL}
            onPhotoUpdated={() =>
              setPhotoRefresh((current) => current + 1)
            }
            onBack={() => setActiveMenu("portal")}
          />
        ) : activeMenu === "account" ? (
          <AccountSettingsPage
            user={user}
            onBack={() => setActiveMenu("portal")}
          />
        ) : activeMenu === "public" ? (
          <PublicManagementPage
            activeSection={activePublicSection}
            onSectionChange={setActivePublicSection}
            onBack={() => setActiveMenu("portal")}
          >
            {activePublicSection === "school-profile" ? (
              <AdminSchoolProfilePage schoolId={claims?.schoolId || profile?.schoolId} onBack={() => setActivePublicSection("dashboard")} />
            ) : activePublicSection === "public-gtk" ? (
              <AdminPublicGtkPage schoolId={claims?.schoolId || profile?.schoolId} onBack={() => setActivePublicSection("dashboard")} />
            ) : activePublicSection === "public-news" ? (
              <AdminPublicNewsPage schoolId={claims?.schoolId || profile?.schoolId} onBack={() => setActivePublicSection("dashboard")} />
            ) : activePublicSection === "public-achievements" ? (
              <AdminPublicAchievementsPage schoolId={claims?.schoolId || profile?.schoolId} onBack={() => setActivePublicSection("dashboard")} />
            ) : activePublicSection === "public-academic" ? (
              <AdminPublicAcademicPage schoolId={claims?.schoolId || profile?.schoolId} onBack={() => setActivePublicSection("dashboard")} />
            ) : activePublicSection === "public-gallery" ? (
              <AdminPublicGalleryPage schoolId={claims?.schoolId || profile?.schoolId} onBack={() => setActivePublicSection("dashboard")} />
            ) : activePublicSection === "public-sarpras" ? (
              <AdminPublicSarprasPage schoolId={claims?.schoolId || profile?.schoolId} onBack={() => setActivePublicSection("dashboard")} />
            ) : activePublicSection === "public-kesiswaan" ? (
              <AdminPublicKesiswaanPage schoolId={claims?.schoolId || profile?.schoolId} onBack={() => setActivePublicSection("dashboard")} />
            ) : null}
          </PublicManagementPage>
        ) : activeMenu === "accounts" ? (
          <AdminAccountsPage
            user={user}
            onBack={() => setActiveMenu("portal")}
          />
        ) : activeMenu === "pengaturan" ? (
          <GoogleDriveSettingsPage
            user={user}
            onBack={() => setActiveMenu("portal")}
          />
        ) : activeMenu === "gtk" ? (
          <GtkModule onBack={() => setActiveMenu("portal")} />
        ) : activeMenu === "sarpras" ? (
          <SarprasModule onBack={() => setActiveMenu("portal")} />
        ) : activeMenu === "kurikulum" ? (
          <KurikulumModule onBack={() => setActiveMenu("portal")} />
        ) : activeMenu === "peserta-didik" ? (
          <PesertaDidikModule onBack={() => setActiveMenu("portal")} />
        ) : (
          <>
            {notice && (
              <div className="notice-banner" role="status">
                <span>{notice}</span>
                <button onClick={() => setNotice("")} aria-label="Tutup">
                  <X size={17} />
                </button>
              </div>
            )}
            <PortalInduk
              visibleModules={visibleModules}
              openModule={openModule}
              setNotice={setNotice}
            />
          </>
        )}</main>
    </div>
  );
}


function formatAccountDate(value, fallback) {
  let date = null;

  if (value?.toDate) {
    date = value.toDate();
  } else if (value) {
    date = new Date(value);
  } else if (fallback) {
    date = new Date(fallback);
  }

  if (!date || Number.isNaN(date.getTime())) return "Belum tersedia";

  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  }).format(date);
}

function ProfilePage({
  user,
  profile,
  roleLabel,
  schoolId,
  photoURL,
  onPhotoUpdated,
  onBack,
}) {
  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoMessage, setPhotoMessage] = useState({
    type: "",
    text: "",
  });
  const photoInputRef = useRef(null);

  const handlePhotoUpload = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";

    if (!file) return;

    const allowedTypes = [
      "image/jpeg",
      "image/png",
      "image/webp",
    ];

    if (!allowedTypes.includes(file.type)) {
      setPhotoMessage({
        type: "error",
        text: "Gunakan file JPG, PNG, atau WEBP.",
      });
      return;
    }

    if (file.size > 2 * 1024 * 1024) {
      setPhotoMessage({
        type: "error",
        text: "Ukuran foto maksimal 2 MB.",
      });
      return;
    }

    if (!user?.uid || !schoolId) {
      setPhotoMessage({
        type: "error",
        text: "Identitas pengguna atau sekolah tidak ditemukan. Silakan login ulang.",
      });
      return;
    }

    setPhotoBusy(true);
    setPhotoMessage({ type: "", text: "" });

    try {
      const token = await user.getIdToken();
      const formData = new FormData();
      formData.append("file", file);

      const response = await fetch(
        `${ONESAY_DRIVE_API}/profile/photo`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
          },
          body: formData,
        }
      );

      let result = {};

      try {
        result = await response.json();
      } catch {
        // Respons non-JSON akan ditangani melalui status HTTP.
      }

      if (!response.ok || !result.success) {
        throw new Error(
          result.message ||
          `Gagal menyimpan foto profil. HTTP ${response.status}`
        );
      }

      setPhotoMessage({
        type: "success",
        text: "Foto profil baru berhasil disimpan dan diperbarui. Foto terbaru akan ditampilkan pada akun ONESAY Anda.",
      });

      // App akan mengambil ulang foto privat dari Google Drive.
      onPhotoUpdated?.();
    } catch (error) {
      console.error("Gagal memperbarui foto profil:", error);

      const rawMessage = String(error?.message || "");
      const friendlyMessage = /failed to fetch|networkerror|fetch failed/i.test(rawMessage)
        ? "ONESAY tidak dapat terhubung ke layanan penyimpanan foto. Periksa koneksi internet Anda, lalu coba kembali."
        : /unauthorized|token|autentikasi|authentication/i.test(rawMessage)
          ? "Sesi login tidak dapat diverifikasi. Silakan keluar dari ONESAY, login kembali, lalu ulangi perubahan foto."
          : /file too large|ukuran.*(besar|maksimal)|entity too large/i.test(rawMessage)
            ? "Ukuran foto melebihi batas yang diizinkan. Gunakan foto dengan ukuran maksimal 2 MB."
            : /unsupported|invalid file|format/i.test(rawMessage)
              ? "Format foto tidak didukung. Gunakan file JPG, PNG, atau WEBP."
              : rawMessage
                ? `Foto profil belum berhasil disimpan. ${rawMessage}`
                : "Terjadi kendala saat menyimpan foto profil. Silakan coba kembali atau hubungi Administrator ONESAY.";

      setPhotoMessage({
        type: "error",
        text: friendlyMessage,
      });
    } finally {
      setPhotoBusy(false);
    }
  };

  const joinedAt = formatAccountDate(
    profile?.createdAt,
    user?.metadata?.creationTime
  );

  return (
    <section className="account-page">
      <div className="account-page-heading">
        <div>
          <span className="account-eyebrow">AKUN PENGGUNA</span>
          <h1>Profil Saya</h1>
          <p>
            Informasi identitas akun yang sedang digunakan pada ONESAY.
          </p>
        </div>
        <button className="account-back-button" onClick={onBack}>
          <ArrowRight size={16} className="back-arrow-icon" />
          Kembali ke Portal
        </button>
      </div>

      <div className="account-profile-card">
        <div className="account-profile-cover" />
        <div className="account-profile-main">
          <div className="account-avatar-editor">
            <div className="account-large-avatar">
              {photoURL ? (
                <img
                  src={photoURL}
                  alt="Foto Administrator Induk"
                />
              ) : (
                <UserRound size={42} />
              )}
            </div>
            <button
              type="button"
              className="account-photo-upload-button"
              onClick={() => photoInputRef.current?.click()}
              disabled={photoBusy}
            >
              {photoBusy ? (
                <RefreshCw
                  size={14}
                  className="account-photo-spinner"
                />
              ) : (
                <Camera size={14} />
              )}
              {photoBusy ? "Menyimpan..." : "Ganti Foto"}
            </button>
            <input
              ref={photoInputRef}
              className="account-photo-file-input"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handlePhotoUpload}
              disabled={photoBusy}
            />
          </div>
          <div className="account-profile-name">
            <h2>
              {profile?.nama || user?.displayName || "Pengguna ONESAY"}
            </h2>
            <p>{roleLabel}</p>
            <span className="account-status">
              <i /> {profile?.status || "Status tidak tersedia"}
            </span>
          </div>
        </div>

        <div className="account-photo-guidance">
          Format JPG, PNG, atau WEBP. Ukuran maksimal 2 MB.
        </div>

        {photoMessage.text && (
          <div
            className={`account-photo-feedback ${photoMessage.type}`}
            role={photoMessage.type === "error" ? "alert" : "status"}
            aria-live={photoMessage.type === "error" ? "assertive" : "polite"}
            aria-atomic="true"
          >
            <strong className="account-photo-feedback-title">
              {photoMessage.type === "success" ? "Berhasil" : "Belum berhasil"}
            </strong>
            <span>{photoMessage.text}</span>
          </div>
        )}

        <div className="account-information-grid">
          <div className="account-information-item">
            <span>Nama Lengkap</span>
            <strong>
              {profile?.nama || user?.displayName || "Belum diisi"}
            </strong>
          </div>
          <div className="account-information-item">
            <span>Alamat Email</span>
            <strong>
              {user?.email || profile?.email || "Belum tersedia"}
            </strong>
          </div>
          <div className="account-information-item">
            <span>Role Pengguna</span>
            <strong>{roleLabel}</strong>
          </div>
          <div className="account-information-item">
            <span>Status Akun</span>
            <strong>{profile?.status || "Tidak diketahui"}</strong>
          </div>
          <div className="account-information-item">
            <span>Tanggal Bergabung</span>
            <strong>{joinedAt}</strong>
          </div>
          <div className="account-information-item account-uid-item">
            <span>UID Firebase</span>
            <strong title={user?.uid}>
              {user?.uid || "Tidak tersedia"}
            </strong>
          </div>
        </div>
        <div className="account-readonly-note">
          <ShieldCheck size={17} />
          Informasi identitas dan hak akses dikelola oleh Administrator Induk.
        </div>
      </div>
    </section>
  );
}

function GoogleDriveSettingsPage({ user, onBack }) {
  const [status, setStatus] = useState({
    connected: false,
    email: null,
    connectedAt: null,
  });
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const loadStatus = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError("");
    try {
      const token = await user.getIdToken();
      const response = await fetch(`${ONESAY_DRIVE_API}/auth/google/status`, {
        method: "GET",
        cache: "no-store",
        headers: { Authorization: `Bearer ${token}` },
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok || !result.success) {
        throw new Error(result.message || `Gagal membaca status koneksi (HTTP ${response.status}).`);
      }
      setStatus({
        connected: result.connected === true,
        email: result.email || null,
        connectedAt: result.connectedAt || null,
      });
    } catch (err) {
      setError(err.message || "Tidak dapat memeriksa koneksi Google Drive.");
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    loadStatus();
    const handleFocus = () => loadStatus();
    window.addEventListener("focus", handleFocus);
    return () => window.removeEventListener("focus", handleFocus);
  }, [loadStatus]);

  const connectDrive = async () => {
    if (!user || busy) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const token = await user.getIdToken();
      const response = await fetch(`${ONESAY_DRIVE_API}/auth/google`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok || !result.success || !result.authUrl) {
        throw new Error(result.message || `Gagal memulai koneksi Google Drive (HTTP ${response.status}).`);
      }
      window.location.assign(result.authUrl);
    } catch (err) {
      setError(err.message || "Tidak dapat memulai koneksi Google Drive.");
      setBusy(false);
    }
  };

  const disconnectDrive = async () => {
    if (!user || busy) return;
    const confirmed = window.confirm(
      "Putuskan koneksi Google Drive untuk sekolah ini? Operasi file yang membutuhkan Drive tidak akan berfungsi sampai koneksi dibuat kembali."
    );
    if (!confirmed) return;

    setBusy(true);
    setError("");
    setMessage("");
    try {
      const token = await user.getIdToken();
      const response = await fetch(`${ONESAY_DRIVE_API}/auth/google`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok || !result.success) {
        throw new Error(result.message || `Gagal memutus koneksi (HTTP ${response.status}).`);
      }
      setStatus({ connected: false, email: null, connectedAt: null });
      setMessage(result.message || "Koneksi Google Drive berhasil diputus.");
    } catch (err) {
      setError(err.message || "Tidak dapat memutus koneksi Google Drive.");
    } finally {
      setBusy(false);
    }
  };

  const formattedDate = status.connectedAt
    ? new Date(status.connectedAt).toLocaleString("id-ID", {
        dateStyle: "medium",
        timeStyle: "short",
      })
    : null;

  return (
    <section className="drive-settings-page">
      <div className="drive-settings-heading">
        <div>
          <span className="drive-settings-eyebrow">PENGATURAN SEKOLAH</span>
          <h1>Integrasi Google Drive</h1>
          <p>Kelola koneksi penyimpanan Google Drive untuk sekolah yang sedang digunakan.</p>
        </div>
        <button className="drive-back-button" onClick={onBack}>
          <ArrowRight className="drive-back-icon" size={16} /> Kembali ke Portal
        </button>
      </div>

      <article className="drive-connection-card">
        <div className="drive-card-top">
          <div className="drive-cloud-icon"><Cloud size={30} /></div>
          <div className="drive-card-title">
            <h2>Google Drive Sekolah</h2>
            <p>File sekolah disimpan pada Google Drive yang diotorisasi oleh Admin Induk.</p>
          </div>
          <span className={`drive-connection-badge ${status.connected ? "is-connected" : "is-disconnected"}`}>
            {loading ? "Memeriksa..." : status.connected ? "Terhubung" : "Belum terhubung"}
          </span>
        </div>

        <div className="drive-connection-info">
          <div>
            <span>Akun Google</span>
            <strong>{loading ? "Sedang memeriksa..." : status.email || "Belum ada akun yang terhubung"}</strong>
          </div>
          <div>
            <span>Waktu koneksi</span>
            <strong>{loading ? "—" : formattedDate || "—"}</strong>
          </div>
          <div>
            <span>Cakupan koneksi</span>
            <strong>Sekolah yang sedang login</strong>
          </div>
        </div>

        {error && (
          <div className="drive-feedback is-error" role="alert">
            <AlertCircle size={17} /> {error}
          </div>
        )}
        {message && (
          <div className="drive-feedback is-success" role="status">
            <CheckCircle2 size={17} /> {message}
          </div>
        )}

        <div className="drive-actions">
          {!status.connected ? (
            <button className="drive-primary-button" onClick={connectDrive} disabled={loading || busy}>
              <Link2 size={17} /> {busy ? "Menghubungkan..." : "Hubungkan Google Drive"}
            </button>
          ) : (
            <button className="drive-danger-button" onClick={disconnectDrive} disabled={busy}>
              <Unlink size={17} /> {busy ? "Memproses..." : "Putuskan Koneksi"}
            </button>
          )}
          <button className="drive-refresh-button" onClick={loadStatus} disabled={loading || busy}>
            <RefreshCw size={16} /> Periksa Koneksi
          </button>
        </div>
      </article>

      <div className="drive-settings-note">
        <ShieldCheck size={20} />
        <div>
          <strong>Keamanan dan akses</strong>
          <p>Hanya Admin Induk yang dapat mengelola koneksi. Backend menentukan identitas sekolah dari sesi autentikasi, sehingga koneksi tidak dipilih melalui input pengguna.</p>
        </div>
      </div>
    </section>
  );
}

function AccountSettingsPage({ user, onBack }) {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState({ type: "", message: "" });

  const handlePasswordUpdate = async (event) => {
    event.preventDefault();
    setFeedback({ type: "", message: "" });

    if (!currentPassword || !newPassword || !confirmPassword) {
      setFeedback({ type: "error", message: "Semua kolom password wajib diisi." });
      return;
    }

    if (newPassword.length < 6) {
      setFeedback({ type: "error", message: "Password baru minimal 6 karakter." });
      return;
    }

    if (newPassword !== confirmPassword) {
      setFeedback({ type: "error", message: "Konfirmasi password baru tidak cocok." });
      return;
    }

    if (currentPassword === newPassword) {
      setFeedback({ type: "error", message: "Password baru harus berbeda dari password saat ini." });
      return;
    }

    if (!user?.email) {
      setFeedback({ type: "error", message: "Email akun tidak ditemukan. Silakan login ulang." });
      return;
    }

    setSaving(true);

    try {
      const credential = EmailAuthProvider.credential(user.email, currentPassword);
      await reauthenticateWithCredential(user, credential);
      await updatePassword(user, newPassword);

      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setFeedback({
        type: "success",
        message: "Password berhasil diperbarui. Gunakan password baru pada login berikutnya.",
      });
    } catch (error) {
      let message = "Password gagal diperbarui. Silakan coba kembali.";

      if (error.code === "auth/wrong-password" || error.code === "auth/invalid-credential") {
        message = "Password saat ini tidak sesuai.";
      } else if (error.code === "auth/weak-password") {
        message = "Password baru terlalu lemah. Gunakan password yang lebih kuat.";
      } else if (error.code === "auth/requires-recent-login") {
        message = "Sesi login sudah terlalu lama. Silakan keluar dan login kembali.";
      } else if (error.code === "auth/too-many-requests") {
        message = "Terlalu banyak percobaan. Coba kembali beberapa saat lagi.";
      }

      setFeedback({ type: "error", message });
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="account-page">
      <div className="account-page-heading">
        <div>
          <span className="account-eyebrow">KEAMANAN PENGGUNA</span>
          <h1>Pengaturan Akun</h1>
          <p>Kelola keamanan akses akun ONESAY Anda.</p>
        </div>
        <button className="account-back-button" onClick={onBack}>
          <ArrowRight size={16} className="back-arrow-icon" />
          Kembali ke Portal
        </button>
      </div>

      <div className="account-settings-layout">
        <aside className="account-settings-summary">
          <div className="account-settings-icon"><ShieldCheck size={30} /></div>
          <h2>Keamanan Akun</h2>
          <p>Perbarui password secara berkala dan jangan membagikan informasi login kepada orang lain.</p>
          <div className="account-email-summary">
            <span>Akun yang digunakan</span>
            <strong>{user?.email || "Email tidak tersedia"}</strong>
          </div>
        </aside>

        <form className="account-password-card" onSubmit={handlePasswordUpdate}>
          <div className="account-card-heading">
            <div className="account-card-icon"><Settings size={20} /></div>
            <div>
              <h2>Ubah Password</h2>
              <p>Verifikasi password saat ini sebelum menyimpan password baru.</p>
            </div>
          </div>

          <label className="account-field">
            <span>Password Saat Ini</span>
            <input
              type="password"
              autoComplete="current-password"
              value={currentPassword}
              onChange={(event) => setCurrentPassword(event.target.value)}
              placeholder="Masukkan password saat ini"
              disabled={saving}
            />
          </label>

          <label className="account-field">
            <span>Password Baru</span>
            <input
              type="password"
              autoComplete="new-password"
              value={newPassword}
              onChange={(event) => setNewPassword(event.target.value)}
              placeholder="Minimal 6 karakter"
              disabled={saving}
            />
          </label>

          <label className="account-field">
            <span>Konfirmasi Password Baru</span>
            <input
              type="password"
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
              placeholder="Ulangi password baru"
              disabled={saving}
            />
          </label>

          {feedback.message && (
            <div className={`account-feedback ${feedback.type}`} role="status">
              {feedback.message}
            </div>
          )}

          <button className="account-save-button" type="submit" disabled={saving}>
            <ShieldCheck size={17} />
            {saving ? "Menyimpan..." : "Simpan Password Baru"}
          </button>
        </form>
      </div>
    </section>
  );
}

export default App;
