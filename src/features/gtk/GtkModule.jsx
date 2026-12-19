
import { useEffect, useMemo, useState } from "react";
import {
  getRecords,
  createRecord,
  updateRecord,
  deleteRecord,
} from "../../services/firestoreService";
import {
  ArrowLeft,
  Users,
  UserPlus,
  Search,
  RefreshCw,
  Download,
  Pencil,
  X,
  Save,
  UserRound,
  BriefcaseBusiness,
  GraduationCap,
  ShieldCheck,
  Database,
  CircleCheck,
  Clock3,
  AlertCircle,
  Settings2,
  Eye,
  EyeOff,
  Wifi,
  WifiOff,
  KeyRound,
  Server,
  LayoutDashboard,
  ClipboardList,
  Folder,
  CalendarCheck,
  BookOpen,
  ChartColumn,
  Settings,
  Menu,
  ChevronRight,
  Trash2,
  FileBadge,
} from "lucide-react";
import "./gtk.css";

const emptyForm = {
  nama: "",
  nip: "",
  jabatan: "",
  status: "PNS",
  pendidikan: "S1",
};

function GtkModule({ onBack }) {
  const [gtkData, setGtkData] = useState([]);
  const [activeSection, setActiveSection] = useState("dashboard");
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [loadingData, setLoadingData] = useState(true);
  const [savingData, setSavingData] = useState(false);
  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState("Semua");
  const [filterSumber, setFilterSumber] = useState("Semua");
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [notice, setNotice] = useState("");
  const [showImport, setShowImport] = useState(false);
  const [showDapodikSettings, setShowDapodikSettings] = useState(false);

const [dapodikConfig, setDapodikConfig] = useState({
  appName: "ONESAY",
  ipAddress: "localhost",
  token: "",
});

const [tokenVisible, setTokenVisible] = useState(false);
const [connectorStatus, setConnectorStatus] = useState("unknown");
const [testingConnector, setTestingConnector] = useState(false);
const [savingConfig, setSavingConfig] = useState(false);
const [configLoading, setConfigLoading] = useState(false);

  const loadGtkData = async () => {
    setLoadingData(true);

    try {
      const records = await getRecords("gtk");

      const formattedData = records
        .filter((item) => item.isDeleted !== true)
        .map((item) => ({
          ...item,
          nama: item.nama || "",
          nip: item.nip || "-",
          jabatan: item.jabatan || "",
          status: item.statusKepegawaian || "Non-ASN",
          pendidikan: item.pendidikanTerakhir || "-",
          sumber: item.sumberData || "Manual",
          sinkron: item.syncStatus || "Belum disinkronkan",
        }));

      setGtkData(formattedData);
    } catch (error) {
      console.error("Gagal memuat data GTK:", error);
      setNotice(error.message || "Gagal mengambil data PTK dari Firestore.");
    } finally {
      setLoadingData(false);
    }
  };

  useEffect(() => {
    loadGtkData();
  }, []);

  const filteredData = useMemo(() => {
    return gtkData.filter((item) => {
      const keyword = search.toLowerCase();

      const cocokPencarian =
        item.nama.toLowerCase().includes(keyword) ||
        item.nip.toLowerCase().includes(keyword) ||
        item.jabatan.toLowerCase().includes(keyword);

      const cocokStatus =
        filterStatus === "Semua" || item.status === filterStatus;

      const cocokSumber =
        filterSumber === "Semua" || item.sumber === filterSumber;

      return cocokPencarian && cocokStatus && cocokSumber;
    });
  }, [gtkData, search, filterStatus, filterSumber]);

  const totalPNS = gtkData.filter((item) => item.status === "PNS").length;
  const totalPPPK = gtkData.filter((item) => item.status === "PPPK").length;
  const totalNonASN = gtkData.filter(
    (item) => item.status === "Non-ASN"
  ).length;

  const openAddForm = () => {
    setEditingId(null);
    setForm(emptyForm);
    setShowForm(true);
  };

  const openEditForm = (item) => {
    setEditingId(item.id);
    setForm({
      nama: item.nama || "",
      nip: item.nip === "-" ? "" : item.nip || "",
      jabatan: item.jabatan || "",
      status: item.status || "PNS",
      pendidikan: item.pendidikan || "S1",
    });
    setShowForm(true);
  };

  const handleSave = async (event) => {
    event.preventDefault();

    if (!form.nama.trim() || !form.jabatan.trim()) {
      setNotice("Nama dan jabatan wajib diisi.");
      return;
    }

    setSavingData(true);

    try {
      const existingRecord =
        editingId !== null
          ? gtkData.find((item) => item.id === editingId)
          : null;

      const payload = {
        nama: form.nama.trim(),
        nip: form.nip.trim(),
        jabatan: form.jabatan.trim(),
        statusKepegawaian: form.status,
        pendidikanTerakhir: form.pendidikan,
        sumberData: existingRecord?.sumber || "Manual",
        syncStatus:
          existingRecord?.sumber === "Dapodik"
            ? "Perlu diperiksa"
            : "Belum disinkronkan",
      };

      if (editingId !== null) {
        await updateRecord("gtk", editingId, payload);
        setNotice("Data PTK berhasil diperbarui di Firestore.");
      } else {
        await createRecord("gtk", payload);
        setNotice("Data PTK berhasil disimpan ke Firestore.");
      }

      setShowForm(false);
      setForm(emptyForm);
      setEditingId(null);
      await loadGtkData();
    } catch (error) {
      console.error("Gagal menyimpan GTK:", error);
      setNotice(error.message || "Gagal menyimpan data GTK.");
    } finally {
      setSavingData(false);
    }
  };

  const handleDelete = async (item) => {
    const confirmed = window.confirm(`Arsipkan data ${item.nama}? Data tidak akan dihapus permanen.`);
    if (!confirmed) return;
    setDeletingId(item.id);
    try {
      await deleteRecord("gtk", item.id);
      setNotice(`Data ${item.nama} berhasil diarsipkan.`);
      await loadGtkData();
    } catch (error) {
      console.error("Gagal mengarsipkan PTK:", error);
      setNotice(error.message || "Gagal mengarsipkan data PTK.");
    } finally {
      setDeletingId(null);
    }
  };

  const handleImportDemo = () => {
    setShowImport(false);
    setNotice(
      "Simulasi impor selesai. Belum ada koneksi nyata ke Web Service Dapodik."
    );
  };

    const CONNECTOR_URL = "http://127.0.0.1:3001";

    const openDapodikSettings = async () => {
    setShowDapodikSettings(true);
    setConfigLoading(true);

    try {
        const response = await fetch(
        `${CONNECTOR_URL}/api/dapodik/config`
        );

        if (!response.ok) {
        throw new Error("Gagal membaca konfigurasi Connector.");
        }

        const result = await response.json();
        const config = result.config || result;

        setDapodikConfig((previous) => ({
        ...previous,
        appName: config.appName || "ONESAY",
        ipAddress: config.ipAddress || "localhost",
        token: "",
        }));

        setConnectorStatus("unknown");
    } catch (error) {
        setConnectorStatus("offline");
        setNotice(
        "Connector lokal belum dapat dihubungi. Periksa apakah server berjalan."
        );
    } finally {
        setConfigLoading(false);
    }
    };

    const handleTestConnector = async () => {
    setTestingConnector(true);
    setConnectorStatus("checking");

    try {
        const response = await fetch(`${CONNECTOR_URL}/api/health`);

        if (!response.ok) {
        throw new Error("Connector tidak memberikan respons normal.");
        }

        setConnectorStatus("online");
        setNotice("ONESAY Dapodik Connector berhasil dihubungi.");
    } catch (error) {
        setConnectorStatus("offline");
        setNotice(
        "Connector belum dapat dihubungi. Pastikan server lokal berjalan pada port 3001."
        );
    } finally {
        setTestingConnector(false);
    }
    };

    const handleSaveDapodikConfig = async (event) => {
    event.preventDefault();

    if (!dapodikConfig.appName.trim()) {
        setNotice("Nama aplikasi wajib diisi.");
        return;
    }

    if (!dapodikConfig.ipAddress.trim()) {
        setNotice("IP Address wajib diisi.");
        return;
    }

    if (!dapodikConfig.token.trim()) {
        setNotice("Key Dapodik wajib dimasukkan untuk menyimpan konfigurasi.");
        return;
    }

    setSavingConfig(true);

    try {
        const response = await fetch(
        `${CONNECTOR_URL}/api/dapodik/config`,
        {
            method: "POST",
            headers: {
            "Content-Type": "application/json",
            },
            body: JSON.stringify({
            appName: dapodikConfig.appName.trim(),
            ipAddress: dapodikConfig.ipAddress.trim(),
            token: dapodikConfig.token.trim(),
            }),
        }
        );

        const result = await response.json();

        if (!response.ok) {
        throw new Error(
            result.message || result.error || "Gagal menyimpan konfigurasi."
        );
        }

        setDapodikConfig((previous) => ({
        ...previous,
        token: "",
        }));

        setShowDapodikSettings(false);
        setNotice(
        "Konfigurasi berhasil dikirim dan diterima oleh Connector lokal."
        );
    } catch (error) {
        setNotice(
        error.message || "Gagal menyimpan konfigurasi Dapodik."
        );
    } finally {
        setSavingConfig(false);
    }
    };

  const navGroups = [
    { title: "MENU UTAMA", items: [{ id: "dashboard", label: "Dashboard", icon: LayoutDashboard }] },
    { title: "DATA UTAMA", items: [
      { id: "data", label: "Data PTK", icon: Users },
      { id: "kepegawaian", label: "Kepegawaian", icon: BriefcaseBusiness },
      { id: "penugasan", label: "Penugasan", icon: ClipboardList },
      { id: "pendidikan", label: "Pendidikan & Sertifikasi", icon: GraduationCap },
    ]},
    { title: "ADMINISTRASI", items: [
      { id: "dokumen", label: "Dokumen PTK", icon: Folder },
      { id: "kehadiran", label: "Kehadiran & Cuti", icon: CalendarCheck },
      { id: "kompetensi", label: "Pengembangan Kompetensi", icon: BookOpen },
    ]},
    { title: "PENGELOLAAN", items: [
      { id: "dapodik", label: "Integrasi Dapodik", icon: Database },
      { id: "laporan", label: "Laporan PTK", icon: ChartColumn },
      { id: "pengaturan", label: "Pengaturan", icon: Settings },
    ]},
  ];
  const activeLabel = navGroups.flatMap(group => group.items).find(item => item.id === activeSection)?.label || "Dashboard";

  return (
    <div className="gtk-page">
      <div className="gtk-shell">
        <aside className={`gtk-sidebar ${mobileSidebarOpen ? "is-open" : ""}`}>
          <div className="gtk-sidebar-brand">
            <div className="gtk-brand-mark"><GraduationCap size={22} /></div>
            <div><strong>ONESAY</strong><small>PTK MANAGEMENT</small></div>
            <button className="gtk-sidebar-close" onClick={() => setMobileSidebarOpen(false)} aria-label="Tutup menu"><X size={18}/></button>
          </div>
          <nav className="gtk-side-nav" aria-label="Navigasi Modul PTK">
            {navGroups.map(group => (
              <div className="gtk-nav-group" key={group.title}>
                <span className="gtk-nav-caption">{group.title}</span>
                {group.items.map(item => {
                  const Icon = item.icon;
                  return <button key={item.id} className={`gtk-nav-item ${activeSection === item.id ? "active" : ""}`} onClick={() => { setActiveSection(item.id); setMobileSidebarOpen(false); }}>
                    <Icon size={17}/><span>{item.label}</span>{activeSection === item.id && <ChevronRight size={15} className="gtk-nav-chevron"/>}
                  </button>;
                })}
              </div>
            ))}
          </nav>
          <button className="gtk-sidebar-back" onClick={onBack}><ArrowLeft size={17}/> Kembali ke Portal</button>
        </aside>
        {mobileSidebarOpen && <button className="gtk-sidebar-scrim" aria-label="Tutup navigasi" onClick={() => setMobileSidebarOpen(false)} />}
        <main className="gtk-workspace">
          <header className="gtk-workspace-header">
            <button className="gtk-mobile-menu" onClick={() => setMobileSidebarOpen(true)} aria-label="Buka navigasi"><Menu size={20}/></button>
            <div><div className="gtk-eyebrow"><span/> ONESAY HUMAN RESOURCE MANAGEMENT</div><h1>{activeLabel}</h1><p>Pengelolaan Guru dan Tenaga Kependidikan sekolah.</p></div>
            <div className="gtk-heading-icon"><Users size={30}/></div>
          </header>

      {notice && (
        <div className="gtk-notice" role="status">
          <span>{notice}</span>
          <button onClick={() => setNotice("")} aria-label="Tutup notifikasi">
            <X size={17} />
          </button>
        </div>
      )}

      {activeSection === "dashboard" && <>
      <div className="gtk-stat-grid">
        <div className="gtk-stat-card">
          <div className="gtk-stat-icon blue">
            <Users size={23} />
          </div>
          <div>
            <span>Total PTK</span>
            <strong>{gtkData.length}</strong>
            <small>Data tenaga kependidikan</small>
          </div>
        </div>

        <div className="gtk-stat-card">
          <div className="gtk-stat-icon purple">
            <ShieldCheck size={23} />
          </div>
          <div>
            <span>PNS</span>
            <strong>{totalPNS}</strong>
            <small>Pegawai negeri sipil</small>
          </div>
        </div>

        <div className="gtk-stat-card">
          <div className="gtk-stat-icon cyan">
            <BriefcaseBusiness size={23} />
          </div>
          <div>
            <span>PPPK</span>
            <strong>{totalPPPK}</strong>
            <small>Pegawai pemerintah</small>
          </div>
        </div>

        <div className="gtk-stat-card">
          <div className="gtk-stat-icon orange">
            <UserRound size={23} />
          </div>
          <div>
            <span>Non-ASN</span>
            <strong>{totalNonASN}</strong>
            <small>Tenaga non-ASN</small>
          </div>
        </div>
      </div>

      <div className="gtk-dashboard-grid">
        <section className="gtk-dashboard-card"><div className="gtk-panel-heading"><div><h2>Ringkasan PTK</h2><p>Komposisi berdasarkan status kepegawaian.</p></div></div><div className="gtk-summary-list"><div><span>PNS</span><strong>{totalPNS}</strong></div><div><span>PPPK</span><strong>{totalPPPK}</strong></div><div><span>Non-ASN</span><strong>{totalNonASN}</strong></div></div></section>
        <section className="gtk-dashboard-card"><div className="gtk-panel-heading"><div><h2>Akses Cepat</h2><p>Kelola data utama PTK.</p></div></div><button className="gtk-quick-action" onClick={() => setActiveSection("data")}><Users size={18}/> Buka Database PTK <ChevronRight size={16}/></button><button className="gtk-quick-action" onClick={() => {setActiveSection("data"); openAddForm();}}><UserPlus size={18}/> Tambah PTK <ChevronRight size={16}/></button><button className="gtk-quick-action" onClick={() => setActiveSection("dapodik")}><Database size={18}/> Integrasi Dapodik <ChevronRight size={16}/></button></section>
      </div>
      </>}

      {activeSection === "data" && <section className="gtk-content-panel">
        <div className="gtk-panel-heading">
          <div>
            <h2>Database PTK</h2>
            <p>Kelola dan pantau seluruh data pegawai sekolah.</p>
          </div>

          <div className="gtk-heading-actions">
            <button
            className="gtk-button secondary"
            onClick={openDapodikSettings}
            >
            <Settings2 size={16} />
            Kelola Integrasi Dapodik
            </button>

            <button
              className="gtk-button secondary"
              onClick={() => setShowImport(true)}
            >
              <RefreshCw size={16} />
              Tarik dari Dapodik
            </button>

            <button className="gtk-button primary" onClick={openAddForm}>
              <UserPlus size={16} />
              Tambah PTK
            </button>
          </div>
        </div>

        <div className="gtk-filter-row">
          <div className="gtk-search-box">
            <Search size={18} />
            <input
              type="search"
              placeholder="Cari nama, NIP, atau jabatan..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>

          <select
            value={filterStatus}
            onChange={(event) => setFilterStatus(event.target.value)}
            aria-label="Filter status kepegawaian"
          >
            <option value="Semua">Semua Status</option>
            <option value="PNS">PNS</option>
            <option value="PPPK">PPPK</option>
            <option value="Non-ASN">Non-ASN</option>
          </select>

          <select
            value={filterSumber}
            onChange={(event) => setFilterSumber(event.target.value)}
            aria-label="Filter sumber data"
          >
            <option value="Semua">Semua Sumber</option>
            <option value="Dapodik">Dapodik</option>
            <option value="Manual">Manual</option>
          </select>
        </div>

        <div className="gtk-table-wrap">
          <table className="gtk-table">
            <thead>
              <tr>
                <th>NO.</th>
                <th>IDENTITAS PTK</th>
                <th>NIP</th>
                <th>JABATAN</th>
                <th>STATUS</th>
                <th>SUMBER DATA</th>
                <th>STATUS SINKRONISASI</th>
                <th>AKSI</th>
              </tr>
            </thead>

            <tbody>
              {loadingData ? (
                <tr>
                  <td colSpan="8" className="gtk-empty-state">
                    Memuat data PTK dari Firestore...
                  </td>
                </tr>
              ) : filteredData.length > 0 ? (
                filteredData.map((item, index) => (
                  <tr key={item.id}>
                    <td>{index + 1}</td>
                    <td>
                      <strong className="gtk-person-name">
                        {item.nama}
                      </strong>
                      <small className="gtk-person-education">
                        {item.pendidikan}
                      </small>
                    </td>
                    <td>{item.nip}</td>
                    <td>{item.jabatan}</td>
                    <td>
                      <span
                        className={`gtk-status-badge ${item.status
                          .toLowerCase()
                          .replace("-", "")}`}
                      >
                        {item.status}
                      </span>
                    </td>
                    <td>
                      <span className="gtk-source-label">
                        {item.sumber === "Dapodik" ? (
                          <Database size={13} />
                        ) : (
                          <UserRound size={13} />
                        )}
                        {item.sumber}
                      </span>
                    </td>
                    <td>
                      <span
                        className={`gtk-sync-label ${
                          item.sinkron === "Tersinkron"
                            ? "synced"
                            : item.sinkron === "Perlu diperiksa"
                              ? "review"
                              : "pending"
                        }`}
                      >
                        {item.sinkron === "Tersinkron" ? (
                          <CircleCheck size={13} />
                        ) : item.sinkron === "Perlu diperiksa" ? (
                          <AlertCircle size={13} />
                        ) : (
                          <Clock3 size={13} />
                        )}
                        {item.sinkron}
                      </span>
                    </td>
                    <td>
                      <button
                        className="gtk-edit-button"
                        onClick={() => openEditForm(item)}
                        aria-label={`Edit ${item.nama}`}
                        title="Edit data"
                      >
                        <Pencil size={16} />
                      </button>
                      <button className="gtk-delete-button" onClick={() => handleDelete(item)} disabled={deletingId === item.id} aria-label={`Arsipkan ${item.nama}`} title="Arsipkan data"><Trash2 size={16}/></button>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="8" className="gtk-empty-state">
                    Tidak ada data GTK yang sesuai dengan pencarian.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="gtk-table-footer">
          <span>
            Menampilkan <strong>{filteredData.length}</strong> dari{" "}
            <strong>{gtkData.length}</strong> data GTK
          </span>
          <span className="gtk-demo-label">
            Terhubung dengan database ONESAY
          </span>
        </div>
      </section>}

      {!["dashboard", "data", "dapodik"].includes(activeSection) && <section className="gtk-placeholder-panel"><div className="gtk-placeholder-icon"><FileBadge size={30}/></div><h2>{activeLabel}</h2><p>Menu ini sudah disiapkan dalam struktur Modul PTK ONESAY. Tahap berikutnya adalah membangun skema data, formulir, relasi Firestore, dan hak aksesnya.</p><span className="gtk-development-label">Dalam tahap pengembangan</span><button className="gtk-button secondary" onClick={() => setActiveSection("data")}><Users size={16}/> Kembali ke Data PTK</button></section>}

      {activeSection === "dapodik" && <section className="gtk-content-panel"><div className="gtk-panel-heading"><div><h2>Integrasi Dapodik</h2><p>Pengaturan koneksi ONESAY Dapodik Connector.</p></div><button className="gtk-button secondary" onClick={openDapodikSettings}><Settings2 size={16}/> Konfigurasi Connector</button></div><div className="gtk-import-notice"><AlertCircle size={22}/><div><strong>Integrasi data belum aktif</strong><p>Pengujian koneksi Connector tidak sama dengan proses autentikasi dan penarikan data Dapodik. Fungsi tarik data masih berupa simulasi.</p></div></div><div className="gtk-dapodik-actions"><button className="gtk-button secondary" onClick={handleTestConnector} disabled={testingConnector}><RefreshCw size={16}/> {testingConnector ? "Memeriksa..." : "Tes Connector"}</button><span className={`gtk-development-label ${connectorStatus}`}>{connectorStatus === "online" ? "Connector merespons" : connectorStatus === "offline" ? "Connector tidak aktif" : "Status belum diperiksa"}</span></div></section>}

      {/* Info card lama dihilangkan; navigasi sidebar menjadi pusat akses menu. */}
      {showForm && (
        <div
          className="gtk-modal-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setShowForm(false);
            }
          }}
        >
          <div
            className="gtk-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="gtk-form-title"
          >
            <div className="gtk-modal-heading">
              <div>
                <h2 id="gtk-form-title">
                  {editingId !== null ? "Edit Data PTK" : "Tambah PTK Baru"}
                </h2>
                <p>Lengkapi informasi dasar Guru atau Tenaga Kependidikan.</p>
              </div>
              <button
                className="gtk-modal-close"
                onClick={() => setShowForm(false)}
                aria-label="Tutup formulir"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSave}>
              <label>
                Nama Lengkap
                <input
                  value={form.nama}
                  onChange={(event) =>
                    setForm({ ...form, nama: event.target.value })
                  }
                  placeholder="Masukkan nama lengkap"
                  required
                />
              </label>

              <label>
                NIP
                <input
                  value={form.nip}
                  onChange={(event) =>
                    setForm({ ...form, nip: event.target.value })
                  }
                  placeholder="Masukkan NIP (jika ada)"
                />
              </label>

              <label>
                Jabatan
                <input
                  value={form.jabatan}
                  onChange={(event) =>
                    setForm({ ...form, jabatan: event.target.value })
                  }
                  placeholder="Contoh: Guru Bahasa Indonesia"
                  required
                />
              </label>

              <div className="gtk-form-row">
                <label>
                  Status Kepegawaian
                  <select
                    value={form.status}
                    onChange={(event) =>
                      setForm({ ...form, status: event.target.value })
                    }
                  >
                    <option value="PNS">PNS</option>
                    <option value="PPPK">PPPK</option>
                    <option value="Non-ASN">Non-ASN</option>
                  </select>
                </label>

                <label>
                  Pendidikan Terakhir
                  <select
                    value={form.pendidikan}
                    onChange={(event) =>
                      setForm({ ...form, pendidikan: event.target.value })
                    }
                  >
                    <option value="SMA">SMA / SMK</option>
                    <option value="D3">D3</option>
                    <option value="S1">S1</option>
                    <option value="S2">S2</option>
                    <option value="S3">S3</option>
                  </select>
                </label>
              </div>

              <div className="gtk-modal-actions">
                <button
                  type="button"
                  className="gtk-button secondary"
                  onClick={() => setShowForm(false)}
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="gtk-button primary"
                  disabled={savingData}
                >
                  <Save size={16} />
                  {savingData ? "Menyimpan..." : "Simpan Data"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

        {showDapodikSettings && (
        <div
            className="gtk-modal-backdrop"
            onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
                setShowDapodikSettings(false);
            }
            }}
        >
            <div
            className="gtk-modal gtk-dapodik-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="dapodik-settings-title"
            >
            <div className="gtk-modal-heading">
                <div>
                <div className="gtk-dapodik-title-icon">
                    <Database size={22} />
                </div>

                <h2 id="dapodik-settings-title">
                    Kelola Integrasi Dapodik
                </h2>

                <p>
                    Konfigurasi koneksi ONESAY dengan layanan Web Service
                    Dapodik pada komputer sekolah.
                </p>
                </div>

                <button
                className="gtk-modal-close"
                onClick={() => setShowDapodikSettings(false)}
                aria-label="Tutup konfigurasi"
                >
                <X size={20} />
                </button>
            </div>

            <div className="gtk-dapodik-section-heading">
                <Server size={16} />
                KONFIGURASI APLIKASI
            </div>

            <form onSubmit={handleSaveDapodikConfig}>
                <label>
                Nama Aplikasi
                <input
                    type="text"
                    value={dapodikConfig.appName}
                    onChange={(event) =>
                    setDapodikConfig({
                        ...dapodikConfig,
                        appName: event.target.value,
                    })
                    }
                    placeholder="Contoh: ONESAY"
                    required
                />
                <small>
                    Nama aplikasi yang didaftarkan pada Web Service Dapodik.
                </small>
                </label>

                <label>
                IP Address
                <input
                    type="text"
                    value={dapodikConfig.ipAddress}
                    onChange={(event) =>
                    setDapodikConfig({
                        ...dapodikConfig,
                        ipAddress: event.target.value,
                    })
                    }
                    placeholder="localhost"
                    required
                />
                <small>
                    Isi sesuai alamat IP yang dikonfigurasi pada Web Service
                    Dapodik.
                </small>
                </label>

                <label>
                Key / Token Dapodik

                <div className="gtk-token-input">
                    <KeyRound size={17} />

                    <input
                    type={tokenVisible ? "text" : "password"}
                    value={dapodikConfig.token}
                    onChange={(event) =>
                        setDapodikConfig({
                        ...dapodikConfig,
                        token: event.target.value,
                        })
                    }
                    placeholder="Masukkan Key Dapodik"
                    autoComplete="new-password"
                    required
                    />

                    <button
                    type="button"
                    onClick={() => setTokenVisible(!tokenVisible)}
                    aria-label={
                        tokenVisible ? "Sembunyikan token" : "Tampilkan token"
                    }
                    >
                    {tokenVisible ? <EyeOff size={17} /> : <Eye size={17} />}
                    </button>
                </div>

                <small>
                    Key digunakan untuk autentikasi. Token tidak ditampilkan
                    kembali setelah konfigurasi dikirim.
                </small>
                </label>

                <div className="gtk-dapodik-security-note">
                <ShieldCheck size={19} />
                <div>
                    <strong>Perlindungan kredensial</strong>
                    <p>
                    Key dikirim langsung ke ONESAY Dapodik Connector lokal.
                    Jangan membagikan Key melalui tangkapan layar atau pesan.
                    </p>
                </div>
                </div>

                <div className="gtk-dapodik-section-heading">
                <Wifi size={16} />
                STATUS CONNECTOR
                </div>

                <div className="gtk-connector-status">
                <div className="gtk-connector-status-icon">
                    {connectorStatus === "online" ? (
                    <Wifi size={19} />
                    ) : (
                    <WifiOff size={19} />
                    )}
                </div>

                <div className="gtk-connector-status-text">
                    <strong>
                    {connectorStatus === "online"
                        ? "Connector Aktif"
                        : connectorStatus === "offline"
                        ? "Connector Tidak Aktif"
                        : connectorStatus === "checking"
                            ? "Memeriksa koneksi..."
                            : "Belum Diperiksa"}
                    </strong>

                    <small>
                    {connectorStatus === "online"
                        ? "Server lokal berhasil memberikan respons."
                        : "Tes ini hanya memeriksa Connector lokal, bukan autentikasi Dapodik."}
                    </small>
                </div>

                <span
                    className={`gtk-connector-indicator ${connectorStatus}`}
                />
                </div>

                <div className="gtk-dapodik-actions">
                <button
                    type="button"
                    className="gtk-button secondary"
                    onClick={handleTestConnector}
                    disabled={testingConnector || configLoading}
                >
                    <RefreshCw
                    size={15}
                    className={testingConnector ? "gtk-spin" : ""}
                    />
                    {testingConnector ? "Memeriksa..." : "Tes Connector"}
                </button>

                <div className="gtk-dapodik-submit-actions">
                    <button
                    type="button"
                    className="gtk-button secondary"
                    onClick={() => setShowDapodikSettings(false)}
                    >
                    Batal
                    </button>

                    <button
                    type="submit"
                    className="gtk-button primary"
                    disabled={savingConfig || configLoading}
                    >
                    <Save size={15} />
                    {savingConfig ? "Menyimpan..." : "Simpan Konfigurasi"}
                    </button>
                </div>
                </div>
            </form>
            </div>
        </div>
        )}
      {showImport && (
        <div className="gtk-modal-backdrop">
          <div
            className="gtk-modal gtk-import-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="gtk-import-title"
          >
            <div className="gtk-modal-heading">
              <div>
                <h2 id="gtk-import-title">Integrasi Dapodik</h2>
                <p>Persiapan pengambilan data GTK dari Dapodik.</p>
              </div>
              <button
                className="gtk-modal-close"
                onClick={() => setShowImport(false)}
                aria-label="Tutup"
              >
                <X size={20} />
              </button>
            </div>

            <div className="gtk-import-notice">
              <AlertCircle size={22} />
              <div>
                <strong>Koneksi belum tersedia</strong>
                <p>
                  Fitur ini masih berupa simulasi antarmuka. Koneksi nyata
                  memerlukan ONESAY Dapodik Connector dan backend yang aman.
                </p>
              </div>
            </div>

            <div className="gtk-import-actions">
              <button
                className="gtk-button secondary"
                onClick={() => setShowImport(false)}
              >
                Tutup
              </button>
              <button
                className="gtk-button primary"
                onClick={handleImportDemo}
              >
                <Download size={16} />
                Simulasi Proses
              </button>
            </div>
          </div>
        </div>
      )}

      <footer className="gtk-footer">
        <span>ONESAY · Modul PTK</span>
        <span>Pengelolaan Guru dan Tenaga Kependidikan</span>
      </footer>
        </main>
      </div>
    </div>
  );
}

export default GtkModule;
