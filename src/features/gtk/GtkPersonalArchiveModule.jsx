import { useEffect, useMemo, useState } from "react";
import { auth } from "../../config/firebase";
import { createRecord, updateRecord, deleteRecord, getRecords } from "../../services/firestoreService";
import {
  Search, RefreshCw, Plus, Save, X, UserRound, FileUp, FileText,
  Eye, Download, Trash2, ShieldCheck, CheckCircle2, Clock3,
  AlertCircle, FolderOpen, IdCard, HeartPulse, Landmark, Users, History,
} from "lucide-react";
import "./gtk-personal-archive.css";

const COLLECTION = "gtk_arsip_administrasi_pribadi";
const DRIVE_RESOURCE = "gtk_documents";
const API_BASE = (import.meta.env.VITE_ONESAY_DRIVE_API_URL || (import.meta.env.PROD ? "https://onesay-api-743d74fe.reverhost.com" : "http://localhost:8080")).replace(/\/$/, "");
const MAX_FILE_SIZE = 20 * 1024 * 1024;
const CATEGORIES = {
  identitas: { label: "Identitas Pribadi dan Keluarga", icon: IdCard, types: ["KTP", "Kartu Keluarga (KK)", "Akta Kelahiran", "Buku Nikah / Akta Perkawinan", "Pasfoto Terbaru"] },
  pajak: { label: "Administrasi Perpajakan dan Keuangan", icon: Landmark, types: ["NPWP"] },
  jaminan: { label: "Jaminan Sosial dan Kesehatan", icon: HeartPulse, types: ["BPJS Kesehatan", "BPJS Ketenagakerjaan", "Kartu Taspen", "Dokumen Pendukung Kepesertaan Jaminan Sosial"] },
  kedinasan: { label: "Identitas dan Administrasi Kedinasan", icon: ShieldCheck, types: ["Kartu ASN", "Kartu Pegawai (Karpeg)", "Kartu Identitas Non-ASN", "NUPTK"] },
};
const EMPTY_FORM = { kategori: "identitas", jenisDokumen: "KTP", nomorDokumen: "", tanggalTerbit: "", tanggalBerlaku: "", keterangan: "" };
const ASN_TYPES = new Set(["PNS", "PPPK"]);
const NON_ASN_ONLY = "Kartu Identitas Non-ASN";
const ASN_ONLY = new Set(["Kartu ASN", "Kartu Pegawai (Karpeg)", "Kartu Taspen"]);
const dateLabel = (value) => value ? new Date(`${value}T00:00:00`).toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" }) : "—";

export default function GtkPersonalArchiveModule({ gtkData = [] }) {
  const [selectedGtkId, setSelectedGtkId] = useState(gtkData[0]?.id || "");
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("semua");
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [actionBusy, setActionBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editingRecord, setEditingRecord] = useState(null);
  const [deletingRecord, setDeletingRecord] = useState(null);
  const [viewingRecord, setViewingRecord] = useState(null);
  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [historyRecord, setHistoryRecord] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);

  const selectedGtk = gtkData.find((item) => item.id === selectedGtkId);
  const isAsn = ASN_TYPES.has(selectedGtk?.status || selectedGtk?.statusKepegawaian);
  const availableTypes = useMemo(() => Object.entries(CATEGORIES).flatMap(([key, category]) => category.types.filter((type) => !(isAsn ? type === NON_ASN_ONLY : ASN_ONLY.has(type))).map((type) => ({ key, type }))), [isAsn]);
  const filteredGtk = useMemo(() => gtkData.filter((item) => `${item.nama || ""} ${item.nip || ""}`.toLowerCase().includes(search.toLowerCase())).sort((a,b) => String(a.nama || "").localeCompare(String(b.nama || ""), "id")), [gtkData, search]);

  const loadData = async () => {
    if (!selectedGtkId) { setRecords([]); return; }
    setLoading(true); setMessage("");
    try {
      const data = await getRecords(COLLECTION);
      setRecords(data.filter((item) => item.gtkId === selectedGtkId && item.isDeleted !== true).sort((a,b) => String(b.updatedAt?.toDate?.() || b.updatedAt || "").localeCompare(String(a.updatedAt?.toDate?.() || a.updatedAt || ""))));
    } catch (error) { setMessage(error.message || "Arsip administrasi pribadi gagal dimuat."); }
    finally { setLoading(false); }
  };
  useEffect(() => { if (!selectedGtkId && gtkData[0]?.id) setSelectedGtkId(gtkData[0].id); }, [gtkData, selectedGtkId]);
  useEffect(() => { loadData(); }, [selectedGtkId]);

  const visibleRecords = useMemo(() => records.filter((item) => (categoryFilter === "semua" || item.kategori === categoryFilter) && `${item.jenisDokumen} ${item.nomorDokumen || ""} ${item.originalName || item.fileName || ""}`.toLowerCase().includes(search.toLowerCase())), [records, categoryFilter, search]);
  const totalByCategory = (key) => records.filter((item) => item.kategori === key).length;
  const getDocumentStatus = (record) => {
    if (!record.tanggalBerlaku) return { label: "Tersedia", tone: "available" };
    const expiry = new Date(`${record.tanggalBerlaku}T23:59:59`);
    const days = Math.ceil((expiry.getTime() - Date.now()) / 86400000);
    if (days < 0) return { label: "Kedaluwarsa", tone: "expired" };
    if (days <= 30) return { label: "Segera berakhir", tone: "warning" };
    return { label: "Tersedia", tone: "available" };
  };
  const availableForCategory = (key) => CATEGORIES[key].types.filter((type) => !(isAsn ? type === NON_ASN_ONLY : ASN_ONLY.has(type)));

  const openForm = (record = null) => {
    const nextCategory = record?.kategori || "identitas";
    const types = availableForCategory(nextCategory);
    setEditingRecord(record);
    setForm(record ? { ...EMPTY_FORM, ...record } : { ...EMPTY_FORM, kategori: nextCategory, jenisDokumen: types[0] || "" });
    setSelectedFile(null); setMessage(""); setShowForm(true);
  };
  const changeCategory = (kategori) => setForm((current) => ({ ...current, kategori, jenisDokumen: availableForCategory(kategori)[0] || "" }));
  const validateFile = (file) => {
    if (!file) return null;
    const allowed = ["application/pdf", "image/jpeg", "image/png", "image/webp"];
    if (!allowed.includes(file.type)) throw new Error("Format berkas harus PDF, JPG, PNG, atau WEBP.");
    if (file.size > MAX_FILE_SIZE) throw new Error("Ukuran berkas maksimal 20 MB.");
    return file;
  };

  const handleSave = async (event) => {
    event.preventDefault(); setMessage("");
    if (!selectedGtkId || !selectedGtk) { setMessage("Pilih PTK terlebih dahulu."); return; }
    if (!editingRecord && !selectedFile) { setMessage("Berkas dokumen wajib diunggah."); return; }
    setSaving(true); let uploadedFileId = "";
    try {
      const user = auth.currentUser; if (!user) throw new Error("Sesi login berakhir. Silakan login kembali.");
      let fileMetadata = editingRecord ? { fileId: editingRecord.fileId, fileName: editingRecord.fileName, originalName: editingRecord.originalName, mimeType: editingRecord.mimeType, fileSize: editingRecord.fileSize } : {};
      if (selectedFile) {
        validateFile(selectedFile);
        const body = new FormData(); body.append("file", selectedFile);
        const response = await fetch(`${API_BASE}/files/${DRIVE_RESOURCE}`, { method: "POST", headers: { Authorization: `Bearer ${await user.getIdToken()}` }, body });
        const result = await response.json().catch(() => null);
        if (!response.ok || !result?.success || !result?.file?.fileId) throw new Error(result?.message || `Unggah berkas gagal (HTTP ${response.status}).`);
        uploadedFileId = result.file.fileId;
        fileMetadata = { fileId: result.file.fileId, fileName: result.file.fileName || selectedFile.name, originalName: result.file.originalName || selectedFile.name, mimeType: result.file.mimeType || selectedFile.type, fileSize: Number(result.file.size || selectedFile.size) };
      }
      const payload = { gtkId: selectedGtkId, statusKepegawaian: selectedGtk.status || selectedGtk.statusKepegawaian || "Non-ASN", kategori: form.kategori, jenisDokumen: form.jenisDokumen, nomorDokumen: form.nomorDokumen.trim(), tanggalTerbit: form.tanggalTerbit, tanggalBerlaku: form.tanggalBerlaku, keterangan: form.keterangan.trim(), ...fileMetadata };
      if (editingRecord) {
        const replacingFile = Boolean(selectedFile && editingRecord.fileId && uploadedFileId);
        const previousVersions = Array.isArray(editingRecord.revisions) ? editingRecord.revisions : [];
        if (replacingFile) {
          payload.revisions = [...previousVersions, {
            fileId: editingRecord.fileId,
            fileName: editingRecord.fileName || "",
            originalName: editingRecord.originalName || "",
            mimeType: editingRecord.mimeType || "application/octet-stream",
            fileSize: Number(editingRecord.fileSize || 0),
            replacedAt: new Date().toISOString(),
          }].slice(-20);
        } else if (previousVersions.length) {
          payload.revisions = previousVersions;
        }
        await updateRecord(COLLECTION, editingRecord.id, payload);
      } else {
        await createRecord(COLLECTION, payload);
      }
      await loadData(); setShowForm(false); setEditingRecord(null); setSelectedFile(null);
    } catch (error) {
      if (uploadedFileId) { try { const user = auth.currentUser; if (user) await fetch(`${API_BASE}/files/${DRIVE_RESOURCE}/${encodeURIComponent(uploadedFileId)}`, { method: "DELETE", headers: { Authorization: `Bearer ${await user.getIdToken()}` } }); } catch {} }
      setMessage(error.message || "Dokumen gagal disimpan.");
    } finally { setSaving(false); }
  };

  const fetchFile = async (record) => {
    const user = auth.currentUser; if (!user) throw new Error("Sesi login berakhir. Silakan login kembali.");
    if (!record.fileId) throw new Error("Berkas tidak ditemukan.");
    const response = await fetch(`${API_BASE}/files/${DRIVE_RESOURCE}/${encodeURIComponent(record.fileId)}`, { headers: { Authorization: `Bearer ${await user.getIdToken()}` } });
    if (!response.ok) throw new Error(`Berkas gagal dimuat (HTTP ${response.status}).`);
    return response.blob();
  };
  const openPreview = async (record) => {
    setActionBusy(true); setMessage("");
    try { const blob = await fetchFile(record); setPreviewUrl(URL.createObjectURL(new Blob([blob], { type: record.mimeType }))); setViewingRecord(record); }
    catch (error) { setMessage(error.message); }
    finally { setActionBusy(false); }
  };
  const downloadFile = async (record) => {
    setActionBusy(true); setMessage("");
    try { const blob = await fetchFile(record); const url = URL.createObjectURL(blob); const link = document.createElement("a"); link.href = url; link.download = record.originalName || record.fileName || "dokumen-ptk"; document.body.appendChild(link); link.click(); link.remove(); URL.revokeObjectURL(url); }
    catch (error) { setMessage(error.message); }
    finally { setActionBusy(false); }
  };
  const archiveFile = async () => {
    if (!deletingRecord) return; setActionBusy(true);
    try { await deleteRecord(COLLECTION, deletingRecord.id); setDeletingRecord(null); await loadData(); }
    catch (error) { setMessage(error.message || "Dokumen gagal diarsipkan."); }
    finally { setActionBusy(false); }
  };
  const closePreview = () => { setViewingRecord(null); if (previewUrl) URL.revokeObjectURL(previewUrl); setPreviewUrl(""); };

  return <section className="gtk-content-panel gtk-personal-archive">
    <div className="gtk-panel-heading gtk-archive-heading"><div><span className="gtk-archive-eyebrow">ONESAY · PERSONAL DOCUMENT CENTER</span><h2>Arsip Administrasi Pribadi PTK</h2><p>Pusat penyimpanan dokumen identitas, keluarga, perpajakan, jaminan sosial, dan administrasi kedinasan.</p></div><button type="button" className="gtk-button secondary" onClick={loadData} disabled={loading}><RefreshCw size={16}/> Muat ulang</button></div>
    <div className="gtk-archive-privacy"><ShieldCheck size={18}/><span>Dokumen bersifat pribadi. Akses mengikuti hak pengguna dan sekolah yang sedang aktif.</span></div>
    <div className="gtk-archive-picker"><label>Cari dan pilih PTK<div className="gtk-archive-search"><Search size={16}/><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Cari nama atau NIP..."/></div></label><label>PTK aktif<select value={selectedGtkId} onChange={(e) => setSelectedGtkId(e.target.value)}><option value="">Pilih PTK</option>{filteredGtk.map((item) => <option key={item.id} value={item.id}>{item.nama} — {item.status || item.statusKepegawaian || "Non-ASN"}</option>)}</select></label><div className="gtk-archive-identity"><UserRound size={18}/><span>{selectedGtk ? `${selectedGtk.nama} · ${selectedGtk.status || selectedGtk.statusKepegawaian || "Non-ASN"}` : "Belum ada PTK dipilih"}</span></div></div>
    <div className="gtk-archive-stats"><button className={categoryFilter === "semua" ? "active" : ""} onClick={() => setCategoryFilter("semua")}><FolderOpen/><span><small>Semua Dokumen</small><strong>{records.length}</strong></span></button>{Object.entries(CATEGORIES).map(([key, category]) => { const Icon = category.icon; return <button key={key} className={categoryFilter === key ? "active" : ""} onClick={() => setCategoryFilter(categoryFilter === key ? "semua" : key)}><Icon/><span><small>{category.label}</small><strong>{totalByCategory(key)}</strong></span></button>; })}</div>
    <div className="gtk-archive-toolbar"><div><h3>Daftar Dokumen</h3><p>Jenis dokumen menyesuaikan status ASN atau Non-ASN.</p></div><button type="button" className="gtk-button primary" onClick={() => openForm()} disabled={!selectedGtk}><Plus size={16}/> Tambah Dokumen</button></div>
    {message && <div className="gtk-archive-message" role="status"><AlertCircle size={16}/>{message}<button type="button" onClick={() => setMessage("")}><X size={15}/></button></div>}
    <div className="gtk-archive-table-wrap"><table className="gtk-archive-table"><thead><tr><th>JENIS DOKUMEN</th><th>KATEGORI</th><th>NOMOR DOKUMEN</th><th>TANGGAL TERBIT</th><th>MASA BERLAKU</th><th>STATUS</th><th>BERKAS</th><th>AKSI</th></tr></thead><tbody>{loading ? <tr><td colSpan="8" className="gtk-archive-empty">Memuat arsip dokumen...</td></tr> : visibleRecords.length ? visibleRecords.map((item) => <tr key={item.id}><td><strong>{item.jenisDokumen}</strong>{item.keterangan && <small>{item.keterangan}</small>}</td><td>{CATEGORIES[item.kategori]?.label || item.kategori}</td><td>{item.nomorDokumen || "—"}</td><td>{dateLabel(item.tanggalTerbit)}</td><td>{item.tanggalBerlaku ? dateLabel(item.tanggalBerlaku) : "Tidak dicantumkan"}</td><td><span className={`gtk-archive-status ${getDocumentStatus(item).tone}`}>{getDocumentStatus(item).label}</span></td><td><span className="gtk-archive-file"><FileText size={16}/>{item.originalName || item.fileName}</span></td><td><div className="gtk-archive-actions"><button type="button" title="Pratinjau" onClick={() => openPreview(item)} disabled={actionBusy}><Eye size={15}/></button><button type="button" title="Unduh" onClick={() => downloadFile(item)} disabled={actionBusy}><Download size={15}/></button><button type="button" title="Edit" onClick={() => openForm(item)}><FileUp size={15}/></button>{Array.isArray(item.revisions) && item.revisions.length > 0 && <button type="button" title="Riwayat revisi" onClick={() => setHistoryRecord(item)}><History size={15}/></button>}<button type="button" title="Arsipkan" onClick={() => setDeletingRecord(item)}><Trash2 size={15}/></button></div></td></tr>) : <tr><td colSpan="8" className="gtk-archive-empty">{selectedGtk ? "Belum ada dokumen pada kategori ini. Gunakan Tambah Dokumen untuk mulai mengisi arsip." : "Pilih PTK untuk melihat arsip administrasi pribadinya."}</td></tr>}</tbody></table></div>
    <div className="gtk-archive-footnote"><CheckCircle2 size={15}/> Dokumen yang tidak relevan dengan status kepegawaian tidak ditampilkan sebagai pilihan unggah.</div>

    {showForm && <div className="gtk-archive-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) setShowForm(false); }}><div className="gtk-archive-modal" role="dialog" aria-modal="true"><div className="gtk-archive-modal-head"><div><h3>{editingRecord ? "Perbarui Dokumen" : "Tambah Dokumen Administrasi"}</h3><p>{selectedGtk?.nama} · {selectedGtk?.status || selectedGtk?.statusKepegawaian || "Non-ASN"}</p></div><button type="button" onClick={() => setShowForm(false)} aria-label="Tutup"><X/></button></div><form onSubmit={handleSave}><label>Kategori Dokumen<select value={form.kategori} onChange={(e) => changeCategory(e.target.value)}>{Object.entries(CATEGORIES).map(([key, category]) => <option key={key} value={key}>{category.label}</option>)}</select></label><label>Jenis Dokumen<select value={form.jenisDokumen} onChange={(e) => setForm({ ...form, jenisDokumen: e.target.value })}>{availableForCategory(form.kategori).map((type) => <option key={type} value={type}>{type}</option>)}</select></label><label>Nomor Dokumen (opsional)<input value={form.nomorDokumen} onChange={(e) => setForm({ ...form, nomorDokumen: e.target.value })} placeholder="Masukkan nomor dokumen jika tersedia"/></label><div className="gtk-archive-form-grid"><label>Tanggal Terbit<input type="date" value={form.tanggalTerbit} onChange={(e) => setForm({ ...form, tanggalTerbit: e.target.value })}/></label><label>Masa Berlaku / Kedaluwarsa<input type="date" value={form.tanggalBerlaku} onChange={(e) => setForm({ ...form, tanggalBerlaku: e.target.value })}/></label></div><label>Keterangan (opsional)<textarea rows="2" value={form.keterangan} onChange={(e) => setForm({ ...form, keterangan: e.target.value })} placeholder="Catatan singkat mengenai dokumen"/></label><label className="gtk-archive-upload"><FileUp size={20}/><span><strong>{selectedFile?.name || (editingRecord?.originalName ? `Berkas saat ini: ${editingRecord.originalName}` : "Pilih berkas dokumen")}</strong><small>PDF, JPG, PNG, WEBP · Maksimal 20 MB{editingRecord ? " · Kosongkan jika tidak mengganti berkas" : ""}</small></span><input type="file" accept="application/pdf,image/jpeg,image/png,image/webp" onChange={(e) => { try { setSelectedFile(validateFile(e.target.files?.[0])); } catch (error) { setMessage(error.message); e.target.value = ""; } }}/></label>{message && <div className="gtk-archive-message">{message}</div>}<div className="gtk-archive-modal-actions"><button type="button" className="gtk-button secondary" onClick={() => setShowForm(false)}>Batal</button><button type="submit" className="gtk-button primary" disabled={saving}><Save size={16}/>{saving ? "Menyimpan..." : "Simpan Dokumen"}</button></div></form></div></div>}
    {viewingRecord && <div className="gtk-archive-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) closePreview(); }}><div className="gtk-archive-viewer"><div className="gtk-archive-modal-head"><div><h3>{viewingRecord.jenisDokumen}</h3><p>{viewingRecord.originalName}</p></div><button type="button" onClick={closePreview}><X/></button></div>{viewingRecord.mimeType === "application/pdf" ? <iframe title={`Pratinjau ${viewingRecord.jenisDokumen}`} src={previewUrl}/> : <img src={previewUrl} alt={viewingRecord.jenisDokumen}/>}</div></div>}
    {historyRecord && <div className="gtk-archive-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) setHistoryRecord(null); }}><div className="gtk-archive-confirm gtk-archive-history" role="dialog" aria-modal="true"><div className="gtk-archive-modal-head"><div><h3>Riwayat Revisi Dokumen</h3><p>{historyRecord.jenisDokumen} · {historyRecord.originalName}</p></div><button type="button" onClick={() => setHistoryRecord(null)} aria-label="Tutup"><X/></button></div><ol>{[...(historyRecord.revisions || [])].reverse().map((version, index) => <li key={`${version.fileId}-${index}`}><strong>{version.originalName || version.fileName || `Versi ${index + 1}`}</strong><span>{version.mimeType || "Jenis berkas tidak diketahui"} · {Number(version.fileSize || 0).toLocaleString("id-ID")} byte</span><small>Digantikan: {version.replacedAt ? new Date(version.replacedAt).toLocaleString("id-ID") : "Tanggal tidak tersedia"}</small><button type="button" className="gtk-button secondary" onClick={() => downloadFile({ ...historyRecord, ...version })} disabled={actionBusy}><Download size={14}/> Unduh versi ini</button></li>)}</ol><div className="gtk-archive-modal-actions"><button type="button" className="gtk-button secondary" onClick={() => setHistoryRecord(null)}>Tutup</button></div></div></div>}
    {deletingRecord && <div className="gtk-archive-backdrop"><div className="gtk-archive-confirm"><h3>Arsipkan dokumen?</h3><p>{deletingRecord.jenisDokumen} akan disembunyikan dari daftar aktif. Berkas fisik tidak dihapus dari penyimpanan.</p><div className="gtk-archive-modal-actions"><button className="gtk-button secondary" onClick={() => setDeletingRecord(null)}>Batal</button><button className="gtk-button primary" onClick={archiveFile} disabled={actionBusy}>{actionBusy ? "Memproses..." : "Ya, Arsipkan"}</button></div></div></div>}
  </section>;
}
