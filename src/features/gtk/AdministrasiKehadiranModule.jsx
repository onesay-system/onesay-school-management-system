import { useCallback, useEffect, useMemo, useState } from "react";
import { runTransaction, doc, serverTimestamp, updateDoc } from "firebase/firestore";
import { auth, db } from "../../config/firebase";
import {
  createRecord,
  deleteRecord,
  getCurrentSchoolId,
  getRecords,
} from "../../services/firestoreService";
import {
  CalendarDays, GraduationCap, FileText, FolderOpen, UploadCloud,
  Search, ShieldCheck, FileCheck2, ChevronRight, Info, UserRound,
  RefreshCw, Download, Eye, Trash2, X, AlertCircle, CheckCircle2, Pencil,
} from "lucide-react";
import "./administrasi-kehadiran-ptk.css";

const ATTENDANCE_COLLECTION = "gtk_absensi_bulanan";
const PERSONAL_COLLECTION = "gtk_administrasi_kehadiran_pribadi";
const DRIVE_RESOURCE = "gtk_documents";
const API_BASE = (import.meta.env.VITE_ONESAY_DRIVE_API_URL || (import.meta.env.PROD ? "https://onesay-api-743d74fe.reverhost.com" : "http://localhost:8080")).replace(/\/$/, "");
const MAX_FILE_SIZE = 20 * 1024 * 1024;
const ALLOWED_TYPES = ["application/pdf", "image/jpeg", "image/png", "image/webp"];
const SECTIONS = [
  { id: "absensi", label: "Absensi Bulanan", description: "Satu berkas daftar hadir kolektif untuk seluruh PTK setiap bulan.", icon: CalendarDays },
  { id: "belajar", label: "Tugas Belajar & Izin Belajar", description: "Arsip dokumen penugasan dan persetujuan untuk melanjutkan pendidikan.", icon: GraduationCap },
  { id: "cuti", label: "Surat Cuti", description: "Arsip surat permohonan, persetujuan, dan dokumen cuti PTK.", icon: FileText },
];
const EMPTY_FORM = { month: "", notes: "", letterNumber: "", letterDate: "", validFrom: "", validUntil: "", signatory: "", issuer: "" };
const monthLabel = (value) => value ? new Date(`${value}-01T00:00:00`).toLocaleDateString("id-ID", { month: "long", year: "numeric" }) : "—";
const dateLabel = (value) => value ? new Date(`${value}T00:00:00`).toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" }) : "—";

function validateFile(file) {
  if (!file) throw new Error("Pilih berkas yang akan diunggah.");
  if (!ALLOWED_TYPES.includes(file.type)) throw new Error("Format berkas harus PDF, JPG, PNG, atau WEBP.");
  if (file.size <= 0 || file.size > MAX_FILE_SIZE) throw new Error("Ukuran berkas maksimal 20 MB.");
  return file;
}

async function uploadFile(file) {
  const user = auth.currentUser;
  if (!user) throw new Error("Sesi login berakhir. Silakan login kembali.");
  const body = new FormData();
  body.append("file", file);
  const response = await fetch(`${API_BASE}/files/${DRIVE_RESOURCE}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${await user.getIdToken()}` },
    body,
  });
  const result = await response.json().catch(() => null);
  if (!response.ok || !result?.success || !result?.file?.fileId) {
    throw new Error(result?.message || `Unggah berkas gagal (HTTP ${response.status}).`);
  }
  return {
    fileId: result.file.fileId,
    fileName: result.file.fileName || file.name,
    originalName: result.file.originalName || file.name,
    mimeType: result.file.mimeType || file.type,
    fileSize: Number(result.file.size || file.size),
  };
}

async function removeUploadedFile(fileId) {
  const user = auth.currentUser;
  if (!user || !fileId) return;
  await fetch(`${API_BASE}/files/${DRIVE_RESOURCE}/${encodeURIComponent(fileId)}`, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${await user.getIdToken()}` },
  });
}

async function fetchFile(record) {
  const user = auth.currentUser;
  if (!user) throw new Error("Sesi login berakhir. Silakan login kembali.");
  if (!record.fileId) throw new Error("Referensi berkas tidak ditemukan.");
  const response = await fetch(`${API_BASE}/files/${DRIVE_RESOURCE}/${encodeURIComponent(record.fileId)}`, {
    headers: { Authorization: `Bearer ${await user.getIdToken()}` },
  });
  if (!response.ok) throw new Error(`Berkas gagal dimuat (HTTP ${response.status}).`);
  return response.blob();
}

function UploadPanel({ section, ptkList, selectedPtkId, onSelectPtk, onSaved }) {
  const [file, setFile] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState("error");
  const isAttendance = section.id === "absensi";
  const isPersonal = !isAttendance;
  const change = (key, value) => setForm((current) => ({ ...current, [key]: value }));

  const handleSave = async (event) => {
    event.preventDefault();
    setMessage("");
    if (isPersonal && !selectedPtkId) return setMessage("Pilih PTK terlebih dahulu.");
    if (isAttendance && !form.month) return setMessage("Periode absensi wajib dipilih.");
    if (isPersonal && (!form.letterNumber.trim() || !form.letterDate || !form.validFrom || !form.signatory.trim() || !form.issuer.trim())) {
      return setMessage("Lengkapi nomor surat, tanggal surat, mulai berlaku, penandatangan, dan penerbit.");
    }
    if (form.validUntil && form.validFrom && form.validUntil < form.validFrom) return setMessage("Tanggal akhir berlaku tidak boleh sebelum tanggal mulai.");
    try { validateFile(file); } catch (error) { return setMessage(error.message); }

    setSaving(true);
    let uploaded = null;
    try {
      uploaded = await uploadFile(file);
      if (isAttendance) {
        const schoolId = await getCurrentSchoolId();
        const user = auth.currentUser;
        const documentId = `absensi_${form.month}`;
        const ref = doc(db, ATTENDANCE_COLLECTION, documentId);
        await runTransaction(db, async (transaction) => {
          const existing = await transaction.get(ref);
          if (existing.exists()) throw new Error(`Arsip absensi ${monthLabel(form.month)} sudah tersedia. Satu bulan hanya boleh memiliki satu berkas.`);
          transaction.set(ref, {
            periode: form.month,
            namaPeriode: monthLabel(form.month),
            keterangan: form.notes.trim(),
            ...uploaded,
            schoolId,
            isDeleted: false,
            createdBy: user.uid,
            updatedBy: user.uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        });
      } else {
        const selected = ptkList.find((item) => item.id === selectedPtkId);
        await createRecord(PERSONAL_COLLECTION, {
          gtkId: selectedPtkId,
          kategori: section.id,
          namaPTK: selected?.nama || selected?.namaLengkap || selected?.name || "",
          nomorSurat: form.letterNumber.trim(),
          tanggalSurat: form.letterDate,
          mulaiBerlaku: form.validFrom,
          berlakuSampai: form.validUntil,
          penandatangan: form.signatory.trim(),
          diterbitkanOleh: form.issuer.trim(),
          keterangan: form.notes.trim(),
          ...uploaded,
        });
      }
      setFile(null);
      setForm(EMPTY_FORM);
      setMessage("Berkas berhasil diunggah dan metadata tersimpan.");
      setMessageType("success");
      await onSaved();
    } catch (error) {
      if (uploaded?.fileId) {
        try { await removeUploadedFile(uploaded.fileId); } catch { /* pertahankan pesan kegagalan utama */ }
      }
      setMessage(error.message || "Berkas gagal disimpan.");
      setMessageType("error");
    } finally { setSaving(false); }
  };

  return <section className="aptk-upload-panel">
    <div className="aptk-panel-heading">
      <div className="aptk-panel-icon"><UploadCloud size={21}/></div>
      <div><h3>Unggah {section.label}</h3><p>{isAttendance ? "Unggah satu berkas daftar hadir kolektif untuk seluruh PTK pada periode yang dipilih." : "Unggah dokumen pribadi untuk PTK yang dipilih dan lengkapi identitas surat."}</p></div>
    </div>
    <form onSubmit={handleSave}>
      {isPersonal && <label className="aptk-field"><span>Pilih PTK <b>*</b></span><select value={selectedPtkId} onChange={(event) => onSelectPtk(event.target.value)} required><option value="">Pilih nama PTK</option>{ptkList.map((ptk) => <option key={ptk.id} value={ptk.id}>{ptk.nama || ptk.namaLengkap || ptk.name || "PTK tanpa nama"}{ptk.nip ? ` · ${ptk.nip}` : ""}</option>)}</select><small>Dokumen akan tersimpan pada arsip pribadi PTK yang dipilih.</small></label>}
      {isAttendance && <label className="aptk-field"><span>Periode Absensi <b>*</b></span><input type="month" value={form.month} onChange={(event) => change("month", event.target.value)} required/><small>Satu sekolah hanya dapat memiliki satu berkas untuk setiap bulan.</small></label>}
      {isPersonal && <div className="aptk-letter-metadata"><div className="aptk-metadata-heading"><div className="aptk-metadata-icon"><FileText size={18}/></div><div><strong>Informasi Surat</strong><span>Lengkapi identitas dan masa berlaku dokumen PTK.</span></div></div><div className="aptk-metadata-grid">
        <label className="aptk-field"><span>Nomor Surat <b>*</b></span><input value={form.letterNumber} onChange={(e) => change("letterNumber", e.target.value)} required placeholder="Contoh: 800/123/SMPN11/2026"/></label>
        <label className="aptk-field"><span>Tanggal Surat <b>*</b></span><input type="date" value={form.letterDate} onChange={(e) => change("letterDate", e.target.value)} required/></label>
        <label className="aptk-field"><span>Mulai Berlaku <b>*</b></span><input type="date" value={form.validFrom} onChange={(e) => change("validFrom", e.target.value)} required/></label>
        <label className="aptk-field"><span>Berlaku Sampai</span><input type="date" value={form.validUntil} min={form.validFrom || undefined} onChange={(e) => change("validUntil", e.target.value)}/><small>Kosongkan jika masa berlaku tidak dibatasi.</small></label>
        <label className="aptk-field"><span>Penandatangan Surat <b>*</b></span><input value={form.signatory} onChange={(e) => change("signatory", e.target.value)} required placeholder="Nama pejabat penandatangan"/></label>
        <label className="aptk-field"><span>Diterbitkan Oleh <b>*</b></span><input value={form.issuer} onChange={(e) => change("issuer", e.target.value)} required placeholder="Nama instansi penerbit"/></label>
      </div></div>}
      <label className="aptk-dropzone"><input type="file" accept="application/pdf,image/jpeg,image/png,image/webp" onChange={(e) => setFile(e.target.files?.[0] || null)}/><span className="aptk-dropzone-icon"><UploadCloud size={25}/></span><strong>{file ? file.name : "Pilih berkas untuk diunggah"}</strong><span>{file ? `${(file.size / 1024 / 1024).toFixed(2)} MB` : "PDF atau gambar · Maksimal 20 MB"}</span><em>{file ? "Pilih berkas lain" : "Telusuri berkas"}</em></label>
      <label className="aptk-field"><span>Keterangan {isAttendance ? "(opsional)" : "tambahan (opsional)"}</span><textarea rows="2" value={form.notes} onChange={(e) => change("notes", e.target.value)} placeholder="Tambahkan keterangan bila diperlukan"/></label>
      {message && <div className={`aptk-feedback ${messageType}`} role="status">{messageType === "success" ? <CheckCircle2 size={16}/> : <AlertCircle size={16}/>}<span>{message}</span></div>}
      <div className="aptk-upload-actions"><span className="aptk-setup-note"><ShieldCheck size={15}/> Data dibatasi berdasarkan sekolah dan hak akses PTK.</span><button type="submit" disabled={saving}><UploadCloud size={16}/>{saving ? "Menyimpan..." : "Simpan Berkas"}</button></div>
    </form>
  </section>;
}

export default function AdministrasiKehadiranModule({ gtkData = [] }) {
  const [selectedPtkId, setSelectedPtkId] = useState("");
  const [activeSection, setActiveSection] = useState("absensi");
  const [search, setSearch] = useState("");
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [busyId, setBusyId] = useState("");
  const [preview, setPreview] = useState(null);
  const [editingRecord, setEditingRecord] = useState(null);
  const [editNotes, setEditNotes] = useState("");
  const [editFile, setEditFile] = useState(null);
  const [editPersonalForm, setEditPersonalForm] = useState(EMPTY_FORM);
  const [editSaving, setEditSaving] = useState(false);
  const active = useMemo(() => SECTIONS.find((item) => item.id === activeSection) || SECTIONS[0], [activeSection]);
  const ActiveIcon = active.icon;
  const ptkList = useMemo(() => [...gtkData].sort((a, b) => String(a.nama || a.namaLengkap || "").localeCompare(String(b.nama || b.namaLengkap || ""), "id")), [gtkData]);
  const selectedPtk = ptkList.find((item) => item.id === selectedPtkId) || null;

  const loadData = useCallback(async () => {
    if (activeSection !== "absensi" && !selectedPtkId) { setRecords([]); return; }
    setLoading(true); setMessage("");
    try {
      const collectionName = activeSection === "absensi" ? ATTENDANCE_COLLECTION : PERSONAL_COLLECTION;
      const data = await getRecords(collectionName);
      const filtered = activeSection === "absensi" ? data : data.filter((item) => item.gtkId === selectedPtkId && item.kategori === activeSection);
      setRecords(filtered.filter((item) => item.isDeleted !== true).sort((a, b) => String(b.periode || b.tanggalSurat || "").localeCompare(String(a.periode || a.tanggalSurat || ""))));
    } catch (error) { setMessage(error.message || "Daftar arsip gagal dimuat."); }
    finally { setLoading(false); }
  }, [activeSection, selectedPtkId]);

  useEffect(() => { loadData(); }, [loadData]);
  useEffect(() => () => { if (preview?.url) URL.revokeObjectURL(preview.url); }, [preview]);

  const visibleRecords = useMemo(() => records.filter((item) => `${item.namaPeriode || ""} ${item.namaPTK || ""} ${item.nomorSurat || ""} ${item.originalName || ""} ${item.keterangan || ""}`.toLowerCase().includes(search.toLowerCase())), [records, search]);

  const handleFileAction = async (record, action) => {
    setBusyId(record.id); setMessage("");
    try {
      const blob = await fetchFile(record);
      const url = URL.createObjectURL(new Blob([blob], { type: record.mimeType }));
      if (action === "preview") {
        if (preview?.url) URL.revokeObjectURL(preview.url);
        setPreview({ url, record });
      } else {
        const link = document.createElement("a"); link.href = url; link.download = record.originalName || record.fileName || "arsip-ptk"; document.body.appendChild(link); link.click(); link.remove(); URL.revokeObjectURL(url);
      }
    } catch (error) { setMessage(error.message || "Berkas gagal dibuka."); }
    finally { setBusyId(""); }
  };

  const handleArchive = async (record) => {
    if (!window.confirm(`Arsip ${record.originalName || record.namaPeriode || "ini"} akan dipindahkan ke arsip terhapus. Lanjutkan?`)) return;
    setBusyId(record.id); setMessage("");
    try { await deleteRecord(activeSection === "absensi" ? ATTENDANCE_COLLECTION : PERSONAL_COLLECTION, record.id); await loadData(); }
    catch (error) { setMessage(error.message || "Arsip gagal dihapus."); }
    finally { setBusyId(""); }
  };

  const openAttendanceEdit = (record) => {
    setEditingRecord(record);
    setEditNotes(record.keterangan || "");
    setEditFile(null);
    setMessage("");
  };

  const openPersonalEdit = (record) => {
    setEditingRecord(record);
    setEditPersonalForm({
      ...EMPTY_FORM,
      letterNumber: record.nomorSurat || "",
      letterDate: record.tanggalSurat || "",
      validFrom: record.mulaiBerlaku || "",
      validUntil: record.berlakuSampai || "",
      signatory: record.penandatangan || "",
      issuer: record.diterbitkanOleh || "",
      notes: record.keterangan || "",
    });
    setEditFile(null);
    setMessage("");
  };

  const savePersonalEdit = async (event) => {
    event.preventDefault();
    if (!editingRecord) return;
    if (!editPersonalForm.letterNumber.trim() || !editPersonalForm.letterDate || !editPersonalForm.validFrom || !editPersonalForm.signatory.trim() || !editPersonalForm.issuer.trim()) {
      setMessage("Lengkapi nomor surat, tanggal surat, mulai berlaku, penandatangan, dan penerbit.");
      return;
    }
    if (editPersonalForm.validUntil && editPersonalForm.validUntil < editPersonalForm.validFrom) {
      setMessage("Tanggal akhir berlaku tidak boleh sebelum tanggal mulai.");
      return;
    }
    if (editFile) {
      try { validateFile(editFile); } catch (error) { setMessage(error.message); return; }
    }

    setEditSaving(true);
    let replacement = null;
    try {
      const user = auth.currentUser;
      if (!user) throw new Error("Sesi login berakhir. Silakan login kembali.");
      if (editFile) replacement = await uploadFile(editFile);
      const changes = {
        nomorSurat: editPersonalForm.letterNumber.trim(),
        tanggalSurat: editPersonalForm.letterDate,
        mulaiBerlaku: editPersonalForm.validFrom,
        berlakuSampai: editPersonalForm.validUntil,
        penandatangan: editPersonalForm.signatory.trim(),
        diterbitkanOleh: editPersonalForm.issuer.trim(),
        keterangan: editPersonalForm.notes.trim(),
        updatedBy: user.uid,
        updatedAt: serverTimestamp(),
      };
      if (replacement) Object.assign(changes, replacement);
      await updateDoc(doc(db, PERSONAL_COLLECTION, editingRecord.id), changes);
      const previousFileId = editingRecord.fileId;
      setEditingRecord(null);
      setEditFile(null);
      await loadData();
      if (replacement && previousFileId && previousFileId !== replacement.fileId) {
        try { await removeUploadedFile(previousFileId); } catch { /* file lama dipertahankan jika penghapusan gagal */ }
      }
      setMessage("Arsip pribadi PTK berhasil diperbarui.");
    } catch (error) {
      if (replacement?.fileId) {
        try { await removeUploadedFile(replacement.fileId); } catch { /* pertahankan pesan kegagalan utama */ }
      }
      setMessage(error.message || "Perubahan arsip gagal disimpan.");
    } finally { setEditSaving(false); }
  };

  const saveAttendanceEdit = async (event) => {
    event.preventDefault();
    if (!editingRecord) return;
    if (editFile) {
      try { validateFile(editFile); } catch (error) { setMessage(error.message); return; }
    }
    setEditSaving(true);
    let replacement = null;
    try {
      const user = auth.currentUser;
      if (!user) throw new Error("Sesi login berakhir. Silakan login kembali.");
      if (editFile) replacement = await uploadFile(editFile);
      const changes = {
        keterangan: editNotes.trim(),
        updatedBy: user.uid,
        updatedAt: serverTimestamp(),
      };
      if (replacement) Object.assign(changes, replacement);
      await updateDoc(doc(db, ATTENDANCE_COLLECTION, editingRecord.id), changes);
      setEditingRecord(null);
      setEditFile(null);
      await loadData();
      if (replacement && editingRecord.fileId && editingRecord.fileId !== replacement.fileId) {
        // The new Firestore reference is saved first; old Drive cleanup is best-effort.
        try { await removeUploadedFile(editingRecord.fileId); } catch { /* retain the saved replacement */ }
      }
      setMessage("Arsip absensi berhasil diperbarui.");
    } catch (error) {
      if (replacement?.fileId) {
        try { await removeUploadedFile(replacement.fileId); } catch { /* preserve primary error */ }
      }
      setMessage(error.message || "Perubahan arsip gagal disimpan.");
    } finally { setEditSaving(false); }
  };

  return <div className="aptk-module">
    <div className="aptk-intro"><div><span className="aptk-eyebrow"><span/> ADMINISTRASI PTK</span><h2>Administrasi Kehadiran & Perizinan PTK</h2><p>Pusat pengarsipan absensi bulanan, tugas belajar, izin belajar, dan surat cuti seluruh Pendidik dan Tenaga Kependidikan.</p></div><div className="aptk-intro-mark"><FolderOpen size={27}/></div></div>
    <div className="aptk-summary-grid"><article className="aptk-summary-card"><span className="aptk-summary-icon attendance"><CalendarDays size={19}/></span><div><strong>Absensi Bulanan</strong><small>1 berkas kolektif per bulan</small></div></article><article className="aptk-summary-card"><span className="aptk-summary-icon study"><GraduationCap size={19}/></span><div><strong>Tugas & Izin Belajar</strong><small>Arsip administrasi pendidikan</small></div></article><article className="aptk-summary-card"><span className="aptk-summary-icon leave"><FileCheck2 size={19}/></span><div><strong>Surat Cuti</strong><small>Arsip dokumen cuti PTK</small></div></article></div>
    <div className="aptk-workspace"><aside className="aptk-section-nav"><div className="aptk-section-nav-title">JENIS ADMINISTRASI</div>{SECTIONS.map((item) => { const Icon = item.icon; return <button key={item.id} type="button" className={activeSection === item.id ? "active" : ""} onClick={() => { setActiveSection(item.id); setSearch(""); }}><Icon size={18}/><span>{item.label}</span><ChevronRight size={15}/></button>; })}</aside>
      <div className="aptk-main-panel"><div className="aptk-content-heading"><div className="aptk-content-title"><span><ActiveIcon size={21}/></span><div><h3>{active.label}</h3><p>{active.description}</p></div></div><label className="aptk-search"><Search size={16}/><input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Cari arsip..." aria-label="Cari arsip"/></label></div>
        {activeSection === "absensi" && <div className="aptk-rule-note"><ShieldCheck size={19}/><div><strong>Ketentuan arsip absensi</strong><p>Satu sekolah menyimpan satu berkas daftar hadir kolektif untuk setiap bulan. Periode yang sudah memiliki arsip tidak dapat dibuat ulang; berkas yang ada dapat dilihat, diedit, diganti, diunduh, atau diarsipkan.</p></div></div>}
        <UploadPanel key={activeSection} section={active} ptkList={ptkList} selectedPtkId={selectedPtkId} onSelectPtk={setSelectedPtkId} onSaved={loadData}/>
        {activeSection !== "absensi" && <div className="aptk-personal-scope"><UserRound size={17}/><div><strong>{selectedPtk ? (selectedPtk.nama || selectedPtk.namaLengkap || selectedPtk.name) : "Arsip pribadi per PTK"}</strong><span>{selectedPtk ? `Dokumen ${active.label.toLowerCase()} akan menjadi milik arsip pribadi PTK ini.` : "Pilih PTK terlebih dahulu untuk melihat dan mengelola arsip pribadinya."}</span></div></div>}
        <section className="aptk-archive-list"><div className="aptk-archive-list-head"><div><h3>Daftar Arsip {active.label}</h3><p>{records.length} berkas tersimpan</p></div><button type="button" onClick={loadData} disabled={loading}><RefreshCw size={15}/> {loading ? "Memuat..." : "Muat ulang"}</button></div>
          {message && <div className="aptk-feedback error"><AlertCircle size={16}/><span>{message}</span></div>}
          {loading ? <div className="aptk-empty-state">Memuat daftar arsip...</div> : visibleRecords.length === 0 ? <div className="aptk-empty-state"><Info size={19}/><span>Belum ada arsip pada bagian ini.</span></div> : <div className="aptk-record-list">{visibleRecords.map((record) => <article className="aptk-record-card" key={record.id}><div className="aptk-record-icon"><FileText size={20}/></div><div className="aptk-record-info"><strong>{activeSection === "absensi" ? record.namaPeriode || monthLabel(record.periode) : record.originalName || record.fileName}</strong><span>{activeSection === "absensi" ? record.originalName : `Nomor ${record.nomorSurat || "—"} · ${dateLabel(record.tanggalSurat)}`}</span><small>{record.originalName} · {(Number(record.fileSize || 0) / 1024 / 1024).toFixed(2)} MB</small></div><div className="aptk-record-actions"><button type="button" title="Pratinjau" aria-label="Pratinjau" disabled={!!busyId} onClick={() => handleFileAction(record, "preview")}><Eye size={16}/></button><button type="button" title="Unduh" aria-label="Unduh" disabled={!!busyId} onClick={() => handleFileAction(record, "download")}><Download size={16}/></button><button type="button" title="Edit arsip" aria-label={`Edit ${active.label}`} disabled={!!busyId} onClick={() => activeSection === "absensi" ? openAttendanceEdit(record) : openPersonalEdit(record)}><Pencil size={16}/></button><button type="button" title="Hapus" aria-label="Hapus" disabled={!!busyId} onClick={() => handleArchive(record)}><Trash2 size={16}/></button></div></article>)}</div>}
        </section>
      </div>
    </div>
    {editingRecord && <div className="aptk-preview-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget && !editSaving) setEditingRecord(null); }}><form className="aptk-edit-modal" onSubmit={saveAttendanceEdit}><div className="aptk-edit-modal-head"><div><strong>Edit Arsip Absensi Bulanan</strong><span>Periode {editingRecord.namaPeriode || monthLabel(editingRecord.periode)} tetap dikunci untuk mencegah duplikasi.</span></div><button type="button" onClick={() => setEditingRecord(null)} disabled={editSaving} aria-label="Tutup"><X size={18}/></button></div><label className="aptk-field"><span>Periode</span><input type="month" value={editingRecord.periode || ""} disabled readOnly/></label><label className="aptk-field"><span>Keterangan</span><textarea rows="3" value={editNotes} onChange={(e) => setEditNotes(e.target.value)} placeholder="Keterangan arsip absensi"/></label><label className="aptk-field"><span>Ganti berkas (opsional)</span><input type="file" accept="application/pdf,image/jpeg,image/png,image/webp" onChange={(e) => setEditFile(e.target.files?.[0] || null)}/><small>{editFile ? `${editFile.name} · ${(editFile.size / 1024 / 1024).toFixed(2)} MB` : `Berkas saat ini: ${editingRecord.originalName || editingRecord.fileName}. Pilih berkas baru jika ingin menggantinya.`}</small></label>{message && <div className="aptk-feedback error"><AlertCircle size={16}/><span>{message}</span></div>}<div className="aptk-edit-modal-actions"><button type="button" className="aptk-edit-cancel" onClick={() => setEditingRecord(null)} disabled={editSaving}>Batal</button><button type="submit" disabled={editSaving}>{editSaving ? "Menyimpan..." : "Simpan Perubahan"}</button></div></form></div>}
    {editingRecord && activeSection !== "absensi" && <div className="aptk-preview-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget && !editSaving) setEditingRecord(null); }}><form className="aptk-edit-modal" onSubmit={savePersonalEdit}><div className="aptk-edit-modal-head"><div><strong>Edit {active.label}</strong><span>Perbarui metadata surat atau ganti berkas untuk {editingRecord.namaPTK || selectedPtk?.nama || "PTK"}.</span></div><button type="button" onClick={() => setEditingRecord(null)} disabled={editSaving} aria-label="Tutup"><X size={18}/></button></div><div className="aptk-personal-edit-grid">
      <label className="aptk-field"><span>Nomor Surat <b>*</b></span><input value={editPersonalForm.letterNumber} onChange={(e) => setEditPersonalForm((v) => ({ ...v, letterNumber: e.target.value }))} required/></label>
      <label className="aptk-field"><span>Tanggal Surat <b>*</b></span><input type="date" value={editPersonalForm.letterDate} onChange={(e) => setEditPersonalForm((v) => ({ ...v, letterDate: e.target.value }))} required/></label>
      <label className="aptk-field"><span>Mulai Berlaku <b>*</b></span><input type="date" value={editPersonalForm.validFrom} onChange={(e) => setEditPersonalForm((v) => ({ ...v, validFrom: e.target.value }))} required/></label>
      <label className="aptk-field"><span>Berlaku Sampai</span><input type="date" min={editPersonalForm.validFrom || undefined} value={editPersonalForm.validUntil} onChange={(e) => setEditPersonalForm((v) => ({ ...v, validUntil: e.target.value }))}/></label>
      <label className="aptk-field"><span>Penandatangan Surat <b>*</b></span><input value={editPersonalForm.signatory} onChange={(e) => setEditPersonalForm((v) => ({ ...v, signatory: e.target.value }))} required/></label>
      <label className="aptk-field"><span>Diterbitkan Oleh <b>*</b></span><input value={editPersonalForm.issuer} onChange={(e) => setEditPersonalForm((v) => ({ ...v, issuer: e.target.value }))} required/></label>
    </div><label className="aptk-field"><span>Keterangan tambahan</span><textarea rows="3" value={editPersonalForm.notes} onChange={(e) => setEditPersonalForm((v) => ({ ...v, notes: e.target.value }))}/></label><label className="aptk-field"><span>Ganti berkas (opsional)</span><input type="file" accept="application/pdf,image/jpeg,image/png,image/webp" onChange={(e) => setEditFile(e.target.files?.[0] || null)}/><small>{editFile ? `${editFile.name} · ${(editFile.size / 1024 / 1024).toFixed(2)} MB` : `Berkas saat ini: ${editingRecord.originalName || editingRecord.fileName}. Pilih berkas baru jika ingin menggantinya.`}</small></label>{message && <div className="aptk-feedback error"><AlertCircle size={16}/><span>{message}</span></div>}<div className="aptk-edit-modal-actions"><button type="button" className="aptk-edit-cancel" onClick={() => setEditingRecord(null)} disabled={editSaving}>Batal</button><button type="submit" disabled={editSaving}>{editSaving ? "Menyimpan..." : "Simpan Perubahan"}</button></div></form></div>}
    {preview && <div className="aptk-preview-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) { URL.revokeObjectURL(preview.url); setPreview(null); } }}><div className="aptk-preview-modal"><div><strong>{preview.record.originalName}</strong><button type="button" onClick={() => { URL.revokeObjectURL(preview.url); setPreview(null); }} aria-label="Tutup pratinjau"><X size={18}/></button></div>{preview.record.mimeType === "application/pdf" ? <iframe title="Pratinjau dokumen" src={preview.url}/> : <img src={preview.url} alt={preview.record.originalName}/>}</div></div>}
  </div>;
}
