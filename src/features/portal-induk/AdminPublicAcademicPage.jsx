import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, BookOpen, Eye, EyeOff, Plus, RefreshCw, Save } from "lucide-react";
import { getManagedPublicAcademic, savePublicAcademic, setPublicAcademicPublished } from "../../services/firestoreService";
import { uploadPublicContentImage } from "../../services/publicContentUpload";
import "./admin-public-academic.css";

const empty = { judul: "", ringkasan: "", isi: "", kategori: "Informasi Kurikulum", tahunPelajaran: "", semester: "", coverUrl: "", tautan: "", urutan: 0 };

export default function AdminPublicAcademicPage({ schoolId, onBack }) {
  const [rows, setRows] = useState([]);
  const [form, setForm] = useState(empty);
  const [editing, setEditing] = useState(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const [imageFile, setImageFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const load = useCallback(async () => {
    if (!schoolId) return;
    setBusy(true);
    try { setRows(await getManagedPublicAcademic(schoolId)); setError(""); }
    catch (e) { setError(e.message || "Gagal memuat informasi akademik."); }
    finally { setUploading(false); setBusy(false); }
  }, [schoolId]);
  useEffect(() => { load(); }, [load]);

  const change = (key, value) => setForm(current => ({ ...current, [key]: value }));
  const reset = () => { setImageFile(null); setEditing(null); setForm({ ...empty, urutan: rows.length + 1 }); };
  const edit = row => {
    setEditing(row.id);
    setForm({ judul: row.judul || "", ringkasan: row.ringkasan || "", isi: row.isi || "", kategori: row.kategori || "Informasi Kurikulum", tahunPelajaran: row.tahunPelajaran || "", semester: row.semester || "", coverUrl: row.coverUrl || "", tautan: row.tautan || "", urutan: Number(row.urutan || 0) });
    setMessage(""); setError("");
  };
  const save = async event => {
    event.preventDefault(); setBusy(true); setError(""); setMessage("");
    try { if(imageFile){setUploading(true);const coverUrl=await uploadPublicContentImage("academic",imageFile);form.coverUrl=coverUrl;setUploading(false);}await savePublicAcademic(schoolId, form, editing || undefined); setMessage("Informasi akademik berhasil disimpan sebagai draf."); reset(); await load(); }
    catch (e) { setError(e.message || "Gagal menyimpan informasi akademik."); }
    finally { setUploading(false); setBusy(false); }
  };
  const togglePublish = async row => {
    setBusy(true); setError(""); setMessage("");
    try { await setPublicAcademicPublished(schoolId, row.id, !row.isPublished); await load(); setMessage(row.isPublished ? "Publikasi ditarik." : "Informasi akademik berhasil diterbitkan."); }
    catch (e) { setError(e.message || "Gagal mengubah status publikasi."); }
    finally { setUploading(false); setBusy(false); }
  };

  return <main className="admin-public-academic">
    <header className="apa-heading"><button type="button" onClick={onBack}><ArrowLeft size={16}/> Kembali</button><div><span>ADMIN INDUK · PORTAL PUBLIK</span><h1>Informasi Akademik</h1><p>Kelola kalender pendidikan, kurikulum, tahun pelajaran, program pembelajaran, dan pengumuman akademik.</p></div></header>
    {error && <div className="apa-alert error">{error}</div>}{message && <div className="apa-alert">{message}</div>}
    <div className="apa-layout">
      <form className="apa-form" onSubmit={save}>
        <div className="apa-form-title"><BookOpen size={19}/><h2>{editing ? "Edit Informasi" : "Tambah Informasi"}</h2></div>
        <label>Judul informasi<input required maxLength="180" value={form.judul} onChange={e => change("judul", e.target.value)} placeholder="Contoh: Kalender Pendidikan 2026/2027"/></label>
        <label>Ringkasan<textarea required rows="2" maxLength="500" value={form.ringkasan} onChange={e => change("ringkasan", e.target.value)} placeholder="Ringkasan yang tampil pada portal publik"/></label>
        <label>Isi informasi<textarea required rows="6" maxLength="8000" value={form.isi} onChange={e => change("isi", e.target.value)} placeholder="Tuliskan informasi akademik secara lengkap."/></label>
        <div className="apa-form-row"><label>Kategori<select value={form.kategori} onChange={e => change("kategori", e.target.value)}><option>Kalender Pendidikan</option><option>Informasi Kurikulum</option><option>Tahun Pelajaran</option><option>Program Pembelajaran</option><option>Pengumuman Akademik</option><option>Dokumen Akademik</option></select></label><label>Semester<select value={form.semester} onChange={e => change("semester", e.target.value)}><option value="">Tidak ditentukan</option><option>Ganjil</option><option>Genap</option></select></label></div>
        <label>Tahun pelajaran<input maxLength="20" value={form.tahunPelajaran} onChange={e => change("tahunPelajaran", e.target.value)} placeholder="2026/2027"/></label>
        <label>Unggah gambar sampul (JPG/PNG/WEBP, maks. 5 MB)<input type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>setImageFile(e.target.files?.[0]||null)}/></label>{form.coverUrl&&<img className="public-content-preview" src={form.coverUrl} alt="Pratinjau sampul"/>}<label>Atau URL gambar HTTPS<input type="url" value={form.coverUrl} onChange={e => change("coverUrl", e.target.value)} placeholder="https://..."/></label>
        <label>Tautan dokumen / informasi (HTTPS)<input type="url" value={form.tautan} onChange={e => change("tautan", e.target.value)} placeholder="https://..."/></label>
        <label>Urutan tampilan<input type="number" min="0" value={form.urutan} onChange={e => change("urutan", e.target.value)}/></label>
        <div className="apa-actions"><button disabled={busy||uploading} type="submit"><Save size={16}/> {uploading?"Mengunggah...":"Simpan Draf"}</button>{editing && <button type="button" className="apa-light" onClick={reset}>Batal</button>}</div>
      </form>
      <section className="apa-list"><div className="apa-list-head"><div><h2>Daftar Informasi Akademik</h2><p>{rows.length} konten terdaftar</p></div><button type="button" onClick={load} disabled={busy}><RefreshCw size={15}/> Muat ulang</button></div>
        {busy && !rows.length ? <p>Memuat data...</p> : !rows.length ? <p className="apa-empty">Belum ada informasi akademik.</p> : rows.map(row => <article className="apa-row" key={row.id}><div className="apa-row-info"><strong>{row.judul}</strong><span>{row.kategori} · {row.tahunPelajaran || "Tahun pelajaran tidak ditentukan"} · {row.isPublished ? "Terbit" : "Draf"}</span><small>{row.ringkasan}</small></div><button type="button" className="apa-light" onClick={() => edit(row)}>Edit</button><button type="button" className={row.isPublished ? "apa-unpublish" : "apa-publish"} disabled={busy} onClick={() => togglePublish(row)}>{row.isPublished ? <><EyeOff size={15}/> Tarik</> : <><Eye size={15}/> Terbitkan</>}</button></article>)}
      </section>
    </div>
  </main>;
}
