import { useEffect, useState } from "react";
import { getPublishedSchoolProfile, getPublicGtkEntries, getPublishedPublicNews, getPublishedPublicAchievements, getPublishedPublicAcademic, getPublishedPublicSarpras, getPublishedPublicKesiswaan } from "../../services/firestoreService";
import {
  ArrowRight,
  BookOpen,
  Building2,
  CalendarDays,
  ChevronRight,
  GraduationCap,
  Globe2,
  Images,
  Menu,
  MapPin,
  Newspaper,
  Phone,
  School,
  Trophy,
  UserRound,
  Users,
  X,
} from "lucide-react";
import "./public-portal.css";

const navigation = [
  { label: "Beranda", href: "#beranda" },
  { label: "Profil", href: "#profil" },
  { label: "PTK", href: "#gtk" },
  { label: "Sarpras", href: "#sarpras" },
  { label: "Kesiswaan", href: "#kesiswaan" },
  { label: "Berita", href: "#berita" },
  { label: "Prestasi", href: "#prestasi" },
  { label: "Akademik", href: "#akademik" },
  { label: "Galeri", href: "#galeri" },
];

const services = [
  { id: "gtk", title: "Pendidik dan Tenaga Kependidikan", description: "Informasi PTK yang telah disetujui untuk ditampilkan kepada publik.", icon: Users, eyebrow: "SUMBER DAYA MANUSIA" },
  { id: "sarpras", title: "Sarana dan Prasarana", description: "Informasi fasilitas, ruang, dan lingkungan sekolah.", icon: Building2, eyebrow: "FASILITAS SEKOLAH" },
  { id: "kesiswaan", title: "Kesiswaan", description: "Informasi kegiatan, layanan, dan aktivitas peserta didik.", icon: GraduationCap, eyebrow: "PESERTA DIDIK" },
  { id: "berita", title: "Berita dan Pengumuman", description: "Kabar, agenda, dan pengumuman resmi sekolah.", icon: Newspaper, eyebrow: "INFORMASI TERKINI" },
  { id: "prestasi", title: "Prestasi", description: "Dokumentasi pencapaian dan penghargaan sekolah maupun peserta didik.", icon: Trophy, eyebrow: "CAPAIAN SEKOLAH" },
  { id: "akademik", title: "Informasi Akademik", description: "Informasi kurikulum, kalender pendidikan, dan kegiatan pembelajaran.", icon: BookOpen, eyebrow: "PEMBELAJARAN" },
  { id: "galeri", title: "Galeri Publik", description: "Dokumentasi foto dan kegiatan sekolah yang dipublikasikan.", icon: Images, eyebrow: "DOKUMENTASI" },
];


const ALLOWED_RICH_TAGS = new Set([
  "P", "DIV", "SPAN", "STRONG", "B", "EM", "I", "U",
  "OL", "UL", "LI", "BR", "SUP", "SUB", "FONT", "BLOCKQUOTE"
]);
const ALLOWED_RICH_STYLES = new Set([
  "font-family",
  "font-size",
  "text-align",
  "line-height",
  "margin-bottom",
  "margin-left"
]);

function sanitizeRichHtml(value = "") {
  const raw = String(value ?? "");
  if (typeof window === "undefined" || !raw) return "";
  const doc = new DOMParser().parseFromString(raw, "text/html");

  const cleanNode = (node) => {
    [...node.childNodes].forEach((child) => {
      if (child.nodeType === Node.COMMENT_NODE) {
        child.remove();
        return;
      }
      if (child.nodeType !== Node.ELEMENT_NODE) return;
      if (!ALLOWED_RICH_TAGS.has(child.tagName)) {
        child.replaceWith(...child.childNodes);
        return;
      }
      if (child.tagName === "FONT") {
        const span = doc.createElement("span");
        const face = child.getAttribute("face");
        const size = child.getAttribute("size");
        if (face) span.style.fontFamily = face;
        if (size) {
          const points = ({ "1": "8pt", "2": "10pt", "3": "12pt", "4": "14pt", "5": "18pt", "6": "24pt", "7": "36pt" })[size];
          if (points) span.style.fontSize = points;
        }
        span.innerHTML = child.innerHTML;
        child.replaceWith(span);
        cleanNode(span);
        return;
      }
      [...child.attributes].forEach((attribute) => {
        if (attribute.name !== "style") child.removeAttribute(attribute.name);
      });
      if (child.hasAttribute("style")) {
        const declarations = [...child.style]
          .filter((property) => ALLOWED_RICH_STYLES.has(property))
          .map((property) => `${property}: ${child.style.getPropertyValue(property).replace(/[<>]/g, "")}`)
          .join("; ");
        if (declarations) child.setAttribute("style", declarations);
        else child.removeAttribute("style");
      }
      cleanNode(child);
    });
  };

  cleanNode(doc.body);
  return doc.body.innerHTML;
}

function RichProfileContent({ value, className }) {
  const raw = String(value ?? "");
  const containsHtml = /<\/?(?:p|div|span|strong|b|em|i|u|ol|ul|li|br|sup|sub|font|blockquote)\b/i.test(raw);
  if (!containsHtml) return <div className={className}>{raw}</div>;
  return <div className={className} dangerouslySetInnerHTML={{ __html: sanitizeRichHtml(raw) }} />;
}

function ContentPlaceholder({ title }) {
  return (
    <div className="public-empty-state">
      <span className="public-empty-icon"><CalendarDays size={20} /></span>
      <div>
        <strong>Konten {title} sedang disiapkan</strong>
        <p>Informasi akan ditampilkan setelah diverifikasi dan dipublikasikan oleh pengelola sekolah.</p>
      </div>
    </div>
  );
}

export default function PublicPortal({ onNavigate, basePath = "" }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [schoolProfile, setSchoolProfile] = useState(null);
  const [profileLoadFailed, setProfileLoadFailed] = useState(false);
  const [publicGtk, setPublicGtk] = useState([]);
  const [publicNews, setPublicNews] = useState([]);
  const [publicAchievements, setPublicAchievements] = useState([]);
  const [publicAcademic, setPublicAcademic] = useState([]);
  const [publicSarpras, setPublicSarpras] = useState([]);
  const [publicKesiswaan, setPublicKesiswaan] = useState([]);
  const [publicAlbums, setPublicAlbums] = useState([]);
  const [activeAlbum, setActiveAlbum] = useState(null);
  const [albumPhotos, setAlbumPhotos] = useState([]);
  const [galleryError, setGalleryError] = useState("");
  const DRIVE_API = (import.meta.env.VITE_ONESAY_DRIVE_API_URL || "http://localhost:8080").replace(/\/$/, "");

  useEffect(() => {
    let active = true;
    Promise.all([getPublishedSchoolProfile(), getPublicGtkEntries(), getPublishedPublicNews(), getPublishedPublicAchievements(), getPublishedPublicAcademic(), getPublishedPublicSarpras(), getPublishedPublicKesiswaan().catch(error => { console.error("Gagal memuat informasi kesiswaan publik:", error); return []; }), fetch(`${DRIVE_API}/gallery/public/albums`).then(r => r.ok ? r.json() : { albums: [] }).catch(() => ({ albums: [] }))])
      .then(([data, gtk, news, achievements, academic, sarpras, kesiswaan, gallery]) => { if (active) { setSchoolProfile(data); setPublicGtk(gtk); setPublicNews(news); setPublicAchievements(achievements); setPublicAcademic(academic); setPublicSarpras(sarpras); setPublicKesiswaan(kesiswaan); setPublicAlbums(gallery.albums || []); } })
      .catch((error) => {
        console.error("Gagal memuat profil sekolah publik:", error);
        if (active) setProfileLoadFailed(true);
      });
    return () => { active = false; };
  }, []);
  const logoUrl = `${basePath}/assets/images/logo-onesay.png`.replace(/\\/g, "/");
  const openAlbum = async (album) => {
    setGalleryError(""); setActiveAlbum(album); setAlbumPhotos([]);
    try { const response = await fetch(`${DRIVE_API}/gallery/public/albums/${encodeURIComponent(album.id)}/photos`); const data = await response.json(); if (!response.ok || !data.success) throw new Error(data.message || "Foto album gagal dimuat."); setAlbumPhotos(data.photos || []); }
    catch (error) { setGalleryError(error.message || "Foto album gagal dimuat."); }
  };
  const closeAlbum = () => { setActiveAlbum(null); setAlbumPhotos([]); };
  const goAdmin = () => {
    setMobileOpen(false);
    onNavigate("/admin");
  };

  return (
    <div className="public-site" id="beranda">
      <header className="public-header">
        <a className="public-brand" href="#beranda" aria-label="ONESAY Beranda" onClick={() => setMobileOpen(false)}>
          <img src={logoUrl} alt="Logo ONESAY" />
          <span><strong>ONESAY</strong><small>PORTAL DIGITAL SEKOLAH</small></span>
        </a>

        <button
          className="public-mobile-toggle"
          type="button"
          aria-label={mobileOpen ? "Tutup navigasi" : "Buka navigasi"}
          aria-expanded={mobileOpen}
          aria-controls="public-main-navigation"
          onClick={() => setMobileOpen((open) => !open)}
        >
          {mobileOpen ? <X size={22} /> : <Menu size={22} />}
        </button>

        <nav id="public-main-navigation" className={`public-nav ${mobileOpen ? "is-open" : ""}`} aria-label="Navigasi utama">
          {navigation.map((item) => (
            <a key={item.label} href={item.href} onClick={() => setMobileOpen(false)}>{item.label}</a>
          ))}
          <button className="public-login-mobile" type="button" onClick={goAdmin}>Login Admin <ArrowRight size={16} /></button>
        </nav>

        <button className="public-login-button" type="button" onClick={goAdmin}>
          Login Admin <ArrowRight size={16} />
        </button>
      </header>

      <main>
        <section className="public-hero" style={{ "--public-hero-image": `url("${basePath}/assets/images/hero-beground.png")` }}>
          <div className="public-hero-glow" aria-hidden="true" />
          <div className="public-hero-photo" aria-hidden="true" />
          <div className="public-hero-content">
            <span className="public-eyebrow">SATU SEKOLAH · SATU EKOSISTEM · TANPA BATAS</span>
            <h1>Selamat Datang di <span>{schoolProfile?.namaSekolah || "ONESAY"}</span></h1>
            <p>Portal informasi dan layanan digital sekolah yang menghubungkan informasi, kegiatan, serta ekosistem pendidikan dalam satu ruang.</p>
            <div className="public-hero-actions">
              <a className="public-primary-link" href="#jelajahi">Jelajahi Portal <ArrowRight size={18} /></a>
              <button className="public-secondary-link" type="button" onClick={goAdmin}>Masuk Administrasi <ChevronRight size={17} /></button>
            </div>
            <div className="public-hero-trust"><span className="public-trust-dot" /> Informasi resmi yang dikelola sekolah</div>
          </div>
          <div className="public-hero-art" aria-hidden="true">
            <div className="public-orbit orbit-one" />
            <div className="public-orbit orbit-two" />
            <div className="public-emblem"><School size={76} strokeWidth={1.25} /><span>ONESAY</span></div>
            <span className="public-float float-a">Pendidikan</span>
            <span className="public-float float-b">Kolaborasi</span>
            <span className="public-float float-c">Digitalisasi</span>
          </div>
          <div className="public-hero-bottom"><span>PORTAL DIGITAL SEKOLAH</span><span>INFORMASI · LAYANAN · KOLABORASI</span></div>
        </section>

        <section className="public-profile-section" id="profil">
          <div className="public-profile-heading">
            <span className="public-section-kicker">PROFIL RESMI SEKOLAH</span>
            <h2>Mengenal {schoolProfile?.namaSekolah || "sekolah"} lebih dekat.</h2>
            <p>Informasi identitas, kepemimpinan, dan arah pengembangan sekolah.</p>
          </div>

          {schoolProfile ? (
            <div className="public-profile-layout">
              <article className="public-profile-visual">
                <div
                  className="public-profile-cover"
                  style={schoolProfile.coverUrl ? { backgroundImage: `linear-gradient(180deg,rgba(4,49,35,.08),rgba(4,49,35,.72)),url("${schoolProfile.coverUrl}")` } : undefined}
                >
                  {schoolProfile.logoUrl ? (
                    <img
                      className="public-profile-logo"
                      src={schoolProfile.logoUrl}
                      alt={`Logo ${schoolProfile.namaSekolah || "sekolah"}`}
                      onError={(e) => { e.currentTarget.style.display = "none"; }}
                    />
                  ) : (
                    <div className="public-profile-logo-fallback"><School size={42} /></div>
                  )}
                  <div className="public-profile-cover-caption">
                    <span>IDENTITAS SEKOLAH</span>
                    <h3>{schoolProfile.namaSekolah}</h3>
                    {schoolProfile.npsn && <span className="public-profile-npsn">NPSN {schoolProfile.npsn}</span>}
                  </div>
                </div>
                <div className="public-profile-contact">
                  {schoolProfile.kepalaSekolah && <div><UserRound size={17} /><span><small>Kepala Sekolah</small><strong>{schoolProfile.kepalaSekolah}</strong></span></div>}
                  {schoolProfile.alamat && <div><MapPin size={17} /><span><small>Alamat</small><strong>{[schoolProfile.alamat, schoolProfile.kecamatan, schoolProfile.kabupaten, schoolProfile.provinsi].filter(Boolean).join(", ")}</strong></span></div>}
                  {schoolProfile.email && <div><Globe2 size={17} /><span><small>Email</small><a href={`mailto:${schoolProfile.email}`}>{schoolProfile.email}</a></span></div>}
                  {schoolProfile.telepon && <div><Phone size={17} /><span><small>Telepon</small><a href={`tel:${schoolProfile.telepon.replace(/[^\d+]/g, "")}`}>{schoolProfile.telepon}</a></span></div>}
                  {schoolProfile.website && <div><ArrowRight size={17} /><span><small>Website</small><a href={schoolProfile.website} target="_blank" rel="noreferrer">{schoolProfile.website}</a></span></div>}
                </div>
                {(schoolProfile.visi || schoolProfile.misi) && (
                  <div className="public-profile-principles" aria-label="Visi dan misi sekolah">
                    {schoolProfile.visi && (
                      <article className="public-profile-value public-profile-vision">
                        <span className="public-profile-label">VISI SEKOLAH</span>
                        <RichProfileContent className="public-profile-rich-content" value={schoolProfile.visi} />
                      </article>
                    )}
                    {schoolProfile.misi && (
                      <article className="public-profile-value public-profile-mission">
                        <span className="public-profile-label">MISI SEKOLAH</span>
                        <RichProfileContent className="public-profile-rich-content" value={schoolProfile.misi} />
                      </article>
                    )}
                  </div>
                )}
              </article>

              <div className="public-profile-story">
                {schoolProfile.sambutan && (
                  <article className="public-profile-welcome">
                    <span className="public-profile-label">SAMBUTAN KEPALA SEKOLAH</span>
                    <RichProfileContent className="public-profile-rich-content" value={schoolProfile.sambutan} />
                  </article>
                )}
                {schoolProfile.sejarah && (
                  <article className="public-profile-history">
                    <span className="public-profile-label">SEJARAH SINGKAT</span>
                    <RichProfileContent className="public-profile-rich-content" value={schoolProfile.sejarah} />
                  </article>
                )}
              </div>
            </div>
          ) : (
            <ContentPlaceholder title={profileLoadFailed ? "profil sekolah (gagal dimuat)" : "profil sekolah"} />
          )}
        </section>

        <section className="public-feature-section" id="jelajahi">
          <div className="public-section-heading">
            <span className="public-section-kicker">JELAJAHI ONESAY</span>
            <h2>Informasi dan layanan sekolah</h2>
            <p>Pilih bagian yang ingin Anda ketahui.</p>
          </div>
          <div className="public-feature-grid">
            {services.map(({ id, title, description, icon: Icon, eyebrow }) => (
              <a className="public-feature-card" href={`#${id}`} key={id}>
                <span className="public-feature-icon"><Icon size={24} /></span>
                <span className="public-card-eyebrow">{eyebrow}</span>
                <h3>{title}</h3>
                <p>{description}</p>
                <span className="public-feature-arrow"><ArrowRight size={18} /></span>
              </a>
            ))}
          </div>
        </section>

        <section className="public-content-sections" aria-label="Informasi publik sekolah">
          {services.map(({ id, title, description, icon: Icon }, index) => (
            <section className={`public-content-section ${index % 2 ? "is-soft" : ""}`} id={id} key={id}>
              <div className="public-content-heading">
                <span className="public-content-icon"><Icon size={23} /></span>
                <div><span className="public-section-kicker">INFORMASI SEKOLAH</span><h2>{title}</h2><p>{description}</p></div>
              </div>
              {id === "sarpras" ? (publicSarpras.length ? <div className="public-sarpras-grid">{publicSarpras.map(item => <article className="public-sarpras-card" key={item.id}>{item.fotoUrl ? <img src={item.fotoUrl} alt={item.nama} loading="lazy"/> : <div className="public-sarpras-no-image"><Building2 size={34}/><span>Fasilitas Sekolah</span></div>}<div className="public-sarpras-body"><span>{item.kategori || "Fasilitas Sekolah"}</span><h3>{item.nama}</h3><p>{item.deskripsi}</p></div></article>)}</div> : <ContentPlaceholder title="sarana dan prasarana" />) : id === "akademik" ? (publicAcademic.length ? <div className="public-academic-grid">{publicAcademic.map(item => <article className="public-academic-card" key={item.id}>{item.coverUrl && <img src={item.coverUrl} alt="" loading="lazy"/>}<div className="public-academic-body"><span>{item.kategori || "Informasi Akademik"}{item.tahunPelajaran ? ` · ${item.tahunPelajaran}` : ""}{item.semester ? ` · Semester ${item.semester}` : ""}</span><h3>{item.judul}</h3><p>{item.ringkasan}</p><details><summary>Baca selengkapnya</summary><RichProfileContent className="public-academic-full" value={item.isi} /></details>{item.tautan && <a href={item.tautan} target="_blank" rel="noreferrer">Buka dokumen / tautan</a>}</div></article>)}</div> : <ContentPlaceholder title="informasi akademik" />) : id === "gtk" ? (publicGtk.length ? <div className="public-gtk-grid">{publicGtk.map((person) => <article className="public-gtk-card" key={person.id}><div className="public-gtk-photo">{person.fotoUrl ? <img src={person.fotoUrl} alt={`Foto ${person.namaTampil}`} loading="lazy"/> : <Users size={28}/>}</div><div><span>{person.kelompok || "GTK"}</span><h3>{person.namaTampil}</h3><p>{person.jabatanTampil}</p></div></article>)}</div> : <ContentPlaceholder title="GTK" />) : id === "berita" ? (publicNews.length ? <div className="public-news-grid">{publicNews.map((item) => <article className="public-news-card" key={item.id}>{item.coverUrl && <img src={item.coverUrl} alt="" loading="lazy"/>}<div className="public-news-body"><span>{item.kategori || "Berita"}</span><h3>{item.judul}</h3><p>{item.ringkasan}</p><details><summary>Baca selengkapnya</summary><RichProfileContent
                          className="public-news-full"
                          value={item.isi}
                        /></details></div></article>)}</div> : <ContentPlaceholder title="berita dan pengumuman" />) : id === "prestasi" ? (publicAchievements.length ? <div className="public-achievements-grid">{publicAchievements.map((item) => <article className="public-achievement-card" key={item.id}>{item.fotoUrl && <img src={item.fotoUrl} alt={`Dokumentasi ${item.judul}`} loading="lazy"/>}<div className="public-achievement-body"><span>{item.tingkat || "Sekolah"}{item.peringkat ? ` · ${item.peringkat}` : ""}</span><h3>{item.judul}</h3><p>{item.deskripsi}</p><time dateTime={item.tanggal}>{item.tanggal}</time></div></article>)}</div> : <ContentPlaceholder title="prestasi" />) : id === "kesiswaan" ? (publicKesiswaan.length ? <div className="public-academic-grid">{publicKesiswaan.map(item => <article className="public-academic-card" key={item.id}>{item.fotoUrl && <img src={item.fotoUrl} alt={`Dokumentasi ${item.judul}`} loading="lazy" onError={e => { e.currentTarget.style.display = "none"; }}/>}<div className="public-academic-body"><span>{item.kategori || "Informasi Kesiswaan"}</span><h3>{item.judul}</h3><p>{item.deskripsi}</p></div></article>)}</div> : <ContentPlaceholder title="informasi kesiswaan" />) : id === "galeri" ? (publicAlbums.length ? <div className="public-gallery-grid">{publicAlbums.map(album => <button className="public-gallery-card" type="button" key={album.id} onClick={() => openAlbum(album)}><img src={`${DRIVE_API}${album.coverUrl}`} alt={album.judul} loading="lazy"/><span>{album.kategori} · {album.tanggal}</span><strong>{album.judul}</strong><small>{album.photoCount} foto</small></button>)}</div> : <ContentPlaceholder title="galeri kegiatan" />) : <ContentPlaceholder title={title.toLowerCase()} />}
            </section>
          ))}
        </section>

        <section className="public-facebook-section public-social-section" aria-labelledby="public-social-title">
          <div className="public-social-heading">
            <span className="public-section-kicker">TERHUBUNG DENGAN ONESAY</span>
            <h2 id="public-social-title">Media Sosial Resmi</h2>
            <p>Ikuti kanal resmi sekolah untuk mendapatkan informasi dan dokumentasi kegiatan terbaru.</p>
          </div>
          <div className="public-social-grid">
            <article className="public-facebook-card public-social-card">
              <span className="public-facebook-icon" aria-hidden="true"><svg viewBox="0 0 24 24" width="30" height="30" fill="currentColor" focusable="false"><path d="M13.4 21v-8.2h2.8l.4-3.2h-3.2V7.5c0-.9.3-1.5 1.6-1.5h1.7V3.1c-.3 0-1.3-.1-2.5-.1-2.5 0-4.2 1.5-4.2 4.3v2.3H7.2v3.2H10V21h3.4Z" /></svg></span>
              <div className="public-facebook-copy">
                <h3>Facebook ONESAY</h3>
                <p>Dapatkan informasi, kabar, dan dokumentasi kegiatan sekolah melalui halaman Facebook resmi ONESAY.</p>
              </div>
              <a className="public-facebook-link" href="https://www.facebook.com/onesay.386137" target="_blank" rel="noopener noreferrer" aria-label="Kunjungi Facebook ONESAY (membuka tab baru)">
                Kunjungi Facebook <ArrowRight size={17} />
              </a>
            </article>
            <article className="public-facebook-card public-social-card public-instagram-card">
              <span className="public-instagram-icon" aria-hidden="true"><svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" focusable="false"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r=".8" fill="currentColor" stroke="none"/></svg></span>
              <div className="public-facebook-copy">
                <h3>Instagram SMPN 1 Sayan</h3>
                <p>Lihat dokumentasi visual, aktivitas, dan momen kegiatan sekolah melalui akun Instagram resmi.</p>
              </div>
              <a className="public-facebook-link public-instagram-link" href="https://www.instagram.com/smpn1sayan/" target="_blank" rel="noopener noreferrer" aria-label="Kunjungi Instagram SMPN 1 Sayan (membuka tab baru)">
                Kunjungi Instagram <ArrowRight size={17} />
              </a>
            </article>
          </div>
        </section>

        {activeAlbum && <div className="public-gallery-modal" role="dialog" aria-modal="true" aria-label={`Album ${activeAlbum.judul}`} onClick={closeAlbum}><div className="public-gallery-modal-panel" onClick={e => e.stopPropagation()}><button className="public-gallery-close" type="button" onClick={closeAlbum} aria-label="Tutup">×</button><span>{activeAlbum.kategori} · {activeAlbum.tanggal}</span><h2>{activeAlbum.judul}</h2>{activeAlbum.deskripsi && <p>{activeAlbum.deskripsi}</p>}{galleryError && <p>{galleryError}</p>}<div className="public-gallery-photo-grid">{albumPhotos.map(photo => <img key={photo.id} src={`${DRIVE_API}${photo.url}`} alt={activeAlbum.judul} loading="lazy" />)}</div>{!albumPhotos.length && !galleryError && <p>Memuat foto album...</p>}</div></div>}

        <section className="public-admin-cta">
          <div><span className="public-section-kicker">AREA INTERNAL</span><h2>Pengelolaan sekolah dalam satu sistem.</h2><p>Pengguna yang memiliki akun dapat masuk ke portal administrasi sesuai hak akses masing-masing.</p></div>
          <button className="public-login-button" type="button" onClick={goAdmin}>Login Admin <ArrowRight size={16} /></button>
        </section>
      </main>

      <footer className="public-footer">
        <div className="public-footer-bottom"><strong>© ONESAY School Management System</strong><span>Developed by Rohu - CP: <a href="https://wa.me/628993248127" target="_blank" rel="noopener noreferrer">08993248127</a></span></div>
      </footer>
    </div>
  );
}
