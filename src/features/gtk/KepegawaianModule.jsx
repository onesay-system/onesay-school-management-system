import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { createRecord, updateRecord, deleteRecord, getRecords } from "../../services/firestoreService";
import { auth } from "../../config/firebase";
import {
  Search, RefreshCw, Plus, Save, X, UserRound, AlertCircle,
  Trash2, CalendarDays, FileBadge, Filter, FileUp, FileText, CheckCircle2, LoaderCircle,
  Pencil, Eye, Download, ShieldAlert
} from "lucide-react";

const JABATAN_ORDER = [
  "Kepala Sekolah",
  "Wakil Kepala Sekolah Bidang Kurikulum",
  "Wakil Kepala Sekolah Bidang Kesiswaan",
  "Wakil Kepala Sekolah Bidang Sarana & Prasarana",
  "Wakil Kepala Sekolah Bidang Humas",
  "Guru",
  "Kepala Administrasi Sekolah",
  "Tenaga Administrasi Sekolah",
  "Operator Dapodik",
  "Kepala Perpustakaan",
  "Tenaga Perpustakaan",
  "Kepala Laboratorium",
  "Tenaga Laboratorium",
  "Petugas Keamanan",
  "Petugas Kebersihan",
  "Penjaga Sekolah",
];

const SK_OPTIONS = [
  "SK Pengangkatan Pertama (CPNS / PPPK)",
  "SK Pengangkatan PNS",
  "SK Jabatan Fungsional (JF) Guru",
  "SK Kenaikan Pangkat (SKKP)",
  "SK Kenaikan Gaji Berkala (KGB)",
  "SK Kepala Sekolah/Plt",
  "SK Mutasi",
  "SK Honor BOSP Disdikbud",
  "SK Honor Outsourcing",
  "SK Pembagian Tugas Mengajar (SK Mengajar)",
  "SK Tugas Tambahan",
  "SK Kepanitiaan",
];

const COLLECTION = "gtk_riwayat_kepegawaian";
const ALL_SK = "__SEMUA_SK__";
const DRIVE_RESOURCE = "gtk_documents";
const API_BASE = (
  import.meta.env.VITE_ONESAY_DRIVE_API_URL ||
  (import.meta.env.PROD
    ? "https://onesay-api-743d74fe.reverhost.com"
    : "http://localhost:8080")
).replace(/\/$/, "");
const MAX_PDF_SIZE = 20 * 1024 * 1024;

const emptyForm = {
  jenisSK: "",
  nomorSK: "",
  tanggalSK: "",
  tanggalEfektif: "",
  pejabatPenerbit: "",
  uraian: "",
};

const getJabatanPriority = (jabatan = []) => {
  const roles = (Array.isArray(jabatan) ? jabatan : [jabatan])
    .map((role) => String(role || "").trim());
  const priorities = roles
    .map((role) => JABATAN_ORDER.indexOf(role))
    .filter((priority) => priority !== -1);
  return priorities.length ? Math.min(...priorities) : JABATAN_ORDER.length;
};

const dateLabel = (value) => {
  if (!value) return "—";
  const date = typeof value?.toDate === "function"
    ? value.toDate()
    : new Date(`${value}T00:00:00`);
  return Number.isNaN(date.getTime())
    ? String(value)
    : date.toLocaleDateString("id-ID", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      });
};

export default function KepegawaianModule({ gtkData = [] }) {
  const [selectedGtkId, setSelectedGtkId] = useState(gtkData[0]?.id || "");
  const [selectedSkType, setSelectedSkType] = useState("");
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [message, setMessage] = useState("");
  const [search, setSearch] = useState("");
  const [form, setForm] = useState(emptyForm);
  const [selectedPdf, setSelectedPdf] = useState(null);
  const [modalNotice, setModalNotice] = useState(null);
  const [editingRecord, setEditingRecord] = useState(null);
  const [viewingRecord, setViewingRecord] = useState(null);
  const [deletingRecord, setDeletingRecord] = useState(null);
  const [downloadingRecord, setDownloadingRecord] = useState(null);
  const [actionSaving, setActionSaving] = useState(false);
  const [previewUrl, setPreviewUrl] = useState("");
  const [previewLoading, setPreviewLoading] = useState(false);

  const selectedGtk = gtkData.find((item) => item.id === selectedGtkId);

  const filteredGtk = useMemo(() => gtkData
    .filter((item) =>
      `${item.nama || ""} ${item.nip || ""}`.toLowerCase().includes(search.toLowerCase())
    )
    .sort((a, b) => {
      const priority = getJabatanPriority(a.jabatan) - getJabatanPriority(b.jabatan);
      return priority || String(a.nama || "").localeCompare(String(b.nama || ""), "id");
    }), [gtkData, search]);

  const loadData = async () => {
    if (!selectedGtkId) {
      setRecords([]);
      return;
    }
    setLoading(true);
    setMessage("");
    try {
      const data = await getRecords(COLLECTION);
      setRecords(
        data
          .filter((item) => item.gtkId === selectedGtkId)
          .sort((a, b) =>
            String(b.tanggalSK || b.tanggalPeristiwa || "")
              .localeCompare(String(a.tanggalSK || a.tanggalPeristiwa || ""))
          )
      );
    } catch (error) {
      setMessage(error.message || "Data SK Kepegawaian gagal dimuat.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!selectedGtkId && gtkData[0]?.id) setSelectedGtkId(gtkData[0].id);
  }, [gtkData, selectedGtkId]);

  useEffect(() => {
    loadData();
  }, [selectedGtkId]);

  const visibleRecords = useMemo(() => {
    if (!selectedSkType) return [];
    if (selectedSkType === ALL_SK) return records;
    return records.filter((item) =>
      (item.jenisSK || item.jenisPeristiwa || "") === selectedSkType
    );
  }, [records, selectedSkType]);

  const openForm = (record = null) => {
    if (!selectedGtkId) {
      setMessage("Pilih PTK terlebih dahulu.");
      return;
    }
    if (!selectedSkType) {
      setMessage("Pilih jenis SK terlebih dahulu.");
      return;
    }
    setMessage("");
    setEditingRecord(record);
    setForm(record ? {
      jenisSK: record.jenisSK || record.jenisPeristiwa || "",
      nomorSK: record.nomorSK || "",
      tanggalSK: record.tanggalSK || record.tanggalPeristiwa || "",
      tanggalEfektif: record.tanggalEfektif || "",
      pejabatPenerbit: record.pejabatPenerbit || "",
      uraian: record.uraian || "",
    } : {
      ...emptyForm,
      jenisSK: selectedSkType === ALL_SK ? "" : selectedSkType,
    });
    setSelectedPdf(null);
    setModalNotice(null);
    setShowForm(true);
  };

  const handleSave = async (event) => {
    event.preventDefault();

    if (!selectedGtkId || !form.jenisSK) {
      setModalNotice({ type: "error", text: "PTK dan jenis SK wajib dipilih." });
      return;
    }
    if (!form.nomorSK.trim() || !form.tanggalSK || !form.uraian.trim()) {
      setModalNotice({
        type: "error",
        text: "Nomor SK, tanggal SK, dan uraian/keterangan wajib diisi.",
      });
      return;
    }
    if (!selectedPdf && !editingRecord?.pdfFileId) {
      setModalNotice({
        type: "error",
        text: "Dokumen SK PDF wajib dipilih sebelum menekan Simpan.",
      });
      return;
    }

    setSaving(true);
    setModalNotice({ type: "loading", text: editingRecord ? "Memperbarui data SK..." : "Mengunggah PDF dan menyimpan data SK..." });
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
        const uploadResponse = await fetch(`${API_BASE}/files/${DRIVE_RESOURCE}`, {
          method: "POST",
          headers: { Authorization: `Bearer ${await user.getIdToken()}` },
          body,
        });
        const uploadResult = await uploadResponse.json().catch(() => null);
        if (!uploadResponse.ok || !uploadResult?.success || !uploadResult?.file?.fileId) {
          throw new Error(uploadResult?.message || `Upload PDF gagal (HTTP ${uploadResponse.status}).`);
        }
        const uploadedFile = uploadResult.file;
        uploadedFileId = uploadedFile.fileId;
        pdfMetadata = {
          pdfFileId: uploadedFile.fileId,
          pdfFileName: uploadedFile.fileName || selectedPdf.name,
          pdfOriginalName: uploadedFile.originalName || selectedPdf.name,
          pdfMimeType: uploadedFile.mimeType || "application/pdf",
          pdfSize: Number(uploadedFile.size || selectedPdf.size),
        };
      }

      const recordData = {
        gtkId: selectedGtkId,
        jenisSK: form.jenisSK,
        nomorSK: form.nomorSK.trim(),
        tanggalSK: form.tanggalSK,
        tanggalEfektif: form.tanggalEfektif,
        pejabatPenerbit: form.pejabatPenerbit.trim(),
        uraian: form.uraian.trim(),
        ...pdfMetadata,
      };
      if (editingRecord) {
        await updateRecord(COLLECTION, editingRecord.id, recordData);
      } else {
        await createRecord(COLLECTION, recordData);
      }

      await loadData();
      setModalNotice({
        type: "success",
        text: editingRecord ? "Perubahan data SK berhasil disimpan." : "Berhasil! Dokumen PDF dan data SK sudah tersimpan.",
      });
      setForm({ ...emptyForm });
      setSelectedPdf(null);
    } catch (error) {
      if (uploadedFileId) {
        try {
          const user = auth.currentUser;
          if (user) {
            await fetch(`${API_BASE}/files/${DRIVE_RESOURCE}/${encodeURIComponent(uploadedFileId)}`, {
              method: "DELETE",
              headers: { Authorization: `Bearer ${await user.getIdToken()}` },
            });
          }
        } catch (cleanupError) {
          console.error("Pembersihan PDF setelah gagal menyimpan data:", cleanupError);
        }
      }
      setModalNotice({
        type: "error",
        text: error.message || "Data SK gagal disimpan. Silakan coba kembali.",
      });
    } finally {
      setSaving(false);
    }
  };

  const closeActionModals = () => {
    setViewingRecord(null);
    setDeletingRecord(null);
    setDownloadingRecord(null);
    setModalNotice(null);
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl("");
  };

  const openViewer = async (record) => {
    setViewingRecord(record);
    setPreviewLoading(true);
    setModalNotice({ type: "loading", text: "Memuat dokumen PDF..." });
    try {
      const user = auth.currentUser;
      if (!user) throw new Error("Sesi login berakhir. Silakan login kembali.");
      if (!record.pdfFileId) throw new Error("Lampiran PDF tidak ditemukan pada data SK ini.");
      const response = await fetch(`${API_BASE}/files/${DRIVE_RESOURCE}/${encodeURIComponent(record.pdfFileId)}`, {
        headers: { Authorization: `Bearer ${await user.getIdToken()}` }
      });
      if (!response.ok) throw new Error(`Dokumen gagal dimuat (HTTP ${response.status}).`);
      const blob = await response.blob();
      setPreviewUrl(URL.createObjectURL(new Blob([blob], { type: "application/pdf" })));
      setModalNotice(null);
    } catch (error) {
      setModalNotice({ type: "error", text: error.message || "Dokumen PDF gagal dibuka." });
    } finally {
      setPreviewLoading(false);
    }
  };

  const downloadPdf = async (record) => {
    setActionSaving(true);
    setModalNotice({ type: "loading", text: "Menyiapkan unduhan PDF..." });
    try {
      const user = auth.currentUser;
      if (!user) throw new Error("Sesi login berakhir. Silakan login kembali.");
      if (!record.pdfFileId) throw new Error("Lampiran PDF tidak ditemukan pada data SK ini.");
      const response = await fetch(`${API_BASE}/files/${DRIVE_RESOURCE}/${encodeURIComponent(record.pdfFileId)}`, {
        headers: { Authorization: `Bearer ${await user.getIdToken()}` }
      });
      if (!response.ok) throw new Error(`Unduhan gagal (HTTP ${response.status}).`);
      const url = URL.createObjectURL(await response.blob());
      const link = document.createElement("a");
      link.href = url;
      link.download = record.pdfOriginalName || record.pdfFileName || `SK-${record.nomorSK || "dokumen"}.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      setModalNotice({ type: "success", text: "Unduhan dokumen PDF berhasil dimulai." });
    } catch (error) {
      setModalNotice({ type: "error", text: error.message || "Dokumen PDF gagal diunduh." });
    } finally {
      setActionSaving(false);
    }
  };

  const archive = async () => {
    if (!deletingRecord) return;
    setActionSaving(true);
    setModalNotice({ type: "loading", text: "Mengarsipkan data SK..." });
    try {
      await deleteRecord(COLLECTION, deletingRecord.id);
      await loadData();
      setModalNotice({ type: "success", text: `Data SK ${deletingRecord.nomorSK || ""} berhasil diarsipkan.` });
    } catch (error) {
      setModalNotice({ type: "error", text: error.message || "Gagal mengarsipkan catatan SK." });
    } finally {
      setActionSaving(false);
    }
  };

  return (
    <section className="gtk-content-panel kepegawaian-panel">
      <div className="gtk-panel-heading">
        <div>
          <h2>SK & Riwayat Kepegawaian</h2>
          <p>Pencatatan dokumen SK dan riwayat administrasi kepegawaian setiap PTK.</p>
        </div>
        <button className="gtk-button secondary" onClick={loadData} disabled={loading}>
          <RefreshCw size={16} /> Muat ulang
        </button>
      </div>

      <div className="kep-ptk-picker">
        <div className="kep-picker-controls">
          <label className="kep-picker-search-label" htmlFor="kep-search">
            Cari PTK
            <div className="gtk-search-box">
              <Search size={17} />
              <input
                id="kep-search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Cari nama atau NIP..."
              />
            </div>
          </label>

          <label htmlFor="kep-select-ptk">
            Pilih PTK
            <select
              id="kep-select-ptk"
              value={selectedGtkId}
              onChange={(event) => setSelectedGtkId(event.target.value)}
              aria-label="Pilih PTK"
            >
              <option value="">Pilih PTK</option>
              {filteredGtk.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.nama} — {item.status || "Non-ASN"}
                </option>
              ))}
            </select>
          </label>

          <label htmlFor="kep-select-sk">
            Pilih SK
            <select
              id="kep-select-sk"
              value={selectedSkType}
              onChange={(event) => setSelectedSkType(event.target.value)}
              aria-label="Pilih SK"
            >
              <option value="">Pilih SK</option>
              <option value={ALL_SK}>Semua SK</option>
              {SK_OPTIONS.map((item) => (
                <option key={item} value={item}>{item}</option>
              ))}
            </select>
          </label>
        </div>

        {selectedGtk && (
          <div className="kep-selected-person">
            <UserRound size={19} />
            <div>
              <strong>{selectedGtk.nama}</strong>
              <span>{selectedGtk.nip || "Tanpa NIP"} · {selectedGtk.status || "Non-ASN"}</span>
            </div>
          </div>
        )}
      </div>

      {message && (
        <div className="kep-message" role="status">
          <AlertCircle size={16} />
          <span>{message}</span>
          <button onClick={() => setMessage("")} aria-label="Tutup pesan">
            <X size={15} />
          </button>
        </div>
      )}

      {!selectedGtkId ? (
        <div className="gtk-empty-state">Pilih PTK untuk melihat daftar SK kepegawaiannya.</div>
      ) : !selectedSkType ? (
        <div className="kep-empty kep-empty-prompt">
          <Filter size={27} />
          <strong>Pilih jenis SK terlebih dahulu</strong>
          <span>Daftar dokumen yang sudah diinput akan ditampilkan sesuai jenis SK yang dipilih.</span>
        </div>
      ) : (
        <>
          <div className="kep-list-heading">
            <div>
              <h3>{selectedSkType === ALL_SK ? "Semua SK" : selectedSkType}</h3>
              <p>
                {visibleRecords.length} dokumen tersimpan untuk {selectedGtk?.nama || "PTK terpilih"}.
              </p>
            </div>
            <button className="gtk-button primary" onClick={openForm}>
              <Plus size={16} /> Tambah SK
            </button>
          </div>

          {loading ? (
            <div className="gtk-empty-state">Memuat data SK...</div>
          ) : visibleRecords.length === 0 ? (
            <div className="kep-empty">
              <CalendarDays size={27} />
              <strong>Belum ada dokumen untuk jenis SK ini</strong>
              <span>Gunakan tombol Tambah SK untuk mencatat dokumen pertama.</span>
            </div>
          ) : (
            <div className="kep-record-list">
              {visibleRecords.map((item) => (
                <article className="kep-record" key={item.id}>
                  <div className="kep-record-icon"><FileBadge size={19} /></div>
                  <div className="kep-record-body">
                    <strong>{item.nomorSK || "Nomor SK belum diisi"}</strong>
                    <span>
                      Tanggal SK: {dateLabel(item.tanggalSK || item.tanggalPeristiwa)}
                      {item.tanggalEfektif ? ` · Berlaku: ${dateLabel(item.tanggalEfektif)}` : ""}
                    </span>
                    {item.pejabatPenerbit && <small>Penerbit: {item.pejabatPenerbit}</small>}
                    {item.uraian && <small>{item.uraian}</small>}
                  </div>
                  <div className="kep-record-actions">
                    <button type="button" className="view" onClick={() => openViewer(item)} title="Lihat dokumen" aria-label="Lihat dokumen SK"><Eye size={16} /></button>
                    <button type="button" className="edit" onClick={() => openForm(item)} title="Edit data SK" aria-label="Edit data SK"><Pencil size={16} /></button>
                    <button type="button" className="download" onClick={() => { setDownloadingRecord(item); setModalNotice(null); downloadPdf(item); }} title="Unduh PDF" aria-label="Unduh PDF"><Download size={16} /></button>
                    <button type="button" className="danger" onClick={() => { setDeletingRecord(item); setModalNotice(null); }} title="Hapus / arsipkan SK" aria-label="Hapus SK"><Trash2 size={16} /></button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </>
      )}

      {showForm && createPortal((
        <div
          className="gtk-modal-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !saving) { setShowForm(false); setModalNotice(null); }
          }}
        >
          <form className="gtk-modal kep-modal" onSubmit={handleSave}>
            <div className="gtk-modal-heading">
              <div>
                <h2>{editingRecord ? "Edit Dokumen SK" : "Tambah Dokumen SK"}</h2>
                <p>{selectedGtk?.nama} · {form.jenisSK || "Pilih jenis SK"}</p>
              </div>
              <button
                type="button"
                className="gtk-icon-button"
                onClick={() => { if (!saving) { setShowForm(false); setModalNotice(null); } }}
                aria-label="Tutup"
              >
                <X size={18} />
              </button>
            </div>

            <div className="kep-form-grid">
              <label className="full">
                Jenis SK
                <select
                  required
                  value={form.jenisSK}
                  onChange={(event) => setForm({ ...form, jenisSK: event.target.value })}
                  disabled={selectedSkType !== ALL_SK}
                >
                  <option value="">Pilih jenis SK</option>
                  {SK_OPTIONS.map((item) => (
                    <option key={item} value={item}>{item}</option>
                  ))}
                </select>
              </label>
              <label>
                Nomor SK <b aria-hidden="true">*</b>
                <input
                  required
                  value={form.nomorSK}
                  onChange={(event) => setForm({ ...form, nomorSK: event.target.value })}
                  placeholder="Masukkan nomor SK"
                />
              </label>
              <label>
                Tanggal SK <b aria-hidden="true">*</b>
                <input
                  required
                  type="date"
                  value={form.tanggalSK}
                  onChange={(event) => setForm({ ...form, tanggalSK: event.target.value })}
                />
              </label>
              <label>
                TMT / Tanggal Berlaku
                <input
                  type="date"
                  value={form.tanggalEfektif}
                  onChange={(event) => setForm({ ...form, tanggalEfektif: event.target.value })}
                />
              </label>
              <label>
                Pejabat / Instansi Penerbit
                <input
                  value={form.pejabatPenerbit}
                  onChange={(event) => setForm({ ...form, pejabatPenerbit: event.target.value })}
                  placeholder="Nama pejabat atau instansi"
                />
              </label>
              <label className="full">
                Uraian / Keterangan <b aria-hidden="true">*</b>
                <textarea
                  required
                  rows="3"
                  value={form.uraian}
                  onChange={(event) => setForm({ ...form, uraian: event.target.value })}
                  placeholder="Tuliskan ringkasan isi atau keterangan dokumen SK..."
                />
              </label>
            </div>

            <div className="kep-sk-upload-field">
              <div className="kep-sk-upload-heading">
                <strong><FileText size={17} /> Lampiran Dokumen SK (PDF) <b>*</b></strong>
                <span>{editingRecord?.pdfFileId ? "Lampiran saat ini dapat dipertahankan atau diganti." : "Wajib diunggah sebelum data disimpan."}</span>
              </div>
              <input
                id="kep-sk-pdf-input"
                className="kep-sk-file-input"
                style={{ display: "none" }}
                type="file"
                accept=".pdf,application/pdf"
                onChange={async (event) => {
                  const file = event.target.files?.[0] || null;
                  if (!file) {
                    setSelectedPdf(null);
                    return;
                  }
                  if (file.type !== "application/pdf" || !file.name.toLowerCase().endsWith(".pdf")) {
                    setSelectedPdf(null);
                    setModalNotice({ type: "error", text: "Format file tidak sesuai. Silakan pilih dokumen PDF." });
                    event.target.value = "";
                    return;
                  }
                  if (file.size > MAX_PDF_SIZE) {
                    setSelectedPdf(null);
                    setModalNotice({ type: "error", text: "Ukuran file PDF maksimal 20 MB." });
                    event.target.value = "";
                    return;
                  }
                  const signature = new Uint8Array(await file.slice(0, 5).arrayBuffer());
                  if (new TextDecoder().decode(signature) !== "%PDF-") {
                    setSelectedPdf(null);
                    setModalNotice({ type: "error", text: "Isi file tidak valid sebagai dokumen PDF." });
                    event.target.value = "";
                    return;
                  }
                  setSelectedPdf(file);
                  setModalNotice({ type: "info", text: `PDF dipilih: ${file.name}` });
                }}
              />
              <label
                className="kep-sk-upload-button"
                htmlFor="kep-sk-pdf-input"
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 9,
                  width: "fit-content",
                  maxWidth: "100%",
                  padding: "11px 16px",
                  borderRadius: 10,
                  border: "1px solid #b8ddc6",
                  background: "linear-gradient(120deg, #e8f8ed, #fff8e7)",
                  color: "#176b49",
                  fontWeight: 700,
                  fontSize: 13,
                  cursor: "pointer",
                  marginTop: 10,
                }}
              >
                <FileUp size={17} /> {editingRecord?.pdfFileId ? "Ganti Lampiran PDF" : "Pilih / Upload SK (PDF)"}
              </label>
              {selectedPdf && (
                <div className="kep-sk-selected-file">
                  <FileText size={15} />
                  <span>{selectedPdf.name} · {(selectedPdf.size / 1024 / 1024).toFixed(2)} MB</span>
                </div>
              )}
              {!selectedPdf && editingRecord?.pdfFileId && (
                <div className="kep-sk-selected-file"><FileText size={15} /><span>{editingRecord.pdfOriginalName || editingRecord.pdfFileName || "Lampiran PDF tersimpan"}</span></div>
              )}
            </div>

            {modalNotice && (
              <div
                className={`kep-sk-modal-notice ${modalNotice.type}`}
                role="status"
                aria-live="polite"
                style={{
                  display: "flex",
                  alignItems: "flex-start",
                  gap: 9,
                  marginTop: 14,
                  padding: "11px 13px",
                  borderRadius: 10,
                  border: "1px solid",
                  borderColor: modalNotice.type === "success" ? "#a9d9b9" : modalNotice.type === "error" ? "#efc0b8" : "#d6e6dc",
                  background: modalNotice.type === "success" ? "linear-gradient(110deg, #eaf9ef, #fff9e8)" : modalNotice.type === "error" ? "#fff0ed" : "#f2f8f4",
                  color: modalNotice.type === "success" ? "#126a48" : modalNotice.type === "error" ? "#a33d37" : "#315f49",
                  fontSize: 12,
                  lineHeight: 1.55,
                }}
              >
                {modalNotice.type === "success" ? <CheckCircle2 size={18} /> :
                  modalNotice.type === "loading" ? <LoaderCircle size={18} className="kep-sk-spin" /> :
                  modalNotice.type === "error" ? <AlertCircle size={18} /> : <FileText size={18} />}
                <span>{modalNotice.text}</span>
              </div>
            )}

            <div className="gtk-modal-actions">
              <button type="button" className="gtk-button secondary" onClick={() => {
                if (!saving) {
                  setShowForm(false);
                  setModalNotice(null);
                }
              }} disabled={saving}>
                Batal
              </button>
              <button type="submit" className="gtk-button primary" disabled={saving}>
                {saving ? <LoaderCircle size={16} className="kep-sk-spin" /> : <Save size={16} />}
                {saving ? "Menyimpan..." : editingRecord ? "Simpan Perubahan" : "Simpan SK"}
              </button>
            </div>
          </form>
        </div>
      ), document.body)}

      {deletingRecord && createPortal((
        <div className="gtk-modal-backdrop kep-action-backdrop">
          <section className="gtk-modal kep-action-modal" role="dialog" aria-modal="true" aria-labelledby="kep-delete-title">
            <div className="kep-action-icon danger"><ShieldAlert size={24} /></div>
            <h2 id="kep-delete-title">Konfirmasi Penghapusan</h2>
            <p>Catatan <strong>{deletingRecord.nomorSK || "SK ini"}</strong> akan diarsipkan dan tidak lagi tampil pada daftar aktif. Lanjutkan?</p>
            {modalNotice && <div className={`kep-action-notice ${modalNotice.type}`} role="status">{modalNotice.text}</div>}
            <div className="gtk-modal-actions">
              <button className="gtk-button secondary" type="button" onClick={closeActionModals} disabled={actionSaving}>Tutup</button>
              <button className="gtk-button danger" type="button" onClick={archive} disabled={actionSaving}>{actionSaving ? "Memproses..." : "Ya, Arsipkan"}</button>
            </div>
          </section>
        </div>
      ), document.body)}

      {downloadingRecord && createPortal((
        <div className="gtk-modal-backdrop kep-action-backdrop">
          <section className="gtk-modal kep-action-modal" role="dialog" aria-modal="true" aria-labelledby="kep-download-title">
            <div className="kep-action-icon"><Download size={24} /></div>
            <h2 id="kep-download-title">Unduh Dokumen PDF</h2>
            <p>{downloadingRecord.pdfOriginalName || downloadingRecord.pdfFileName || downloadingRecord.nomorSK}</p>
            {modalNotice && <div className={`kep-action-notice ${modalNotice.type}`} role="status">{modalNotice.text}</div>}
            <div className="gtk-modal-actions">
              <button className="gtk-button secondary" type="button" onClick={closeActionModals} disabled={actionSaving}>Tutup</button>
              <button className="gtk-button primary" type="button" onClick={() => downloadPdf(downloadingRecord)} disabled={actionSaving}><Download size={15} /> Unduh Ulang</button>
            </div>
          </section>
        </div>
      ), document.body)}

      {viewingRecord && createPortal((
        <div className="gtk-modal-backdrop kep-view-backdrop">
          <section className="gtk-modal kep-view-modal" role="dialog" aria-modal="true" aria-labelledby="kep-view-title">
            <div className="gtk-modal-heading">
              <div><h2 id="kep-view-title">Pratinjau Dokumen SK</h2><p>{viewingRecord.nomorSK} · {viewingRecord.jenisSK}</p></div>
              <button type="button" className="gtk-icon-button" onClick={closeActionModals} aria-label="Tutup"><X size={18} /></button>
            </div>
            {modalNotice && <div className={`kep-action-notice ${modalNotice.type}`} role="status">{modalNotice.text}</div>}
            {previewUrl ? <iframe className="kep-pdf-frame" src={previewUrl} title={`Pratinjau ${viewingRecord.nomorSK}`} /> : !previewLoading && <div className="kep-pdf-empty">Pratinjau PDF belum tersedia.</div>}
            <div className="gtk-modal-actions">
              <button type="button" className="gtk-button secondary" onClick={closeActionModals}>Tutup</button>
              <button type="button" className="gtk-button primary" onClick={() => downloadPdf(viewingRecord)} disabled={actionSaving}><Download size={15} /> Unduh PDF</button>
            </div>
          </section>
        </div>
      ), document.body)}
    </section>
  );
}
