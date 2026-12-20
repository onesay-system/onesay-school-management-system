import { useMemo, useState } from "react";
import {
  ArrowLeft,
  Archive,
  Award,
  BookOpenCheck,
  CalendarDays,
  Camera,
  CheckCircle2,
  ChevronRight,
  ClipboardList,
  CloudUpload,
  FileCheck2,
  FileSpreadsheet,
  FileText,
  FolderLock,
  GraduationCap,
  History,
  ImagePlus,
  LayoutDashboard,
  ListChecks,
  LockKeyhole,
  Search,
  Settings2,
  ShieldCheck,
  Users,
  UserRoundCheck,
  UserRoundPlus,
  UserRoundX,
  UsersRound,
  WalletCards,
} from "lucide-react";
import "./peserta-didik.css";

const MENU_GROUPS = [
  {
    label: "RINGKASAN",
    items: [{ id: "dashboard", label: "Dashboard", icon: LayoutDashboard }],
  },
  {
    label: "DATA PESERTA DIDIK",
    items: [
      { id: "semua-siswa", label: "Semua Siswa", icon: Users },
      { id: "siswa-aktif", label: "Siswa Aktif", icon: UserRoundCheck },
      { id: "siswa-nonaktif", label: "Siswa Nonaktif", icon: UserRoundX },
      { id: "arsip", label: "Data Arsip", icon: Archive },
    ],
  },
  {
    label: "IMPORT DATA DAPODIK",
    items: [
      { id: "upload-excel", label: "Upload Excel Dapodik", icon: FileSpreadsheet },
      { id: "validasi", label: "Pratinjau & Validasi", icon: ListChecks },
      { id: "riwayat-impor", label: "Riwayat Impor", icon: History },
      { id: "log-validasi", label: "Log Validasi", icon: ClipboardList },
    ],
  },
  {
    label: "PENGELOLAAN KELAS",
    items: [
      { id: "daftar-rombel", label: "Daftar Rombel", icon: BookOpenCheck },
      { id: "anggota-rombel", label: "Anggota Rombel", icon: UsersRound },
    ],
  },
  {
    label: "LAYANAN PESERTA DIDIK",
    items: [
      { id: "mutasi-masuk", label: "Mutasi Masuk", icon: UserRoundPlus },
      { id: "mutasi-keluar", label: "Mutasi Keluar", icon: UserRoundX },
      { id: "prestasi", label: "Prestasi Siswa", icon: Award },
      { id: "kip-pip", label: "KIP & PIP", icon: WalletCards },
      { id: "dokumen", label: "Dokumen Identitas", icon: FolderLock },
      { id: "foto", label: "Foto Peserta Didik", icon: Camera },
    ],
  },
  {
    label: "KONFIGURASI",
    items: [
      { id: "tahun-pelajaran", label: "Tahun Pelajaran", icon: CalendarDays },
      { id: "laporan", label: "Laporan Peserta Didik", icon: FileText },
      { id: "pengaturan", label: "Pengaturan Modul", icon: Settings2 },
    ],
  },
];

const PAGE_META = {
  "semua-siswa": ["Semua Siswa", "Daftar induk peserta didik pada sekolah ini.", Users],
  "siswa-aktif": ["Siswa Aktif", "Peserta didik dengan status aktif.", UserRoundCheck],
  "siswa-nonaktif": ["Siswa Nonaktif", "Peserta didik yang tidak lagi berstatus aktif.", UserRoundX],
  arsip: ["Data Arsip", "Riwayat data peserta didik yang telah diarsipkan.", Archive],
  "upload-excel": ["Upload Excel Dapodik", "Impor data peserta didik dari berkas ekspor Dapodik.", FileSpreadsheet],
  validasi: ["Pratinjau & Validasi", "Periksa struktur kolom, identitas, dan potensi duplikasi sebelum data disimpan.", ListChecks],
  "riwayat-impor": ["Riwayat Impor", "Daftar proses impor dan hasil pemrosesan data.", History],
  "log-validasi": ["Log Validasi", "Catatan baris yang perlu diperiksa atau diperbaiki.", ClipboardList],
  "daftar-rombel": ["Daftar Rombongan Belajar", "Pengelolaan rombongan belajar per tahun pelajaran.", BookOpenCheck],
  "anggota-rombel": ["Anggota Rombel", "Penempatan peserta didik ke rombongan belajar.", UsersRound],
  "mutasi-masuk": ["Mutasi Masuk", "Pencatatan peserta didik yang masuk dari sekolah lain.", UserRoundPlus],
  "mutasi-keluar": ["Mutasi Keluar", "Pencatatan peserta didik yang pindah ke sekolah lain.", UserRoundX],
  prestasi: ["Prestasi Siswa", "Dokumentasi prestasi akademik dan nonakademik.", Award],
  "kip-pip": ["Bantuan Pendidikan", "Pendataan KIP, PIP, dan bantuan pendidikan lainnya.", WalletCards],
  dokumen: ["Dokumen Identitas", "Pengelolaan dokumen identitas dalam format PDF dengan akses terbatas.", FolderLock],
  foto: ["Foto Peserta Didik", "Pengelolaan foto siswa dan kebutuhan cetak 3×4 maupun 4×6.", Camera],
  "tahun-pelajaran": ["Tahun Pelajaran", "Pengaturan tahun pelajaran yang digunakan dalam pengelolaan data siswa.", CalendarDays],
  laporan: ["Laporan Peserta Didik", "Rekapitulasi data peserta didik berdasarkan kebutuhan sekolah.", FileText],
  pengaturan: ["Pengaturan Modul", "Konfigurasi dasar dan kebijakan pengelolaan data peserta didik.", Settings2],
};

function SidebarGroup({ group, activePage, onNavigate }) {
  return (
    <div className="pd-nav-group">
      <div className="pd-nav-label">{group.label}</div>
      {group.items.map((item) => {
        const Icon = item.icon;
        return (
          <button
            type="button"
            key={item.id}
            className={`pd-nav-item ${activePage === item.id ? "active" : ""}`}
            onClick={() => onNavigate(item.id)}
          >
            <Icon size={17} strokeWidth={2.1} />
            <span>{item.label}</span>
            {activePage === item.id && <ChevronRight className="pd-nav-chevron" size={15} />}
          </button>
        );
      })}
    </div>
  );
}

function StageNotice({ icon: Icon = LockKeyhole, title, description }) {
  return (
    <div className="pd-stage-card">
      <div className="pd-stage-icon"><Icon size={27} /></div>
      <span className="pd-stage-kicker">TAHAP ANTARMUKA</span>
      <h3>{title}</h3>
      <p>{description}</p>
      <div className="pd-stage-note"><ShieldCheck size={15} /> Data belum diubah atau disimpan pada tahap ini.</div>
    </div>
  );
}

function DashboardContent({ onNavigate }) {
  const stats = [
    { label: "Total Peserta Didik", value: "—", icon: Users, tone: "green" },
    { label: "Siswa Aktif", value: "—", icon: UserRoundCheck, tone: "mint" },
    { label: "Rombongan Belajar", value: "—", icon: BookOpenCheck, tone: "gold" },
    { label: "Data Perlu Validasi", value: "—", icon: FileCheck2, tone: "blue" },
  ];

  return (
    <>
      <section className="pd-welcome-panel">
        <div className="pd-welcome-copy">
          <span className="pd-eyebrow">PUSAT ADMINISTRASI KESISWAAN</span>
          <h2>Kelola Data Peserta Didik dengan Terstruktur</h2>
          <p>Seluruh data siswa, rombongan belajar, mutasi, dokumen, dan foto dalam satu ruang kerja sekolah.</p>
          <button type="button" className="pd-primary-btn" onClick={() => onNavigate("upload-excel")}>
            <CloudUpload size={17} /> Mulai Impor Data Dapodik
          </button>
        </div>
        <div className="pd-welcome-art" aria-hidden="true">
          <div className="pd-art-orbit orbit-one" />
          <div className="pd-art-orbit orbit-two" />
          <div className="pd-art-icon"><GraduationCap size={54} strokeWidth={1.5} /></div>
          <span className="pd-art-dot dot-one" />
          <span className="pd-art-dot dot-two" />
        </div>
        <div className="pd-welcome-foot"><span><CheckCircle2 size={14} /> Multi-sekolah</span><span><ShieldCheck size={14} /> Akses berbasis peran</span><span><FolderLock size={14} /> Dokumen privat</span></div>
      </section>

      <div className="pd-section-heading">
        <div><span className="pd-eyebrow">IKHTISAR SEKOLAH</span><h3>Ringkasan Peserta Didik</h3></div>
        <span className="pd-data-state"><span /> Menunggu koneksi data</span>
      </div>
      <div className="pd-stat-grid">
        {stats.map((item) => {
          const Icon = item.icon;
          return <article className="pd-stat-card" key={item.label}>
            <div className={`pd-stat-icon ${item.tone}`}><Icon size={21} /></div>
            <div><span>{item.label}</span><strong>{item.value}</strong><small>Belum tersedia</small></div>
          </article>;
        })}
      </div>

      <div className="pd-section-heading pd-shortcut-heading">
        <div><span className="pd-eyebrow">AKSES CEPAT</span><h3>Menu Utama</h3></div>
      </div>
      <div className="pd-shortcut-grid">
        {[
          ["Upload Excel Dapodik", "Impor data siswa", FileSpreadsheet, "upload-excel"],
          ["Daftar Peserta Didik", "Lihat data induk siswa", Users, "semua-siswa"],
          ["Rombongan Belajar", "Kelola kelas dan anggota", BookOpenCheck, "daftar-rombel"],
          ["Dokumen Identitas", "Simpan dokumen secara privat", FolderLock, "dokumen"],
          ["Foto Peserta Didik", "Foto 3×4 dan 4×6", Camera, "foto"],
          ["Laporan", "Rekapitulasi data siswa", FileText, "laporan"],
        ].map(([title, subtitle, Icon, id]) => <button className="pd-shortcut" type="button" key={id} onClick={() => onNavigate(id)}>
          <span className="pd-shortcut-icon"><Icon size={20} /></span>
          <span className="pd-shortcut-copy"><strong>{title}</strong><small>{subtitle}</small></span>
          <ChevronRight size={17} />
        </button>)}
      </div>

      <div className="pd-security-strip"><div><ShieldCheck size={19} /><strong>Perlindungan Data Peserta Didik</strong></div><p>Data identitas dan dokumen siswa hanya akan ditampilkan kepada akun yang memiliki kewenangan sesuai sekolahnya.</p></div>
    </>
  );
}

export default function PesertaDidikModule({ onBack }) {
  const [activePage, setActivePage] = useState("dashboard");
  const [menuSearch, setMenuSearch] = useState("");

  const filteredGroups = useMemo(() => {
    const term = menuSearch.trim().toLocaleLowerCase("id-ID");
    if (!term) return MENU_GROUPS;
    return MENU_GROUPS.map((group) => ({
      ...group,
      items: group.items.filter((item) => item.label.toLocaleLowerCase("id-ID").includes(term)),
    })).filter((group) => group.items.length > 0);
  }, [menuSearch]);

  const page = PAGE_META[activePage];
  const PageIcon = page?.[2] || GraduationCap;

  return (
    <div className="pd-page">
      <div className="pd-topline">
        <button type="button" className="pd-back-btn" onClick={onBack}><ArrowLeft size={17} /> Kembali ke Portal</button>
        <div className="pd-breadcrumb">ONESAY <ChevronRight size={13} /> MODUL PESERTA DIDIK</div>
      </div>

      <header className="pd-module-heading">
        <div className="pd-module-mark"><GraduationCap size={28} /></div>
        <div className="pd-module-title"><span className="pd-eyebrow">SISTEM INFORMASI SEKOLAH</span><h1>Peserta Didik</h1><p>Administrasi dan layanan data peserta didik</p></div>
        <div className="pd-year-chip"><CalendarDays size={16} /><span><small>Tahun Pelajaran</small><strong>Belum dipilih</strong></span></div>
      </header>

      <div className="pd-workspace">
        <aside className="pd-sidebar">
          <div className="pd-sidebar-title"><span>MENU MODUL</span><span className="pd-sidebar-count">{MENU_GROUPS.reduce((n, group) => n + group.items.length, 0)}</span></div>
          <label className="pd-menu-search"><Search size={15} /><input value={menuSearch} onChange={(event) => setMenuSearch(event.target.value)} placeholder="Cari menu..." aria-label="Cari menu Peserta Didik" /></label>
          <nav className="pd-navigation" aria-label="Navigasi Peserta Didik">
            {filteredGroups.length ? filteredGroups.map((group) => <SidebarGroup key={group.label} group={group} activePage={activePage} onNavigate={setActivePage} />) : <p className="pd-no-menu">Menu tidak ditemukan.</p>}
          </nav>
          <div className="pd-sidebar-footer"><span className="pd-sidebar-footer-icon"><ShieldCheck size={16} /></span><span><strong>Area Terproteksi</strong><small>Akses sesuai kewenangan akun</small></span></div>
        </aside>

        <main className="pd-main">
          {activePage === "dashboard" ? <DashboardContent onNavigate={setActivePage} /> : <>
            <div className="pd-content-heading">
              <div className="pd-content-title-icon"><PageIcon size={22} /></div>
              <div><span className="pd-eyebrow">MODUL PESERTA DIDIK</span><h2>{page?.[0] || "Peserta Didik"}</h2><p>{page?.[1] || "Pengelolaan data peserta didik."}</p></div>
            </div>
            {activePage === "upload-excel" ? <div className="pd-import-intro">
              <div className="pd-import-icon"><FileSpreadsheet size={29} /></div>
              <div><h3>Impor Data dari Excel Dapodik</h3><p>Alur impor akan mencakup pemeriksaan format, pemetaan kolom, pratinjau, deteksi data ganda, dan konfirmasi sebelum penyimpanan.</p></div>
              <span className="pd-planned-tag">TAHAP BERIKUTNYA</span>
            </div> : null}
            {activePage === "dokumen" ? <div className="pd-info-grid">
              {[["Akta Kelahiran", "PDF", FileText], ["Kartu Keluarga", "PDF", FileText], ["KTP", "Opsional · PDF", FileText], ["Kartu KIP", "PDF", WalletCards]].map(([name, type, Icon]) => <div className="pd-info-tile" key={name}><Icon size={21} /><strong>{name}</strong><small>{type}</small></div>)}
            </div> : null}
            {activePage === "foto" ? <div className="pd-info-grid pd-photo-grid">
              {[["Unggah Foto", "Foto asli, dapat diatur posisinya", ImagePlus], ["Foto 3×4", "Pengaturan ukuran pasfoto", Camera], ["Foto 4×6", "Ukuran tambahan administrasi sekolah", Camera], ["Unduh Foto", "Unduh sesuai ukuran", CloudUpload]].map(([name, description, Icon]) => <div className="pd-info-tile" key={name}><Icon size={21} /><strong>{name}</strong><small>{description}</small></div>)}
            </div> : null}
            <StageNotice icon={activePage === "upload-excel" ? CloudUpload : PageIcon} title="Tampilan modul sedang disiapkan" description="Navigasi dan kerangka halaman sudah tersedia. Fungsi baca, tambah, ubah, impor, unggah, dan unduh akan diaktifkan setelah layanan data serta aturan keamanannya selesai diintegrasikan." />
          </>}
        </main>
      </div>
      <footer className="pd-footer"><span>ONESAY · Sistem Manajemen Sekolah</span><span>Modul Peserta Didik</span></footer>
    </div>
  );
}
