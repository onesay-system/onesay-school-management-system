import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { getIdTokenResult } from "firebase/auth";

import LoginPage from "./LoginPage";
import { observeAuthState, logoutUser } from "../../services/authService";
import { getRecord } from "../../services/firestoreService";

const AuthContext = createContext(null);

const ALLOWED_ROLES = new Set([
  "admin_induk",
  "admin_gtk",
  "waka_sarpras",
  "waka_kurikulum",
  "waka_kesiswaan",
]);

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

  const [loggingOut, setLoggingOut] = useState(false);

  const expectedRoleRef = useRef("");
  const pendingErrorRef = useRef("");

  const handleRoleSelected = useCallback((role) => {
    expectedRoleRef.current = role;
    pendingErrorRef.current = "";
    setAuthState((previous) => ({ ...previous, error: "" }));
  }, []);

  const rejectAccess = useCallback(async (message) => {
    pendingErrorRef.current = message;

    try {
      await logoutUser();
    } catch (error) {
      console.error("Logout after access rejection failed:", error);
    }

    setAuthState({
      loading: false,
      user: null,
      profile: null,
      claims: null,
      error: message,
    });
  }, []);

  // ==========================================
  // VERIFIKASI AUTENTIKASI FIREBASE ONESAY
  // ==========================================
  useEffect(() => {
    let active = true;

    const unsubscribe = observeAuthState(async (user) => {
      if (!active) return;

      if (!user) {
        const message = pendingErrorRef.current;
        pendingErrorRef.current = "";

        setAuthState({
          loading: false,
          user: null,
          profile: null,
          claims: null,
          error: message,
        });

        return;
      }

      setAuthState((previous) => ({
        ...previous,
        loading: true,
        error: "",
      }));

      try {
        const tokenResult = await getIdTokenResult(user, true);
        const claims = tokenResult.claims;
        const role = claims.role;
        const modules = claims.modules;

        if (!ALLOWED_ROLES.has(role)) {
          throw new Error(
            "Role akun belum terdaftar untuk portal ONESAY."
          );
        }

        if (!modules || typeof modules !== "object") {
          throw new Error(
            "Hak akses modul akun belum dikonfigurasi."
          );
        }

        const expectedRole = expectedRoleRef.current;

        if (expectedRole && role !== expectedRole) {
          const selectedLabel = roleLabel(expectedRole);
          const actualLabel = roleLabel(role);

          throw new Error(
            `Jenis akun tidak sesuai. Anda memilih ${selectedLabel}, tetapi akun ini terdaftar sebagai ${actualLabel}. Silakan pilih portal yang sesuai.`
          );
        }

        const profile = await getRecord("pengguna", user.uid);

        if (!profile) {
          throw new Error("Profil pengguna tidak ditemukan.");
        }

        if (profile.status !== "aktif") {
          throw new Error(
            "Akun tidak aktif. Hubungi Admin Induk."
          );
        }

        if (profile.role !== role) {
          throw new Error(
            "Konfigurasi role Firestore dan Firebase tidak sesuai."
          );
        }

        const profileModules = profile.modules || {};
        const moduleKeys = [
          "gtk",
          "sarpras",
          "kurikulum",
          "peserta_didik",
        ];

        const modulesMatch = moduleKeys.every(
          (key) =>
            Boolean(profileModules[key]) === Boolean(modules[key])
        );

        if (!modulesMatch) {
          throw new Error(
            "Konfigurasi hak akses modul tidak sesuai."
          );
        }

        if (!active) return;

        expectedRoleRef.current = "";

        setAuthState({
          loading: false,
          user,
          profile,
          claims,
          error: "",
        });
      } catch (error) {
        console.error("AuthGate verification error:", error);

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

  const handleLogout = async () => {
    setLoggingOut(true);

    try {
      await logoutUser();
      expectedRoleRef.current = "";
    } catch (error) {
      console.error("Logout error:", error);
      setLoggingOut(false);
    }
  };

  if (authState.loading) {
    return (
      <div style={screenStyle}>
        <div style={loadingStyle}>
          <div style={spinnerStyle} />
          <strong>ONESAY</strong>
          <span>Memverifikasi keamanan akun...</span>
        </div>
      </div>
    );
  }

  if (!authState.user) {
    return (
      <LoginPage
        onRoleSelected={handleRoleSelected}
        initialError={authState.error}
      />
    );
  }

  return (
    <AuthContext.Provider
      value={{
        user: authState.user,
        profile: authState.profile,
        claims: authState.claims,
        role: authState.claims?.role,
        modules: authState.claims?.modules || {},
        logout: logoutUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

function roleLabel(role) {
  const labels = {
    admin_induk: "Admin Induk",
    admin_gtk: "Admin GTK",
    waka_sarpras: "Admin Sarpras",
    waka_kurikulum: "Admin Kurikulum",
    waka_kesiswaan: "Admin Peserta Didik",
  };

  return labels[role] || "administrator lain";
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
  borderTopColor: "#d8bd70",
  borderRadius: "50%",
  animation: "onesay-spin 0.8s linear infinite",
};

export default AuthGate;
