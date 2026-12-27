import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { Package, Plus, Search, RefreshCw, Pencil, Archive, Eye, Download, X, FileText, LoaderCircle, CheckCircle2, AlertTriangle } from "lucide-react";
import { auth } from "../../config/firebase";
import "./barang.css";

const INVENTORY_CATEGORIES = [
  "Perabot",
  "Peralatan Pendidikan",
  "Media Pendidikan",
  "Buku, Buku Elektronik, dan Repositori",
  "Sarana Teknologi Informasi dan Komunikasi",
  "Instrumentasi Eksperimen",
  "Sarana Olahraga",
  "Sarana Berkesenian",
  "Sarana Fasilitas Umum",
  "Bahan Habis Pakai",
  "Sarana Pemeliharaan, Keselamatan, dan Keamanan",
];

export default function DataBarang({
  data = [], rooms = [], loading = false,
  onAdd, onEdit, onArchive, onRefresh,
  readOnly = false,
}) {
  const [query, setQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [preview, setPreview] = useState(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState("");
  const [downloadTarget, setDownloadTarget] = useState(null);
  const [downloadBusyId, setDownloadBusyId] = useState("");
  const [downloadMessage, setDownloadMessage] = useState("");
  const [downloadError, setDownloadError] = useState("");
  const [archiveTarget, setArchiveTarget] = useState(null);
  const [archiveBusy, setArchiveBusy] = useState(false);
  const [archiveError, setArchiveError] = useState("");
  const API_BASE = (import.meta.env.VITE_ONESAY_DRIVE_API_URL || (import.meta.env.PROD ? "https://onesay-api-743d74fe.reverhost.com" : "http://localhost:8080")).replace(/\/$/, "");

  useEffect(() => () => { if (preview?.url) URL.revokeObjectURL(preview.url); }, [preview]);

  const openAttachments = async (item) => {
    const files = Array.isArray(item.attachments) && item.attachments.length
      ? item.attachments
      : (item.fileId ? [{ fileId: item.fileId, originalName: item.originalName || item.fileName, mimeType: item.mimeType }] : []);
    if (!files.length) return;
    setPreview({ item, files, activeIndex: 0, url: "" });
    setPreviewError("");
    setPreviewLoading(true);
    try {
      const user = auth.currentUser;
      if (!user) throw new Error("Sesi login berakhir. Silakan login kembali.");
      const response = await fetch(`${API_BASE}/files/sarpras_documents/${encodeURIComponent(files[0].fileId)}`, { headers: { Authorization: `Bearer ${await user.getIdToken()}` } });
      if (!response.ok) throw new Error(`Berkas tidak dapat dibuka (HTTP ${response.status}).`);
      const blob = await response.blob();
      setPreview((current) => current ? { ...current, url: URL.createObjectURL(blob) } : current);
    } catch (error) { setPreviewError(error.message || "Gagal membuka lampiran."); }
    finally { setPreviewLoading(false); }
  };

  const getItemFiles = (item) => Array.isArray(item.attachments) && item.attachments.length
    ? item.attachments
    : (item.fileId ? [{ fileId: item.fileId, originalName: item.originalName || item.fileName, fileName: item.fileName, mimeType: item.mimeType }] : []);

  const downloadSingleAttachment = async (file) => {
    const fileKey = file.fileId || file.originalName || file.fileName;
    setDownloadBusyId(fileKey);
    setDownloadMessage("");
    setDownloadError("");
    try {
      const user = auth.currentUser;
      if (!user) throw new Error("Sesi login berakhir. Silakan login kembali.");
      const response = await fetch(`${API_BASE}/files/sarpras_documents/${encodeURIComponent(file.fileId)}`, {
        headers: { Authorization: `Bearer ${await user.getIdToken()}` },
      });
      if (!response.ok) throw new Error(`Unduhan gagal (HTTP ${response.status}).`);
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = file.originalName || file.fileName || "lampiran-barang";
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1500);
      setDownloadMessage(`Berkas “${file.originalName || file.fileName || "lampiran"}” siap diunduh.`);
    } catch (error) {
      setDownloadError(error.message || "Lampiran gagal diunduh.");
    } finally {
      setDownloadBusyId("");
    }
  };

  const changePreviewFile = async (index) => {
    if (!preview || index === preview.activeIndex) return;
    setPreviewLoading(true); setPreviewError("");
    if (preview.url) URL.revokeObjectURL(preview.url);
    setPreview((current) => current ? { ...current, activeIndex: index, url: "" } : current);
    try {
      const file = preview.files[index]; const user = auth.currentUser;
      if (!user) throw new Error("Sesi login berakhir. Silakan login kembali.");
      const response = await fetch(`${API_BASE}/files/sarpras_documents/${encodeURIComponent(file.fileId)}`, { headers: { Authorization: `Bearer ${await user.getIdToken()}` } });
      if (!response.ok) throw new Error(`Berkas tidak dapat dibuka (HTTP ${response.status}).`);
      const blob = await response.blob();
      setPreview((current) => current ? { ...current, url: URL.createObjectURL(blob) } : current);
    } catch (error) { setPreviewError(error.message || "Gagal membuka lampiran."); }
    finally { setPreviewLoading(false); }
  };
  const rows = Array.isArray(data) ? data : [];

  // Kategori lama tetap tersedia sebagai opsi agar data yang sudah tersimpan
  // tidak hilang dari filter selama penyesuaian nomenklatur.
  const categoryOptions = useMemo(() => {
    const legacy = [...new Set(rows.map((item) => String(item.kategori || "").trim()).filter(Boolean))]
      .filter((name) => !INVENTORY_CATEGORIES.includes(name))
      .sort((a, b) => a.localeCompare(b, "id"));
    return [...INVENTORY_CATEGORIES, ...legacy];
  }, [rows]);

  const filtered = useMemo(() => {
    const keyword = query.trim().toLowerCase();
    return rows.filter((item) => {
      const room = rooms.find((entry) => entry.id === item.ruangId);
      const matchesCategory = selectedCategory === "all" || item.kategori === selectedCategory;
      const matchesSearch = !keyword || [
        item.kodeInventaris, item.namaAset, item.kategori, item.jumlah,
        item.kondisi, item.sumberDana,
        room?.kodeRuang, room?.namaRuang, room?.jenisRuang,
      ].some((value) => String(value ?? "").toLowerCase().includes(keyword));
      return matchesCategory && matchesSearch;
    });
  }, [rows, rooms, query, selectedCategory]);

  const totalUnits = rows.reduce((sum, item) => sum + Number(item.jumlah || 0), 0);
  const individualCount = rows.filter((item) => item.modelPencatatan === "individual").length;
  const groupCount = rows.filter((item) => item.modelPencatatan === "kelompok").length;

  return (
    <section className="s9-page">
      <header className="s9-header">
        <div className="s9-icon"><Package size={25} /></div>
        <div>
          <span className="s9-eyebrow">ONESAY · MANAJEMEN SARANA PRASARANA</span>
          <h1>Data Barang</h1>
          <p>Pencatatan aset sekolah berdasarkan kelompok sarana pendidikan, kondisi, sumber perolehan, dan penempatan ruangan.</p>
        </div>
      </header>

      <div className="s9-stats">
        <article className="s9-stat"><small>Jenis barang</small><strong>{loading ? "—" : rows.length}</strong></article>
        <article className="s9-stat"><small>Total unit</small><strong>{loading ? "—" : totalUnits}</strong></article>
        <article className="s9-stat"><small>Aset individual</small><strong>{loading ? "—" : individualCount}</strong></article>
        <article className="s9-stat"><small>Aset kelompok</small><strong>{loading ? "—" : groupCount}</strong></article>
      </div>

      <div className="s9-toolbar">
        <div><h2>Daftar Inventaris</h2><p>Data aktif tersimpan pada Firestore sesuai identitas sekolah.</p></div>
        <div className="s9-tools">
          <label className="s9-search"><Search size={16} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Cari kode, nama, kategori..." /></label>
          <label className="s9-category-filter">
            <span className="s9-category-label">Pilih Kategori Barang</span>
            <select
              value={selectedCategory}
              onChange={(event) => setSelectedCategory(event.target.value)}
            >
              <option value="all">Semua kategori</option>
              {categoryOptions.map((category) => <option key={category} value={category}>{category}</option>)}
            </select>
          </label>
          <button type="button" className="s9-button secondary" onClick={onRefresh} disabled={loading}><RefreshCw size={15} /> Muat ulang</button>
          {!readOnly && <button type="button" className="s9-button primary" onClick={onAdd}><Plus size={16} /> Tambah barang</button>}
        </div>
      </div>

      {loading ? <div className="s9-empty-state"><RefreshCw className="s9-spin" size={22} />Memuat data barang...</div> : (
        <div className="s9-table-wrap">
          <table>
            <thead><tr><th>Identitas barang</th><th>Model</th><th>Jumlah</th><th>Kondisi</th><th>Ruangan</th><th>Aksi</th></tr></thead>
            <tbody>
              {filtered.map((item) => {
                const room = rooms.find((entry) => entry.id === item.ruangId);
                return <tr key={item.id}>
                  <td><strong>{item.namaAset || "—"}</strong><small>{item.kodeInventaris || "Aset kelompok"} · {item.kategori || "Tanpa kategori"}</small></td>
                  <td><span className="s9-pill">{item.modelPencatatan === "individual" ? "Individual" : "Kelompok"}</span></td>
                  <td>{item.jumlah || 0} {item.satuan || "unit"}</td>
                  <td><span className={`s9-condition ${item.kondisi === "Baik" ? "good" : "warning"}`}>{item.kondisi || "—"}</span></td>
                  <td>
                    {room ? (
                      <><strong>{room.jenisRuang || "Jenis tidak ditentukan"}</strong><small>{room.namaRuang || "Nama ruangan tidak tersedia"}{room.kodeRuang ? ` · ${room.kodeRuang}` : ""}</small></>
                    ) : <span>Belum ditentukan</span>}
                  </td>
                  <td><div className="s9-row-actions">
                    <button type="button" title={(item.attachments?.length > 0 || item.fileId) ? "Lihat lampiran" : "Belum ada lampiran"} aria-label="Lihat lampiran" disabled={!(item.attachments?.length > 0 || item.fileId)} onClick={() => openAttachments(item)}><Eye size={15} /></button>
                    <button type="button" title={(item.attachments?.length > 0 || item.fileId) ? "Unduh lampiran" : "Belum ada lampiran"} aria-label="Unduh lampiran" disabled={!(item.attachments?.length > 0 || item.fileId)} onClick={() => { setDownloadTarget({ item, files: getItemFiles(item) }); setDownloadMessage(""); setDownloadError(""); }}><Download size={15} /></button>
                    {!readOnly && <button type="button" title="Ubah barang" onClick={() => onEdit?.(item)}><Pencil size={15} /></button>}
                    {!readOnly && <button type="button" title="Arsipkan barang" onClick={() => { setArchiveTarget(item); setArchiveError(""); }}><Archive size={15} /></button>}
                  </div></td>
                </tr>;
              })}
              {filtered.length === 0 && <tr><td colSpan={6} className="s9-empty">{rows.length ? "Tidak ada data yang cocok dengan pencarian atau kategori." : "Belum ada data barang. Gunakan tombol Tambah barang untuk memulai."}</td></tr>}
            </tbody>
          </table>
        </div>
      )}


      {downloadTarget && <div className="s9-action-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !downloadBusyId) setDownloadTarget(null); }}>
        <section className="s9-action-modal" role="dialog" aria-modal="true" aria-labelledby="s9-download-title">
          <header className="s9-action-modal-header">
            <div className="s9-action-modal-mark download"><Download size={20}/></div>
            <div><span>ONESAY · DOKUMEN INVENTARIS</span><h2 id="s9-download-title">Unduh Lampiran</h2><p>{downloadTarget.item.namaAset || "Data barang"}</p></div>
            <button type="button" className="s9-action-close" onClick={() => setDownloadTarget(null)} disabled={!!downloadBusyId} aria-label="Tutup modal"><X size={18}/></button>
          </header>
          <div className="s9-action-modal-body">
            <p className="s9-action-intro">Pilih berkas yang ingin diunduh. Setiap berkas diunduh secara terpisah agar browser tidak memblokir unduhan jamak.</p>
            <div className="s9-download-list">
              {downloadTarget.files.map((file, index) => {
                const fileKey = file.fileId || file.originalName || file.fileName;
                return <div className="s9-download-item" key={fileKey || index}>
                  <span className="s9-download-file-icon"><FileText size={17}/></span>
                  <div className="s9-download-file-info"><strong>{file.originalName || file.fileName || `Lampiran ${index + 1}`}</strong><small>{String(file.mimeType || "Berkas lampiran").replace("application/", "").toUpperCase()}</small></div>
                  <button type="button" className="s9-button primary s9-download-one" onClick={() => downloadSingleAttachment(file)} disabled={!!downloadBusyId}>
                    {downloadBusyId === fileKey ? <LoaderCircle className="s9-spin" size={15}/> : <Download size={15}/>}<span>{downloadBusyId === fileKey ? "Menyiapkan" : "Unduh"}</span>
                  </button>
                </div>;
              })}
            </div>
            {downloadMessage && <div className="s9-action-feedback success"><CheckCircle2 size={17}/>{downloadMessage}</div>}
            {downloadError && <div className="s9-action-feedback error"><AlertTriangle size={17}/>{downloadError}</div>}
          </div>
          <footer className="s9-action-modal-footer"><button type="button" className="s9-button secondary" onClick={() => setDownloadTarget(null)} disabled={!!downloadBusyId}>Tutup</button></footer>
        </section>
      </div>}

      {archiveTarget && <div className="s9-action-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !archiveBusy) setArchiveTarget(null); }}>
        <section className="s9-action-modal s9-archive-modal" role="dialog" aria-modal="true" aria-labelledby="s9-archive-title">
          <header className="s9-action-modal-header">
            <div className="s9-action-modal-mark archive"><Archive size={20}/></div>
            <div><span>ONESAY · PENGELOLAAN INVENTARIS</span><h2 id="s9-archive-title">Arsipkan Barang?</h2><p>Konfirmasi pemindahan data inventaris</p></div>
            <button type="button" className="s9-action-close" onClick={() => setArchiveTarget(null)} disabled={archiveBusy} aria-label="Tutup modal"><X size={18}/></button>
          </header>
          <div className="s9-action-modal-body">
            <div className="s9-archive-summary"><strong>{archiveTarget.namaAset || "Barang tanpa nama"}</strong><span>{archiveTarget.kodeInventaris || "Aset kelompok"} · {archiveTarget.kategori || "Tanpa kategori"}</span></div>
            <p className="s9-action-intro">Barang akan dipindahkan ke menu Arsip Aset dan tidak lagi tampil pada daftar inventaris aktif. Data tidak dihapus permanen.</p>
            {archiveError && <div className="s9-action-feedback error"><AlertTriangle size={17}/>{archiveError}</div>}
          </div>
          <footer className="s9-action-modal-footer"><button type="button" className="s9-button secondary" onClick={() => setArchiveTarget(null)} disabled={archiveBusy}>Batal</button><button type="button" className="s9-button primary s9-archive-confirm" onClick={async () => { setArchiveBusy(true); setArchiveError(""); try { const result = await onArchive?.(archiveTarget.id); if (result === false) throw new Error("Data belum berhasil diarsipkan. Periksa notifikasi pada halaman."); setArchiveTarget(null); } catch (error) { setArchiveError(error.message || "Gagal mengarsipkan barang."); } finally { setArchiveBusy(false); } }} disabled={archiveBusy}>{archiveBusy ? <LoaderCircle className="s9-spin" size={15}/> : <Archive size={15}/>} {archiveBusy ? "Memproses..." : "Ya, Arsipkan"}</button></footer>
        </section>
      </div>}

      {preview && createPortal(<div className="s9-preview-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setPreview(null); }}>
        <section className="s9-preview-modal" role="dialog" aria-modal="true" aria-label="Pratinjau lampiran barang">
          <header><div><strong>Lampiran Barang</strong><small>{preview.item.namaAset || "Inventaris"} · {preview.files.length} berkas</small></div><button type="button" onClick={() => setPreview(null)} aria-label="Tutup pratinjau"><X size={19}/></button></header>
          <nav className="s9-preview-file-tabs">{preview.files.map((file, index) => <button type="button" key={file.fileId || index} className={index === preview.activeIndex ? "active" : ""} onClick={() => changePreviewFile(index)}><FileText size={14}/>{file.originalName || file.fileName || `Lampiran ${index + 1}`}</button>)}</nav>
          <div className="s9-preview-content">{previewLoading ? <div className="s9-preview-state"><LoaderCircle className="s9-spin"/>Memuat lampiran...</div> : previewError ? <div className="s9-preview-state error">{previewError}</div> : preview.url && (String(preview.files[preview.activeIndex].mimeType || "").startsWith("image/") ? <img src={preview.url} alt={preview.files[preview.activeIndex].originalName || "Gambar lampiran"}/> : <iframe src={preview.url} title={preview.files[preview.activeIndex].originalName || "Dokumen PDF"}/> )}</div>
        </section>
      </div>, document.body)}
      <footer className="s9-foot"><span>ONESAY SCHOOL MANAGEMENT SYSTEM</span><span>Data Barang · Terhubung dengan Firestore</span></footer>
    </section>
  );
}
