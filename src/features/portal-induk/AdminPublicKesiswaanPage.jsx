import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, GraduationCap, Eye, EyeOff, Plus, RefreshCw, Save, ImagePlus } from "lucide-react";
import { getManagedPublicKesiswaan, savePublicKesiswaan, setPublicKesiswaanPublished } from "../../services/firestoreService";
import { uploadPublicContentImage } from "../../services/publicContentUpload";
import "./admin-public-kesiswaan.css";

const empty = { judul: "", deskripsi: "", kategori: "Kegiatan Murid", fotoUrl: "", urutan: 0 };
const categories = ["Kegiatan Murid", "Organisasi Murid", "Ekstrakurikuler", "Layanan Kesiswaan", "Dokumentasi"];

export default function AdminPublicKesiswaanPage({ schoolId, onBack }) {
  const [rows, setRows] = useState([]); const [form, setForm] = useState(empty);
  const [editing, setEditing] = useState(null); const [imageFile, setImageFile] = useState(null);
  const [busy, setBusy] = useState(false); const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState(""); const [error, setError] = useState("");
  const load = useCallback(async () => { if (!schoolId) return; setBusy(true); try { setRows(await getManagedPublicKesiswaan(schoolId)); setError(""); } catch (e) { setError(e.message || "Gagal memuat data kesiswaan."); } finally { setBusy(false); } }, [schoolId]);
  useEffect(() => { load(); }, [load]);
  const change = (key, value) => setForm(current => ({ ...current, [key]: value }));
  const reset = () => { setForm({ ...empty, urutan: rows.length + 1 }); setEditing(null); setImageFile(null); };
  const edit = row => { setEditing(row.id); setForm({ judul: row.judul || "", deskripsi: row.deskripsi || "", kategori: row.kategori || categories[0], fotoUrl: row.fotoUrl || "", urutan: Number(row.urutan || 0) }); setImageFile(null); setMessage(""); setError(""); };
  const save = async event => { event.preventDefault(); if (!schoolId) { setError("Identitas sekolah tidak ditemukan."); return; } setBusy(true); setError(""); setMessage(""); try { let fotoUrl = form.fotoUrl; if (imageFile) { setUploading(true); fotoUrl = await uploadPublicContentImage("kesiswaan", imageFile); } await savePublicKesiswaan(schoolId, { ...form, fotoUrl }, editing || undefined); setMessage("Informasi kesiswaan berhasil disimpan sebagai draf."); reset(); await load(); } catch (e) { setError(e.message || "Gagal menyimpan informasi kesiswaan."); } finally { setUploading(false); setBusy(false); } };
  const togglePublish = async row => { setBusy(true); setError(""); setMessage(""); try { await setPublicKesiswaanPublished(schoolId, row.id, !row.isPublished); await load(); setMessage(row.isPublished ? "Publikasi berhasil ditarik." : "Informasi berhasil diterbitkan."); } catch (e) { setError(e.message || "Gagal mengubah status publikasi."); } finally { setBusy(false); } };
  return <main className="admin-public-kesiswaan"><header className="apk-heading"><button type="button" onClick={onBack}><ArrowLeft size={16}/> Kembali</button><div><span>ADMIN INDUK · PORTAL PUBLIK</span><h1>Kesiswaan Publik</h1><p>Kelola informasi kegiatan murid, organisasi, ekstrakurikuler, layanan, dan dokumentasi sekolah.</p></div></header>
    {error && <div className="apk-alert error" role="alert">{error}</div>}{message && <div className="apk-alert" role="status">{message}</div>}
    <div className="apk-layout"><form className="apk-form" onSubmit={save}><div className="apk-form-title"><GraduationCap size={20}/><h2>{editing ? "Edit Informasi" : "Tambah Informasi"}</h2></div>
      <label>Judul informasi<input required maxLength={180} value={form.judul} onChange={e => change("judul", e.target.value)} placeholder="Contoh: Kegiatan Pramuka"/></label>
      <label>Kategori<select required value={form.kategori} onChange={e => change("kategori", e.target.value)}>{categories.map(item => <option key={item}>{item}</option>)}</select></label>
      <label>Deskripsi<textarea required rows="5" maxLength={3000} value={form.deskripsi} onChange={e => change("deskripsi", e.target.value)} placeholder="Tuliskan informasi yang layak diketahui masyarakat."/></label>
      <label>Unggah foto (JPG/PNG/WEBP, maks. 5 MB)<input type="file" accept="image/jpeg,image/png,image/webp" onChange={e => setImageFile(e.target.files?.[0] || null)}/></label>
      {imageFile && <p className="apk-file-name"><ImagePlus size={15}/>{imageFile.name}</p>}{form.fotoUrl && !imageFile && <img className="apk-preview" src={form.fotoUrl} alt="Foto tersimpan"/>}
      <label>Urutan tampilan<input type="number" min="0" value={form.urutan} onChange={e => change("urutan", e.target.value)}/></label>
      <div className="apk-actions"><button type="submit" disabled={busy}>{uploading ? <RefreshCw className="apk-spin" size={16}/> : <Save size={16}/>} {uploading ? "Mengunggah..." : busy ? "Menyimpan..." : "Simpan sebagai Draf"}</button>{editing && <button type="button" className="secondary" onClick={reset}>Batal Edit</button>}</div>
    </form><section className="apk-list"><div className="apk-list-heading"><div><span>DAFTAR KONTEN</span><h2>Informasi Kesiswaan</h2></div><button type="button" onClick={load} disabled={busy}><RefreshCw size={16}/> Muat Ulang</button></div>
      {busy && !rows.length ? <p className="apk-empty">Memuat data...</p> : rows.length ? <div className="apk-items">{rows.map(row => <article className="apk-item" key={row.id}>{row.fotoUrl ? <img src={row.fotoUrl} alt=""/> : <div className="apk-item-placeholder"><GraduationCap size={25}/></div>}<div className="apk-item-content"><span className="apk-category">{row.kategori}</span><h3>{row.judul}</h3><p>{row.deskripsi}</p><small className={row.isPublished ? "published" : "draft"}>{row.isPublished ? "Sudah diterbitkan" : "Draf"}</small><div className="apk-item-actions"><button type="button" onClick={() => edit(row)} disabled={busy}><Save size={14}/> Edit</button><button type="button" onClick={() => togglePublish(row)} disabled={busy}>{row.isPublished ? <EyeOff size={14}/> : <Eye size={14}/>} {row.isPublished ? "Tarik Publikasi" : "Terbitkan"}</button></div></div></article>)}</div> : <p className="apk-empty">Belum ada informasi kesiswaan. Tambahkan konten melalui formulir.</p>}
    </section></div><p className="apk-privacy">Publikasikan hanya informasi kegiatan sekolah. Hindari NISN, alamat, nomor telepon, dan identitas pribadi murid.</p></main>;
}
