import { useMemo, useState } from "react";
import {
  Package, Plus, Search, RefreshCw, Pencil, Archive, X, Save,
  CheckCircle2, Tags, Layers3, Settings2,
} from "lucide-react";
import "./barang.css";

const EMPTY_CATEGORY = { kodeKategori: "", namaKategori: "", deskripsi: "" };

export default function DataBarang({
  data = [], categories = [], rooms = [], loading = false,
  onAdd, onEdit, onArchive, onRefresh,
  onSaveCategory, onArchiveCategory,
  readOnly = false,
}) {
  const [query, setQuery] = useState("");
  const [categoryPanelOpen, setCategoryPanelOpen] = useState(false);
  const [categoryFormOpen, setCategoryFormOpen] = useState(false);
  const [categoryForm, setCategoryForm] = useState(EMPTY_CATEGORY);
  const [editingCategoryId, setEditingCategoryId] = useState(null);
  const [savingCategory, setSavingCategory] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const rows = Array.isArray(data) ? data : [];
  const categoryRows = Array.isArray(categories) ? categories : [];
  const filtered = useMemo(() => {
    const keyword = query.trim().toLowerCase();
    if (!keyword) return rows;
    return rows.filter((item) => [
      item.kodeInventaris, item.namaAset, item.kategori, item.jumlah,
      item.kondisi, item.lokasi, item.sumberDana,
    ].some((value) => String(value ?? "").toLowerCase().includes(keyword)));
  }, [rows, query]);

  const totalUnits = rows.reduce((sum, item) => sum + Number(item.jumlah || 0), 0);
  const individualCount = rows.filter((item) => item.modelPencatatan === "individual").length;
  const groupCount = rows.filter((item) => item.modelPencatatan === "kelompok").length;

  const openCreateCategory = () => {
    setEditingCategoryId(null);
    setCategoryForm(EMPTY_CATEGORY);
    setCategoryFormOpen(true);
    setError("");
  };

  const openEditCategory = (item) => {
    setEditingCategoryId(item.id);
    setCategoryForm({
      kodeKategori: item.kodeKategori || "",
      namaKategori: item.namaKategori || "",
      deskripsi: item.deskripsi || "",
    });
    setCategoryFormOpen(true);
    setError("");
  };

  const saveCategory = async (event) => {
    event.preventDefault();
    if (!onSaveCategory) return;
    setSavingCategory(true);
    setError("");
    try {
      await onSaveCategory(categoryForm, editingCategoryId);
      setCategoryForm(EMPTY_CATEGORY);
      setEditingCategoryId(null);
      setCategoryFormOpen(false);
      setMessage(editingCategoryId ? "Kategori berhasil diperbarui." : "Kategori berhasil ditambahkan.");
    } catch (err) {
      setError(err?.message || "Kategori gagal disimpan.");
    } finally {
      setSavingCategory(false);
    }
  };

  const archiveCategory = async (item) => {
    const usedByAssets = rows.some((asset) => asset.kategori === item.namaKategori);
    if (usedByAssets) {
      setError(`Kategori “${item.namaKategori}” masih digunakan oleh barang. Ubah kategori barang terkait sebelum mengarsipkannya.`);
      return;
    }
    if (!window.confirm(`Arsipkan kategori “${item.namaKategori}”?`)) return;
    setError("");
    try {
      await onArchiveCategory?.(item.id);
      setMessage("Kategori berhasil diarsipkan.");
    } catch (err) {
      setError(err?.message || "Kategori gagal diarsipkan.");
    }
  };

  return (
    <section className="s9-page">
      <header className="s9-header">
        <div className="s9-icon"><Package size={25} /></div>
        <div>
          <span className="s9-eyebrow">ONESAY · MANAJEMEN SARANA PRASARANA</span>
          <h1>Data Barang</h1>
          <p>Pencatatan aset sekolah, kategori, jumlah, kondisi, sumber perolehan, dan lokasi barang.</p>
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
          <button type="button" className="s9-button secondary" onClick={() => { setCategoryPanelOpen(true); setError(""); }}><Tags size={15} /> Kelola Kategori ({categoryRows.length})</button>
          <button type="button" className="s9-button secondary" onClick={onRefresh} disabled={loading}><RefreshCw size={15} /> Muat ulang</button>
          {!readOnly && <button type="button" className="s9-button primary" onClick={onAdd}><Plus size={16} /> Tambah barang</button>}
        </div>
      </div>

      {message && <div className="s9-message"><CheckCircle2 size={16} />{message}<button type="button" onClick={() => setMessage("")}><X size={15} /></button></div>}
      {error && <div className="s9-message is-error"><X size={16} />{error}<button type="button" onClick={() => setError("")}><X size={15} /></button></div>}

      {loading ? <div className="s9-empty-state"><RefreshCw className="s9-spin" size={22} />Memuat data barang...</div> : (
        <div className="s9-table-wrap">
          <table>
            <thead><tr><th>Identitas barang</th><th>Model</th><th>Jumlah</th><th>Kondisi</th><th>Lokasi</th><th>Aksi</th></tr></thead>
            <tbody>
              {filtered.map((item) => {
                const room = rooms.find((entry) => entry.id === item.ruangId);
                return <tr key={item.id}>
                  <td><strong>{item.namaAset || "—"}</strong><small>{item.kodeInventaris || "Aset kelompok"} · {item.kategori || "Tanpa kategori"}</small></td>
                  <td><span className="s9-pill">{item.modelPencatatan === "individual" ? "Individual" : "Kelompok"}</span></td>
                  <td>{item.jumlah || 0} {item.satuan || "unit"}</td>
                  <td><span className={`s9-condition ${item.kondisi === "Baik" ? "good" : "warning"}`}>{item.kondisi || "—"}</span></td>
                  <td>{room?.namaRuang || item.lokasi || "—"}</td>
                  <td><div className="s9-row-actions">
                    {!readOnly && <button type="button" title="Ubah barang" onClick={() => onEdit?.(item)}><Pencil size={15} /></button>}
                    {!readOnly && <button type="button" title="Arsipkan barang" onClick={() => onArchive?.(item.id)}><Archive size={15} /></button>}
                  </div></td>
                </tr>;
              })}
              {filtered.length === 0 && <tr><td colSpan={6} className="s9-empty">{rows.length ? "Tidak ada data yang cocok dengan pencarian." : "Belum ada data barang. Gunakan tombol Tambah barang untuk memulai."}</td></tr>}
            </tbody>
          </table>
        </div>
      )}

      <footer className="s9-foot"><span>ONESAY SCHOOL MANAGEMENT SYSTEM</span><span>Data Barang · Terhubung dengan Firestore</span></footer>

      {categoryPanelOpen && <div className="s9-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) { setCategoryPanelOpen(false); setCategoryFormOpen(false); } }}>
        <section className="s9-category-modal" role="dialog" aria-modal="true" aria-labelledby="s9-category-title">
          <div className="s9-modal-heading">
            <div className="s9-modal-heading-icon"><Tags size={21} /></div>
            <div><span className="s9-eyebrow">MASTER DATA INVENTARIS</span><h2 id="s9-category-title">Kelola Kategori Barang</h2><p>Tambah dan perbarui kategori yang digunakan pada pencatatan barang.</p></div>
            <button type="button" className="s9-icon-button" aria-label="Tutup" onClick={() => { setCategoryPanelOpen(false); setCategoryFormOpen(false); }}><X size={19} /></button>
          </div>

          {error && <div className="s9-message is-error"><X size={16} />{error}<button type="button" onClick={() => setError("")}><X size={15} /></button></div>}

          {categoryFormOpen && <form className="s9-category-form" onSubmit={saveCategory}>
            <div className="s9-form-title"><div><h3>{editingCategoryId ? "Ubah kategori" : "Tambah kategori"}</h3><p>Kode dan nama kategori wajib diisi.</p></div><button type="button" className="s9-icon-button" onClick={() => setCategoryFormOpen(false)}><X size={17} /></button></div>
            <div className="s9-fields">
              <label>Kode kategori<input required maxLength={30} value={categoryForm.kodeKategori} onChange={(event) => setCategoryForm({ ...categoryForm, kodeKategori: event.target.value })} placeholder="Contoh: ELEKTRONIK" /></label>
              <label>Nama kategori<input required maxLength={80} value={categoryForm.namaKategori} onChange={(event) => setCategoryForm({ ...categoryForm, namaKategori: event.target.value })} placeholder="Contoh: Elektronik" /></label>
              <label className="s9-field-wide">Deskripsi<textarea rows={2} value={categoryForm.deskripsi} onChange={(event) => setCategoryForm({ ...categoryForm, deskripsi: event.target.value })} placeholder="Keterangan kategori (opsional)" /></label>
            </div>
            <div className="s9-form-actions"><button type="button" className="s9-button secondary" onClick={() => setCategoryFormOpen(false)}>Batal</button><button type="submit" className="s9-button primary" disabled={savingCategory}><Save size={15} />{savingCategory ? "Menyimpan..." : "Simpan kategori"}</button></div>
          </form>}

          <div className="s9-category-toolbar"><div><strong>{categoryRows.length} kategori aktif</strong><span>Kategori yang tersedia pada pilihan Data Barang.</span></div><button type="button" className="s9-button primary" onClick={openCreateCategory}><Plus size={15} /> Tambah kategori</button></div>
          <div className="s9-category-list">
            {categoryRows.map((item) => <article className="s9-category-item" key={item.id}>
              <div className="s9-category-symbol"><Layers3 size={18} /></div>
              <div className="s9-category-info"><strong>{item.namaKategori}</strong><span>{item.kodeKategori} {item.deskripsi ? `· ${item.deskripsi}` : ""}</span></div>
              <div className="s9-row-actions"><button type="button" title="Ubah kategori" onClick={() => openEditCategory(item)}><Pencil size={15} /></button><button type="button" title="Arsipkan kategori" onClick={() => archiveCategory(item)}><Archive size={15} /></button></div>
            </article>)}
            {categoryRows.length === 0 && <div className="s9-empty-state"><Tags size={23} />Belum ada kategori. Tambahkan kategori pertama.</div>}
          </div>
          <p className="s9-category-note"><Settings2 size={14} /> Kategori yang masih dipakai oleh barang aktif tidak dapat diarsipkan.</p>
        </section>
      </div>}
    </section>
  );
}
