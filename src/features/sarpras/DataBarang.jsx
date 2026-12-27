import { useEffect, useMemo, useState } from "react";
import { Package, Plus, Search, RefreshCw, Pencil, Archive, Eye, Download, X, FileText, LoaderCircle } from "lucide-react";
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

  const downloadAttachments = async (item) => {
    const files = Array.isArray(item.attachments) && item.attachments.length
      ? item.attachments
      : (item.fileId ? [{ fileId: item.fileId, originalName: item.originalName || item.fileName, fileName: item.fileName, mimeType: item.mimeType }] : []);
    if (!files.length) return;
    try {
      const user = auth.currentUser;
      if (!user) throw new Error("Sesi login berakhir. Silakan login kembali.");
      for (const file of files) {
        const response = await fetch(`${API_BASE}/files/sarpras_documents/${encodeURIComponent(file.fileId)}`, {
          headers: { Authorization: `Bearer ${await user.getIdToken()}` },
        });
        if (!response.ok) throw new Error(`Unduhan ${file.originalName || file.fileName || "lampiran"} gagal (HTTP ${response.status}).`);
        const blob = await response.blob();
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = file.originalName || file.fileName || "lampiran-barang";
        document.body.appendChild(link);
        link.click();
        link.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      }
    } catch (error) {
      window.alert(error.message || "Lampiran gagal diunduh.");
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
                    <button type="button" title={(item.attachments?.length > 0 || item.fileId) ? "Unduh lampiran" : "Belum ada lampiran"} aria-label="Unduh lampiran" disabled={!(item.attachments?.length > 0 || item.fileId)} onClick={() => downloadAttachments(item)}><Download size={15} /></button>
                    {!readOnly && <button type="button" title="Ubah barang" onClick={() => onEdit?.(item)}><Pencil size={15} /></button>}
                    {!readOnly && <button type="button" title="Arsipkan barang" onClick={() => onArchive?.(item.id)}><Archive size={15} /></button>}
                  </div></td>
                </tr>;
              })}
              {filtered.length === 0 && <tr><td colSpan={6} className="s9-empty">{rows.length ? "Tidak ada data yang cocok dengan pencarian atau kategori." : "Belum ada data barang. Gunakan tombol Tambah barang untuk memulai."}</td></tr>}
            </tbody>
          </table>
        </div>
      )}

      {preview && <div className="s9-preview-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setPreview(null); }}>
        <section className="s9-preview-modal" role="dialog" aria-modal="true" aria-label="Pratinjau lampiran barang">
          <header><div><strong>Lampiran Barang</strong><small>{preview.item.namaAset || "Inventaris"} · {preview.files.length} berkas</small></div><button type="button" onClick={() => setPreview(null)} aria-label="Tutup pratinjau"><X size={19}/></button></header>
          <nav className="s9-preview-file-tabs">{preview.files.map((file, index) => <button type="button" key={file.fileId || index} className={index === preview.activeIndex ? "active" : ""} onClick={() => changePreviewFile(index)}><FileText size={14}/>{file.originalName || file.fileName || `Lampiran ${index + 1}`}</button>)}</nav>
          <div className="s9-preview-content">{previewLoading ? <div className="s9-preview-state"><LoaderCircle className="s9-spin"/>Memuat lampiran...</div> : previewError ? <div className="s9-preview-state error">{previewError}</div> : preview.url && (String(preview.files[preview.activeIndex].mimeType || "").startsWith("image/") ? <img src={preview.url} alt={preview.files[preview.activeIndex].originalName || "Gambar lampiran"}/> : <iframe src={preview.url} title={preview.files[preview.activeIndex].originalName || "Dokumen PDF"}/> )}</div>
        </section>
      </div>}
      <footer className="s9-foot"><span>ONESAY SCHOOL MANAGEMENT SYSTEM</span><span>Data Barang · Terhubung dengan Firestore</span></footer>
    </section>
  );
}
