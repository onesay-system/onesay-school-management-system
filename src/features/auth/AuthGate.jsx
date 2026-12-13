
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";

import { getIdTokenResult } from "firebase/auth";

import LoginPage from "./LoginPage";

import {
  observeAuthState,
  logoutUser,
} from "../../services/authService";

import { getRecord } from "../../services/firestoreService";

const AuthContext = createContext(null);

export function useAuth() {
  return useContext(AuthContext);
}

function AuthGate({ children }) {
  const [authState, setAuthState] = useState({
    loading: true,
    user: null,
    profile: null,
    claims: null,
    error: "",
  });

  const [blockedError, setBlockedError] = useState("");
  const [loggingOut, setLoggingOut] = useState(false);

  // Menolak akses dan mengakhiri sesi.
  // Pesan penolakan disimpan terpisah agar tidak hilang
  // ketika Firebase mengirim perubahan status autentikasi.
  const rejectAccess = useCallback(async (message) => {
    setBlockedError(message);

    try {
      await logoutUser();
    } catch (error) {
      console.error("Logout error:", error);
    }
  }, []);

  useEffect(() => {
    let active = true;

    const unsubscribe = observeAuthState(async (user) => {
      if (!active) return;

      if (!user) {
        setAuthState({
          loading: false,
          user: null,
          profile: null,
          claims: null,
          error: "",
        });
        return;
      }

      setAuthState((previous) => ({
        ...previous,
        loading: true,
        error: "",
      }));

      try {
        // 1. Ambil Custom Claims terbaru.
        const tokenResult = await getIdTokenResult(user, true);
        const claims = tokenResult.claims;

        // 2. Validasi role, modules, dan schoolId.
        const role = claims.role;
        const modules = claims.modules;
        const schoolId = claims.schoolId;

        if (
          typeof role !== "string" ||
          !modules ||
          typeof modules !== "object" ||
          Array.isArray(modules)
        ) {
          throw new Error(
            "Hak akses akun belum dikonfigurasi."
          );
        }

        if (
          typeof schoolId !== "string" ||
          !schoolId.trim()
        ) {
          throw new Error(
            "Identitas sekolah pada akun belum dikonfigurasi."
          );
        }

        // 3. Ambil profil pengguna berdasarkan UID.
        const profile = await getRecord(
          "pengguna",
          user.uid
        );

        if (!profile) {
          throw new Error(
            "Profil pengguna tidak ditemukan."
          );
        }

        // 4. Validasi keterikatan pengguna dengan sekolah.
        if (profile.schoolId !== schoolId) {
          throw new Error(
            "Identitas sekolah pada profil dan akun tidak sesuai."
          );
        }

        // 5. Ambil data sekolah.
        const school = await getRecord(
          "sekolah",
          schoolId
        );

        if (!school) {
          throw new Error(
            "Data sekolah tidak ditemukan."
          );
        }

        if (
          school.schoolId !== schoolId ||
          school.status !== "aktif"
        ) {
          throw new Error(
            "Sekolah tidak aktif atau identitas sekolah tidak sesuai."
          );
        }

        // 6. Periksa status akun.
        if (profile.status !== "aktif") {
          throw new Error(
            "Akun tidak aktif. Hubungi Admin Induk."
          );
        }

        // 7. Pastikan role Firestore sama dengan Custom Claims.
        if (profile.role !== role) {
          throw new Error(
            "Konfigurasi role akun tidak sesuai."
          );
        }

        // 8. Pastikan konfigurasi modul sama.
        const profileModules = profile.modules || {};

        const moduleKeys = [
          "gtk",
          "sarpras",
          "kurikulum",
          "peserta_didik",
        ];

        const modulesMatch = moduleKeys.every(
          (key) =>
            Boolean(profileModules[key]) ===
            Boolean(modules[key])
        );

        if (!modulesMatch) {
          throw new Error(
            "Konfigurasi hak akses modul tidak sesuai."
          );
        }

        if (!active) return;

        // 9. Semua pemeriksaan berhasil.
        setBlockedError("");

        setAuthState({
          loading: false,
          user,
          profile,
          claims,
          error: "",
        });

      } catch (error) {
        console.error(
          "AuthGate verification error:",
          error
        );

        if (!active) return;

        await rejectAccess(
          error.message ||
          "Akses akun tidak dapat diverifikasi."
        );
      }
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, [rejectAccess]);

  // Logout dari halaman penolakan atau aplikasi.
  const handleLogout = async () => {
    setLoggingOut(true);

    try {
      setBlockedError("");
      await logoutUser();
    } catch (error) {
      console.error("Logout error:", error);
      setLoggingOut(false);
    }
  };

  // Tampilan loading.
  if (authState.loading && !blockedError) {
    return (
      <div style={screenStyle}>
        <div style={loadingStyle}>
          <div style={spinnerStyle} />
          <strong>ONESAY</strong>
          <span>
            Memverifikasi keamanan akun...
          </span>
        </div>
      </div>
    );
  }

  // Akses ditolak.
  if (blockedError) {
    return (
      <div style={screenStyle}>
        <div style={blockedStyle}>
          <h2>Akses Ditolak</h2>
          <p>{blockedError}</p>

          <button
            onClick={handleLogout}
            disabled={loggingOut}
            style={buttonStyle}
          >
            {loggingOut
              ? "Memproses..."
              : "Kembali ke Halaman Login"}
          </button>
        </div>
      </div>
    );
  }

  // Pengguna belum login.
  if (!authState.user) {
    return <LoginPage />;
  }

  // Pengguna berhasil diverifikasi.
  return (
    <AuthContext.Provider
      value={{
        user: authState.user,
        profile: authState.profile,
        claims: authState.claims,
        role: authState.claims?.role,
        modules: authState.claims?.modules || {},
        schoolId: authState.claims?.schoolId || null,
        logout: logoutUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

const screenStyle = {
  minHeight: "100vh",
  display: "grid",
  placeItems: "center",
  background: "#071326",
  color: "#fff",
  fontFamily: "Inter, sans-serif",
  padding: "24px",
};

const loadingStyle = {
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  gap: "14px",
};

const spinnerStyle = {
  width: "38px",
  height: "38px",
  border: "3px solid rgba(255,255,255,.2)",
  borderTopColor: "#60a5fa",
  borderRadius: "50%",
  animation: "onesay-spin 0.8s linear infinite",
};

const blockedStyle = {
  maxWidth: "420px",
  padding: "32px",
  textAlign: "center",
  background: "#14233b",
  border: "1px solid rgba(255,255,255,.15)",
  borderRadius: "18px",
};

const buttonStyle = {
  padding: "12px 20px",
  border: "none",
  borderRadius: "9px",
  background: "#2563eb",
  color: "#fff",
  fontWeight: 700,
  cursor: "pointer",
};

export default AuthGate;
