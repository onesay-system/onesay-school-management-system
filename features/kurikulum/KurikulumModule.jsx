
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  Archive,
  BookOpen,
  CalendarDays,
  CalendarRange,
  CheckCircle2,
  ChevronRight,
  CircleAlert,
  Clock3,
  GraduationCap,
  History,
  LoaderCircle,
  Plus,
  RefreshCw,
  School,
  Settings2,
  ShieldCheck,
  X,
} from "lucide-react";

import {
  collection,
  doc,
  serverTimestamp,
  updateDoc,
  writeBatch,
} from "firebase/firestore";

import { auth, db } from "../../config/firebase";

import {
  getCurrentSchoolId,
  getRecord,
  getRecords,
} from "../../services/firestoreService";

import "./kurikulum.css";

const YEAR_COLLECTION = "kurikulum_tahun_pelajaran";
const CONFIG_COLLECTION = "kurikulum_konfigurasi";

const EMPTY_FORM = {
  tahunPelajaran: "",
  tanggalMulai: "",
  tanggalSelesai: "",
  ganjilMulai: "",
  ganjilSelesai: "",
  genapMulai: "",
  genapSelesai: "",
};

function getAcademicYearParts(value) {
  const match = /^(\d{4})\/(\d{4})$/.exec(value || "");

  if (!match) return null;

  const start = Number(match[1]);
  const end = Number(match[2]);

  if (end !== start + 1) return null;

  return { start, end };
}

function getDefaultForm(activeYear) {
  const currentYear = new Date().getFullYear();
  const currentMonth = new Date().getMonth();

  const activeParts = getAcademicYearParts(
    activeYear?.tahunPelajaran
  );

  const startYear = activeParts
    ? activeParts.start + 1
    : currentMonth >= 6
      ? currentYear
      : currentYear - 1;

  const endYear = startYear + 1;

  return {
    tahunPelajaran: `${startYear}/${endYear}`,
    tanggalMulai: `${startYear}-07-01`,
    tanggalSelesai: `${endYear}-06-30`,
    ganjilMulai: `${startYear}-07-01`,
    ganjilSelesai: `${startYear}-12-31`,
    genapMulai: `${endYear}-01-01`,
    genapSelesai: `${endYear}-06-30`,
  };
}

function formatDate(value) {
  if (!value) return "-";

  const date = new Date(`${value}T00:00:00`);

  if (Number.isNaN(date.getTime())) return value;

  return date.toLocaleDateString("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

function validateYearForm(form, activeYear) {
  const parts = getAcademicYearParts(form.tahunPelajaran);

  if (!parts) {
    return "Format tahun pelajaran harus YYYY/YYYY, misalnya 2027/2028.";
  }

  if (activeYear) {
    const activeParts = getAcademicYearParts(
      activeYear.tahunPelajaran
    );

    if (!activeParts) {
      return "Format tahun pelajaran aktif tidak valid.";
    }

    if (parts.start !== activeParts.start + 1) {
      return `Tahun berikutnya harus ${activeParts.start + 1}/${activeParts.end + 1}.`;
    }
  }

  const dates = [
    form.tanggalMulai,
    form.ganjilMulai,
    form.ganjilSelesai,
    form.genapMulai,
    form.genapSelesai,
    form.tanggalSelesai,
  ];

  if (dates.some((date) => !date)) {
    return "Semua tanggal wajib diisi.";
  }

  const [start, oddStart, oddEnd, evenStart, evenEnd, end] =
    dates;

  if (
    !(start <= oddStart &&
      oddStart <= oddEnd &&
      oddEnd < evenStart &&
      evenStart <= evenEnd &&
      evenEnd <= end)
  ) {
    return "Urutan tanggal semester dan tahun pelajaran tidak valid.";
  }

  if (
    form.tanggalMulai.slice(0, 4) !== String(parts.start) ||
    form.tanggalSelesai.slice(0, 4) !== String(parts.end)
  ) {
    return "Tanggal mulai dan selesai harus sesuai dengan tahun pelajaran.";
  }

  return null;
}

function StatusBadge({ status }) {
  const isActive = status === "aktif";

  return (
    <span
      className={`kurikulum-badge ${
        isActive ? "active" : "inactive"
      }`}
    >
      {isActive ? "Aktif" : "Arsip"}
    </span>
  );
}

function YearRow({ year, active = false }) {
  return (
    <div className="kurikulum-year-row">
      <div className="year-row-icon">
        {active ? (
          <CalendarDays size={20} />
        ) : (
          <Archive size={20} />
        )}
      </div>

      <div className="year-row-info">
        <strong>{year.tahunPelajaran}</strong>

        <span>
          {formatDate(year.tanggalMulai)} –{" "}
          {formatDate(year.tanggalSelesai)}
        </span>

        <small>
          Semester {year.semesterAktif === "ganjil"
            ? "Ganjil"
            : "Genap"}
        </small>
      </div>

      <StatusBadge status={year.status} />
    </div>
  );
}

export default function KurikulumModule({ onBack }) {
  const [schoolId, setSchoolId] = useState("");
  const [years, setYears] = useState([]);
  const [config, setConfig] = useState(null);

  const [activeTab, setActiveTab] = useState("ringkasan");

  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [showYearModal, setShowYearModal] = useState(false);
  const [showConfirmModal, setShowConfirmModal] = useState(false);

  const [form, setForm] = useState(EMPTY_FORM);
  const [pendingYear, setPendingYear] = useState(null);

  const [selectedSemester, setSelectedSemester] = useState("");

  const activeYear = useMemo(() => {
    if (!config?.tahunPelajaranAktifId) return null;

    return (
      years.find(
        (year) =>
          year.id === config.tahunPelajaranAktifId &&
          year.status === "aktif"
      ) || null
    );
  }, [years, config]);

  const archivedYears = useMemo(
    () => years
      .filter((year) => year.status === "arsip")
      .sort((a, b) =>
        b.tahunPelajaran.localeCompare(a.tahunPelajaran)
      ),
    [years]
  );

  const sortedYears = useMemo(
    () => [...years].sort((a, b) =>
      b.tahunPelajaran.localeCompare(a.tahunPelajaran)
    ),
    [years]
  );

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setError("");

    try {
      const currentSchoolId = await getCurrentSchoolId();

      const [yearRecords, configRecord] = await Promise.all([
        getRecords(YEAR_COLLECTION),
        getRecord(CONFIG_COLLECTION, currentSchoolId),
      ]);

      const activeRecords = yearRecords.filter(
        (year) => year.status === "aktif"
      );

      if (activeRecords.length > 1) {
        throw new Error(
          "Ditemukan lebih dari satu tahun pelajaran aktif. Periksa konsistensi data Firestore."
        );
      }

      if (configRecord) {
        const configuredYear = yearRecords.find(
          (year) =>
            year.id === configRecord.tahunPelajaranAktifId &&
            year.status === "aktif"
        );

        if (!configuredYear) {
          throw new Error(
            "Konfigurasi tahun aktif tidak cocok dengan data tahun pelajaran."
          );
        }
      } else if (activeRecords.length > 0) {
        throw new Error(
          "Tahun aktif ditemukan, tetapi dokumen konfigurasi tidak tersedia."
        );
      }

      setSchoolId(currentSchoolId);
      setYears(yearRecords);
      setConfig(configRecord);
      setSelectedSemester(
        configRecord
          ? yearRecords.find(
              (year) =>
                year.id === configRecord.tahunPelajaranAktifId
            )?.semesterAktif || ""
          : ""
      );
    } catch (err) {
      console.error("[ONESAY KURIKULUM]", err);
      setError(
        err.message || "Gagal mengambil data Kurikulum."
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openYearForm = () => {
    setForm(getDefaultForm(activeYear));
    setPendingYear(null);
    setShowYearModal(true);
    setError("");
    setNotice("");
  };

  const handleFormChange = (event) => {
    const { name, value } = event.target;

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));
  };

  const handlePrepareYear = (event) => {
    event.preventDefault();
    setError("");

    const validationError = validateYearForm(
      form,
      activeYear
    );

    if (validationError) {
      setError(validationError);
      return;
    }

    const duplicate = years.some(
      (year) => year.tahunPelajaran === form.tahunPelajaran
    );

    if (duplicate) {
      setError(
        "Tahun pelajaran tersebut sudah tercatat dalam riwayat."
      );
      return;
    }

    setPendingYear({ ...form });
    setShowYearModal(false);
    setShowConfirmModal(true);
  };

  const handleConfirmYear = async () => {
    if (!pendingYear || !schoolId) return;

    const user = auth.currentUser;

    if (!user) {
      setError("Sesi login tidak ditemukan. Silakan login kembali.");
      return;
    }

    setIsSaving(true);
    setError("");

    try {
      const configRef = doc(
        db,
        CONFIG_COLLECTION,
        schoolId
      );

      const newYearRef = doc(
        collection(db, YEAR_COLLECTION)
      );

      const now = serverTimestamp();

      const yearData = {
        schoolId,
        tahunPelajaran: pendingYear.tahunPelajaran,
        tanggalMulai: pendingYear.tanggalMulai,
        tanggalSelesai: pendingYear.tanggalSelesai,
        status: "aktif",
        semesterAktif: "ganjil",

        semester: [
          {
            kode: "ganjil",
            nama: "Semester Ganjil",
            tanggalMulai: pendingYear.ganjilMulai,
            tanggalSelesai: pendingYear.ganjilSelesai,
          },
          {
            kode: "genap",
            nama: "Semester Genap",
            tanggalMulai: pendingYear.genapMulai,
            tanggalSelesai: pendingYear.genapSelesai,
          },
        ],

        isDeleted: false,
        createdBy: user.uid,
        updatedBy: user.uid,
        createdAt: now,
        updatedAt: now,
      };

      const batch = writeBatch(db);

      if (activeYear) {
        if (
          !config ||
          config.tahunPelajaranAktifId !== activeYear.id
        ) {
          throw new Error(
            "Konfigurasi tahun aktif berubah. Muat ulang data sebelum melanjutkan."
          );
        }

        const oldYearRef = doc(
          db,
          YEAR_COLLECTION,
          activeYear.id
        );

        // 1. Arsipkan tahun sebelumnya.
        batch.update(oldYearRef, {
          status: "arsip",
          updatedBy: user.uid,
          updatedAt: now,
        });

        // 2. Buat tahun baru sebagai tahun aktif.
        batch.set(newYearRef, yearData);

        // 3. Pindahkan konfigurasi sekolah.
        batch.update(configRef, {
          tahunPelajaranAktifId: newYearRef.id,
          updatedBy: user.uid,
          updatedAt: now,
        });
      } else {
        if (config) {
          throw new Error(
            "Dokumen konfigurasi sudah tersedia, tetapi tidak ditemukan tahun aktif. Periksa data terlebih dahulu."
          );
        }

        // Tahun pertama dan konfigurasi dibuat bersama.
        batch.set(newYearRef, yearData);

        batch.set(configRef, {
          schoolId,
          tahunPelajaranAktifId: newYearRef.id,
          updatedBy: user.uid,
          updatedAt: now,
        });
      }

      await batch.commit();

      setShowConfirmModal(false);
      setShowYearModal(false);
      setPendingYear(null);

      setNotice(
        activeYear
          ? "Pergantian tahun pelajaran berhasil dilakukan."
          : "Tahun pelajaran pertama berhasil dibuat."
      );

      await loadData();
    } catch (err) {
      console.error("[ONESAY KURIKULUM SAVE]", err);

      setError(
        err.message ||
          "Gagal menyimpan tahun pelajaran. Periksa koneksi dan Security Rules."
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleSemesterChange = async (semester) => {
    if (!activeYear || !config) return;

    if (semester === activeYear.semesterAktif) return;

    const user = auth.currentUser;

    if (!user) {
      setError("Sesi login tidak ditemukan.");
      return;
    }

    setIsSaving(true);
    setError("");
    setNotice("");

    try {
      const yearRef = doc(
        db,
        YEAR_COLLECTION,
        activeYear.id
      );

      await updateDoc(yearRef, {
        semesterAktif: semester,
        updatedBy: user.uid,
        updatedAt: serverTimestamp(),
      });

      setSelectedSemester(semester);

      setNotice(
        `Semester ${semester === "ganjil" ? "Ganjil" : "Genap"} berhasil diaktifkan.`
      );

      await loadData();
    } catch (err) {
      console.error("[ONESAY SEMESTER]", err);

      setError(
        err.message || "Gagal mengubah semester aktif."
      );
    } finally {
      setIsSaving(false);
    }
  };

  const closeModals = () => {
    if (isSaving) return;

    setShowYearModal(false);
    setShowConfirmModal(false);
    setPendingYear(null);
    setError("");
  };

  if (isLoading) {
    return (
      <div className="kurikulum-loading">
        <LoaderCircle className="spin" size={32} />
        <p>Memuat data Kurikulum ONESAY...</p>
      </div>
    );
  }

  return (
    <main className="kurikulum-page">
      <header className="kurikulum-header">
        <button
          type="button"
          className="kurikulum-back"
          onClick={onBack}
        >
          <ArrowLeft size={18} />
          Kembali ke Portal
        </button>

        <div className="kurikulum-heading">
          <div className="kurikulum-heading-icon">
            <GraduationCap size={28} />
          </div>

          <div>
            <span className="kurikulum-eyebrow">
              ONESAY SCHOOL MANAGEMENT SYSTEM
            </span>

            <h1>Manajemen Kurikulum</h1>

            <p className="kurikulum-subtitle">
              Pengaturan tahun pelajaran dan semester sekolah.
            </p>
          </div>
        </div>
      </header>

      {error && (
        <div className="kurikulum-alert error">
          <CircleAlert size={18} />
          <span>{error}</span>

          <button
            type="button"
            onClick={() => setError("")}
            aria-label="Tutup pesan"
          >
            <X size={16} />
          </button>
        </div>
      )}

      {notice && (
        <div className="kurikulum-alert success">
          <CheckCircle2 size={18} />
          <span>{notice}</span>

          <button
            type="button"
            onClick={() => setNotice("")}
            aria-label="Tutup pesan"
          >
            <X size={16} />
          </button>
        </div>
      )}

      <section className="kurikulum-active-banner">
        <div className="kurikulum-active-icon">
          <School size={26} />
        </div>

        <div className="kurikulum-active-info">
          <span>Tahun Pelajaran Aktif</span>

          <strong>
            {activeYear?.tahunPelajaran || "Belum dikonfigurasi"}
          </strong>

          <small>
            {activeYear
              ? `${formatDate(activeYear.tanggalMulai)} – ${formatDate(activeYear.tanggalSelesai)}`
              : "Silakan buat tahun pelajaran pertama."}
          </small>
        </div>

        <div className="kurikulum-active-status">
          <span className={activeYear ? "status-active" : "status-empty"}>
            {activeYear ? "Sedang Berjalan" : "Belum Aktif"}
          </span>
        </div>
      </section>

      <nav className="kurikulum-tabs">
        <button
          type="button"
          className={activeTab === "ringkasan" ? "active" : ""}
          onClick={() => setActiveTab("ringkasan")}
        >
          <BookOpen size={17} />
          Ringkasan
        </button>

        <button
          type="button"
          className={activeTab === "riwayat" ? "active" : ""}
          onClick={() => setActiveTab("riwayat")}
        >
          <History size={17} />
          Riwayat Tahun
        </button>

        <button
          type="button"
          className={activeTab === "arsip" ? "active" : ""}
          onClick={() => setActiveTab("arsip")}
        >
          <Archive size={17} />
          Arsip
        </button>
      </nav>

      {activeTab === "ringkasan" && (
        <section className="kurikulum-content">
          <div className="kurikulum-section-heading">
            <div>
              <h2>Ringkasan Kurikulum</h2>
              <p>
                Informasi tahun pelajaran dan semester yang sedang digunakan.
              </p>
            </div>

            <button
              type="button"
              className="kurikulum-button secondary"
              onClick={loadData}
              disabled={isSaving}
            >
              <RefreshCw size={16} />
              Muat Ulang
            </button>
          </div>

          <div className="kurikulum-stat-grid">
            <div className="kurikulum-stat-card">
              <div className="stat-icon blue">
                <CalendarRange size={22} />
              </div>

              <div>
                <span>Tahun Aktif</span>
                <strong>
                  {activeYear?.tahunPelajaran || "-"}
                </strong>
              </div>
            </div>

            <div className="kurikulum-stat-card">
              <div className="stat-icon purple">
                <BookOpen size={22} />
              </div>

              <div>
                <span>Semester Aktif</span>
                <strong>
                  {activeYear
                    ? activeYear.semesterAktif === "ganjil"
                      ? "Ganjil"
                      : "Genap"
                    : "-"}
                </strong>
              </div>
            </div>

            <div className="kurikulum-stat-card">
              <div className="stat-icon green">
                <CheckCircle2 size={22} />
              </div>

              <div>
                <span>Total Tahun Tercatat</span>
                <strong>{years.length}</strong>
              </div>
            </div>

            <div className="kurikulum-stat-card">
              <div className="stat-icon orange">
                <Archive size={22} />
              </div>

              <div>
                <span>Tahun Diarsipkan</span>
                <strong>{archivedYears.length}</strong>
              </div>
            </div>
          </div>

          <div className="kurikulum-panel">
            <div className="kurikulum-panel-heading">
              <div>
                <h3>
                  <Settings2 size={19} />
                  Pengaturan Semester
                </h3>

                <p>
                  Pilih semester yang sedang berlangsung.
                </p>
              </div>
            </div>

            {!activeYear ? (
              <div className="kurikulum-empty">
                <CalendarDays size={32} />
                <strong>Belum ada tahun pelajaran aktif</strong>
                <p>
                  Buat tahun pelajaran pertama untuk memulai konfigurasi.
                </p>
              </div>
            ) : (
              <div className="kurikulum-semester-grid">
                <button
                  type="button"
                  className={`kurikulum-semester-card ${
                    activeYear.semesterAktif === "ganjil"
                      ? "selected"
                      : ""
                  }`}
                  onClick={() => handleSemesterChange("ganjil")}
                  disabled={isSaving}
                >
                  <div className="semester-card-icon">
                    <BookOpen size={22} />
                  </div>

                  <strong>Semester Ganjil</strong>

                  <span>
                    {formatDate(
                      activeYear.semester?.[0]?.tanggalMulai
                    )}
                    {" – "}
                    {formatDate(
                      activeYear.semester?.[0]?.tanggalSelesai
                    )}
                  </span>

                  {activeYear.semesterAktif === "ganjil" && (
                    <span className="semester-selected-label">
                      <CheckCircle2 size={15} />
                      Semester Aktif
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  className={`kurikulum-semester-card ${
                    activeYear.semesterAktif === "genap"
                      ? "selected"
                      : ""
                  }`}
                  onClick={() => handleSemesterChange("genap")}
                  disabled={isSaving}
                >
                  <div className="semester-card-icon">
                    <BookOpen size={22} />
                  </div>

                  <strong>Semester Genap</strong>

                  <span>
                    {formatDate(
                      activeYear.semester?.[1]?.tanggalMulai
                    )}
                    {" – "}
                    {formatDate(
                      activeYear.semester?.[1]?.tanggalSelesai
                    )}
                  </span>

                  {activeYear.semesterAktif === "genap" && (
                    <span className="semester-selected-label">
                      <CheckCircle2 size={15} />
                      Semester Aktif
                    </span>
                  )}
                </button>
              </div>
            )}

            {isSaving && (
              <div className="kurikulum-saving">
                <LoaderCircle className="spin" size={16} />
                Menyimpan perubahan...
              </div>
            )}
          </div>

          <div className="kurikulum-panel">
            <div className="kurikulum-panel-heading">
              <div>
                <h3>
                  <History size={19} />
                  Riwayat Tahun Pelajaran
                </h3>

                <p>
                  Daftar tahun pelajaran yang pernah digunakan.
                </p>
              </div>

              <button
                type="button"
                className="kurikulum-button primary"
                onClick={openYearForm}
              >
                <Plus size={17} />
                {activeYear
                  ? "Pergantian Tahun"
                  : "Buat Tahun Pertama"}
              </button>
            </div>

            {sortedYears.length === 0 ? (
              <div className="kurikulum-empty">
                <CalendarDays size={32} />
                <strong>Belum ada riwayat tahun pelajaran</strong>
                <p>
                  Belum ada data tahun pelajaran pada sekolah ini.
                </p>
              </div>
            ) : (
              <div className="kurikulum-year-list">
                {sortedYears.slice(0, 4).map((year) => (
                  <YearRow
                    key={year.id}
                    year={year}
                    active={year.status === "aktif"}
                  />
                ))}
              </div>
            )}

            {sortedYears.length > 4 && (
              <button
                type="button"
                className="kurikulum-view-all"
                onClick={() => setActiveTab("riwayat")}
              >
                Lihat seluruh riwayat
                <ChevronRight size={16} />
              </button>
            )}
          </div>

          <div className="kurikulum-info">
            <ShieldCheck size={19} />

            <p>
              Pengelolaan tahun pelajaran mengikuti Firestore Security
              Rules. Pergantian tahun dilakukan secara atomik agar
              konfigurasi sekolah dan status tahun pelajaran tetap konsisten.
            </p>
          </div>
        </section>
      )}

      {activeTab === "riwayat" && (
        <section className="kurikulum-content">
          <div className="kurikulum-section-heading">
            <div>
              <h2>Riwayat Tahun Pelajaran</h2>
              <p>
                Seluruh tahun pelajaran yang tercatat pada sekolah.
              </p>
            </div>

            <button
              type="button"
              className="kurikulum-button primary"
              onClick={openYearForm}
            >
              <Plus size={17} />
              Tahun Berikutnya
            </button>
          </div>

          <div className="kurikulum-panel">
            {sortedYears.length === 0 ? (
              <div className="kurikulum-empty">
                <History size={32} />
                <strong>Riwayat masih kosong</strong>
              </div>
            ) : (
              <div className="kurikulum-year-list">
                {sortedYears.map((year) => (
                  <YearRow
                    key={year.id}
                    year={year}
                    active={year.status === "aktif"}
                  />
                ))}
              </div>
            )}
          </div>
        </section>
      )}

      {activeTab === "arsip" && (
        <section className="kurikulum-content">
          <div className="kurikulum-section-heading">
            <div>
              <h2>Arsip Tahun Pelajaran</h2>
              <p>
                Tahun pelajaran yang telah selesai digunakan.
              </p>
            </div>
          </div>

          <div className="kurikulum-panel">
            {archivedYears.length === 0 ? (
              <div className="kurikulum-empty">
                <Archive size={32} />
                <strong>Belum ada tahun pelajaran yang diarsipkan</strong>
                <p>
                  Arsip akan muncul setelah pergantian tahun pelajaran.
                </p>
              </div>
            ) : (
              <div className="kurikulum-year-list">
                {archivedYears.map((year) => (
                  <YearRow key={year.id} year={year} />
                ))}
              </div>
            )}

            <div className="kurikulum-warning">
              <CircleAlert size={18} />
              <p>
                Tahun pelajaran yang telah diarsipkan bersifat
                permanen dan tidak dapat diubah atau dihapus melalui
                modul ini.
              </p>
            </div>
          </div>
        </section>
      )}

      <footer className="kurikulum-footer">
        <span>ONESAY • Modul Kurikulum</span>
        <span>School ID: {schoolId || "-"}</span>
      </footer>

      {showYearModal && (
        <div className="kurikulum-modal-overlay">
          <section className="kurikulum-modal">
            <div className="kurikulum-modal-heading">
              <div>
                <h2>
                  {activeYear
                    ? "Pergantian Tahun Pelajaran"
                    : "Tahun Pelajaran Pertama"}
                </h2>

                <p>
                  Lengkapi informasi tahun pelajaran dan periode semester.
                </p>
              </div>

              <button
                type="button"
                onClick={closeModals}
                aria-label="Tutup"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handlePrepareYear}>
              <div className="kurikulum-form-grid">
                <div className="kurikulum-field full">
                  <label>Tahun Pelajaran</label>
                  <input
                    name="tahunPelajaran"
                    value={form.tahunPelajaran}
                    onChange={handleFormChange}
                    placeholder="2027/2028"
                    required
                  />
                </div>

                <div className="kurikulum-field">
                  <label>Tanggal Mulai Tahun</label>
                  <input
                    type="date"
                    name="tanggalMulai"
                    value={form.tanggalMulai}
                    onChange={handleFormChange}
                    required
                  />
                </div>

                <div className="kurikulum-field">
                  <label>Tanggal Selesai Tahun</label>
                  <input
                    type="date"
                    name="tanggalSelesai"
                    value={form.tanggalSelesai}
                    onChange={handleFormChange}
                    required
                  />
                </div>
              </div>

              <div className="kurikulum-form-divider">
                <CalendarDays size={18} />
                <strong>Semester Ganjil</strong>
              </div>

              <div className="kurikulum-form-grid">
                <div className="kurikulum-field">
                  <label>Tanggal Mulai</label>
                  <input
                    type="date"
                    name="ganjilMulai"
                    value={form.ganjilMulai}
                    onChange={handleFormChange}
                    required
                  />
                </div>

                <div className="kurikulum-field">
                  <label>Tanggal Selesai</label>
                  <input
                    type="date"
                    name="ganjilSelesai"
                    value={form.ganjilSelesai}
                    onChange={handleFormChange}
                    required
                  />
                </div>
              </div>

              <div className="kurikulum-form-divider">
                <CalendarDays size={18} />
                <strong>Semester Genap</strong>
              </div>

              <div className="kurikulum-form-grid">
                <div className="kurikulum-field">
                  <label>Tanggal Mulai</label>
                  <input
                    type="date"
                    name="genapMulai"
                    value={form.genapMulai}
                    onChange={handleFormChange}
                    required
                  />
                </div>

                <div className="kurikulum-field">
                  <label>Tanggal Selesai</label>
                  <input
                    type="date"
                    name="genapSelesai"
                    value={form.genapSelesai}
                    onChange={handleFormChange}
                    required
                  />
                </div>
              </div>

              {error && (
                <div className="kurikulum-alert error">
                  <CircleAlert size={17} />
                  <span>{error}</span>
                </div>
              )}

              <div className="kurikulum-modal-actions">
                <button
                  type="button"
                  className="kurikulum-button secondary"
                  onClick={closeModals}
                >
                  Batal
                </button>

                <button
                  type="submit"
                  className="kurikulum-button primary"
                >
                  Lanjutkan
                  <ChevronRight size={17} />
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {showConfirmModal && pendingYear && (
        <div className="kurikulum-modal-overlay">
          <section className="kurikulum-modal confirm-modal">
            <div className="kurikulum-confirm-icon">
              <CircleAlert size={30} />
            </div>

            <div className="kurikulum-modal-heading">
              <div>
                <h2>Konfirmasi Pergantian Tahun</h2>
                <p>
                  Periksa kembali sebelum menjalankan perubahan.
                </p>
              </div>
            </div>

            <div className="kurikulum-switch-comparison">
              <div className="kurikulum-switch-row">
                <span>Tahun sebelumnya</span>
                <strong>
                  {activeYear?.tahunPelajaran || "Belum ada"}
                </strong>
              </div>

              <div className="kurikulum-switch-row">
                <span>Tahun baru</span>
                <strong>{pendingYear.tahunPelajaran}</strong>
              </div>

              <div className="kurikulum-switch-row">
                <span>Semester awal</span>
                <strong>Ganjil</strong>
              </div>
            </div>

            <div className="kurikulum-warning">
              <CircleAlert size={18} />
              <p>
                {activeYear
                  ? "Tahun sebelumnya akan diarsipkan dan tahun baru langsung menjadi tahun pelajaran aktif. Operasi ini tidak dapat dibatalkan melalui modul."
                  : "Tahun pelajaran pertama akan dibuat dan langsung menjadi tahun aktif sekolah."}
              </p>
            </div>

            <div className="kurikulum-modal-actions">
              <button
                type="button"
                className="kurikulum-button secondary"
                onClick={() => {
                  setShowConfirmModal(false);
                  setShowYearModal(true);
                }}
                disabled={isSaving}
              >
                Periksa Kembali
              </button>

              <button
                type="button"
                className="kurikulum-button primary"
                onClick={handleConfirmYear}
                disabled={isSaving}
              >
                {isSaving ? (
                  <>
                    <LoaderCircle className="spin" size={17} />
                    Memproses...
                  </>
                ) : (
                  <>
                    <CheckCircle2 size={17} />
                    Konfirmasi
                  </>
                )}
              </button>
            </div>
          </section>
        </div>
      )}
    </main>
  );
}
