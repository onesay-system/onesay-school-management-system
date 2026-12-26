import { useMemo, useState } from "react";
import {
  CalendarDays,
  GraduationCap,
  FileText,
  FolderOpen,
  UploadCloud,
  Search,
  ShieldCheck,
  Clock3,
  FileCheck2,
  ChevronRight,
  Info,
  UserRound,
} from "lucide-react";
import "./administrasi-kehadiran-ptk.css";

const SECTIONS = [
  {
    id: "absensi",
    label: "Absensi Bulanan",
    description: "Satu berkas daftar hadir kolektif untuk seluruh PTK setiap bulan.",
    icon: CalendarDays,
  },
  {
    id: "belajar",
    label: "Tugas Belajar & Izin Belajar",
    description: "Arsip dokumen penugasan dan persetujuan untuk melanjutkan pendidikan.",
    icon: GraduationCap,
  },
  {
    id: "cuti",
    label: "Surat Cuti",
    description: "Arsip surat permohonan, persetujuan, dan dokumen cuti PTK.",
    icon: FileText,
  },
];

function UploadPanel({ section, ptkList, selectedPtkId, onSelectPtk }) {
  const [selectedFile, setSelectedFile] = useState(null);
  const [month, setMonth] = useState("");
  const [notes, setNotes] = useState("");
  const [letterNumber, setLetterNumber] = useState("");
  const [letterDate, setLetterDate] = useState("");
  const [validFrom, setValidFrom] = useState("");
  const [validUntil, setValidUntil] = useState("");
  const [signatory, setSignatory] = useState("");
  const [issuer, setIssuer] = useState("");

  const isAttendance = section.id === "absensi";
  const isPersonal = !isAttendance;

  return (
    <section className="aptk-upload-panel">
      <div className="aptk-panel-heading">
        <div className="aptk-panel-icon"><UploadCloud size={21} /></div>
        <div>
          <h3>Unggah {section.label}</h3>
          <p>
            {isAttendance
              ? "Pilih satu berkas absensi yang mewakili seluruh PTK pada bulan terkait."
              : "Pilih dokumen pribadi milik PTK yang dipilih untuk disimpan pada arsip administrasinya."}
          </p>
        </div>
      </div>

      {isPersonal && (
        <label className="aptk-field">
          <span>Pilih PTK <b>*</b></span>
          <select value={selectedPtkId} onChange={(event) => onSelectPtk(event.target.value)}>
            <option value="">Pilih nama PTK</option>
            {ptkList.map((ptk) => (
              <option key={ptk.id} value={ptk.id}>
                {ptk.nama || ptk.namaLengkap || ptk.name || "PTK tanpa nama"}{ptk.nip ? ` · ${ptk.nip}` : ""}
              </option>
            ))}
          </select>
          <small>Dokumen ini disimpan sebagai arsip pribadi PTK yang dipilih, bukan arsip kolektif sekolah.</small>
        </label>
      )}

      {isAttendance && (
        <label className="aptk-field">
          <span>Periode Absensi <b>*</b></span>
          <input
            type="month"
            value={month}
            onChange={(event) => setMonth(event.target.value)}
          />
          <small>Satu sekolah hanya memiliki satu berkas absensi untuk setiap bulan.</small>
        </label>
      )}

      {isPersonal && (
        <div className="aptk-letter-metadata">
          <div className="aptk-metadata-heading">
            <div className="aptk-metadata-icon"><FileText size={18} /></div>
            <div>
              <strong>Informasi Surat</strong>
              <span>Lengkapi identitas dan masa berlaku dokumen PTK.</span>
            </div>
          </div>

          <div className="aptk-metadata-grid">
            <label className="aptk-field">
              <span>Nomor Surat <b>*</b></span>
              <input
                type="text"
                value={letterNumber}
                onChange={(event) => setLetterNumber(event.target.value)}
                placeholder="Contoh: 800/123/SMPN11/2026"
                required
              />
            </label>

            <label className="aptk-field">
              <span>Tanggal Surat <b>*</b></span>
              <input
                type="date"
                value={letterDate}
                onChange={(event) => setLetterDate(event.target.value)}
                required
              />
            </label>

            <label className="aptk-field">
              <span>Mulai Berlaku <b>*</b></span>
              <input
                type="date"
                value={validFrom}
                onChange={(event) => setValidFrom(event.target.value)}
                required
              />
            </label>

            <label className="aptk-field">
              <span>Berlaku Sampai</span>
              <input
                type="date"
                value={validUntil}
                onChange={(event) => setValidUntil(event.target.value)}
                min={validFrom || undefined}
              />
              <small>Kosongkan jika masa berlaku tidak dibatasi.</small>
            </label>

            <label className="aptk-field">
              <span>Penandatangan Surat <b>*</b></span>
              <input
                type="text"
                value={signatory}
                onChange={(event) => setSignatory(event.target.value)}
                placeholder="Nama pejabat penandatangan"
                required
              />
            </label>

            <label className="aptk-field">
              <span>Diterbitkan Oleh <b>*</b></span>
              <input
                type="text"
                value={issuer}
                onChange={(event) => setIssuer(event.target.value)}
                placeholder="Contoh: Dinas Pendidikan dan Kebudayaan"
                required
              />
            </label>
          </div>
        </div>
      )}

      <label className="aptk-dropzone">
        <input
          type="file"
          accept=".pdf,.jpg,.jpeg,.png,.webp"
          onChange={(event) => setSelectedFile(event.target.files?.[0] || null)}
        />
        <span className="aptk-dropzone-icon"><UploadCloud size={25} /></span>
        <strong>{selectedFile ? selectedFile.name : "Pilih berkas untuk diunggah"}</strong>
        <span>{selectedFile ? `${(selectedFile.size / 1024 / 1024).toFixed(2)} MB` : "PDF atau gambar · Maksimal 20 MB"}</span>
        <em>{selectedFile ? "Pilih berkas lain" : "Telusuri berkas"}</em>
      </label>

      {!isAttendance && (
        <label className="aptk-field">
          <span>Keterangan</span>
          <textarea
            rows="3"
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            placeholder="Tambahkan keterangan dokumen (opsional)"
          />
        </label>
      )}

      <div className="aptk-upload-actions">
        <span className="aptk-setup-note">
          <Info size={15} />
          Formulir tampilan awal; penyimpanan belum dihubungkan ke database.
        </span>
        <button type="button" disabled>
          <UploadCloud size={16} /> Simpan Berkas
        </button>
      </div>
    </section>
  );
}

export default function AdministrasiKehadiranModule({ gtkData = [] }) {
  const [selectedPtkId, setSelectedPtkId] = useState("");
  const [activeSection, setActiveSection] = useState("absensi");
  const [search, setSearch] = useState("");

  const active = useMemo(
    () => SECTIONS.find((item) => item.id === activeSection) || SECTIONS[0],
    [activeSection]
  );
  const ActiveIcon = active.icon;
  const ptkList = useMemo(
    () => [...gtkData].sort((a, b) => String(a.nama || a.namaLengkap || "").localeCompare(String(b.nama || b.namaLengkap || ""), "id")),
    [gtkData]
  );
  const selectedPtk = ptkList.find((item) => item.id === selectedPtkId) || null;

  return (
    <div className="aptk-module">
      <div className="aptk-intro">
        <div>
          <span className="aptk-eyebrow"><span /> ADMINISTRASI PTK</span>
          <h2>Administrasi Kehadiran & Perizinan PTK</h2>
          <p>
            Pusat pengarsipan absensi bulanan, tugas belajar, izin belajar,
            dan surat cuti seluruh Pendidik dan Tenaga Kependidikan.
          </p>
        </div>
        <div className="aptk-intro-mark"><FolderOpen size={27} /></div>
      </div>

      <div className="aptk-summary-grid">
        <article className="aptk-summary-card">
          <span className="aptk-summary-icon attendance"><CalendarDays size={19} /></span>
          <div><strong>Absensi Bulanan</strong><small>1 berkas kolektif per bulan</small></div>
        </article>
        <article className="aptk-summary-card">
          <span className="aptk-summary-icon study"><GraduationCap size={19} /></span>
          <div><strong>Tugas & Izin Belajar</strong><small>Arsip administrasi pendidikan</small></div>
        </article>
        <article className="aptk-summary-card">
          <span className="aptk-summary-icon leave"><FileCheck2 size={19} /></span>
          <div><strong>Surat Cuti</strong><small>Arsip dokumen cuti PTK</small></div>
        </article>
      </div>

      <div className="aptk-workspace">
        <aside className="aptk-section-nav">
          <div className="aptk-section-nav-title">JENIS ADMINISTRASI</div>
          {SECTIONS.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                className={activeSection === item.id ? "active" : ""}
                onClick={() => setActiveSection(item.id)}
              >
                <Icon size={18} />
                <span>{item.label}</span>
                <ChevronRight size={15} />
              </button>
            );
          })}
        </aside>

        <div className="aptk-main-panel">
          <div className="aptk-content-heading">
            <div className="aptk-content-title">
              <span><ActiveIcon size={21} /></span>
              <div><h3>{active.label}</h3><p>{active.description}</p></div>
            </div>
            <label className="aptk-search">
              <Search size={16} />
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Cari arsip..."
                aria-label="Cari arsip"
              />
            </label>
          </div>

          {activeSection === "absensi" && (
            <div className="aptk-rule-note">
              <ShieldCheck size={19} />
              <div>
                <strong>Ketentuan arsip absensi</strong>
                <p>Satu sekolah menyimpan satu berkas daftar hadir kolektif untuk setiap bulan. Berkas tidak dibuat terpisah untuk masing-masing PTK.</p>
              </div>
            </div>
          )}

          <UploadPanel
            key={activeSection}
            section={active}
            ptkList={ptkList}
            selectedPtkId={selectedPtkId}
            onSelectPtk={setSelectedPtkId}
          />

          {activeSection !== "absensi" && (
            <div className="aptk-personal-scope">
              <UserRound size={17} />
              <div>
                <strong>{selectedPtk ? (selectedPtk.nama || selectedPtk.namaLengkap || selectedPtk.name) : "Arsip pribadi per PTK"}</strong>
                <span>{selectedPtk ? `Dokumen ${active.label.toLowerCase()} akan menjadi milik arsip pribadi PTK ini.` : "Pilih PTK terlebih dahulu untuk melihat dan mengelola arsip pribadinya."}</span>
              </div>
            </div>
          )}

          <div className="aptk-archive-placeholder">
            <div className="aptk-archive-placeholder-icon"><Clock3 size={21} /></div>
            <div>
              <strong>Daftar arsip {active.label}</strong>
              <p>{activeSection === "absensi"
                ? "Daftar berkas absensi kolektif per bulan, riwayat penggantian, pratinjau, dan unduhan akan ditampilkan di bagian ini."
                : "Daftar dokumen pribadi untuk PTK yang dipilih, termasuk riwayat revisi, pratinjau, dan unduhan akan ditampilkan di bagian ini setelah integrasi database diaktifkan."}</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
