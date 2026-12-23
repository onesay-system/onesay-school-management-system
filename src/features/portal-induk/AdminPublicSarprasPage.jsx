
import { useCallback, useEffect, useState } from "react";
import {
  ArrowLeft, Building2, Eye, EyeOff, Plus,
  RefreshCw, Save, ImagePlus
} from "lucide-react";
import {
  getManagedPublicSarpras,
  savePublicSarpras,
  setPublicSarprasPublished
} from "../../services/firestoreService";
import { uploadPublicContentImage } from "../../services/publicContentUpload";
import "./admin-public-sarpras.css";

const empty = {
  nama: "",
  deskripsi: "",
  kategori: "Ruang Pembelajaran",
  fotoUrl: "",
  urutan: 0
};

const categories = [
  "Ruang Pembelajaran",
  "Ruang Administrasi",
  "Fasilitas Sanitasi",
  "Sarana Olahraga",
  "Sarana Ibadah",
  "Lingkungan Sekolah",
  "Fasilitas Lainnya"
];

export default function AdminPublicSarprasPage({ schoolId, onBack }) {
  const [rows, setRows] = useState([]);
  const [form, setForm] = useState(empty);
  const [editing, setEditing] = useState(null);
  const [imageFile, setImageFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    if (!schoolId) return;

    setBusy(true);
    try {
      setRows(await getManagedPublicSarpras(schoolId));
      setError("");
    } catch (e) {
      setError(e.message || "Gagal memuat data fasilitas.");
    } finally {
      setBusy(false);
    }
  }, [schoolId]);

  useEffect(() => {
    load();
  }, [load]);

  const change = (key, value) => {
    setForm(current => ({ ...current, [key]: value }));
  };

  const reset = () => {
    setForm({ ...empty, urutan: rows.length + 1 });
    setEditing(null);
    setImageFile(null);
    setMessage("");
    setError("");
  };

  const edit = row => {
    setEditing(row.id);
    setForm({
      nama: row.nama || "",
      deskripsi: row.deskripsi || "",
      kategori: row.kategori || "Fasilitas Lainnya",
      fotoUrl: row.fotoUrl || "",
      urutan: Number(row.urutan || 0)
    });
    setImageFile(null);
    setMessage("");
    setError("");
  };

  const save = async event => {
    event.preventDefault();

    if (!schoolId) {
      setError("Identitas sekolah tidak ditemukan.");
      return;
    }

    setBusy(true);
    setError("");
    setMessage("");

    try {
      let fotoUrl = form.fotoUrl;

      if (imageFile) {
        setUploading(true);
        fotoUrl = await uploadPublicContentImage("sarpras", imageFile);
        setUploading(false);
      }

      await savePublicSarpras(
        schoolId,
        { ...form, fotoUrl },
        editing || undefined
      );

      setMessage("Data fasilitas berhasil disimpan sebagai draf.");
      reset();
      await load();
    } catch (e) {
      setError(e.message || "Gagal menyimpan data fasilitas.");
    } finally {
      setUploading(false);
      setBusy(false);
    }
  };

  const togglePublish = async row => {
    setBusy(true);
    setError("");
    setMessage("");

    try {
      await setPublicSarprasPublished(
        schoolId,
        row.id,
        !row.isPublished
      );

      await load();
      setMessage(
        row.isPublished
          ? "Publikasi fasilitas berhasil ditarik."
          : "Fasilitas berhasil diterbitkan."
      );
    } catch (e) {
      setError(e.message || "Gagal mengubah status publikasi.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="admin-public-sarpras">
      <header className="aps-heading">
        <button type="button" onClick={onBack}>
          <ArrowLeft size={16} /> Kembali
        </button>

        <div>
          <span>ADMIN INDUK · PORTAL PUBLIK</span>
          <h1>Sarana dan Prasarana Publik</h1>
          <p>
            Kelola informasi fasilitas, ruang pembelajaran,
            lingkungan sekolah, dan sarana pendukung yang
            ditampilkan kepada masyarakat.
          </p>
        </div>
      </header>

      {error && <div className="aps-alert error">{error}</div>}
      {message && <div className="aps-alert">{message}</div>}

      <div className="aps-layout">
        <form className="aps-form" onSubmit={save}>
          <div className="aps-form-title">
            <Building2 size={20} />
            <h2>{editing ? "Edit Fasilitas" : "Tambah Fasilitas"}</h2>
          </div>

          <label>
            Nama fasilitas
            <input
              required
              maxLength={180}
              value={form.nama}
              onChange={e => change("nama", e.target.value)}
              placeholder="Contoh: Ruang Laboratorium IPA"
            />
          </label>

          <label>
            Kategori fasilitas
            <select
              required
              value={form.kategori}
              onChange={e => change("kategori", e.target.value)}
            >
              {categories.map(category => (
                <option key={category}>{category}</option>
              ))}
            </select>
          </label>

          <label>
            Deskripsi fasilitas
            <textarea
              required
              rows="5"
              maxLength={3000}
              value={form.deskripsi}
              onChange={e => change("deskripsi", e.target.value)}
              placeholder="Jelaskan fasilitas, fungsi, dan kondisi fasilitas yang layak diketahui masyarakat."
            />
          </label>

          <label>
            Unggah foto fasilitas (JPG/PNG/WEBP, maks. 5 MB)
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={e => setImageFile(e.target.files?.[0] || null)}
            />
          </label>

          {imageFile && (
            <p className="aps-file-name">
              <ImagePlus size={15} />
              {imageFile.name}
            </p>
          )}

          {form.fotoUrl && (
            <img
              className="aps-preview"
              src={form.fotoUrl}
              alt="Pratinjau fasilitas"
            />
          )}

          <label>
            Atau URL foto HTTPS
            <input
              type="url"
              value={form.fotoUrl}
              onChange={e => {
                change("fotoUrl", e.target.value);
                setImageFile(null);
              }}
              placeholder="https://..."
            />
          </label>

          <label>
            Urutan tampilan
            <input
              type="number"
              min="0"
              value={form.urutan}
              onChange={e => change("urutan", e.target.value)}
            />
          </label>

          <div className="aps-actions">
            <button disabled={busy || uploading} type="submit">
              <Save size={16} />
              {uploading ? "Mengunggah..." : "Simpan Draf"}
            </button>

            {editing && (
              <button
                type="button"
                className="aps-light"
                disabled={busy}
                onClick={reset}
              >
                Batal
              </button>
            )}
          </div>
        </form>

        <section className="aps-list">
          <div className="aps-list-head">
            <div>
              <h2>Daftar Fasilitas</h2>
              <p>{rows.length} fasilitas terdaftar</p>
            </div>

            <button
              type="button"
              onClick={load}
              disabled={busy}
            >
              <RefreshCw size={15} /> Muat ulang
            </button>
          </div>

          {busy && !rows.length ? (
            <p>Memuat data...</p>
          ) : !rows.length ? (
            <p className="aps-empty">
              Belum ada data fasilitas. Silakan tambahkan fasilitas sekolah.
            </p>
          ) : (
            rows.map(row => (
              <article className="aps-row" key={row.id}>
                {row.fotoUrl ? (
                  <img src={row.fotoUrl} alt={row.nama} />
                ) : (
                  <div className="aps-no-image">
                    <Building2 size={22} />
                  </div>
                )}

                <div className="aps-row-info">
                  <strong>{row.nama}</strong>
                  <span>
                    {row.kategori} · {row.isPublished ? "Terbit" : "Draf"}
                  </span>
                  <small>{row.deskripsi}</small>
                </div>

                <button
                  type="button"
                  className="aps-light"
                  disabled={busy}
                  onClick={() => edit(row)}
                >
                  Edit
                </button>

                <button
                  type="button"
                  className={row.isPublished ? "aps-unpublish" : "aps-publish"}
                  disabled={busy}
                  onClick={() => togglePublish(row)}
                >
                  {row.isPublished ? (
                    <><EyeOff size={15} /> Tarik</>
                  ) : (
                    <><Eye size={15} /> Terbitkan</>
                  )}
                </button>
              </article>
            ))
          )}
        </section>
      </div>
    </main>
  );
}
