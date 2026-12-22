import { useEffect, useMemo, useState } from "react";
import { createRecord, deleteRecord, getRecords, updateRecord } from "../../services/firestoreService";
import {
  BriefcaseBusiness, Search, RefreshCw, Plus, Save, X, History,
  Award, UserRound, AlertCircle, Trash2, CalendarDays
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
  "Kepala UKS",
  "Tenaga UKS",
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

const getJabatanPriority = (jabatan = []) => {
  const roles = (Array.isArray(jabatan) ? jabatan : [jabatan])
    .map((role) => String(role || "").trim());
  const priorities = roles
    .map((role) => JABATAN_ORDER.indexOf(role))
    .filter((priority) => priority !== -1);
  return priorities.length ? Math.min(...priorities) : JABATAN_ORDER.length;
};

const COLLECTIONS = {
  profile: "gtk_kepegawaian",
  history: "gtk_riwayat_kepegawaian",
  rank: "gtk_pangkat_golongan",
};

const emptyProfile = {
  jenisPegawai: "PNS",
  nomorSKPengangkatan: "",
  tanggalSKPengangkatan: "",
  tmt: "",
  statusAdministrasi: "Aktif",
  instansi: "",
  unitKerja: "",
};
const emptyHistory = {
  jenisPeristiwa: "SK Pengangkatan Awal",
  tanggalPeristiwa: "",
  tanggalEfektif: "",
  nomorSK: "",
  tanggalSK: "",
  uraian: "",
};
const emptyRank = {
  pangkat: "",
  golongan: "",
  tmtPangkat: "",
  nomorSK: "",
  tanggalSK: "",
  uraian: "",
};
const dateLabel = (value) => {
  if (!value) return "—";
  const date = typeof value?.toDate === "function" ? value.toDate() : new Date(`${value}T00:00:00`);
  return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" });
};

export default function KepegawaianModule({ gtkData = [] }) {
  const [section, setSection] = useState("profile");
  const [selectedGtkId, setSelectedGtkId] = useState(gtkData[0]?.id || "");
  const [selectedSkType, setSelectedSkType] = useState("");
  const [profiles, setProfiles] = useState([]);
  const [histories, setHistories] = useState([]);
  const [ranks, setRanks] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [message, setMessage] = useState("");
  const [search, setSearch] = useState("");
  const [profileForm, setProfileForm] = useState(emptyProfile);
  const [historyForm, setHistoryForm] = useState(emptyHistory);
  const [rankForm, setRankForm] = useState(emptyRank);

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
      setProfiles([]); setHistories([]); setRanks([]); return;
    }
    setLoading(true);
    setMessage("");
    try {
      const [p, h, r] = await Promise.all([
        getRecords(COLLECTIONS.profile),
        getRecords(COLLECTIONS.history),
        getRecords(COLLECTIONS.rank),
      ]);
      setProfiles(p.filter((item) => item.gtkId === selectedGtkId));
      setHistories(h.filter((item) => item.gtkId === selectedGtkId).sort((a, b) => String(b.tanggalPeristiwa || "").localeCompare(String(a.tanggalPeristiwa || ""))));
      setRanks(r.filter((item) => item.gtkId === selectedGtkId).sort((a, b) => String(b.tmtPangkat || "").localeCompare(String(a.tmtPangkat || ""))));
    } catch (error) {
      setMessage(error.message || "Data Kepegawaian gagal dimuat.");
    } finally { setLoading(false); }
  };

  useEffect(() => {
    if (!selectedGtkId && gtkData[0]?.id) setSelectedGtkId(gtkData[0].id);
  }, [gtkData, selectedGtkId]);
  useEffect(() => { loadData(); }, [selectedGtkId]);

  const openForm = () => {
    setMessage("");
    setProfileForm(profiles[0] ? Object.fromEntries(Object.keys(emptyProfile).map((key) => [key, profiles[0][key] ?? emptyProfile[key]])) : { ...emptyProfile, jenisPegawai: selectedGtk?.status || "PNS" });
    setHistoryForm(emptyHistory);
    setRankForm(emptyRank);
    setShowForm(true);
  };

  const saveProfile = async () => {
    if (!selectedGtkId) throw new Error("Pilih PTK terlebih dahulu.");
    const data = { gtkId: selectedGtkId, ...profileForm };
    if (profiles[0]) await updateRecord(COLLECTIONS.profile, profiles[0].id, data);
    else await createRecord(COLLECTIONS.profile, data);
  };
  const saveHistory = async () => {
    if (!historyForm.tanggalPeristiwa || !historyForm.uraian.trim()) throw new Error("Tanggal peristiwa dan uraian wajib diisi.");
    await createRecord(COLLECTIONS.history, { gtkId: selectedGtkId, ...historyForm });
  };
  const saveRank = async () => {
    if (selectedGtk?.status !== "PNS") throw new Error("Pencatatan pangkat/golongan pada tahap ini hanya untuk PTK berstatus PNS.");
    if (!rankForm.pangkat.trim() || !rankForm.golongan.trim() || !rankForm.tmtPangkat) throw new Error("Pangkat, golongan, dan TMT wajib diisi.");
    await createRecord(COLLECTIONS.rank, { gtkId: selectedGtkId, jenisPegawai: "PNS", ...rankForm });
  };
  const handleSave = async (event) => {
    event.preventDefault(); setSaving(true); setMessage("");
    try {
      if (section === "profile") await saveProfile();
      if (section === "history") await saveHistory();
      if (section === "rank") await saveRank();
      setShowForm(false); await loadData();
      setMessage("Data berhasil disimpan.");
    } catch (error) { setMessage(error.message || "Data gagal disimpan."); }
    finally { setSaving(false); }
  };
  const archive = async (collection, id) => {
    if (!window.confirm("Arsipkan catatan ini? Data tidak dihapus permanen.")) return;
    try { await deleteRecord(collection, id); await loadData(); setMessage("Catatan berhasil diarsipkan."); }
    catch (error) { setMessage(error.message || "Gagal mengarsipkan catatan."); }
  };

  const title = section === "profile" ? "Profil Kepegawaian" : section === "history" ? "Riwayat Kepegawaian" : "Pangkat & Golongan";
  const records = section === "profile" ? profiles : section === "history" ? histories : ranks;

  return <section className="gtk-content-panel kepegawaian-panel">
    <div className="gtk-panel-heading">
      <div><h2>SK & Riwayat Kepegawaian</h2><p>Pencatatan SK, status, TMT, dan perjalanan administrasi kepegawaian setiap PTK.</p></div>
      <button className="gtk-button secondary" onClick={loadData} disabled={loading}><RefreshCw size={16}/> Muat ulang</button>
    </div>
    <div className="kep-ptk-picker">
      <div className="kep-picker-controls">
        <label className="kep-picker-search-label" htmlFor="kep-search">Cari PTK
          <div className="gtk-search-box"><Search size={17}/><input id="kep-search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Cari nama atau NIP..."/></div>
        </label>
        <label htmlFor="kep-select-ptk">Pilih PTK
          <select id="kep-select-ptk" value={selectedGtkId} onChange={(e) => setSelectedGtkId(e.target.value)} aria-label="Pilih PTK">
            <option value="">Pilih PTK</option>
            {filteredGtk.map((item) => <option key={item.id} value={item.id}>{item.nama} — {item.status || "Non-ASN"}</option>)}
          </select>
        </label>
        <label htmlFor="kep-select-sk">Pilih SK
          <select id="kep-select-sk" value={selectedSkType} onChange={(e) => setSelectedSkType(e.target.value)} aria-label="Pilih SK">
            <option value="">Pilih SK</option>
            {SK_OPTIONS.map((item) => <option key={item} value={item}>{item}</option>)}
          </select>
        </label>
      </div>
      {selectedGtk && <div className="kep-selected-person"><UserRound size={19}/><div><strong>{selectedGtk.nama}</strong><span>{selectedGtk.nip || "Tanpa NIP"} · {selectedGtk.status || "Non-ASN"}</span></div></div>}
    </div>
    <div className="kep-tabs" role="tablist" aria-label="Bagian Kepegawaian">
      <button className={section === "profile" ? "active" : ""} onClick={() => setSection("profile")}><BriefcaseBusiness size={16}/> Profil</button>
      <button className={section === "history" ? "active" : ""} onClick={() => setSection("history")}><History size={16}/> Riwayat</button>
      <button className={section === "rank" ? "active" : ""} onClick={() => setSection("rank")}><Award size={16}/> Pangkat/Golongan</button>
    </div>
    {message && <div className="kep-message" role="status"><AlertCircle size={16}/>{message}<button onClick={() => setMessage("")} aria-label="Tutup pesan"><X size={15}/></button></div>}
    {!selectedGtkId ? <div className="gtk-empty-state">Pilih PTK untuk melihat data Kepegawaiannya.</div> : <>
      <div className="kep-list-heading"><div><h3>{title}</h3><p>{section === "profile" ? "Satu profil administrasi untuk setiap PTK." : section === "history" ? "Catat setiap perubahan status dan peristiwa kepegawaian." : selectedGtk?.status === "PNS" ? "Riwayat pangkat dan golongan PNS." : "Pencatatan pangkat/golongan PNS tidak berlaku untuk status pegawai ini."}</p></div>
        <button className="gtk-button primary" onClick={openForm} disabled={section === "rank" && selectedGtk?.status !== "PNS"}><Plus size={16}/> {section === "profile" ? (profiles.length ? "Ubah Profil" : "Tambah Profil") : section === "history" ? "Tambah Riwayat" : "Tambah Pangkat"}</button>
      </div>
      {loading ? <div className="gtk-empty-state">Memuat data Kepegawaian...</div> : records.length === 0 ? <div className="kep-empty"><CalendarDays size={27}/><strong>Belum ada {title.toLowerCase()}</strong><span>Tambahkan catatan pertama untuk PTK ini.</span></div> : <div className="kep-record-list">
        {records.map((item) => <article className="kep-record" key={item.id}>
          <div className="kep-record-icon">{section === "profile" ? <BriefcaseBusiness size={19}/> : section === "history" ? <History size={19}/> : <Award size={19}/>}</div>
          <div className="kep-record-body">
            {section === "profile" ? <><strong>{item.jenisPegawai} · {item.statusAdministrasi || "Status belum diisi"}</strong><span>TMT: {dateLabel(item.tmt)} · SK: {item.nomorSKPengangkatan || "—"}</span><small>{item.instansi || "Instansi belum diisi"} {item.unitKerja ? `· ${item.unitKerja}` : ""}</small></> : section === "history" ? <><strong>{item.jenisPeristiwa}</strong><span>{dateLabel(item.tanggalPeristiwa)} · Efektif: {dateLabel(item.tanggalEfektif)}</span><small>{item.uraian} {item.nomorSK ? `· SK ${item.nomorSK}` : ""}</small></> : <><strong>{item.pangkat} · {item.golongan}</strong><span>TMT: {dateLabel(item.tmtPangkat)}</span><small>{item.nomorSK ? `SK ${item.nomorSK}` : "Nomor SK belum diisi"}</small></>}
          </div>
          <button className="gtk-delete-button" onClick={() => archive(section === "profile" ? COLLECTIONS.profile : section === "history" ? COLLECTIONS.history : COLLECTIONS.rank, item.id)} title="Arsipkan catatan" aria-label="Arsipkan catatan"><Trash2 size={16}/></button>
        </article>)}
      </div>}
    </>}
    {showForm && <div className="gtk-modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) setShowForm(false); }}><form className="gtk-modal kep-modal" onSubmit={handleSave}>
      <div className="gtk-modal-heading"><div><h2>{section === "profile" ? (profiles.length ? "Ubah Profil Kepegawaian" : "Tambah Profil Kepegawaian") : section === "history" ? "Tambah Catatan SK/Riwayat Kepegawaian" : "Tambah Pangkat & Golongan"}</h2><p>{selectedGtk?.nama}</p></div><button type="button" className="gtk-icon-button" onClick={() => setShowForm(false)} aria-label="Tutup"><X size={18}/></button></div>
      {section === "profile" && <div className="kep-form-grid">
        <label>Jenis Pegawai<select value={profileForm.jenisPegawai} onChange={(e) => setProfileForm({...profileForm, jenisPegawai:e.target.value})}><option>PNS</option><option>PPPK</option><option>Non-ASN</option></select></label>
        <label>Status Administrasi<select value={profileForm.statusAdministrasi} onChange={(e) => setProfileForm({...profileForm, statusAdministrasi:e.target.value})}><option>Aktif</option><option>Nonaktif</option><option>Pensiun</option><option> diberhentikan</option></select></label>
        <label>Nomor SK Pengangkatan<input value={profileForm.nomorSKPengangkatan} onChange={(e) => setProfileForm({...profileForm, nomorSKPengangkatan:e.target.value})}/></label>
        <label>Tanggal SK Pengangkatan<input type="date" value={profileForm.tanggalSKPengangkatan} onChange={(e) => setProfileForm({...profileForm, tanggalSKPengangkatan:e.target.value})}/></label>
        <label>TMT Pengangkatan<input type="date" value={profileForm.tmt} onChange={(e) => setProfileForm({...profileForm, tmt:e.target.value})}/></label>
        <label>Instansi<input value={profileForm.instansi} onChange={(e) => setProfileForm({...profileForm, instansi:e.target.value})}/></label>
        <label className="full">Unit Kerja<input value={profileForm.unitKerja} onChange={(e) => setProfileForm({...profileForm, unitKerja:e.target.value})}/></label>
      </div>}
      {section === "history" && <div className="kep-form-grid">
        <label>Jenis Peristiwa<select value={historyForm.jenisPeristiwa} onChange={(e) => setHistoryForm({...historyForm, jenisPeristiwa:e.target.value})}>{["SK Pengangkatan Awal","SK Mutasi","SK Kenaikan Gaji Berkala (KGB)","SK Kenaikan Pangkat","SK Perubahan Status","SK Pemberhentian","SK Pensiun","Peristiwa Kepegawaian Lainnya"].map((v)=><option key={v}>{v}</option>)}</select></label>
        <label>Tanggal Peristiwa<input required type="date" value={historyForm.tanggalPeristiwa} onChange={(e) => setHistoryForm({...historyForm, tanggalPeristiwa:e.target.value})}/></label>
        <label>Tanggal Efektif<input type="date" value={historyForm.tanggalEfektif} onChange={(e) => setHistoryForm({...historyForm, tanggalEfektif:e.target.value})}/></label>
        <label>Nomor SK<input value={historyForm.nomorSK} onChange={(e) => setHistoryForm({...historyForm, nomorSK:e.target.value})}/></label>
        <label>Tanggal SK<input type="date" value={historyForm.tanggalSK} onChange={(e) => setHistoryForm({...historyForm, tanggalSK:e.target.value})}/></label>
        <label className="full">Uraian Peristiwa<textarea required rows="3" value={historyForm.uraian} onChange={(e) => setHistoryForm({...historyForm, uraian:e.target.value})}/></label>
      </div>}
      {section === "rank" && <div className="kep-form-grid">
        <label>Pangkat<input required value={rankForm.pangkat} onChange={(e) => setRankForm({...rankForm, pangkat:e.target.value})} placeholder="Contoh: Penata"/></label>
        <label>Golongan/Ruang<input required value={rankForm.golongan} onChange={(e) => setRankForm({...rankForm, golongan:e.target.value})} placeholder="Contoh: III/c"/></label>
        <label>TMT Pangkat<input required type="date" value={rankForm.tmtPangkat} onChange={(e) => setRankForm({...rankForm, tmtPangkat:e.target.value})}/></label>
        <label>Nomor SK<input value={rankForm.nomorSK} onChange={(e) => setRankForm({...rankForm, nomorSK:e.target.value})}/></label>
        <label>Tanggal SK<input type="date" value={rankForm.tanggalSK} onChange={(e) => setRankForm({...rankForm, tanggalSK:e.target.value})}/></label>
        <label className="full">Keterangan<textarea rows="2" value={rankForm.uraian} onChange={(e) => setRankForm({...rankForm, uraian:e.target.value})}/></label>
      </div>}
      <div className="gtk-modal-actions"><button type="button" className="gtk-button secondary" onClick={() => setShowForm(false)}>Batal</button><button type="submit" className="gtk-button primary" disabled={saving}><Save size={16}/>{saving ? "Menyimpan..." : "Simpan Data"}</button></div>
    </form></div>}
  </section>;
}
