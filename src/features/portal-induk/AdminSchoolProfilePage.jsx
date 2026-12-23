import { useEffect, useState } from "react";
import {
  ArrowLeft, Globe2, Save, ShieldCheck, Eye, EyeOff, RefreshCw,
  Building2, MapPin, Phone, Image as ImageIcon, BookOpen, UserRound,
} from "lucide-react";
import { getPublicSchoolProfile, savePublicSchoolProfile } from "../../services/firestoreService";
import "./admin-school-profile.css";

const EMPTY = {
  namaSekolah: "", npsn: "", kepalaSekolah: "", email: "", telepon: "",
  website: "", alamat: "", kecamatan: "", kabupaten: "", provinsi: "",
  kodePos: "", logoUrl: "", coverUrl: "", visi: "", misi: "", sejarah: "",
  sambutan: "",
};

const GROUPS = [
  {
    id: "identity", title: "Identitas Sekolah", description: "Nama resmi dan identitas dasar satuan pendidikan.", icon: Building2,
    fields: [
      ["namaSekolah", "Nama sekolah", "text", true],
      ["npsn", "NPSN", "text"],
      ["kepalaSekolah", "Nama kepala sekolah", "text"],
    ],
  },
  {
    id: "contact", title: "Kontak dan Alamat", description: "Informasi yang dapat digunakan masyarakat untuk menghubungi sekolah.", icon: Phone,
    fields: [
      ["email", "Email resmi", "email"],
      ["telepon", "Telepon sekolah", "tel"],
      ["website", "Website sekolah", "url"],
      ["alamat", "Alamat lengkap", "textarea"],
      ["kecamatan", "Kecamatan", "text"],
      ["kabupaten", "Kabupaten", "text"],
      ["provinsi", "Provinsi", "text"],
      ["kodePos", "Kode pos", "text"],
    ],
  },
  {
    id: "visual", title: "Identitas Visual", description: "Gunakan tautan gambar HTTPS yang dapat diakses publik.", icon: ImageIcon,
    fields: [
      ["logoUrl", "URL logo sekolah", "url"],
      ["coverUrl", "URL gambar sampul profil", "url"],
    ],
  },
  {
    id: "about", title: "Profil dan Arah Sekolah", description: "Konten naratif yang akan dibaca pengunjung portal.", icon: BookOpen,
    fields: [
      ["sambutan", "Sambutan kepala sekolah", "textarea"],
      ["visi", "Visi sekolah", "textarea"],
      ["misi", "Misi sekolah", "textarea"],
      ["sejarah", "Sejarah singkat sekolah", "textarea"],
    ],
  },
];

function validOptionalUrl(value, label) {
  if (!value.trim()) return "";
  try {
    const url = new URL(value);
    if (url.protocol !== "https:") return `${label} harus menggunakan HTTPS.`;
  } catch {
    return `${label} bukan URL yang valid.`;
  }
  return "";
}

export default function AdminSchoolProfilePage({ schoolId, onBack }) {
  const [form, setForm] = useState(EMPTY);
  const [published, setPublished] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState(false);
  const [updatedAt, setUpdatedAt] = useState(null);

  const load = async () => {
    if (!schoolId) {
      setNotice("Identitas sekolah tidak tersedia pada akun ini.");
      setError(true);
      setLoading(false);
      return;
    }
    setLoading(true);
    setNotice("");
    try {
      const data = await getPublicSchoolProfile(schoolId);
      if (data) {
        const next = { ...EMPTY };
        for (const key of Object.keys(EMPTY)) next[key] = data[key] ?? "";
        setForm(next);
        setPublished(data.isPublished === true);
        setUpdatedAt(data.updatedAt?.toDate?.() || null);
      } else {
        setForm(EMPTY);
        setPublished(false);
        setUpdatedAt(null);
      }
    } catch (e) {
      console.error("Gagal memuat profil publik sekolah:", e);
      setNotice(e?.message || "Profil sekolah gagal dimuat.");
      setError(true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, [schoolId]);

  const change = (key, value) => setForm((current) => ({ ...current, [key]: value }));

  const save = async (nextPublished = published) => {
    if (!schoolId) return;
    if (!form.namaSekolah.trim()) {
      setNotice("Nama sekolah wajib diisi sebelum disimpan.");
      setError(true);
      return;
    }
    if (form.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      setNotice("Format email resmi belum valid.");
      setError(true);
      return;
    }
    const urlError = validOptionalUrl(form.website, "Website")
      || validOptionalUrl(form.logoUrl, "URL logo")
      || validOptionalUrl(form.coverUrl, "URL gambar sampul");
    if (urlError) {
      setNotice(urlError);
      setError(true);
      return;
    }

    setSaving(true);
    setNotice("");
    setError(false);
    try {
      await savePublicSchoolProfile(schoolId, form, nextPublished);
      setPublished(nextPublished);
      setUpdatedAt(new Date());
      setNotice(nextPublished
        ? "Profil berhasil disimpan dan dipublikasikan."
        : "Profil berhasil disimpan sebagai draf.");
    } catch (e) {
      console.error("Gagal menyimpan profil publik sekolah:", e);
      setNotice(e?.message || "Profil sekolah gagal disimpan. Periksa koneksi dan hak akses.");
      setError(true);
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="school-profile-admin">
      <div className="spa-heading">
        <button className="spa-back" onClick={onBack}><ArrowLeft size={17} /> Kembali ke Portal</button>
        <div className="spa-heading-row">
          <div>
            <span className="spa-kicker"><Globe2 size={15} /> PORTAL PUBLIK ONESAY</span>
            <h1>Profil Sekolah</h1>
            <p>Kelola identitas dan informasi resmi yang ditampilkan kepada masyarakat.</p>
          </div>
          <span className={`spa-status ${published ? "is-published" : "is-draft"}`}>
            {published ? "Dipublikasikan" : "Draf"}
          </span>
        </div>
      </div>

      {notice && <div className={`spa-notice ${error ? "is-error" : ""}`} role="status">{notice}</div>}

      <div className="spa-security">
        <ShieldCheck size={19} />
        <span>Data disimpan pada koleksi <b>public_profil</b>. Pengunjung hanya dapat membaca profil setelah diterbitkan. Data internal sekolah tidak diubah.</span>
      </div>

      {loading ? (
        <div className="spa-loading"><RefreshCw className="spa-spin" size={20} /> Memuat profil sekolah...</div>
      ) : (
        <>
          <div className="spa-form-sections">
            {GROUPS.map((group) => {
              const Icon = group.icon;
              return (
                <section className="spa-form-section" key={group.id}>
                  <div className="spa-section-heading">
                    <span className="spa-section-icon"><Icon size={19} /></span>
                    <div><h2>{group.title}</h2><p>{group.description}</p></div>
                  </div>
                  <div className="spa-form-grid">
                    {group.fields.map(([key, label, type, required]) => (
                      <label className={`spa-field ${type === "textarea" ? "is-wide" : ""}`} key={key}>
                        <span>{label}{required && " *"}</span>
                        {type === "textarea" ? (
                          <textarea
                            rows={key === "sejarah" || key === "sambutan" ? 5 : 3}
                            value={form[key]}
                            onChange={(e) => change(key, e.target.value)}
                            placeholder={`Tuliskan ${label.toLowerCase()}...`}
                          />
                        ) : (
                          <input
                            type={type}
                            value={form[key]}
                            onChange={(e) => change(key, e.target.value)}
                            placeholder={type === "url" ? "https://..." : `Masukkan ${label.toLowerCase()}`}
                          />
                        )}
                      </label>
                    ))}
                  </div>
                  {group.id === "visual" && (form.logoUrl || form.coverUrl) && (
                    <div className="spa-image-previews">
                      {form.logoUrl && <div><span>Pratinjau logo</span><img src={form.logoUrl} alt="Pratinjau logo sekolah" onError={(e) => { e.currentTarget.style.display = "none"; }} /></div>}
                      {form.coverUrl && <div className="spa-cover-preview"><span>Pratinjau sampul</span><img src={form.coverUrl} alt="Pratinjau sampul sekolah" onError={(e) => { e.currentTarget.style.display = "none"; }} /></div>}
                    </div>
                  )}
                </section>
              );
            })}
          </div>

          <div className="spa-actions">
            <div className="spa-publish-toggle">
              <span>Status publikasi</span>
              <b>{published ? "Profil dapat dilihat pengunjung" : "Profil hanya tersimpan sebagai draf"}</b>
              {updatedAt && <small>Terakhir diperbarui: {updatedAt.toLocaleString("id-ID")}</small>}
            </div>
            <div className="spa-action-buttons">
              <button className="spa-save-draft" disabled={saving} onClick={() => save(false)}>
                <EyeOff size={16} /> Simpan Draf
              </button>
              <button className="spa-publish" disabled={saving} onClick={() => save(true)}>
                <Eye size={16} /> {saving ? "Menyimpan..." : "Simpan & Publikasikan"}
              </button>
            </div>
          </div>
        </>
      )}
    </section>
  );
}
