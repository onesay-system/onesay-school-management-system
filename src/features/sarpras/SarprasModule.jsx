import { useCallback, useEffect, useMemo, useState } from "react";
import {
  getRecords,
  getArchivedRecords,
  createRecord,
  updateRecord,
  deleteRecord,
} from "../../services/firestoreService";
import {
  ArrowLeft,
  Building2,
  Package,
  DoorOpen,
  Archive,
  Plus,
  Search,
  Pencil,
  RefreshCw,
  X,
  Save,
  Boxes,
  CheckCircle2,
  AlertTriangle,
  LayoutDashboard,
  ClipboardList,
  ClipboardCheck,
  Handshake,
  FileBarChart,
  Settings,
  Menu,
  ChevronRight,
} from "lucide-react";
import DataBarang from "./DataBarang";
import "./sarpras.css";

const NAV_GROUPS = [
  {
    title: "MENU UTAMA",
    items: [{ id: "dashboard", label: "Dashboard Sarpras", icon: LayoutDashboard }],
  },
  {
    title: "DATA MASTER",
    items: [
      { id: "ruang", label: "Data Ruangan", icon: DoorOpen, view: "ruang" },
      { id: "barang", label: "Data Barang", icon: Package, view: "aset" },
      { id: "arsip", label: "Arsip Aset", icon: Archive, view: "arsip" },
    ],
  },
  {
    title: "PENGELOLAAN INVENTARIS",
    items: [
      { id: "kebutuhan", label: "Kebutuhan Barang per Ruangan", icon: ClipboardList },
      { id: "peminjaman", label: "Peminjaman & Pengembalian", icon: Handshake },
    ],
  },
  {
    title: "PELAPORAN",
    items: [
      { id: "laporan-inventaris", label: "Laporan Inventaris", icon: FileBarChart },
      { id: "laporan-kebutuhan", label: "Laporan Kebutuhan", icon: ClipboardList },
    ],
  },
  {
    title: "PENGATURAN",
    items: [{ id: "pengaturan", label: "Pengaturan Inventaris", icon: Settings }],
  },
];


const EMPTY_ASSET = {
  modelPencatatan: "individual",
  kodeInventaris: "",
  namaAset: "",
  kategori: "Elektronik",
  jumlah: "1",
  satuan: "unit",
  kondisi: "Baik",
  statusAset: "Aktif",
  lokasi: "",
  ruangId: "",
  tanggalPerolehan: "",
  sumberDana: "BOS",
  keterangan: "",
};

const EMPTY_ROOM = {
  kodeRuang: "",
  namaRuang: "",
  jenisRuang: "Ruang Kelas",
  luas: "",
  kapasitas: "",
  kondisi: "Baik",
  keterangan: "",
};

const EMPTY_MAINTENANCE = {
  asetId: "",
  tanggal: new Date().toISOString().slice(0, 10),
  jenisPemeliharaan: "Perbaikan",
  uraian: "",
  biaya: "0",
  statusPemeliharaan: "Diajukan",
};

const COLLECTIONS = {
  aset: "sarpras_aset",
  ruang: "sarpras_ruang",
  kategori: "sarpras_kategori",
  pemeliharaan: "sarpras_pemeliharaan",
};

function formatCurrency(value) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(Number(value || 0));
}

function Field({ label, children, required = false }) {
  return (
    <label className="sarpras-field">
      <span>{label}{required ? " *" : ""}</span>
      {children}
    </label>
  );
}

function SarprasModule({ onBack }) {
  const [activeTab, setActiveTab] = useState("aset");
  const [activeMenu, setActiveMenu] = useState("dashboard");
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [assets, setAssets] = useState([]);
  const [rooms, setRooms] = useState([]);
  const [categories, setCategories] = useState([]);
  const [maintenance, setMaintenance] = useState([]);
  const [archivedAssets, setArchivedAssets] = useState([]);
  const [archivedRooms, setArchivedRooms] = useState([]);
  const [archivedCategories, setArchivedCategories] = useState([]);
  const [archivedMaintenance, setArchivedMaintenance] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [assetForm, setAssetForm] = useState(EMPTY_ASSET);
  const [roomForm, setRoomForm] = useState(EMPTY_ROOM);
  const [maintenanceForm, setMaintenanceForm] = useState(EMPTY_MAINTENANCE);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [assetRows, roomRows, categoryRows, maintenanceRows, archivedRows, archivedRoomRows, archivedCategoryRows, archivedMaintenanceRows] = await Promise.all([
        getRecords(COLLECTIONS.aset),
        getRecords(COLLECTIONS.ruang),
        getRecords(COLLECTIONS.kategori),
        getRecords(COLLECTIONS.pemeliharaan),
        getArchivedRecords(COLLECTIONS.aset),
        getArchivedRecords(COLLECTIONS.ruang),
        getArchivedRecords(COLLECTIONS.kategori),
        getArchivedRecords(COLLECTIONS.pemeliharaan),
      ]);
      setAssets(assetRows);
      setRooms(roomRows);
      setCategories(categoryRows);
      setMaintenance(maintenanceRows);
      setArchivedAssets(archivedRows);
      setArchivedRooms(archivedRoomRows);
      setArchivedCategories(archivedCategoryRows);
      setArchivedMaintenance(archivedMaintenanceRows);
    } catch (err) {
      console.error("Gagal memuat data Sarpras:", err);
      setError(err?.message || "Gagal memuat data Sarpras.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const filteredAssets = useMemo(() => {
    const keyword = search.trim().toLowerCase();
    if (!keyword) return assets;
    return assets.filter((item) =>
      [item.kodeInventaris, item.namaAset, item.kategori, item.lokasi]
        .some((value) => String(value || "").toLowerCase().includes(keyword))
    );
  }, [assets, search]);

  const filteredRooms = useMemo(() => {
    const keyword = search.trim().toLowerCase();
    if (!keyword) return rooms;
    return rooms.filter((item) =>
      [item.kodeRuang, item.namaRuang, item.jenisRuang]
        .some((value) => String(value || "").toLowerCase().includes(keyword))
    );
  }, [rooms, search]);

  const filteredMaintenance = useMemo(() => {
    const keyword = search.trim().toLowerCase();
    if (!keyword) return maintenance;
    return maintenance.filter((item) =>
      [item.namaAsetSnapshot, item.jenisPemeliharaan, item.uraian, item.statusPemeliharaan]
        .some((value) => String(value || "").toLowerCase().includes(keyword))
    );
  }, [maintenance, search]);

  const resetForm = () => {
    setAssetForm(EMPTY_ASSET);
    setRoomForm(EMPTY_ROOM);
    setMaintenanceForm(EMPTY_MAINTENANCE);
    setEditingId(null);
    setShowForm(false);
  };

  const startCreate = () => {
    resetForm();
    setShowForm(true);
  };

  const startEditAsset = (item) => {
    setEditingId(item.id);
    setAssetForm({
      modelPencatatan: item.modelPencatatan || "individual",
      kodeInventaris: item.kodeInventaris || "",
      namaAset: item.namaAset || "",
      kategori: item.kategori || "Lainnya",
      jumlah: String(item.jumlah ?? 1),
      satuan: item.satuan || "unit",
      kondisi: item.kondisi || "Baik",
      statusAset: item.statusAset || "Aktif",
      lokasi: item.lokasi || "",
      ruangId: item.ruangId || "",
      tanggalPerolehan: item.tanggalPerolehan || "",
      sumberDana: item.sumberDana || "Lainnya",
      keterangan: item.keterangan || "",
    });
    setShowForm(true);
  };

  const startEditRoom = (item) => {
    setEditingId(item.id);
    setRoomForm({
      kodeRuang: item.kodeRuang || "",
      namaRuang: item.namaRuang || "",
      jenisRuang: item.jenisRuang || "Ruang Kelas",
      luas: String(item.luas ?? ""),
      kapasitas: String(item.kapasitas ?? ""),
      kondisi: item.kondisi || "Baik",
      keterangan: item.keterangan || "",
    });
    setShowForm(true);
  };


  const startEditMaintenance = (item) => {
    setEditingId(item.id);
    setMaintenanceForm({
      asetId: item.asetId || "",
      tanggal: item.tanggal || "",
      jenisPemeliharaan: item.jenisPemeliharaan || "Perbaikan",
      uraian: item.uraian || "",
      biaya: String(item.biaya ?? 0),
      statusPemeliharaan: item.statusPemeliharaan || "Diajukan",
    });
    setShowForm(true);
  };

  const handleSave = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      let collectionName;
      let payload;

      if (activeTab === "aset") {
        const isIndividual = assetForm.modelPencatatan === "individual";
        if (!assetForm.namaAset.trim()) throw new Error("Nama aset wajib diisi.");
        if (isIndividual && !assetForm.kodeInventaris.trim()) {
          throw new Error("Kode inventaris wajib untuk aset individual.");
        }
        if (!isIndividual && Number(assetForm.jumlah) < 1) {
          throw new Error("Jumlah aset kelompok minimal 1.");
        }
        collectionName = COLLECTIONS.aset;
        payload = {
          modelPencatatan: assetForm.modelPencatatan,
          kodeInventaris: isIndividual ? assetForm.kodeInventaris.trim() : "",
          namaAset: assetForm.namaAset.trim(),
          kategori: assetForm.kategori,
          jumlah: isIndividual ? 1 : Number(assetForm.jumlah),
          satuan: assetForm.satuan.trim() || "unit",
          kondisi: assetForm.kondisi,
          statusAset: assetForm.statusAset,
          lokasi: assetForm.lokasi.trim(),
          ruangId: assetForm.ruangId,
          tanggalPerolehan: assetForm.tanggalPerolehan,
          sumberDana: assetForm.sumberDana,
          keterangan: assetForm.keterangan.trim(),
        };
      } else if (activeTab === "ruang") {
        if (!roomForm.namaRuang.trim() || !roomForm.kodeRuang.trim()) {
          throw new Error("Kode dan nama ruangan wajib diisi.");
        }
        const luas = Number(roomForm.luas || 0);
        const kapasitas = Number(roomForm.kapasitas || 0);
        if (!Number.isFinite(luas) || luas < 0) {
          throw new Error("Luas ruangan harus berupa angka nol atau lebih.");
        }
        if (!Number.isSafeInteger(kapasitas) || kapasitas < 0) {
          throw new Error("Kapasitas harus berupa bilangan bulat nol atau lebih.");
        }
        collectionName = COLLECTIONS.ruang;
        payload = {
          kodeRuang: roomForm.kodeRuang.trim(),
          namaRuang: roomForm.namaRuang.trim(),
          jenisRuang: roomForm.jenisRuang,
          luas,
          kapasitas,
          kondisi: roomForm.kondisi,
          keterangan: roomForm.keterangan.trim(),
        };
      } else {
        const selectedAsset = assets.find((item) => item.id === maintenanceForm.asetId);
        if (!selectedAsset) throw new Error("Pilih aset yang akan dipelihara.");
        if (!maintenanceForm.tanggal || !maintenanceForm.uraian.trim()) {
          throw new Error("Tanggal dan uraian pemeliharaan wajib diisi.");
        }
        collectionName = COLLECTIONS.pemeliharaan;
        payload = {
          asetId: selectedAsset.id,
          namaAsetSnapshot: selectedAsset.namaAset,
          kodeInventarisSnapshot: selectedAsset.kodeInventaris || "",
          tanggal: maintenanceForm.tanggal,
          jenisPemeliharaan: maintenanceForm.jenisPemeliharaan,
          uraian: maintenanceForm.uraian.trim(),
          biaya: Number(maintenanceForm.biaya || 0),
          statusPemeliharaan: maintenanceForm.statusPemeliharaan,
        };
      }

      if (editingId) {
        await updateRecord(collectionName, editingId, payload);
        setNotice("Data Sarpras berhasil diperbarui.");
      } else {
        await createRecord(collectionName, payload);
        setNotice("Data Sarpras berhasil ditambahkan.");
      }
      resetForm();
      await loadData();
    } catch (err) {
      console.error("Gagal menyimpan data Sarpras:", err);
      setError(err?.message || "Gagal menyimpan data Sarpras.");
    } finally {
      setSaving(false);
    }
  };

  const saveCategory = async (payload, itemId = null) => {
    const kodeKategori = String(payload.kodeKategori || "").trim();
    const namaKategori = String(payload.namaKategori || "").trim();
    if (!kodeKategori || !namaKategori) throw new Error("Kode dan nama kategori wajib diisi.");
    if (kodeKategori.length > 30 || namaKategori.length > 80) throw new Error("Kode kategori maksimal 30 karakter dan nama kategori maksimal 80 karakter.");
    const duplicate = categories.some((item) => item.id !== itemId && (
      String(item.kodeKategori || "").toLowerCase() === kodeKategori.toLowerCase() ||
      String(item.namaKategori || "").toLowerCase() === namaKategori.toLowerCase()
    ));
    if (duplicate) throw new Error("Kode atau nama kategori sudah digunakan.");
    const categoryData = { kodeKategori, namaKategori, deskripsi: String(payload.deskripsi || "").trim() };
    if (itemId) await updateRecord(COLLECTIONS.kategori, itemId, categoryData);
    else await createRecord(COLLECTIONS.kategori, categoryData);
    setNotice(itemId ? "Kategori berhasil diperbarui." : "Kategori berhasil ditambahkan.");
    await loadData();
  };

  const handleArchive = async (collectionName, itemId) => {
    const confirmed = window.confirm("Arsipkan data ini? Data tidak akan dihapus permanen.");
    if (!confirmed) return;
    try {
      await deleteRecord(collectionName, itemId);
      setNotice("Data berhasil dipindahkan ke arsip.");
      await loadData();
    } catch (err) {
      setError(err?.message || "Gagal mengarsipkan data.");
    }
  };

  const activeCount = assets.length;
  const individualCount = assets.filter((item) => item.modelPencatatan === "individual").length;
  const groupCount = assets.filter((item) => item.modelPencatatan === "kelompok").length;
  const totalUnits = assets.reduce((sum, item) => sum + Number(item.jumlah || 0), 0);

  const allNavItems = NAV_GROUPS.flatMap((group) => group.items);
  const activeNavItem = allNavItems.find((item) => item.id === activeMenu);
  const currentTitle = activeNavItem?.label || "Dashboard Sarpras";

  const handleNavigation = (item) => {
    setActiveMenu(item.id);
    setMobileSidebarOpen(false);
    setSearch("");
    resetForm();
    setError("");
    if (item.view) setActiveTab(item.view);
  };

  const showWorkspace = ["barang", "ruang", "pemeliharaan", "arsip"].includes(activeMenu);

  return (
    <section className="sarpras-shell">
      {mobileSidebarOpen && <button className="sarpras-sidebar-backdrop" aria-label="Tutup menu" onClick={() => setMobileSidebarOpen(false)} />}
      <aside className={`sarpras-sidebar ${mobileSidebarOpen ? "is-open" : ""}`}>
        <div className="sarpras-brand">
          <div className="sarpras-brand-mark"><Building2 size={23} /></div>
          <div><strong>ONESAY</strong><span>Manajemen SARPRAS</span></div>
          <button className="sarpras-sidebar-close" aria-label="Tutup sidebar" onClick={() => setMobileSidebarOpen(false)}><X size={19} /></button>
        </div>
        <div className="sarpras-sidebar-scroll">
          {NAV_GROUPS.map((group) => (
            <div className="sarpras-nav-group" key={group.title}>
              <p>{group.title}</p>
              {group.items.map((item) => {
                const Icon = item.icon;
                return (
                  <button key={item.id} className={`sarpras-nav-item ${activeMenu === item.id ? "active" : ""}`} onClick={() => handleNavigation(item)}>
                    <Icon size={17} /><span>{item.label}</span>
                    {activeMenu === item.id && <i />}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
        <button className="sarpras-portal-back" onClick={onBack}><ArrowLeft size={17} /><span>Kembali ke Portal</span></button>
        <div className="sarpras-sidebar-foot">ONESAY SCHOOL MANAGEMENT SYSTEM</div>
      </aside>

      <main className="sarpras-main">
        <div className="sarpras-mobile-topbar">
          <button onClick={() => setMobileSidebarOpen(true)} aria-label="Buka menu SARPRAS"><Menu size={21} /></button>
          <div><strong>ONESAY SARPRAS</strong><span>{currentTitle}</span></div>
          <div className="sarpras-mobile-mark"><Building2 size={19} /></div>
        </div>
        <section className="sarpras-page">
      <div className="sarpras-page-header">
        <div className="sarpras-heading-row">
          <div className="sarpras-heading-icon"><Building2 size={27} /></div>
          <div>
            <p className="sarpras-eyebrow">ONESAY • PENGELOLAAN ASET SEKOLAH</p>
            <h1>{currentTitle}</h1>
            <p className="sarpras-subtitle">Pendataan barang, pemetaan kebutuhan ruangan, dan pelaporan sarana prasarana.</p>
          </div>
        </div>
      </div>

      {notice && <div className="sarpras-alert success"><CheckCircle2 size={17} />{notice}<button onClick={() => setNotice("")}><X size={16} /></button></div>}
      {error && <div className="sarpras-alert error"><AlertTriangle size={17} />{error}<button onClick={() => setError("")}><X size={16} /></button></div>}

      {activeMenu === "dashboard" && (
        <div className="sarpras-dashboard">
          <div className="sarpras-stat-grid">
            <article className="sarpras-stat-card"><span>Jenis barang terdaftar</span><strong>{loading ? "—" : activeCount}</strong><small>Master aset aktif</small></article>
            <article className="sarpras-stat-card"><span>Total unit barang</span><strong>{loading ? "—" : totalUnits}</strong><small>Akumulasi jumlah tercatat</small></article>
            <article className="sarpras-stat-card"><span>Ruangan terdaftar</span><strong>{loading ? "—" : rooms.length}</strong><small>Lokasi sekolah aktif</small></article>
            <article className="sarpras-stat-card"><span>Catatan pemeliharaan</span><strong>{loading ? "—" : maintenance.length}</strong><small>Riwayat aktif</small></article>
          </div>
          <div className="sarpras-dashboard-grid">
            <section className="sarpras-dashboard-panel">
              <div className="sarpras-panel-title"><div><h2>Ringkasan inventaris</h2><p>Komposisi metode pencatatan barang.</p></div><Package size={21}/></div>
              <div className="sarpras-breakdown">
                <div><span>Aset individual</span><strong>{loading ? "—" : individualCount}</strong></div>
                <div><span>Aset kelompok</span><strong>{loading ? "—" : groupCount}</strong></div>
                <div><span>Barang diarsipkan</span><strong>{loading ? "—" : archivedAssets.length}</strong></div>
              </div>
            </section>
            <section className="sarpras-dashboard-panel">
              <div className="sarpras-panel-title"><div><h2>Akses cepat</h2><p>Menu utama pengelolaan sarpras.</p></div><Boxes size={21}/></div>
              <button className="sarpras-quick-link" onClick={() => handleNavigation({ id: "barang", view: "aset" })}><Package size={17}/> Buka Data Barang <ChevronRight size={16}/></button>
              <button className="sarpras-quick-link" onClick={() => handleNavigation({ id: "ruang", view: "ruang" })}><DoorOpen size={17}/> Buka Data Ruangan <ChevronRight size={16}/></button>
              <button className="sarpras-quick-link" onClick={() => handleNavigation({ id: "kebutuhan" })}><ClipboardList size={17}/> Kebutuhan Barang per Ruangan <ChevronRight size={16}/></button>
            </section>
          </div>
          <div className="sarpras-dashboard-note"><ClipboardCheck size={18}/><div><strong>Pemetaan kebutuhan ruangan sedang disiapkan</strong><p>Data kebutuhan, penempatan, dan kekurangan barang akan ditampilkan setelah struktur datanya diaktifkan. Dashboard ini hanya menampilkan data yang sudah tersimpan.</p></div></div>
        </div>
      )}

      {showWorkspace && <div className="sarpras-workspace">

        {activeMenu !== "barang" && <div className="sarpras-toolbar">
          <div><h2>{activeMenu === "barang" ? "Data Barang" : activeMenu === "ruang" ? "Data Ruangan" : activeMenu === "pemeliharaan" ? "Pemeliharaan & Perbaikan" : "Arsip Aset"}</h2><p>Data tersimpan pada Firestore sesuai sekolah pengguna.</p></div>
          <div className="sarpras-toolbar-actions">
            {activeTab !== "arsip" && <label className="sarpras-search"><Search size={17} /><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Cari data..." /></label>}
            <button className="sarpras-refresh" onClick={loadData} disabled={loading}><RefreshCw size={17} /> Muat ulang</button>
            {activeTab !== "arsip" && <button className="sarpras-primary" onClick={startCreate}><Plus size={17} /> Tambah data</button>}
          </div>
        </div>}

        {activeMenu === "barang" && <DataBarang
          data={assets}
          categories={categories}
          rooms={rooms}
          loading={loading}
          onAdd={startCreate}
          onEdit={startEditAsset}
          onArchive={(id) => handleArchive(COLLECTIONS.aset, id)}
          onRefresh={loadData}
          onSaveCategory={saveCategory}
          onArchiveCategory={async (id) => { await deleteRecord(COLLECTIONS.kategori, id); await loadData(); }}
        />}

        {showForm && activeTab !== "arsip" && (
          <form className="sarpras-form" onSubmit={handleSave}>
            <div className="sarpras-form-heading"><div><h3>{editingId ? "Ubah" : "Tambah"} {activeTab === "aset" ? "Barang" : activeTab === "ruang" ? "Ruangan" : "Pemeliharaan"}</h3><p>Kolom bertanda * wajib diisi.</p></div><button type="button" onClick={resetForm}><X size={19} /></button></div>

            {activeTab === "aset" && <>
              <div className="sarpras-form-grid">
                <Field label="Model pencatatan" required><select value={assetForm.modelPencatatan} onChange={(e) => setAssetForm({ ...assetForm, modelPencatatan: e.target.value, jumlah: e.target.value === "individual" ? "1" : assetForm.jumlah, kodeInventaris: e.target.value === "kelompok" ? "" : assetForm.kodeInventaris })}><option value="individual">Individual (per barang)</option><option value="kelompok">Kelompok (berdasarkan jumlah)</option></select></Field>
                <Field label="Nama aset" required><input value={assetForm.namaAset} onChange={(e) => setAssetForm({ ...assetForm, namaAset: e.target.value })} placeholder="Contoh: Laptop Acer" /></Field>
                <Field label="Kode inventaris" required={assetForm.modelPencatatan === "individual"}><input value={assetForm.kodeInventaris} disabled={assetForm.modelPencatatan === "kelompok"} onChange={(e) => setAssetForm({ ...assetForm, kodeInventaris: e.target.value })} placeholder={assetForm.modelPencatatan === "kelompok" ? "Tidak diperlukan untuk kelompok" : "Contoh: INV-2026-0001"} /></Field>
                <Field label="Kategori"><select value={assetForm.kategori} onChange={(e) => setAssetForm({ ...assetForm, kategori: e.target.value })}>{Array.from(new Set([assetForm.kategori, ...categories.map((item) => item.namaKategori).filter(Boolean)])).map((v) => <option key={v}>{v}</option>)}</select></Field>
                <Field label="Jumlah" required><input type="number" min="1" value={assetForm.modelPencatatan === "individual" ? 1 : assetForm.jumlah} disabled={assetForm.modelPencatatan === "individual"} onChange={(e) => setAssetForm({ ...assetForm, jumlah: e.target.value })} /></Field>
                <Field label="Satuan"><input value={assetForm.satuan} onChange={(e) => setAssetForm({ ...assetForm, satuan: e.target.value })} placeholder="unit / buah / set" /></Field>
                <Field label="Kondisi"><select value={assetForm.kondisi} onChange={(e) => setAssetForm({ ...assetForm, kondisi: e.target.value })}>{["Baik", "Rusak Ringan", "Rusak Berat"].map((v) => <option key={v}>{v}</option>)}</select></Field>
                <Field label="Status aset"><select value={assetForm.statusAset} onChange={(e) => setAssetForm({ ...assetForm, statusAset: e.target.value })}>{["Aktif", "Dipinjam", "Dalam Perbaikan", "Tidak Aktif"].map((v) => <option key={v}>{v}</option>)}</select></Field>
                <Field label="Lokasi"><input value={assetForm.lokasi} onChange={(e) => setAssetForm({ ...assetForm, lokasi: e.target.value })} placeholder="Contoh: Ruang Guru" /></Field>
                <Field label="Ruangan"><select value={assetForm.ruangId} onChange={(e) => setAssetForm({ ...assetForm, ruangId: e.target.value })}><option value="">Belum ditentukan</option>{rooms.map((room) => <option key={room.id} value={room.id}>{room.kodeRuang} — {room.namaRuang}</option>)}</select></Field>
                <Field label="Tanggal perolehan"><input type="date" value={assetForm.tanggalPerolehan} onChange={(e) => setAssetForm({ ...assetForm, tanggalPerolehan: e.target.value })} /></Field>
                <Field label="Sumber dana"><select value={assetForm.sumberDana} onChange={(e) => setAssetForm({ ...assetForm, sumberDana: e.target.value })}>{["BOS", "APBD", "APBN", "Hibah", "Komite", "Lainnya"].map((v) => <option key={v}>{v}</option>)}</select></Field>
                <Field label="Keterangan"><textarea value={assetForm.keterangan} onChange={(e) => setAssetForm({ ...assetForm, keterangan: e.target.value })} rows="2" /></Field>
              </div>
            </>}

            {activeTab === "ruang" && <div className="sarpras-form-grid">
              <Field label="Kode ruang" required><input value={roomForm.kodeRuang} onChange={(e) => setRoomForm({ ...roomForm, kodeRuang: e.target.value })} placeholder="Contoh: R-001" /></Field>
              <Field label="Nama ruang" required><input value={roomForm.namaRuang} onChange={(e) => setRoomForm({ ...roomForm, namaRuang: e.target.value })} placeholder="Contoh: Ruang Kelas VII" /></Field>
              <Field label="Jenis ruang"><select value={roomForm.jenisRuang} onChange={(e) => setRoomForm({ ...roomForm, jenisRuang: e.target.value })}>{["Ruang Kelas", "Ruang Guru", "Kepala Sekolah", "Perpustakaan", "Laboratorium", "Toilet", "Gudang", "Aula", "Lainnya"].map((v) => <option key={v}>{v}</option>)}</select></Field>
              <Field label="Luas (m²)"><input type="number" min="0" value={roomForm.luas} onChange={(e) => setRoomForm({ ...roomForm, luas: e.target.value })} /></Field>
              <Field label="Kapasitas orang"><input type="number" min="0" value={roomForm.kapasitas} onChange={(e) => setRoomForm({ ...roomForm, kapasitas: e.target.value })} /></Field>
              <Field label="Kondisi"><select value={roomForm.kondisi} onChange={(e) => setRoomForm({ ...roomForm, kondisi: e.target.value })}>{["Baik", "Rusak Ringan", "Rusak Berat"].map((v) => <option key={v}>{v}</option>)}</select></Field>
              <Field label="Keterangan"><textarea rows="2" value={roomForm.keterangan} onChange={(e) => setRoomForm({ ...roomForm, keterangan: e.target.value })} /></Field>
            </div>}

            {activeTab === "pemeliharaan" && <div className="sarpras-form-grid">
              <Field label="Aset" required><select value={maintenanceForm.asetId} onChange={(e) => setMaintenanceForm({ ...maintenanceForm, asetId: e.target.value })}><option value="">Pilih aset</option>{assets.map((item) => <option key={item.id} value={item.id}>{item.namaAset}{item.kodeInventaris ? ` (${item.kodeInventaris})` : ""}</option>)}</select></Field>
              <Field label="Tanggal" required><input type="date" value={maintenanceForm.tanggal} onChange={(e) => setMaintenanceForm({ ...maintenanceForm, tanggal: e.target.value })} /></Field>
              <Field label="Jenis pemeliharaan"><select value={maintenanceForm.jenisPemeliharaan} onChange={(e) => setMaintenanceForm({ ...maintenanceForm, jenisPemeliharaan: e.target.value })}>{["Perawatan", "Perbaikan", "Pemeriksaan", "Penggantian"].map((v) => <option key={v}>{v}</option>)}</select></Field>
              <Field label="Biaya (Rp)"><input type="number" min="0" value={maintenanceForm.biaya} onChange={(e) => setMaintenanceForm({ ...maintenanceForm, biaya: e.target.value })} /></Field>
              <Field label="Status"><select value={maintenanceForm.statusPemeliharaan} onChange={(e) => setMaintenanceForm({ ...maintenanceForm, statusPemeliharaan: e.target.value })}>{["Diajukan", "Diproses", "Selesai", "Ditunda"].map((v) => <option key={v}>{v}</option>)}</select></Field>
              <Field label="Uraian pekerjaan" required><textarea rows="3" value={maintenanceForm.uraian} onChange={(e) => setMaintenanceForm({ ...maintenanceForm, uraian: e.target.value })} /></Field>
            </div>}

            <div className="sarpras-form-actions"><button type="button" className="sarpras-secondary" onClick={resetForm}>Batal</button><button type="submit" className="sarpras-primary" disabled={saving}><Save size={16} />{saving ? "Menyimpan..." : "Simpan data"}</button></div>
          </form>
        )}

        {activeMenu !== "barang" && (loading ? <div className="sarpras-empty"><RefreshCw className="sarpras-spin" size={24} />Memuat data Sarpras...</div> : (
          <div className="sarpras-table-wrap">
            {activeTab === "ruang" && <table className="sarpras-table"><thead><tr><th>Kode</th><th>Nama ruang</th><th>Jenis</th><th>Luas</th><th>Kapasitas</th><th>Kondisi</th><th>Aksi</th></tr></thead><tbody>
              {filteredRooms.map((item) => <tr key={item.id}><td>{item.kodeRuang}</td><td><strong>{item.namaRuang}</strong></td><td>{item.jenisRuang}</td><td>{item.luas} m²</td><td>{item.kapasitas} orang</td><td>{item.kondisi}</td><td><div className="sarpras-row-actions"><button title="Edit" onClick={() => startEditRoom(item)}><Pencil size={16} /></button><button title="Arsipkan" onClick={() => handleArchive(COLLECTIONS.ruang, item.id)}><Archive size={16} /></button></div></td></tr>)}
            </tbody></table>}

            {activeTab === "pemeliharaan" && <table className="sarpras-table"><thead><tr><th>Tanggal</th><th>Aset</th><th>Jenis</th><th>Biaya</th><th>Status</th><th>Aksi</th></tr></thead><tbody>
              {filteredMaintenance.map((item) => <tr key={item.id}><td>{item.tanggal}</td><td><strong>{item.namaAsetSnapshot}</strong><small>{item.kodeInventarisSnapshot || "Aset kelompok"}</small></td><td>{item.jenisPemeliharaan}</td><td>{formatCurrency(item.biaya)}</td><td><span className="sarpras-pill">{item.statusPemeliharaan}</span></td><td><div className="sarpras-row-actions"><button title="Edit" onClick={() => startEditMaintenance(item)}><Pencil size={16} /></button><button title="Arsipkan" onClick={() => handleArchive(COLLECTIONS.pemeliharaan, item.id)}><Archive size={16} /></button></div></td></tr>)}
            </tbody></table>}

            {activeTab === "arsip" && <table className="sarpras-table"><thead><tr><th>Jenis data</th><th>Nama / identitas</th><th>Kode / referensi</th><th>Detail</th><th>Status</th></tr></thead><tbody>
              {archivedAssets.map((item) => <tr key={`aset-${item.id}`}><td>Aset</td><td><strong>{item.namaAset}</strong></td><td>{item.kodeInventaris || "—"}</td><td>{item.jumlah} {item.satuan} · {item.modelPencatatan}</td><td><span className="sarpras-pill archived">Diarsipkan</span></td></tr>)}
              {archivedRooms.map((item) => <tr key={`ruang-${item.id}`}><td>Ruangan</td><td><strong>{item.namaRuang}</strong></td><td>{item.kodeRuang}</td><td>{item.jenisRuang}</td><td><span className="sarpras-pill archived">Diarsipkan</span></td></tr>)}
              {archivedCategories.map((item) => <tr key={`kategori-${item.id}`}><td>Kategori</td><td><strong>{item.namaKategori}</strong></td><td>{item.kodeKategori}</td><td>{item.deskripsi || "—"}</td><td><span className="sarpras-pill archived">Diarsipkan</span></td></tr>)}
              {archivedMaintenance.map((item) => <tr key={`pemeliharaan-${item.id}`}><td>Pemeliharaan</td><td><strong>{item.namaAsetSnapshot}</strong></td><td>{item.kodeInventarisSnapshot || "—"}</td><td>{item.tanggal} · {item.jenisPemeliharaan}</td><td><span className="sarpras-pill archived">Diarsipkan</span></td></tr>)}
            </tbody></table>}

            {((activeTab === "ruang" && filteredRooms.length === 0) || (activeTab === "pemeliharaan" && filteredMaintenance.length === 0) || (activeTab === "arsip" && archivedAssets.length + archivedRooms.length + archivedCategories.length + archivedMaintenance.length === 0)) && <div className="sarpras-empty"><Boxes size={28} /><strong>Belum ada data</strong><span>Tambahkan data pertama untuk mulai mengelola {currentTitle.toLowerCase()}.</span></div>}
          </div>
        ))}
      </div>}
      {!showWorkspace && activeMenu !== "dashboard" && (
        <section className="sarpras-placeholder">
          <div className="sarpras-placeholder-icon"><ClipboardList size={29}/></div>
          <span>TAHAP PENGEMBANGAN</span>
          <h2>{currentTitle}</h2>
          <p>Struktur menu sudah disiapkan. Fitur ini akan diaktifkan setelah skema data, relasi antarbarang dan ruangan, validasi, serta hak aksesnya selesai dirancang.</p>
          <div className="sarpras-placeholder-actions">
            <button className="sarpras-secondary" onClick={() => handleNavigation({ id: "barang", view: "aset" })}><Package size={16}/> Buka Data Barang</button>
            <button className="sarpras-primary" onClick={() => handleNavigation({ id: "ruang", view: "ruang" })}><DoorOpen size={16}/> Buka Data Ruangan</button>
          </div>
        </section>
      )}
      <p className="sarpras-footnote">Data Sarpras dipisahkan berdasarkan identitas sekolah. Pengarsipan tidak menghapus data secara permanen.</p>
        </section>
      </main>
    </section>
  );
}

export default SarprasModule;
