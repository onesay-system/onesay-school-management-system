import {
  ArrowLeft, ArrowRight, BookOpen, Building2, CalendarDays, GraduationCap,
  Globe2, Images, LayoutDashboard, Newspaper, ShieldCheck, Trophy, Users,
} from "lucide-react";

const sections = [
  { id: "dashboard", label: "Dashboard Publik", icon: LayoutDashboard, description: "Ringkasan pengelolaan konten publik sekolah." },
  { id: "school-profile", label: "Profil Sekolah", icon: Building2, description: "Identitas dan informasi resmi sekolah." },
  { id: "public-gtk", label: "GTK Publik", icon: Users, description: "Profil guru dan tenaga kependidikan." },
  { id: "public-sarpras", label: "Sarpras Publik", icon: Building2, description: "Informasi fasilitas dan lingkungan sekolah." },
  { id: "public-kesiswaan", label: "Kesiswaan Publik", icon: GraduationCap, description: "Kegiatan, organisasi, ekstrakurikuler, dan layanan murid." },
  { id: "public-news", label: "Berita Publik", icon: Newspaper, description: "Berita, informasi, dan pengumuman sekolah." },
  { id: "public-achievements", label: "Prestasi Publik", icon: Trophy, description: "Prestasi sekolah dan murid." },
  { id: "public-academic", label: "Informasi Akademik", icon: BookOpen, description: "Kalender, kurikulum, dan informasi pembelajaran." },
  { id: "public-gallery", label: "Galeri Publik", icon: Images, description: "Dokumentasi kegiatan dan foto sekolah." },
];

export default function PublicManagementPage({ activeSection, onSectionChange, onBack, children }) {
  const active = sections.find((item) => item.id === activeSection) || sections[0];
  const ActiveIcon = active.icon;

  return (
    <section className="public-management">
      <header className="public-management-hero">
        <div className="public-management-aurora public-management-aurora-one" />
        <div className="public-management-aurora public-management-aurora-two" />
        <div className="public-management-hero-copy">
          <span className="public-management-eyebrow"><Globe2 size={14} /> ONESAY PUBLIC CONTROL CENTER</span>
          <h1>Portal Publik Sekolah</h1>
          <p>Kelola informasi sekolah yang ditampilkan kepada masyarakat melalui satu pusat kendali terpadu.</p>
        </div>
        <div className="public-management-hero-mark"><ShieldCheck size={34} /><span>PUBLIC<br/>MANAGEMENT</span></div>
      </header>

      <div className="public-management-layout">
        <aside className="public-management-sidebar" aria-label="Navigasi pengelolaan publik">
          <div className="public-management-sidebar-heading">
            <span className="public-management-sidebar-icon"><Globe2 size={18} /></span>
            <div><strong>Menu Publik</strong><small>Pusat pengelolaan konten</small></div>
          </div>
          <nav className="public-management-side-nav">
            {sections.map((item) => {
              const Icon = item.icon;
              const selected = item.id === activeSection;
              return (
                <button key={item.id} type="button" className={`public-management-side-link${selected ? " active" : ""}`} aria-current={selected ? "page" : undefined} onClick={() => onSectionChange(item.id)}>
                  <span className="public-management-side-link-icon"><Icon size={18} /></span>
                  <span className="public-management-side-link-label">{item.label}</span>
                  <ArrowRight className="public-management-side-chevron" size={15} />
                </button>
              );
            })}
          </nav>
          <button className="public-management-back" type="button" onClick={onBack}><ArrowLeft size={16}/> Kembali ke Dashboard Utama</button>
        </aside>

        <main className="public-management-content">
          {activeSection === "dashboard" ? (
            <>
              <div className="public-management-section-heading">
                <div><span>PUBLIC WORKSPACE</span><h2>Dashboard Publik</h2><p>Kelola seluruh kanal informasi resmi sekolah dari satu tempat.</p></div>
                <div className="public-management-heading-icon"><LayoutDashboard size={25}/></div>
              </div>
              <div className="public-management-summary">
                <div className="public-management-summary-card"><span className="summary-icon"><Globe2 size={19}/></span><div><strong>{sections.length - 1}</strong><small>Area pengelolaan publik</small></div></div>
                <div className="public-management-summary-card"><span className="summary-icon"><ShieldCheck size={19}/></span><div><strong>Terpusat</strong><small>Kontrol publik sekolah</small></div></div>
                <div className="public-management-summary-card"><span className="summary-icon"><CalendarDays size={19}/></span><div><strong>Terstruktur</strong><small>Konten dan dokumentasi</small></div></div>
              </div>
              <div className="public-management-card-grid">
                {sections.slice(1).map((item, index) => {
                  const Icon = item.icon;
                  return <button type="button" className={`public-management-feature-card tone-${index % 4}`} key={item.id} onClick={() => onSectionChange(item.id)}>
                    <span className="public-management-feature-icon"><Icon size={22}/></span>
                    <span className="public-management-feature-copy"><strong>{item.label}</strong><small>{item.description}</small></span>
                    <span className="public-management-feature-arrow"><ArrowRight size={17}/></span>
                  </button>;
                })}
              </div>
              <div className="public-management-note"><ShieldCheck size={17}/><span>Perubahan konten hanya dapat dilakukan oleh Admin Induk dan mengikuti pengaturan publikasi ONESAY.</span></div>
            </>
          ) : (
            <>
              <div className="public-management-current-section"><span className="public-management-current-icon"><ActiveIcon size={21}/></span><div><small>PORTAL PUBLIK / PENGELOLAAN</small><strong>{active.label}</strong><span>{active.description}</span></div></div>
              {children}
            </>
          )}
        </main>
      </div>
    </section>
  );
}
