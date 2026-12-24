
import { useEffect, useState } from "react";
import { getRecords } from "../../services/firestoreService";
import {
  Users,
  GraduationCap,
  Building2,
  BookOpen,
  Layers3,
  Database,
  RefreshCw,
  ArrowRight,
  Activity,
  MoreVertical,
  Check,
  Eye,
  EyeOff,
  ShieldCheck,
  Wifi,
  Clock3,
  LayoutDashboard,
  CircleHelp,
} from "lucide-react";

import "./portal-induk.css";

const activities = [
  {
    title: "Portal diakses oleh Admin Induk",
    time: "2 menit yang lalu",
    icon: Check,
    color: "success",
  },
  {
    title: "Sinkronisasi data PTK selesai",
    time: "15 menit yang lalu",
    icon: RefreshCw,
    color: "blue",
  },
  {
    title: "Pembaruan data Kurikulum",
    time: "1 jam yang lalu",
    icon: BookOpen,
    color: "purple",
  },
  {
    title: "Data Peserta Didik diperbarui",
    time: "2 jam yang lalu",
    icon: Users,
    color: "orange",
  },
];

function StatCard({ label, value, icon: Icon, color }) {
  return (
    <article className={`stat-card ${color}`}>
      <div className="stat-icon">
        <Icon size={29} strokeWidth={2.5} />
      </div>
      <div className="stat-copy">
        <span>{label}</span>
        <strong>{value}</strong>
      </div>
    </article>
  );
}

function ModuleCard({ module, onOpen }) {
  const Icon = module.icon;

  return (
    <button
      className={`module-card ${module.color}`}
      onClick={onOpen}
      aria-label={`Buka ${module.title}`}
    >
      <div className="module-art" aria-hidden="true">
        <div className="module-art-circle" />
        <div className="module-art-wave" />
      </div>

      <div className="module-card-icon">
        <Icon size={31} strokeWidth={2.6} />
      </div>

      <div className="module-card-content">
        <h3>{module.title}</h3>
        <p>{module.description}</p>
      </div>

      <span className="module-role">
        <ShieldCheck size={14} />
        {module.role}
      </span>

      <span className="module-arrow">
        <ArrowRight size={23} />
      </span>
    </button>
  );
}

export default function PortalInduk({
  visibleModules = [],
  openModule,
  setNotice,
}) {
  const [showToken, setShowToken] = useState(false);
  const [showActivityMenu, setShowActivityMenu] = useState(false);
  const [schoolStats, setSchoolStats] = useState({
    gtk: "Memuat...",
    sarpras: "Memuat...",
  });

  useEffect(() => {
    let active = true;

    const loadSchoolStats = async () => {
      try {
        const [gtkRows, assetRows] = await Promise.all([
          getRecords("gtk"),
          getRecords("sarpras_aset"),
        ]);

        if (!active) return;

        // Sama dengan PTK: menghitung seluruh data aktif pada koleksi gtk.
        const totalPTK = gtkRows.filter(
          (item) => item.isDeleted !== true
        ).length;

        // Sama dengan Sarpras: menjumlahkan kolom jumlah dari seluruh aset aktif.
        const totalUnits = assetRows.reduce(
          (total, item) => total + (Number(item.jumlah) || 0),
          0
        );

        setSchoolStats({
          gtk: `${totalPTK.toLocaleString("id-ID")} Orang`,
          sarpras: `${totalUnits.toLocaleString("id-ID")} Unit`,
        });
      } catch (error) {
        console.error("Gagal memuat statistik Portal ONESAY:", error);
        if (active) {
          setSchoolStats({ gtk: "Tidak tersedia", sarpras: "Tidak tersedia" });
        }
      }
    };

    loadSchoolStats();
    return () => {
      active = false;
    };
  }, []);

  return (
    <>
      <section className="hero">
        <div className="hero-photo" />
        <div className="hero-shade" />
        <div className="hero-light hero-light-one" />
        <div className="hero-light hero-light-two" />

        <div className="hero-content">
          <div className="hero-tag">
            <span /> INTEGRATED SCHOOL PLATFORM
          </div>

          <h1>
            ONESAY
            <span>School Management System</span>
          </h1>

          <h2>Satu Sekolah. Satu Ekosistem. Tanpa Batas.</h2>

          <p>
            Pusat kendali digital sekolah untuk mengelola data, layanan, dan
            seluruh aktivitas pendidikan secara terintegrasi, modern, dan
            profesional.
          </p>

          <div className="hero-buttons">
            <a href="#modul" className="primary-hero-button">
              <LayoutDashboard size={20} />
              Jelajahi Sistem
            </a>

            <button
              className="secondary-hero-button"
              onClick={() =>
                setNotice(
                  "Panduan penggunaan ONESAY akan disiapkan pada tahap dokumentasi."
                )
              }
            >
              <CircleHelp size={20} />
              Lihat Panduan
            </button>
          </div>
        </div>
      </section>

      <section className="dashboard-layout">
        <div className="dashboard-main-column">
          <section className="stats-grid">
            <StatCard
              label="Pendidik dan Tenaga Kependidikan"
              value={schoolStats.gtk}
              icon={Users}
              color="blue"
            />
            <StatCard
              label="Sarana & Prasarana"
              value={schoolStats.sarpras}
              icon={Building2}
              color="teal"
            />
            <StatCard
              label="Mata Pelajaran"
              value="Belum tersedia"
              icon={BookOpen}
              color="purple"
            />
            <StatCard
              label="Peserta Didik"
              value="Belum tersedia"
              icon={GraduationCap}
              color="cyan"
            />
          </section>

          <section className="module-section" id="modul">
            <div className="module-section-heading">
              <div className="section-stack-icon">
                <Layers3 size={31} />
              </div>
              <div>
                <h2>Pusat Kendali Sekolah</h2>
                <p>
                  Pilih sistem yang ingin Anda kelola dan pantau
                  perkembangannya secara real-time.
                </p>
              </div>
            </div>

            <div className="module-grid">
              {visibleModules.map((module) => (
                <ModuleCard
                  key={module.id}
                  module={module}
                  onOpen={() => openModule(module.id, module.title)}
                />
              ))}
            </div>
          </section>

          <section className="dapodik-banner">
            <div className="dapodik-database">
              <Database size={54} strokeWidth={1.5} />
            </div>

            <div className="dapodik-copy">
              <h2>Integrasi Dapodik</h2>
              <p>
                Tarik dan sinkronkan data sekolah melalui Web Service Dapodik.
              </p>
            </div>

            <div className="server-art" aria-hidden="true">
              <div className="server-platform" />
              <div className="server-stack">
                <span />
                <span />
                <span />
              </div>
              <div className="server-orbit orbit-a" />
              <div className="server-orbit orbit-b" />
            </div>

            <button
              className="dapodik-button"
              onClick={() =>
                setNotice(
                  "Pengaturan integrasi Dapodik akan tersedia setelah konektor dan backend keamanan disiapkan."
                )
              }
            >
              <RefreshCw size={19} />
              Kelola Integrasi Dapodik
              <ArrowRight size={21} />
            </button>
          </section>
        </div>

        <aside className="dashboard-sidebar">
          <section className="side-panel activity-panel" id="aktivitas">
            <div className="side-panel-heading">
              <div>
                <Activity size={21} />
                <h3>Aktivitas Sistem</h3>
              </div>

              <div className="activity-menu-wrap">
                <button
                  className="more-button"
                  aria-label="Menu aktivitas"
                  onClick={() => setShowActivityMenu(!showActivityMenu)}
                >
                  <MoreVertical size={20} />
                </button>

                {showActivityMenu && (
                  <div className="activity-dropdown">
                    <button
                      onClick={() =>
                        setNotice("Riwayat aktivitas lengkap akan dikembangkan.")
                      }
                    >
                      Lihat semua aktivitas
                    </button>
                    <button onClick={() => setShowActivityMenu(false)}>
                      Tutup menu
                    </button>
                  </div>
                )}
              </div>
            </div>

            <div className="activity-list">
              {activities.map((activity, index) => {
                const Icon = activity.icon;

                return (
                  <div className="activity-row" key={index}>
                    <div className={`activity-icon ${activity.color}`}>
                      <Icon size={16} strokeWidth={2.8} />
                    </div>
                    <div className="activity-description">
                      <strong>{activity.title}</strong>
                    </div>
                    <span className="activity-time">{activity.time}</span>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="side-panel integration-panel">
            <div className="side-panel-heading integration-title">
              <div>
                <Layers3 size={21} />
                <h3>Status Integrasi</h3>
              </div>
            </div>

            <div className="integration-card">
              <div className="integration-card-heading">
                <strong>Dapodik Web Service</strong>
                <span className="connected-status">
                  <Check size={13} /> Terhubung
                </span>
              </div>

              <div className="integration-details">
                <div>
                  <span>Aplikasi</span>
                  <b>ONESAY-School</b>
                </div>
                <div>
                  <span>IP Address</span>
                  <b>192.168.1.100</b>
                </div>
                <div>
                  <span>Key (Token)</span>
                  <b className="token-value">
                    {showToken ? "DEMO-TOKEN" : "••••••••••"}
                  </b>
                  <button
                    className="token-toggle"
                    onClick={() => setShowToken(!showToken)}
                    aria-label="Tampilkan token demonstrasi"
                  >
                    {showToken ? <EyeOff size={17} /> : <Eye size={17} />}
                  </button>
                </div>
              </div>
            </div>

            <p className="integration-demo-note">
              <ShieldCheck size={13} />
              Informasi demonstrasi, belum terhubung ke server Dapodik.
            </p>
          </section>
        </aside>
      </section>

      <footer className="dashboard-footer">
        <div className="footer-brand">
          <strong>
            © <span className="footer-brand-name">ONESAY</span>
            {" "}School Management System
          </strong>
        </div>

        <div className="footer-center">
          <Wifi size={13} />
          <span>Portal Antarmuka</span>
          <span className="footer-separator">•</span>
          <Clock3 size={13} />
          <span>Versi Pengembangan</span>
        </div>

        <span className="footer-copyright">
          Developed by <strong>Rohu</strong> - CP:
          <a
            href="https://wa.me/628993248127"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Hubungi melalui WhatsApp"
          >
            08993248127
          </a>
        </span>
      </footer>
    </>
  );
}
