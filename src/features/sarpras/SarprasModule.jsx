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
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
} from "lucide-react";
import DataBarang from "./DataBarang";
import KebutuhanBarangPerRuangan from "./KebutuhanBarangPerRuangan";
import { auth } from "../../config/firebase";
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
  kategori: "Peralatan Pendidikan",
  jumlah: "1",
  satuan: "unit",
  kondisi: "Baik",
  statusAset: "Aktif",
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

const DRIVE_RESOURCE = "sarpras_documents";
const API_BASE = (import.meta.env.VITE_ONESAY_DRIVE_API_URL || (import.meta.env.PROD ? "https://onesay-api-743d74fe.reverhost.com" : "http://localhost:8080")).replace(/\/$/, "");
const MAX_ASSET_FILE_SIZE = 20 * 1024 * 1024;
const ALLOWED_ASSET_FILE_TYPES = ["application/pdf", "image/jpeg", "image/png", "image/webp"];

async function uploadAssetDocument(file) {
  const user = auth.currentUser;
  if (!user) throw new Error("Sesi login berakhir. Silakan login kembali.");
  if (!ALLOWED_ASSET_FILE_TYPES.includes(file.type)) throw new Error("Format berkas harus PDF, JPG, PNG, atau WEBP.");
  if (file.size <= 0 || file.size > MAX_ASSET_FILE_SIZE) throw new Error("Ukuran berkas maksimal 20 MB.");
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

async function removeAssetDocument(fileId) {
  const user = auth.currentUser;
  if (!user || !fileId) return;
  const response = await fetch(`${API_BASE}/files/${DRIVE_RESOURCE}/${encodeURIComponent(fileId)}`, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${await user.getIdToken()}` },
  });
  if (!response.ok) throw new Error(`Penghapusan berkas lama gagal (HTTP ${response.status}).`);
}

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
  const [roomTypeFilter, setRoomTypeFilter] = useState("Semua Ruang");
  const [roomPage, setRoomPage] = useState(1);
  const ROOM_PAGE_SIZE = 10;
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [assetForm, setAssetForm] = useState(EMPTY_ASSET);
  const [assetFiles, setAssetFiles] = useState([]);
  const [assetExistingFiles, setAssetExistingFiles] = useState([]);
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
    return assets.filter((item) => {
      const room = rooms.find((entry) => entry.id === item.ruangId);
      return [
        item.kodeInventaris,
        item.namaAset,
        item.kategori,
        item.kondisi,
        item.sumberDana,
        room?.kodeRuang,
        room?.namaRuang,
        room?.jenisRuang,
      ].some((value) => String(value || "").toLowerCase().includes(keyword));
    });
  }, [assets, rooms, search]);

  const filteredRooms = useMemo(() => {
    const keyword = search.trim().toLowerCase();
    const codeCollator = new Intl.Collator("id", { numeric: true, sensitivity: "base" });

    return rooms
      .filter((item) => {
        const matchesType = roomTypeFilter === "Semua Ruang" || item.jenisRuang === roomTypeFilter;
        const matchesKeyword = !keyword || [item.kodeRuang, item.namaRuang, item.jenisRuang]
          .some((value) => String(value || "").toLowerCase().includes(keyword));
        return matchesType && matchesKeyword;
      })
      .sort((a, b) => {
        const codeA = String(a.kodeRuang || "").trim();
        const codeB = String(b.kodeRuang || "").trim();
        // Kode kosong ditempatkan paling akhir; kode campuran diurutkan secara alami (R-2 sebelum R-10).
        if (!codeA && codeB) return 1;
        if (codeA && !codeB) return -1;
        return codeCollator.compare(codeA, codeB)
          || codeCollator.compare(String(a.namaRuang || ""), String(b.namaRuang || ""));
      });
  }, [rooms, search, roomTypeFilter]);

  const roomPageCount = Math.max(1, Math.ceil(filteredRooms.length / ROOM_PAGE_SIZE));
  const safeRoomPage = Math.min(roomPage, roomPageCount);
  const paginatedRooms = useMemo(() => {
    const startIndex = (safeRoomPage - 1) * ROOM_PAGE_SIZE;
    return filteredRooms.slice(startIndex, startIndex + ROOM_PAGE_SIZE);
  }, [filteredRooms, safeRoomPage]);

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
    setAssetFiles([]);
    setAssetExistingFiles([]);
    setRoomForm(EMPTY_ROOM);
    setMaintenanceForm(EMPTY_MAINTENANCE);
    setEditingId(null);
    setShowForm(false);
  };

  const startCreate = () => {
    resetForm();
    setAssetFiles([]);
    setAssetExistingFiles([]);
    setNotice("");
    setError("");
    setShowForm(true);
  };

  const startEditAsset = (item) => {
    setNotice("");
    setError("");
    setEditingId(item.id);
    setAssetFiles([]);
    const savedFiles = Array.isArray(item.attachments) && item.attachments.length
      ? item.attachments
      : (item.fileId ? [{ fileId: item.fileId, fileName: item.fileName || item.originalName || "Berkas tersimpan", originalName: item.originalName || item.fileName || "Berkas tersimpan", mimeType: item.mimeType || "", fileSize: item.fileSize || 0 }] : []);
    setAssetExistingFiles(savedFiles);
    setAssetForm({
      modelPencatatan: item.modelPencatatan || "individual",
      kodeInventaris: item.kodeInventaris || "",
      namaAset: item.namaAset || "",
      kategori: item.kategori || "Lainnya",
      jumlah: String(item.jumlah ?? 1),
      satuan: item.satuan || "unit",
      kondisi: item.kondisi || "Baik",
      statusAset: item.statusAset || "Aktif",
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
    const newlyUploadedAssetFiles = [];
    let assetRecordSaved = false;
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
        if (assetExistingFiles.length + assetFiles.length > 20) {
          throw new Error("Maksimal 20 lampiran untuk satu data barang.");
        }
        for (const file of assetFiles) newlyUploadedAssetFiles.push(await uploadAssetDocument(file));
        const allAttachments = [...assetExistingFiles, ...newlyUploadedAssetFiles];
        const fileMetadata = allAttachments[0] || {};
        payload = {
          modelPencatatan: assetForm.modelPencatatan,
          kodeInventaris: isIndividual ? assetForm.kodeInventaris.trim() : "",
          namaAset: assetForm.namaAset.trim(),
          kategori: assetForm.kategori,
          jumlah: isIndividual ? 1 : Number(assetForm.jumlah),
          satuan: assetForm.satuan.trim() || "unit",
          kondisi: assetForm.kondisi,
          statusAset: assetForm.statusAset,
          ruangId: assetForm.ruangId,
          tanggalPerolehan: assetForm.tanggalPerolehan,
          sumberDana: assetForm.sumberDana,
          keterangan: assetForm.keterangan.trim(),
          fileId: fileMetadata.fileId || "",
          fileName: fileMetadata.fileName || "",
          originalName: fileMetadata.originalName || "",
          mimeType: fileMetadata.mimeType || "",
          fileSize: Number(fileMetadata.fileSize || 0),
          attachments: allAttachments,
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
        if (activeTab === "aset") assetRecordSaved = true;
        setNotice(activeTab === "aset" ? "Perubahan barang berhasil disimpan." : "Data Sarpras berhasil diperbarui.");
      } else {
        await createRecord(collectionName, payload);
        if (activeTab === "aset") assetRecordSaved = true;
        setNotice(activeTab === "aset" ? "Barang baru berhasil ditambahkan." : "Data Sarpras berhasil ditambahkan.");
      }
      await loadData();
      if (activeTab === "aset" && !editingId) {
        setAssetForm(EMPTY_ASSET);
        setAssetFiles([]);
        setAssetExistingFiles([]);
      } else if (activeTab === "aset" && editingId && newlyUploadedAssetFiles.length) {
        setAssetExistingFiles((current) => [...current, ...newlyUploadedAssetFiles]);
        setAssetFiles([]);
      } else if (activeTab !== "aset") {
        resetForm();
      }
    } catch (err) {
      if (newlyUploadedAssetFiles.length && !assetRecordSaved) {
        for (const uploaded of newlyUploadedAssetFiles) {
          try { await removeAssetDocument(uploaded.fileId); } catch (cleanupError) { console.warn("Berkas unggahan gagal dibersihkan:", cleanupError); }
        }
      }
      console.error("Gagal menyimpan data Sarpras:", err);
      const rawMessage = String(err?.message || "");
      const permissionMessage = /permission-denied|missing or insufficient permissions/i.test(rawMessage)
        ? "Firestore menolak penyimpanan data barang atau metadata lampiran. Pastikan Firestore Rules untuk sarpras_aset sudah diperbarui agar mengizinkan metadata lampiran yang tervalidasi."
        : rawMessage;
      setError(permissionMessage || "Gagal menyimpan data Sarpras.");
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
    try {
      await deleteRecord(collectionName, itemId);
      setNotice("Data berhasil dipindahkan ke arsip.");
      await loadData();
      return true;
    } catch (err) {
      setError(err?.message || "Gagal mengarsipkan data.");
      return false;
    }
  };

  const activeCount = assets.length;
  const individualCount = assets.filter((item) => item.modelPencatatan === "individual").length;
  const groupCount = assets.filter((item) => item.modelPencatatan === "kelompok").length;
  const totalUnits = assets.reduce((sum, item) => sum + Number(item.jumlah || 0), 0);
  const archivedRecords = [
    ...archivedAssets.map((item) => ({
      id: `aset-${item.id}`, type: "Aset", name: item.namaAset || "Tanpa nama",
      code: item.kodeInventaris || "—",
      detail: `${item.jumlah || 0} ${item.satuan || "unit"} · ${item.modelPencatatan || "—"}`,
    })),
    ...archivedRooms.map((item) => ({
      id: `ruang-${item.id}`, type: "Ruangan", name: item.namaRuang || "Tanpa nama",
      code: item.kodeRuang || "—", detail: item.jenisRuang || "—",
    })),
    ...archivedCategories.map((item) => ({
      id: `kategori-${item.id}`, type: "Kategori", name: item.namaKategori || "Tanpa nama",
      code: item.kodeKategori || "—", detail: item.deskripsi || "Tidak ada deskripsi",
    })),
    ...archivedMaintenance.map((item) => ({
      id: `pemeliharaan-${item.id}`, type: "Pemeliharaan", name: item.namaAsetSnapshot || "Aset",
      code: item.kodeInventarisSnapshot || "—",
      detail: [item.tanggal, item.jenisPemeliharaan].filter(Boolean).join(" · ") || "—",
    })),
  ];
  const archiveKeyword = search.trim().toLowerCase();
  const filteredArchivedRecords = archivedRecords.filter((item) =>
    [item.type, item.name, item.code, item.detail].some((value) => String(value || "").toLowerCase().includes(archiveKeyword))
  );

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

      {!(showForm && activeTab === "aset") && notice && <div className="sarpras-alert success"><CheckCircle2 size={17} />{notice}<button onClick={() => setNotice("")}><X size={16} /></button></div>}
      {!(showForm && activeTab === "aset") && error && <div className="sarpras-alert error"><AlertTriangle size={17} />{error}<button onClick={() => setError("")}><X size={16} /></button></div>}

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
            <label className="sarpras-search"><Search size={17} /><input value={search} onChange={(e) => { setSearch(e.target.value); setRoomPage(1); }} placeholder={activeTab === "arsip" ? "Cari arsip..." : "Cari data..."} /></label>
            {activeTab === "ruang" && <select
              className="sarpras-room-filter"
              aria-label="Filter jenis ruang"
              value={roomTypeFilter}
              onChange={(e) => { setRoomTypeFilter(e.target.value); setRoomPage(1); }}
            >
              {["Semua Ruang", "Ruang Kelas", "Ruang Guru", "Kepala Sekolah", "Perpustakaan", "Laboratorium", "Toilet", "Gudang", "Aula", "Tata Usaha", "UKS", "Kesenian/Seni", "Lobby", "Pantry/Dapur", "Ibadah", "Lainnya"].map((type) => (
                <option key={type} value={type}>{type === "Semua Ruang" ? "Pilih Jenis Ruang · Semua Ruang" : type}</option>
              ))}
            </select>}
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

        {showForm && activeTab === "aset" && (
          <div className="s9-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !saving) resetForm(); }}>
            <form className="s9-asset-modal" onSubmit={handleSave} role="dialog" aria-modal="true" aria-labelledby="s9-asset-modal-title">
              <div className="s9-asset-modal-header">
                <div className="s9-asset-modal-mark"><Package size={21} /></div>
                <div className="s9-asset-modal-heading">
                  <span>ONESAY · INVENTARIS SEKOLAH</span>
                  <h2 id="s9-asset-modal-title">{editingId ? "Edit Barang" : "Tambah Barang"}</h2>
                  <p>Lengkapi informasi barang. Kolom bertanda * wajib diisi.</p>
                </div>
                <button type="button" className="s9-icon-button" aria-label="Tutup modal" onClick={resetForm} disabled={saving}><X size={19} /></button>
              </div>
              {notice && <div className="s9-modal-message success"><CheckCircle2 size={17} /><span>{notice}</span><button type="button" aria-label="Tutup notifikasi" onClick={() => setNotice("")}><X size={15} /></button></div>}
              {error && <div className="s9-modal-message error"><AlertTriangle size={17} /><span>{error}</span><button type="button" aria-label="Tutup notifikasi" onClick={() => setError("")}><X size={15} /></button></div>}
              <div className="s9-asset-modal-body">
                <div className="s9-asset-section-heading"><strong>Informasi Barang</strong><span>Data identitas, klasifikasi, kondisi, dan penempatan aset.</span></div>
                <div className="s9-asset-upload-panel s9-multi-upload-panel">
                  <div className="s9-asset-upload-copy"><strong>Foto atau Dokumen Barang</strong><span>Pilih beberapa gambar dan/atau PDF sekaligus. Maksimal 20 MB per berkas.</span></div>
                  <label className="s9-asset-dropzone">
                    <input type="file" multiple accept="application/pdf,image/jpeg,image/png,image/webp" disabled={saving} onChange={(event) => { const selected = Array.from(event.target.files || []); setAssetFiles((current) => [...current, ...selected]); event.target.value = ""; setError(""); setNotice(""); }} />
                    <span className="s9-asset-upload-icon"><Plus size={20}/></span>
                    <span className="s9-asset-upload-text"><strong>{assetFiles.length ? `${assetFiles.length} berkas baru dipilih` : "Pilih beberapa gambar atau PDF"}</strong><small>{assetExistingFiles.length} berkas tersimpan · {assetFiles.length} berkas baru menunggu unggah</small></span>
                    <span className="s9-asset-upload-action">Tambah berkas</span>
                  </label>
                  {(assetExistingFiles.length > 0 || assetFiles.length > 0) && <div className="s9-asset-file-list">
                    {assetExistingFiles.map((file, index) => <div className="s9-asset-file-chip" key={`saved-${file.fileId || index}`}><span>{file.originalName || file.fileName || `Lampiran ${index + 1}`}</span><small>Tersimpan</small></div>)}
                    {assetFiles.map((file, index) => <div className="s9-asset-file-chip pending" key={`new-${index}-${file.name}-${file.size}`}><span>{file.name}</span><small>{(file.size / 1024 / 1024).toFixed(2)} MB · Baru</small><button type="button" onClick={() => setAssetFiles((current) => current.filter((_, fileIndex) => fileIndex !== index))} disabled={saving} aria-label={`Hapus pilihan ${file.name}`}><X size={13}/></button></div>)}
                  </div>}
                </div>
                <div className="sarpras-form-grid s9-asset-fields">
                <Field label="Model pencatatan" required><select value={assetForm.modelPencatatan} onChange={(e) => setAssetForm({ ...assetForm, modelPencatatan: e.target.value, jumlah: e.target.value === "individual" ? "1" : assetForm.jumlah, kodeInventaris: e.target.value === "kelompok" ? "" : assetForm.kodeInventaris })}><option value="individual">Individual (per barang)</option><option value="kelompok">Kelompok (berdasarkan jumlah)</option></select></Field>
                <Field label="Nama aset" required><input value={assetForm.namaAset} onChange={(e) => setAssetForm({ ...assetForm, namaAset: e.target.value })} placeholder="Contoh: Laptop Acer" /></Field>
                <Field label="Kode inventaris" required={assetForm.modelPencatatan === "individual"}><input value={assetForm.kodeInventaris} disabled={assetForm.modelPencatatan === "kelompok"} onChange={(e) => setAssetForm({ ...assetForm, kodeInventaris: e.target.value })} placeholder={assetForm.modelPencatatan === "kelompok" ? "Tidak diperlukan untuk kelompok" : "Contoh: INV-2026-0001"} /></Field>
                <Field label="Kategori"><select value={assetForm.kategori} onChange={(e) => setAssetForm({ ...assetForm, kategori: e.target.value })}>{[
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
                  ...(assetForm.kategori && ![
                    "Perabot", "Peralatan Pendidikan", "Media Pendidikan",
                    "Buku, Buku Elektronik, dan Repositori",
                    "Sarana Teknologi Informasi dan Komunikasi",
                    "Instrumentasi Eksperimen", "Sarana Olahraga",
                    "Sarana Berkesenian", "Sarana Fasilitas Umum",
                    "Bahan Habis Pakai",
                    "Sarana Pemeliharaan, Keselamatan, dan Keamanan",
                  ].includes(assetForm.kategori) ? [assetForm.kategori] : []),
                ].map((v) => <option key={v} value={v}>{v}</option>)}</select></Field>
                <Field label="Jumlah" required><input type="number" min="1" value={assetForm.modelPencatatan === "individual" ? 1 : assetForm.jumlah} disabled={assetForm.modelPencatatan === "individual"} onChange={(e) => setAssetForm({ ...assetForm, jumlah: e.target.value })} /></Field>
                <Field label="Satuan"><input value={assetForm.satuan} onChange={(e) => setAssetForm({ ...assetForm, satuan: e.target.value })} placeholder="unit / buah / set" /></Field>
                <Field label="Kondisi"><select value={assetForm.kondisi} onChange={(e) => setAssetForm({ ...assetForm, kondisi: e.target.value })}>{["Baik", "Rusak Ringan", "Rusak Berat"].map((v) => <option key={v}>{v}</option>)}</select></Field>
                <Field label="Status aset"><select value={assetForm.statusAset} onChange={(e) => setAssetForm({ ...assetForm, statusAset: e.target.value })}>{["Aktif", "Dipinjam", "Dalam Perbaikan", "Tidak Aktif"].map((v) => <option key={v}>{v}</option>)}</select></Field>
                <Field label="Ruangan">
                  <select
                    value={assetForm.ruangId}
                    onChange={(e) => setAssetForm({ ...assetForm, ruangId: e.target.value })}
                  >
                    <option value="">Belum ditentukan</option>
                    {rooms.map((room) => (
                      <option key={room.id} value={room.id}>
                        {room.jenisRuang || "Jenis tidak ditentukan"} — {room.namaRuang}
                        {room.kodeRuang ? ` (${room.kodeRuang})` : ""}
                      </option>
                    ))}
                    {assetForm.ruangId && !rooms.some((room) => room.id === assetForm.ruangId) && (
                      <option value={assetForm.ruangId}>Ruangan sebelumnya tidak aktif</option>
                    )}
                  </select>
                </Field>
                <Field label="Tanggal perolehan"><input type="date" value={assetForm.tanggalPerolehan} onChange={(e) => setAssetForm({ ...assetForm, tanggalPerolehan: e.target.value })} /></Field>
                <Field label="Sumber dana"><select value={assetForm.sumberDana} onChange={(e) => setAssetForm({ ...assetForm, sumberDana: e.target.value })}>{["BOS", "APBD", "APBN", "Hibah", "Komite", "Lainnya"].map((v) => <option key={v}>{v}</option>)}</select></Field>
                <Field label="Keterangan"><textarea value={assetForm.keterangan} onChange={(e) => setAssetForm({ ...assetForm, keterangan: e.target.value })} rows="2" /></Field>
                </div>
              </div>
              <div className="s9-asset-modal-actions">
                <button type="button" className="sarpras-secondary" onClick={resetForm} disabled={saving}>Tutup</button>
                <button type="submit" className="sarpras-primary" disabled={saving}><Save size={16} />{saving ? "Menyimpan..." : editingId ? "Simpan perubahan" : "Simpan barang"}</button>
              </div>
            </form>
          </div>
        )}

        {showForm && activeTab === "ruang" && (
          <div
            className="s9-room-modal-backdrop"
            role="presentation"
            onMouseDown={(event) => { if (event.target === event.currentTarget && !saving) resetForm(); }}
          >
            <form className="s9-room-modal" onSubmit={handleSave} role="dialog" aria-modal="true" aria-labelledby="s9-room-modal-title">
              <div className="s9-room-modal-header">
                <div className="s9-room-modal-mark"><Building2 size={21} /></div>
                <div className="s9-room-modal-heading">
                  <span>ONESAY · MANAJEMEN SARANA PRASARANA</span>
                  <h2 id="s9-room-modal-title">{editingId ? "Edit Data Ruangan" : "Tambah Data Ruangan"}</h2>
                  <p>{editingId ? "Perbarui informasi ruangan dengan teliti." : "Lengkapi informasi ruangan untuk inventaris sekolah."}</p>
                </div>
                <button type="button" className="s9-room-modal-close" aria-label="Tutup modal" onClick={resetForm} disabled={saving}><X size={19} /></button>
              </div>
              <div className="s9-room-modal-body">
                <div className="sarpras-form-grid">
              <Field label="Kode ruang" required><input value={roomForm.kodeRuang} onChange={(e) => setRoomForm({ ...roomForm, kodeRuang: e.target.value })} placeholder="Contoh: R-001" /></Field>
              <Field label="Nama ruang" required><input value={roomForm.namaRuang} onChange={(e) => setRoomForm({ ...roomForm, namaRuang: e.target.value })} placeholder="Contoh: Ruang Kelas VII" /></Field>
              <Field label="Jenis ruang"><select value={roomForm.jenisRuang} onChange={(e) => setRoomForm({ ...roomForm, jenisRuang: e.target.value })}>{["Ruang Kelas", "Ruang Guru", "Kepala Sekolah", "Perpustakaan", "Laboratorium", "Toilet", "Gudang", "Aula", "Tata Usaha", "UKS", "Kesenian/Seni", "Lobby", "Pantry/Dapur", "Ibadah", "Lainnya"].map((v) => <option key={v}>{v}</option>)}</select></Field>
              <Field label="Luas (m²)"><input type="number" min="0" value={roomForm.luas} onChange={(e) => setRoomForm({ ...roomForm, luas: e.target.value })} /></Field>
              <Field label="Kapasitas orang"><input type="number" min="0" value={roomForm.kapasitas} onChange={(e) => setRoomForm({ ...roomForm, kapasitas: e.target.value })} /></Field>
              <Field label="Kondisi"><select value={roomForm.kondisi} onChange={(e) => setRoomForm({ ...roomForm, kondisi: e.target.value })}>{["Baik", "Rusak Ringan", "Rusak Berat"].map((v) => <option key={v}>{v}</option>)}</select></Field>
              <Field label="Keterangan"><textarea rows="2" value={roomForm.keterangan} onChange={(e) => setRoomForm({ ...roomForm, keterangan: e.target.value })} /></Field>
                </div>
              <div className="sarpras-form-actions s9-room-modal-actions"><button type="button" className="sarpras-secondary" onClick={resetForm} disabled={saving}>Batal</button><button type="submit" className="sarpras-primary" disabled={saving}><Save size={16} />{saving ? "Menyimpan..." : editingId ? "Simpan perubahan" : "Simpan ruangan"}</button></div>
              </div>
            </form>
          </div>
        )}

        {showForm && activeTab === "pemeliharaan" && (
          <form className="sarpras-form" onSubmit={handleSave}>
            <div className="sarpras-form-heading"><div><h3>{editingId ? "Ubah" : "Tambah"} Pemeliharaan</h3><p>Kolom bertanda * wajib diisi.</p></div><button type="button" onClick={resetForm}><X size={19} /></button></div>
              <div className="sarpras-form-grid">
                <Field label="Aset" required><select value={maintenanceForm.asetId} onChange={(e) => setMaintenanceForm({ ...maintenanceForm, asetId: e.target.value })}><option value="">Pilih aset</option>{assets.map((item) => <option key={item.id} value={item.id}>{item.namaAset}{item.kodeInventaris ? ` (${item.kodeInventaris})` : ""}</option>)}</select></Field>
                <Field label="Tanggal" required><input type="date" value={maintenanceForm.tanggal} onChange={(e) => setMaintenanceForm({ ...maintenanceForm, tanggal: e.target.value })} /></Field>
                <Field label="Jenis pemeliharaan"><select value={maintenanceForm.jenisPemeliharaan} onChange={(e) => setMaintenanceForm({ ...maintenanceForm, jenisPemeliharaan: e.target.value })}>{["Perawatan", "Perbaikan", "Pemeriksaan", "Penggantian"].map((v) => <option key={v}>{v}</option>)}</select></Field>
                <Field label="Biaya (Rp)"><input type="number" min="0" value={maintenanceForm.biaya} onChange={(e) => setMaintenanceForm({ ...maintenanceForm, biaya: e.target.value })} /></Field>
                <Field label="Status"><select value={maintenanceForm.statusPemeliharaan} onChange={(e) => setMaintenanceForm({ ...maintenanceForm, statusPemeliharaan: e.target.value })}>{["Diajukan", "Diproses", "Selesai", "Ditunda"].map((v) => <option key={v}>{v}</option>)}</select></Field>
                <Field label="Uraian pekerjaan" required><textarea rows="3" value={maintenanceForm.uraian} onChange={(e) => setMaintenanceForm({ ...maintenanceForm, uraian: e.target.value })} /></Field>
              </div>
            <div className="sarpras-form-actions"><button type="button" className="sarpras-secondary" onClick={resetForm}>Batal</button><button type="submit" className="sarpras-primary" disabled={saving}><Save size={16} />{saving ? "Menyimpan..." : "Simpan data"}</button></div>
          </form>
        )}

        {activeMenu !== "barang" && (loading ? <div className="sarpras-empty"><RefreshCw className="sarpras-spin" size={24} />Memuat data Sarpras...</div> : (
          <div className="sarpras-table-wrap">
            {activeTab === "ruang" && <table className="sarpras-table"><thead><tr><th>Kode</th><th>Nama ruang</th><th>Jenis</th><th>Luas</th><th>Kapasitas</th><th>Kondisi</th><th>Aksi</th></tr></thead><tbody>
              {paginatedRooms.map((item) => <tr key={item.id}><td>{item.kodeRuang}</td><td><strong>{item.namaRuang}</strong></td><td>{item.jenisRuang}</td><td>{item.luas} m²</td><td>{item.kapasitas} orang</td><td>{item.kondisi}</td><td><div className="sarpras-row-actions"><button title="Edit" onClick={() => startEditRoom(item)}><Pencil size={16} /></button><button title="Arsipkan" onClick={() => handleArchive(COLLECTIONS.ruang, item.id)}><Archive size={16} /></button></div></td></tr>)}
            </tbody></table>}
            {activeTab === "ruang" && filteredRooms.length > 0 && (
              <div className="sarpras-pagination" aria-label="Navigasi halaman data ruangan">
                <div className="sarpras-pagination-info">
                  Menampilkan <strong>{(safeRoomPage - 1) * ROOM_PAGE_SIZE + 1}–{Math.min(safeRoomPage * ROOM_PAGE_SIZE, filteredRooms.length)}</strong> dari <strong>{filteredRooms.length}</strong> ruangan
                </div>
                <div className="sarpras-pagination-controls">
                  <button type="button" className="sarpras-page-button" onClick={() => setRoomPage(1)} disabled={safeRoomPage === 1} aria-label="Halaman pertama" title="Halaman pertama">
                    <ChevronsLeft size={15} />
                  </button>
                  <button type="button" className="sarpras-page-button" onClick={() => setRoomPage((page) => Math.max(1, page - 1))} disabled={safeRoomPage === 1} aria-label="Halaman sebelumnya" title="Halaman sebelumnya">
                    <ChevronLeft size={15} />
                  </button>
                  <span className="sarpras-page-indicator">Halaman <strong>{safeRoomPage}</strong> dari <strong>{roomPageCount}</strong></span>
                  <button type="button" className="sarpras-page-button" onClick={() => setRoomPage((page) => Math.min(roomPageCount, page + 1))} disabled={safeRoomPage === roomPageCount} aria-label="Halaman berikutnya" title="Halaman berikutnya">
                    <ChevronRight size={15} />
                  </button>
                  <button type="button" className="sarpras-page-button" onClick={() => setRoomPage(roomPageCount)} disabled={safeRoomPage === roomPageCount} aria-label="Halaman terakhir" title="Halaman terakhir">
                    <ChevronsRight size={15} />
                  </button>
                </div>
              </div>
            )}

            {activeTab === "pemeliharaan" && <table className="sarpras-table"><thead><tr><th>Tanggal</th><th>Aset</th><th>Jenis</th><th>Biaya</th><th>Status</th><th>Aksi</th></tr></thead><tbody>
              {filteredMaintenance.map((item) => <tr key={item.id}><td>{item.tanggal}</td><td><strong>{item.namaAsetSnapshot}</strong><small>{item.kodeInventarisSnapshot || "Aset kelompok"}</small></td><td>{item.jenisPemeliharaan}</td><td>{formatCurrency(item.biaya)}</td><td><span className="sarpras-pill">{item.statusPemeliharaan}</span></td><td><div className="sarpras-row-actions"><button title="Edit" onClick={() => startEditMaintenance(item)}><Pencil size={16} /></button><button title="Arsipkan" onClick={() => handleArchive(COLLECTIONS.pemeliharaan, item.id)}><Archive size={16} /></button></div></td></tr>)}
            </tbody></table>}

            {activeTab === "arsip" && (
              <section className="sarpras-archive-view">
                <div className="sarpras-archive-intro">
                  <div className="sarpras-archive-intro-icon"><Archive size={24} /></div>
                  <div className="sarpras-archive-intro-copy">
                    <span className="sarpras-archive-kicker">PUSAT RIWAYAT DATA</span>
                    <h2>Arsip Aset Sekolah</h2>
                    <p>Seluruh data yang diarsipkan tetap tersimpan dan dapat ditinjau kembali. Pengarsipan tidak menghapus data secara permanen.</p>
                  </div>
                  <div className="sarpras-archive-total"><strong>{archivedRecords.length}</strong><span>Total arsip</span></div>
                </div>

                <div className="sarpras-archive-stats">
                  <article className="sarpras-archive-stat">
                    <span className="sarpras-archive-stat-icon asset"><Package size={18} /></span>
                    <div><small>Aset barang</small><strong>{archivedAssets.length}</strong></div>
                  </article>
                  <article className="sarpras-archive-stat">
                    <span className="sarpras-archive-stat-icon room"><Building2 size={18} /></span>
                    <div><small>Data ruangan</small><strong>{archivedRooms.length}</strong></div>
                  </article>
                  <article className="sarpras-archive-stat">
                    <span className="sarpras-archive-stat-icon category"><Boxes size={18} /></span>
                    <div><small>Kategori</small><strong>{archivedCategories.length}</strong></div>
                  </article>
                  <article className="sarpras-archive-stat">
                    <span className="sarpras-archive-stat-icon maintenance"><ClipboardList size={18} /></span>
                    <div><small>Pemeliharaan</small><strong>{archivedMaintenance.length}</strong></div>
                  </article>
                </div>

                <div className="sarpras-archive-list-heading">
                  <div><span>REKAM JEJAK INVENTARIS</span><h3>Daftar arsip</h3><p>Menampilkan {filteredArchivedRecords.length} dari {archivedRecords.length} data tersimpan.</p></div>
                  <span className="sarpras-archive-retention"><CheckCircle2 size={15} /> Data tetap terjaga</span>
                </div>

                {filteredArchivedRecords.length > 0 ? (
                  <div className="sarpras-table-wrap sarpras-archive-table-wrap">
                    <table className="sarpras-table sarpras-archive-table">
                      <thead><tr><th>Jenis data</th><th>Nama / identitas</th><th>Kode / referensi</th><th>Detail</th><th>Status</th></tr></thead>
                      <tbody>{filteredArchivedRecords.map((item) => (
                        <tr key={item.id}>
                          <td><span className={`sarpras-archive-type ${item.type.toLowerCase()}`}>{item.type}</span></td>
                          <td><strong>{item.name}</strong></td>
                          <td><span className="sarpras-archive-code">{item.code}</span></td>
                          <td>{item.detail}</td>
                          <td><span className="sarpras-pill archived">Diarsipkan</span></td>
                        </tr>
                      ))}</tbody>
                    </table>
                  </div>
                ) : (
                  <div className="sarpras-archive-empty">
                    <div className="sarpras-archive-empty-orbit"><Archive size={27} /></div>
                    <strong>{archivedRecords.length ? "Arsip tidak ditemukan" : "Belum ada data arsip"}</strong>
                    <p>{archivedRecords.length ? "Coba gunakan kata kunci pencarian yang berbeda." : "Data yang diarsipkan dari Data Barang, Data Ruangan, kategori, dan pemeliharaan akan muncul di sini."}</p>
                    {archiveKeyword && <button type="button" className="sarpras-secondary" onClick={() => setSearch("")}>Hapus pencarian</button>}
                  </div>
                )}
              </section>
            )}

            {((activeTab === "ruang" && filteredRooms.length === 0) || (activeTab === "pemeliharaan" && filteredMaintenance.length === 0)) && <div className="sarpras-empty"><Boxes size={28} /><strong>Belum ada data</strong><span>Tambahkan data pertama untuk mulai mengelola {currentTitle.toLowerCase()}.</span></div>}
          </div>
        ))}
      </div>}
      {activeMenu === "kebutuhan" && (
        <KebutuhanBarangPerRuangan onNavigate={handleNavigation} assets={assets} rooms={rooms} loading={loading} />
      )}
      {!showWorkspace && activeMenu !== "dashboard" && activeMenu !== "kebutuhan" && (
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
