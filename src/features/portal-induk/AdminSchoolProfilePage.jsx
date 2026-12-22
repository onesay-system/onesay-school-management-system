import { useEffect, useState } from "react";
import { ArrowLeft, Globe2, Save, ShieldCheck, Eye, EyeOff, RefreshCw } from "lucide-react";
import { getPublicSchoolProfile, savePublicSchoolProfile } from "../../services/firestoreService";
import "./admin-school-profile.css";

const EMPTY = {
  namaSekolah: "", npsn: "", alamat: "", kecamatan: "", kabupaten: "",
  provinsi: "", kodePos: "", email: "", telepon: "", website: "",
  logoUrl: "", coverUrl: "", visi: "", misi: "", sejarah: "",
  sambutan: "", kepalaSekolah: "",
};

const fields = [
  ["namaSekolah", "Nama sekolah", "text", true], ["npsn", "NPSN", "text"],
  ["kepalaSekolah", "Nama kepala sekolah", "text"], ["email", "Email resmi", "email"],
  ["telepon", "Telepon sekolah", "tel"], ["website", "Website sekolah", "url"],
  ["alamat", "Alamat", "textarea"], ["kecamatan", "Kecamatan", "text"],
  ["kabupaten", "Kabupaten", "text"], ["provinsi", "Provinsi", "text"],
  ["kodePos", "Kode pos", "text"], ["logoUrl", "URL logo publik", "url"],
  ["coverUrl", "URL gambar sampul", "url"], ["visi", "Visi", "textarea"],
  ["misi", "Misi", "textarea"], ["sejarah", "Sejarah sekolah", "textarea"],
  ["sambutan", "Sambutan kepala sekolah", "textarea"],
];

export default function AdminSchoolProfilePage({ schoolId, onBack }) {
  const [form, setForm] = useState(EMPTY);
  const [published, setPublished] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState(false);

  const load = async () => {
    if (!schoolId) { setNotice("Identitas sekolah tidak tersedia pada akun ini."); setError(true); setLoading(false); return; }
    setLoading(true); setNotice("");
    try {
      const data = await getPublicSchoolProfile(schoolId);
      if (data) {
        const next = { ...EMPTY };
        for (const key of Object.keys(EMPTY)) next[key] = data[key] ?? "";
        setForm(next); setPublished(data.isPublished === true);
      }
    } catch (e) {
      console.error("Gagal memuat profil publik sekolah:", e);
      setNotice(e?.message || "Profil sekolah gagal dimuat."); setError(true);
    } finally { setLoading(false); }
  };

  useEffect(() => { load(); }, [schoolId]);

  const change = (key, value) => setForm((current) => ({ ...current, [key]: value }));
  const save = async (nextPublished = published) => {
    if (!schoolId) return;
    if (!form.namaSekolah.trim()) { setNotice("Nama sekolah wajib diisi sebelum disimpan."); setError(true); return; }
    setSaving(true); setNotice(""); setError(false);
    try {
      await savePublicSchoolProfile(schoolId, form, nextPublished);
      setPublished(nextPublished);
      setNotice(nextPublished ? "Profil berhasil disimpan dan dipublikasikan." : "Profil berhasil disimpan sebagai draf.");
    } catch (e) {
      console.error("Gagal menyimpan profil publik sekolah:", e);
      setNotice(e?.message || "Profil sekolah gagal disimpan. Periksa koneksi dan hak akses."); setError(true);
    } finally { setSaving(false); }
  };

  return <section className="school-profile-admin">
    <div className="spa-heading"><button className="spa-back" onClick={onBack}><ArrowLeft size={17}/> Kembali ke Portal</button><div className="spa-heading-row"><div><span className="spa-kicker"><Globe2 size={15}/> PORTAL PUBLIK ONESAY</span><h1>Profil Sekolah</h1><p>Kelola informasi resmi yang akan ditampilkan pada halaman publik sekolah.</p></div><span className={`spa-status ${published ? "is-published" : "is-draft"}`}>{published ? "Dipublikasikan" : "Draf"}</span></div></div>
    {notice && <div className={`spa-notice ${error ? "is-error" : ""}`} role="status">{notice}</div>}
    <div className="spa-security"><ShieldCheck size={19}/><span>Data ini disimpan pada koleksi <b>public_profil</b>. Pengunjung hanya dapat membaca profil setelah dipublikasikan. Data internal sekolah tidak diubah.</span></div>
    {loading ? <div className="spa-loading"><RefreshCw className="spa-spin" size={20}/> Memuat profil sekolah...</div> : <>
      <div className="spa-form-grid">{fields.map(([key, label, type, required]) => <label className={`spa-field ${type === "textarea" ? "is-wide" : ""}`} key={key}><span>{label}{required && " *"}</span>{type === "textarea" ? <textarea rows={key === "sejarah" || key === "sambutan" ? 5 : 3} value={form[key]} onChange={(e) => change(key, e.target.value)} /> : <input type={type} value={form[key]} onChange={(e) => change(key, e.target.value)} />}</label>)}</div>
      <div className="spa-actions"><div className="spa-publish-toggle"><span>Status publikasi</span><b>{published ? "Profil dapat dilihat pengunjung" : "Profil hanya tersimpan sebagai draf"}</b></div><div className="spa-action-buttons"><button className="spa-save-draft" disabled={saving} onClick={() => save(false)}><EyeOff size={16}/> Simpan Draf</button><button className="spa-publish" disabled={saving} onClick={() => save(true)}><Eye size={16}/> {saving ? "Menyimpan..." : "Simpan & Publikasikan"}</button></div></div>
    </>}
  </section>;
}
