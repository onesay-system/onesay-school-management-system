import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import {
  createRecord, updateRecord, deleteRecord, getRecords,
} from "../../services/firestoreService";
import { auth } from "../../config/firebase";
import {
  Search, RefreshCw, Plus, Save, X, UserRound, AlertCircle,
  GraduationCap, Award, BookOpen, FileUp, FileText, Eye, Pencil,
  Download, Trash2, ShieldAlert, CheckCircle2, LoaderCircle,
  CalendarDays, Filter, Building2, Hash,
} from "lucide-react";
import "./pendidikan.css";

const COLLECTION = "gtk_pendidikan_sertifikasi_kompetensi";
const DRIVE_RESOURCE = "gtk_documents";
const API_BASE = (
  import.meta.env.VITE_ONESAY_DRIVE_API_URL ||
  (import.meta.env.PROD
    ? "https://onesay-api-743d74fe.reverhost.com"
    : "http://localhost:8080")
).replace(/\/$/, "");
const MAX_PDF_SIZE = 20 * 1024 * 1024;
const ALL_CATEGORIES = "__SEMUA_KATEGORI__";

const CATEGORY_CONFIG = {
  pendidikan: {
    label: "Riwayat Pendidikan",
    shortLabel: "Pendidikan",
    icon: GraduationCap,
    description: "Riwayat pendidikan formal dan kualifikasi akademik PTK.",
    typeOptions: ["SD / Sederajat", "SMP / Sederajat", "SMA / SMK / Sederajat", "Diploma I", "Diploma II", "Diploma III", "Diploma IV / Sarjana Terapan", "S1 / Sarjana", "S2 / Magister", "S3 / Doktor"],
    fields: [
      { name: "jenjang", label: "Jenjang Pendidikan", type: "select", required: true, options: ["SD / Sederajat", "SMP / Sederajat", "SMA / SMK / Sederajat", "Diploma I", "Diploma II", "Diploma III", "Diploma IV / Sarjana Terapan", "S1 / Sarjana", "S2 / Magister", "S3 / Doktor"] },
      { name: "programStudi", label: "Program Studi / Jurusan", required: true, placeholder: "Contoh: Pendidikan Matematika" },
      { name: "namaInstitusi", label: "Nama Sekolah / Perguruan Tinggi", required: true, placeholder: "Nama institusi pendidikan" },
      { name: "tahunMasuk", label: "Tahun Masuk", type: "number", placeholder: "Contoh: 2012" },
      { name: "tahunLulus", label: "Tahun Lulus", type: "number", required: true, placeholder: "Contoh: 2016" },
      { name: "nomorIjazah", label: "Nomor Ijazah", placeholder: "Nomor pada ijazah" },
      { name: "gelar", label: "Gelar Akademik", placeholder: "Contoh: S.Pd." },
    ],
  },
  sertifikasi: {
    label: "Sertifikasi",
    shortLabel: "Sertifikasi",
    icon: Award,
    description: "Sertifikat pendidik dan sertifikasi keahlian/profesi lainnya.",
    typeOptions: ["Sertifikat Pendidik", "Sertifikasi Kompetensi", "Sertifikasi Profesi", "Sertifikasi Lainnya"],
    fields: [
      { name: "jenisSertifikasi", label: "Jenis Sertifikasi", type: "select", required: true, options: ["Sertifikat Pendidik", "Sertifikasi Kompetensi", "Sertifikasi Profesi", "Sertifikasi Lainnya"] },
      { name: "nomorSertifikat", label: "Nomor Sertifikat", required: true, placeholder: "Nomor sertifikat" },
      { name: "namaSertifikasi", label: "Nama Sertifikasi / Bidang", required: true, placeholder: "Nama atau bidang sertifikasi" },
      { name: "penerbit", label: "Penerbit / Lembaga", placeholder: "Lembaga penerbit sertifikat" },
      { name: "tanggalTerbit", label: "Tanggal Terbit", type: "date" },
      { name: "tanggalBerlaku", label: "Berlaku Sampai", type: "date" },
    ],
  },
  kompetensi: {
    label: "Pengembangan Kompetensi",
    shortLabel: "Kompetensi",
    icon: BookOpen,
    description: "Pelatihan, Bimtek, MGMP, seminar, lokakarya, dan kegiatan pengembangan kompetensi.",
    typeOptions: ["Pelatihan", "Bimbingan Teknis (Bimtek)", "MGMP", "Seminar", "Lokakarya / Workshop", "Webinar", "Diklat", "Kegiatan Pengembangan Lainnya"],
    fields: [
      { name: "jenisKegiatan", label: "Jenis Kegiatan", type: "select", required: true, options: ["Pelatihan", "Bimbingan Teknis (Bimtek)", "MGMP", "Seminar", "Lokakarya / Workshop", "Webinar", "Diklat", "Kegiatan Pengembangan Lainnya"] },
      { name: "namaKegiatan", label: "Nama Kegiatan", required: true, placeholder: "Nama pelatihan / kegiatan" },
      { name: "penyelenggara", label: "Penyelenggara", required: true, placeholder: "Nama instansi / penyelenggara" },
      { name: "tanggalMulai", label: "Tanggal Mulai", type: "date" },
      { name: "tanggalSelesai", label: "Tanggal Selesai", type: "date" },
      { name: "jumlahJam", label: "Jumlah Jam", type: "number", placeholder: "Contoh: 32" },
      { name: "nomorSertifikat", label: "Nomor Sertifikat / Bukti", placeholder: "Nomor sertifikat jika ada" },
    ],
  },
};

const EMPTY_FORM = {
  jenjang: "", programStudi: "", namaInstitusi: "", tahunMasuk: "", tahunLulus: "",
  nomorIjazah: "", gelar: "", jenisSertifikasi: "", nomorSertifikat: "",
  namaSertifikasi: "", penerbit: "", tanggalTerbit: "", tanggalBerlaku: "",
  jenisKegiatan: "", namaKegiatan: "", penyelenggara: "", tanggalMulai: "",
  tanggalSelesai: "", jumlahJam: "", keterangan: "",
};

const dateLabel = (value) => {
  if (!value) return "—";
  const date = typeof value?.toDate === "function" ? value.toDate() : new Date(`${value}T00:00:00`);
  return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" });
};

const recordTitle = (record) =>
  record.namaInstitusi || record.namaSertifikasi || record.namaKegiatan ||
  record.programStudi || record.jenisSertifikasi || record.jenisKegiatan || "Data riwayat";

const recordSubtitle = (record) =>
  record.programStudi || record.gelar || record.penerbit || record.penyelenggara ||
  record.jenjang || record.jenisSertifikasi || record.jenisKegiatan || "";

export default function PendidikanModule({ gtkData = [] }) {
  const [selectedGtkId, setSelectedGtkId] = useState(gtkData[0]?.id || "");
  const [category, setCategory] = useState("pendidikan");
  const [categoryFilter, setCategoryFilter] = useState(ALL_CATEGORIES);
  const [records, setRecords] = useState([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [actionSaving, setActionSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editingRecord, setEditingRecord] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [selectedPdf, setSelectedPdf] = useState(null);
  const [modalNotice, setModalNotice] = useState(null);
  const [viewingRecord, setViewingRecord] = useState(null);
  const [deletingRecord, setDeletingRecord] = useState(null);
  const [downloadingRecord, setDownloadingRecord] = useState(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [previewLoading, setPreviewLoading] = useState(false);

  const selectedGtk = gtkData.find((item) => item.id === selectedGtkId);
  const filteredGtk = useMemo(() => gtkData
    .filter((item) => `${item.nama || ""} ${item.nip || ""}`.toLowerCase().includes(search.toLowerCase()))
    .sort((a, b) => String(a.nama || "").localeCompare(String(b.nama || ""), "id")), [gtkData, search]);

  const loadData = async () => {
    if (!selectedGtkId) { setRecords([]); return; }
    setLoading(true);
    setMessage("");
    try {
      const data = await getRecords(COLLECTION);
      setRecords(data.filter((item) => item.gtkId === selectedGtkId)
        .sort((a, b) => String(b.tanggalMulai || b.tanggalTerbit || b.tahunLulus || "").localeCompare(String(a.tanggalMulai || a.tanggalTerbit || a.tahunLulus || ""))));
    } catch (error) {
      setMessage(error.message || "Data pendidikan, sertifikasi, dan kompetensi gagal dimuat.");
    } finally { setLoading(false); }
  };

  useEffect(() => {
    if (!selectedGtkId && gtkData[0]?.id) setSelectedGtkId(gtkData[0].id);
  }, [gtkData, selectedGtkId]);

  useEffect(() => { loadData(); }, [selectedGtkId]);

  const visibleRecords = useMemo(() => records.filter((item) =>
    categoryFilter === ALL_CATEGORIES || item.kategori === categoryFilter
  ), [records, categoryFilter]);

  const openForm = (record = null, targetCategory = category) => {
    setEditingRecord(record);
    setCategory(targetCategory);
    setForm(record ? { ...EMPTY_FORM, ...record } : { ...EMPTY_FORM });
    setSelectedPdf(null);
    setModalNotice(null);
    setShowForm(true);
  };

  const validatePdf = async (file) => {
    if (!file) return null;
    if (file.type !== "application/pdf" || !file.name.toLowerCase().endsWith(".pdf")) throw new Error("Pilih dokumen dengan format PDF.");
    if (file.size > MAX_PDF_SIZE) throw new Error("Ukuran PDF maksimal 20 MB.");
    const signature = new Uint8Array(await file.slice(0, 5).arrayBuffer());
    if (new TextDecoder().decode(signature) !== "%PDF-") throw new Error("Isi file tidak valid sebagai dokumen PDF.");
    return file;
  };

  const handleSave = async (event) => {
    event.preventDefault();
    const config = CATEGORY_CONFIG[category];
    if (!selectedGtkId) { setModalNotice({ type: "error", text: "Pilih PTK terlebih dahulu." }); return; }
    const missing = config.fields.filter((field) => field.required && !String(form[field.name] || "").trim());
    if (missing.length) { setModalNotice({ type: "error", text: `Lengkapi kolom wajib: ${missing.map((field) => field.label).join(", ")}.` }); return; }
    if (!selectedPdf && !editingRecord?.pdfFileId) { setModalNotice({ type: "error", text: "Dokumen pendukung PDF wajib dilampirkan." }); return; }

    setSaving(true);
    setModalNotice({ type: "loading", text: editingRecord ? "Memperbarui data..." : "Mengunggah dokumen dan menyimpan data..." });
    let uploadedFileId = null;
    try {
      const user = auth.currentUser;
      if (!user) throw new Error("Sesi login berakhir. Silakan login kembali.");
      let pdfMetadata = editingRecord ? {
        pdfFileId: editingRecord.pdfFileId || "",
        pdfFileName: editingRecord.pdfFileName || "",
        pdfOriginalName: editingRecord.pdfOriginalName || "",
        pdfMimeType: editingRecord.pdfMimeType || "application/pdf",
        pdfSize: Number(editingRecord.pdfSize || 0),
      } : {};
      if (selectedPdf) {
        const body = new FormData();
        body.append("file", selectedPdf);
        const response = await fetch(`${API_BASE}/files/${DRIVE_RESOURCE}`, {
          method: "POST", headers: { Authorization: `Bearer ${await user.getIdToken()}` }, body,
        });
        const result = await response.json().catch(() => null);
        if (!response.ok || !result?.success || !result?.file?.fileId) throw new Error(result?.message || `Upload PDF gagal (HTTP ${response.status}).`);
        uploadedFileId = result.file.fileId;
        pdfMetadata = {
          pdfFileId: result.file.fileId,
          pdfFileName: result.file.fileName || selectedPdf.name,
          pdfOriginalName: result.file.originalName || selectedPdf.name,
          pdfMimeType: result.file.mimeType || "application/pdf",
          pdfSize: Number(result.file.size || selectedPdf.size),
        };
      }
      const payload = {
        gtkId: selectedGtkId, kategori: category, ...form,
        ...Object.fromEntries(Object.entries(form).map(([key, value]) => [key, typeof value === "string" ? value.trim() : value])),
        ...pdfMetadata,
      };
      if (editingRecord) await updateRecord(COLLECTION, editingRecord.id, payload);
      else await createRecord(COLLECTION, payload);
      await loadData();
      setModalNotice({ type: "success", text: editingRecord ? "Perubahan data berhasil disimpan." : "Data berhasil disimpan beserta dokumen PDF." });
      setForm(EMPTY_FORM);
      setSelectedPdf(null);
      setEditingRecord(null);
    } catch (error) {
      if (uploadedFileId) {
        try {
          const user = auth.currentUser;
          if (user) await fetch(`${API_BASE}/files/${DRIVE_RESOURCE}/${encodeURIComponent(uploadedFileId)}`, { method: "DELETE", headers: { Authorization: `Bearer ${await user.getIdToken()}` } });
        } catch (cleanupError) { console.error("Gagal membersihkan PDF sementara:", cleanupError); }
      }
      setModalNotice({ type: "error", text: error.message || "Data gagal disimpan." });
    } finally { setSaving(false); }
  };

  const closeActionModals = () => {
    setViewingRecord(null); setDeletingRecord(null); setDownloadingRecord(null);
    setModalNotice(null);
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl("");
  };

  const fetchPdf = async (record) => {
    const user = auth.currentUser;
    if (!user) throw new Error("Sesi login berakhir. Silakan login kembali.");
    if (!record.pdfFileId) throw new Error("Lampiran PDF tidak ditemukan.");
    const response = await fetch(`${API_BASE}/files/${DRIVE_RESOURCE}/${encodeURIComponent(record.pdfFileId)}`, {
      headers: { Authorization: `Bearer ${await user.getIdToken()}` },
    });
    if (!response.ok) throw new Error(`Dokumen gagal dimuat (HTTP ${response.status}).`);
    return response.blob();
  };

  const openViewer = async (record) => {
    setViewingRecord(record); setPreviewLoading(true);
    setModalNotice({ type: "loading", text: "Memuat pratinjau PDF..." });
    try {
      const blob = await fetchPdf(record);
      setPreviewUrl(URL.createObjectURL(new Blob([blob], { type: "application/pdf" })));
      setModalNotice(null);
    } catch (error) { setModalNotice({ type: "error", text: error.message || "PDF gagal dibuka." }); }
    finally { setPreviewLoading(false); }
  };

  const downloadPdf = async (record) => {
    setActionSaving(true); setModalNotice({ type: "loading", text: "Menyiapkan unduhan PDF..." });
    try {
      const blob = await fetchPdf(record);
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = record.pdfOriginalName || record.pdfFileName || "dokumen-ptk.pdf";
      document.body.appendChild(link); link.click(); link.remove(); URL.revokeObjectURL(url);
      setModalNotice({ type: "success", text: "Unduhan dokumen berhasil dimulai." });
    } catch (error) { setModalNotice({ type: "error", text: error.message || "PDF gagal diunduh." }); }
    finally { setActionSaving(false); }
  };

  const archiveRecord = async () => {
    if (!deletingRecord) return;
    setActionSaving(true); setModalNotice({ type: "loading", text: "Mengarsipkan data..." });
    try {
      await deleteRecord(COLLECTION, deletingRecord.id);
      await loadData();
      setModalNotice({ type: "success", text: "Data berhasil diarsipkan." });
    } catch (error) { setModalNotice({ type: "error", text: error.message || "Data gagal diarsipkan." }); }
    finally { setActionSaving(false); }
  };

  const totalByCategory = (key) => records.filter((item) => item.kategori === key).length;

  return (
    <section className="gtk-content-panel pendidikan-panel">
      <div className="gtk-panel-heading pendidikan-heading">
        <div>
          <span className="pendidikan-eyebrow">ONESAY HUMAN RESOURCE MANAGEMENT</span>
          <h2>Pendidikan, Sertifikasi & Kompetensi</h2>
          <p>Kelola riwayat pendidikan, sertifikat, dan pengembangan kompetensi setiap PTK.</p>
        </div>
        <button type="button" className="gtk-button secondary" onClick={loadData} disabled={loading}><RefreshCw size={16} /> Muat ulang</button>
      </div>

      <div className="pendidikan-stats">
        {Object.entries(CATEGORY_CONFIG).map(([key, config]) => {
          const Icon = config.icon;
          return <button type="button" key={key} className={`pendidikan-stat ${categoryFilter === key ? "active" : ""}`} onClick={() => setCategoryFilter(categoryFilter === key ? ALL_CATEGORIES : key)}>
            <span className="pendidikan-stat-icon"><Icon size={20} /></span>
            <span><small>{config.shortLabel}</small><strong>{totalByCategory(key)}</strong><em>Data tersimpan</em></span>
          </button>;
        })}
      </div>

      <div className="pendidikan-picker">
        <div className="pendidikan-picker-grid">
          <label>
            Cari PTK
            <span className="pendidikan-input-icon"><Search size={16} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Cari nama atau NIP..." /></span>
          </label>
          <label>
            Pilih PTK
            <select value={selectedGtkId} onChange={(event) => setSelectedGtkId(event.target.value)}>
              <option value="">Pilih PTK</option>
              {filteredGtk.map((item) => <option key={item.id} value={item.id}>{item.nama} — {item.status || "Non-ASN"}</option>)}
            </select>
          </label>
          <label>
            Kategori Data
            <select value={categoryFilter} onChange={(event) => setCategoryFilter(event.target.value)}>
              <option value={ALL_CATEGORIES}>Semua Kategori</option>
              {Object.entries(CATEGORY_CONFIG).map(([key, config]) => <option key={key} value={key}>{config.label}</option>)}
            </select>
          </label>
        </div>
        {selectedGtk && <div className="pendidikan-selected-person"><UserRound size={18} /><span><strong>{selectedGtk.nama}</strong><small>{selectedGtk.nip || "Tanpa NIP"} · {selectedGtk.status || "Non-ASN"}</small></span></div>}
      </div>

      {message && <div className="pendidikan-page-notice"><AlertCircle size={16} />{message}<button type="button" onClick={() => setMessage("")}><X size={15} /></button></div>}

      {!selectedGtkId ? <div className="pendidikan-empty"><UserRound size={28} /><strong>Pilih PTK terlebih dahulu</strong><span>Pilih PTK untuk melihat dan mengelola riwayatnya.</span></div> : (
        <>
          <div className="pendidikan-list-heading">
            <div><h3>Daftar Riwayat PTK</h3><p>{visibleRecords.length} data tersimpan untuk {selectedGtk?.nama || "PTK terpilih"}.</p></div>
            <div className="pendidikan-add-actions">
              {Object.entries(CATEGORY_CONFIG).map(([key, config]) => <button key={key} type="button" className="gtk-button primary" onClick={() => openForm(null, key)}><Plus size={15} /> {config.shortLabel}</button>)}
            </div>
          </div>

          {loading ? <div className="pendidikan-empty">Memuat data riwayat...</div> : visibleRecords.length === 0 ? (
            <div className="pendidikan-empty"><GraduationCap size={28} /><strong>Belum ada riwayat yang dicatat</strong><span>Gunakan tombol kategori di atas untuk menambahkan data pertama.</span></div>
          ) : (
            <div className="pendidikan-record-list">
              {visibleRecords.map((item) => {
                const config = CATEGORY_CONFIG[item.kategori] || CATEGORY_CONFIG.pendidikan;
                const Icon = config.icon;
                return <article className="pendidikan-record" key={item.id}>
                  <div className={`pendidikan-record-icon ${item.kategori}`}><Icon size={20} /></div>
                  <div className="pendidikan-record-body">
                    <div className="pendidikan-record-top"><strong>{recordTitle(item)}</strong><span className={`pendidikan-category-tag ${item.kategori}`}>{config.shortLabel}</span></div>
                    <span>{recordSubtitle(item)}</span>
                    <small>{item.kategori === "pendidikan" ? `Lulus: ${item.tahunLulus || "—"} · ${item.nomorIjazah || "Nomor ijazah belum dicatat"}` : item.kategori === "sertifikasi" ? `Terbit: ${dateLabel(item.tanggalTerbit)} · ${item.nomorSertifikat || "Nomor belum dicatat"}` : `${dateLabel(item.tanggalMulai)} – ${dateLabel(item.tanggalSelesai)} · ${item.penyelenggara || "Penyelenggara belum dicatat"}`}</small>
                  </div>
                  <div className="pendidikan-record-actions">
                    <button type="button" className="view" onClick={() => openViewer(item)} title="Lihat PDF"><Eye size={16} /></button>
                    <button type="button" className="edit" onClick={() => openForm(item, item.kategori)} title="Edit data"><Pencil size={16} /></button>
                    <button type="button" className="download" onClick={() => { setDownloadingRecord(item); setModalNotice(null); }} title="Unduh PDF"><Download size={16} /></button>
                    <button type="button" className="danger" onClick={() => { setDeletingRecord(item); setModalNotice(null); }} title="Arsipkan data"><Trash2 size={16} /></button>
                  </div>
                </article>;
              })}
            </div>
          )}
        </>
      )}

      {showForm && createPortal((
        <div className="pendidikan-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !saving) setShowForm(false); }}>
          <form className="pendidikan-modal" onSubmit={handleSave}>
            <div className="pendidikan-modal-heading">
              <div><span className="pendidikan-modal-kicker">FORMULIR DATA PTK</span><h2>{editingRecord ? "Edit" : "Tambah"} {CATEGORY_CONFIG[category].label}</h2><p>{selectedGtk?.nama || "PTK terpilih"}</p></div>
              <button type="button" className="pendidikan-close" onClick={() => { if (!saving) setShowForm(false); }} aria-label="Tutup"><X size={19} /></button>
            </div>
            <div className="pendidikan-modal-content">
              <div className="pendidikan-form-grid">
                {CATEGORY_CONFIG[category].fields.map((field) => <label key={field.name}>
                  {field.label}{field.required && <b>*</b>}
                  {field.type === "select" ? <select required={field.required} value={form[field.name] || ""} onChange={(event) => setForm({ ...form, [field.name]: event.target.value })}><option value="">Pilih {field.label.toLowerCase()}</option>{field.options.map((option) => <option key={option} value={option}>{option}</option>)}</select> :
                    <input required={field.required} type={field.type || "text"} min={field.type === "number" ? "0" : undefined} value={form[field.name] || ""} onChange={(event) => setForm({ ...form, [field.name]: event.target.value })} placeholder={field.placeholder || ""} />}
                </label>)}
                <label className="pendidikan-full">Keterangan Tambahan<textarea rows="3" value={form.keterangan || ""} onChange={(event) => setForm({ ...form, keterangan: event.target.value })} placeholder="Tambahkan catatan jika diperlukan..." /></label>
              </div>
              <div className="pendidikan-upload">
                <div><strong><FileText size={17} /> Lampiran Dokumen (PDF) *</strong><small>{editingRecord?.pdfFileId ? "Dokumen lama dapat dipertahankan atau diganti." : "Unggah ijazah, sertifikat, atau bukti kegiatan. Maksimal 20 MB."}</small></div>
                <input id="pendidikan-pdf" type="file" accept=".pdf,application/pdf" onChange={async (event) => {
                  try { const file = await validatePdf(event.target.files?.[0]); setSelectedPdf(file); setModalNotice(file ? { type: "info", text: `Dokumen dipilih: ${file.name}` } : null); }
                  catch (error) { setSelectedPdf(null); setModalNotice({ type: "error", text: error.message }); event.target.value = ""; }
                }} />
                {selectedPdf && <span className="pendidikan-file-chip"><FileText size={14} />{selectedPdf.name} · {(selectedPdf.size / 1024 / 1024).toFixed(2)} MB</span>}
                {!selectedPdf && editingRecord?.pdfFileId && <span className="pendidikan-file-chip"><FileText size={14} />{editingRecord.pdfOriginalName || editingRecord.pdfFileName || "Lampiran tersimpan"}</span>}
              </div>
              {modalNotice && <div className={`pendidikan-modal-notice ${modalNotice.type}`} role="status" aria-live="polite">
                {modalNotice.type === "success" ? <CheckCircle2 size={18} /> : modalNotice.type === "loading" ? <LoaderCircle size={18} className="pendidikan-spin" /> : <AlertCircle size={18} />}
                <span>{modalNotice.text}</span>
              </div>}
            </div>
            <div className="pendidikan-modal-footer">
              <button type="button" className="pendidikan-button secondary" onClick={() => { if (!saving) setShowForm(false); }} disabled={saving}>Batal</button>
              <button type="submit" className="pendidikan-button primary" disabled={saving}>{saving ? <LoaderCircle size={16} className="pendidikan-spin" /> : <Save size={16} />}{saving ? "Menyimpan..." : editingRecord ? "Simpan Perubahan" : "Simpan Data"}</button>
            </div>
          </form>
        </div>
      ), document.body)}

      {deletingRecord && createPortal((
        <div className="pendidikan-backdrop">
          <section className="pendidikan-confirm-modal" role="dialog" aria-modal="true">
            <div className="pendidikan-confirm-icon"><ShieldAlert size={25} /></div>
            <h2>Arsipkan Data Ini?</h2><p>Data <strong>{recordTitle(deletingRecord)}</strong> akan dipindahkan dari daftar aktif. Lanjutkan?</p>
            {modalNotice && <div className={`pendidikan-modal-notice ${modalNotice.type}`}>{modalNotice.text}</div>}
            <div className="pendidikan-modal-footer"><button type="button" className="pendidikan-button secondary" onClick={closeActionModals} disabled={actionSaving}>Tutup</button><button type="button" className="pendidikan-button danger" onClick={archiveRecord} disabled={actionSaving}>{actionSaving ? "Memproses..." : "Ya, Arsipkan"}</button></div>
          </section>
        </div>
      ), document.body)}

      {downloadingRecord && createPortal((
        <div className="pendidikan-backdrop">
          <section className="pendidikan-confirm-modal" role="dialog" aria-modal="true">
            <div className="pendidikan-confirm-icon download"><Download size={24} /></div>
            <h2>Unduh Dokumen PDF</h2><p>{downloadingRecord.pdfOriginalName || downloadingRecord.pdfFileName || recordTitle(downloadingRecord)}</p>
            {modalNotice && <div className={`pendidikan-modal-notice ${modalNotice.type}`}>{modalNotice.text}</div>}
            <div className="pendidikan-modal-footer"><button type="button" className="pendidikan-button secondary" onClick={closeActionModals} disabled={actionSaving}>Tutup</button><button type="button" className="pendidikan-button primary" onClick={() => downloadPdf(downloadingRecord)} disabled={actionSaving}><Download size={15} /> Unduh PDF</button></div>
          </section>
        </div>
      ), document.body)}

      {viewingRecord && createPortal((
        <div className="pendidikan-backdrop pendidikan-view-backdrop">
          <section className="pendidikan-view-modal" role="dialog" aria-modal="true">
            <div className="pendidikan-modal-heading"><div><span className="pendidikan-modal-kicker">PRATINJAU DOKUMEN</span><h2>{recordTitle(viewingRecord)}</h2><p>{CATEGORY_CONFIG[viewingRecord.kategori]?.label || "Dokumen PTK"}</p></div><button type="button" className="pendidikan-close" onClick={closeActionModals}><X size={19} /></button></div>
            {modalNotice && <div className={`pendidikan-modal-notice ${modalNotice.type}`}>{modalNotice.text}</div>}
            {previewUrl ? <iframe className="pendidikan-pdf-frame" src={previewUrl} title="Pratinjau dokumen PDF" /> : <div className="pendidikan-pdf-empty">{previewLoading ? "Memuat dokumen..." : "Pratinjau PDF belum tersedia."}</div>}
            <div className="pendidikan-modal-footer"><button type="button" className="pendidikan-button secondary" onClick={closeActionModals}>Tutup</button><button type="button" className="pendidikan-button primary" onClick={() => downloadPdf(viewingRecord)} disabled={actionSaving}><Download size={15} /> Unduh PDF</button></div>
          </section>
        </div>
      ), document.body)}
    </section>
  );
}
