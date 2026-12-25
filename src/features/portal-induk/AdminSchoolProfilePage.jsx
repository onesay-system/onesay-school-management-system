import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft, Globe2, Save, ShieldCheck, Eye, EyeOff, RefreshCw,
  Building2, MapPin, Phone, Image as ImageIcon, BookOpen, Upload,
  Trash2, Bold, Italic, Underline, List, ListOrdered, AlignLeft, AlignCenter,
  AlignRight, AlignJustify, Superscript, Indent,
} from "lucide-react";
import { auth } from "../../config/firebase";
import { getPublicSchoolProfile, savePublicSchoolProfile } from "../../services/firestoreService";
import "./admin-school-profile.css";

const EMPTY = {
  namaSekolah: "", npsn: "", kepalaSekolah: "", email: "", telepon: "",
  website: "", alamat: "", kecamatan: "", kabupaten: "", provinsi: "",
  kodePos: "", logoUrl: "", coverUrl: "", visi: "", misi: "", sejarah: "",
  sambutan: "",
};

const GROUPS = [
  {
    id: "identity", title: "Identitas Sekolah", description: "Nama resmi dan identitas dasar satuan pendidikan.", icon: Building2,
    fields: [
      ["namaSekolah", "Nama sekolah", "text", true],
      ["npsn", "NPSN", "text"],
      ["kepalaSekolah", "Nama kepala sekolah", "text"],
    ],
  },
  {
    id: "contact", title: "Kontak dan Alamat", description: "Informasi yang dapat digunakan masyarakat untuk menghubungi sekolah.", icon: Phone,
    fields: [
      ["email", "Email resmi", "email"],
      ["telepon", "Telepon sekolah", "tel"],
      ["website", "Website sekolah", "url"],
      ["alamat", "Alamat lengkap", "textarea"],
      ["kecamatan", "Kecamatan", "text"],
      ["kabupaten", "Kabupaten", "text"],
      ["provinsi", "Provinsi", "text"],
      ["kodePos", "Kode pos", "text"],
    ],
  },
  {
    id: "about", title: "Profil dan Arah Sekolah", description: "Konten naratif yang akan dibaca pengunjung portal.", icon: BookOpen,
    fields: [
      ["sambutan", "Sambutan kepala sekolah", "textarea"],
      ["visi", "Visi sekolah", "textarea"],
      ["misi", "Misi sekolah", "textarea"],
      ["sejarah", "Sejarah singkat sekolah", "textarea"],
    ],
  },
];

const DRIVE_API = (import.meta.env.VITE_ONESAY_DRIVE_API_URL || "http://localhost:8080").replace(/\/+$/, "");
const MAX_IMAGE_SIZE = 5 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];

function validOptionalUrl(value, label) {
  if (!value.trim()) return "";
  try {
    const url = new URL(value);
    if (url.protocol !== "https:") return `${label} harus menggunakan HTTPS.`;
  } catch {
    return `${label} bukan URL yang valid.`;
  }
  return "";
}

function getManagedAsset(url, type) {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    const match = parsed.pathname.match(new RegExp(`/school-profile/public/[^/]+/${type}/([^/]+)$`));
    return match ? match[1] : null;
  } catch {
    return null;
  }
}


const FONT_OPTIONS = [
  ["Arial", "Arial"], ["Georgia", "Georgia"], ["Times New Roman", "Times New Roman"],
  ["Verdana", "Verdana"], ["Tahoma", "Tahoma"], ["Trebuchet MS", "Trebuchet MS"],
];
const FONT_SIZE_OPTIONS = ["10", "11", "12", "14", "16", "18", "20", "24", "28", "32", "36"];

function editorInitialHtml(value = "") {
  const text = String(value ?? "");
  if (/<\/?(?:p|div|span|strong|b|em|i|u|ol|ul|li|br|sup|font)\b/i.test(text)) return text;
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/\r?\n/g, "<br>");
}

function RichTextEditor({ label, value, onChange, placeholder }) {
  const editorRef = useRef(null);
  const [lineSpacing, setLineSpacing] = useState("1.5");
  const [paragraphSpacing, setParagraphSpacing] = useState("10");
  const savedSelection = useRef(null);

  const rememberSelection = () => {
    const selection = window.getSelection();
    if (selection?.rangeCount && editorRef.current?.contains(selection.anchorNode)) {
      savedSelection.current = selection.getRangeAt(0).cloneRange();
    }
  };
  const restoreSelection = () => {
    const selection = window.getSelection();
    if (savedSelection.current && editorRef.current) {
      editorRef.current.focus();
      selection.removeAllRanges();
      selection.addRange(savedSelection.current);
    } else {
      editorRef.current?.focus();
    }
  };

  useEffect(() => {
    const editor = editorRef.current;
    if (editor && editor.innerHTML !== editorInitialHtml(value)) {
      editor.innerHTML = editorInitialHtml(value);
    }
  }, [value]);

  const focusEditor = () => restoreSelection();

  const command = (name, argument = null) => {
    focusEditor();
    document.execCommand(name, false, argument);
    if (editorRef.current) onChange(editorRef.current.innerHTML);
  };

  const applyFontSize = (size) => {
    if (!size) return;
    focusEditor();
    document.execCommand("fontSize", false, "7");
    editorRef.current?.querySelectorAll('font[size="7"]').forEach((font) => {
      const span = document.createElement("span");
      span.style.fontSize = `${size}pt`;
      span.innerHTML = font.innerHTML;
      font.replaceWith(span);
    });
    if (editorRef.current) onChange(editorRef.current.innerHTML);
  };

  const applyBlockSpacing = (property, value) => {
    focusEditor();
    const selection = window.getSelection();
    let node = selection?.anchorNode;
    if (node?.nodeType === Node.TEXT_NODE) node = node.parentElement;
    const editor = editorRef.current;
    while (node && node !== editor && !["P", "DIV", "LI", "H1", "H2", "H3"].includes(node.tagName)) {
      node = node.parentElement;
    }
    if (!node || node === editor) {
      const paragraph = document.createElement("p");
      paragraph.innerHTML = "<br>";
      editor?.appendChild(paragraph);
      node = paragraph;
    }
    node.style[property] = value;
    if (editor) onChange(editor.innerHTML);
  };

  const ToolButton = ({ title, icon: Icon, action, active = false }) => (
    <button type="button" className={`spa-editor-tool${active ? " is-active" : ""}`}
      title={title} aria-label={title} onMouseDown={(event) => event.preventDefault()}
      onClick={action}><Icon size={15} /></button>
  );

  return (
    <div className="spa-rich-editor">
      <div className="spa-editor-toolbar" role="toolbar" aria-label={`Format tulisan ${label}`}>
        <div className="spa-editor-control-group">
          <select aria-label="Jenis huruf" title="Jenis huruf" defaultValue="Arial"
            onMouseDown={rememberSelection}
            onChange={(event) => { restoreSelection(); command("fontName", event.target.value); }}>
            {FONT_OPTIONS.map(([value, name]) => <option key={value} value={value}>{name}</option>)}
          </select>
          <select aria-label="Ukuran huruf" title="Ukuran huruf" defaultValue="14"
            onMouseDown={rememberSelection}
            onChange={(event) => { restoreSelection(); applyFontSize(event.target.value); }}>
            {FONT_SIZE_OPTIONS.map((size) => <option key={size} value={size}>{size} pt</option>)}
          </select>
        </div>
        <span className="spa-editor-divider" />
        <div className="spa-editor-control-group">
          <ToolButton title="Tebal (Bold)" icon={Bold} action={() => command("bold")} />
          <ToolButton title="Miring (Italic)" icon={Italic} action={() => command("italic")} />
          <ToolButton title="Garis bawah (Underline)" icon={Underline} action={() => command("underline")} />
        </div>
        <span className="spa-editor-divider" />
        <div className="spa-editor-control-group">
          <ToolButton title="Bullets" icon={List} action={() => command("insertUnorderedList")} />
          <ToolButton title="Numbering" icon={ListOrdered} action={() => command("insertOrderedList")} />
          <ToolButton title="Multilevel List — tambah tingkat" icon={Indent} action={() => command("indent")} />
        </div>
        <span className="spa-editor-divider" />
        <div className="spa-editor-control-group">
          <ToolButton title="Rata kiri" icon={AlignLeft} action={() => command("justifyLeft")} />
          <ToolButton title="Rata tengah" icon={AlignCenter} action={() => command("justifyCenter")} />
          <ToolButton title="Rata kanan" icon={AlignRight} action={() => command("justifyRight")} />
          <ToolButton title="Rata kiri-kanan (Justify)" icon={AlignJustify} action={() => command("justifyFull")} />
        </div>
        <span className="spa-editor-divider" />
        <div className="spa-editor-control-group spa-editor-spacing">
          <label title="Jarak baris">Baris
            <select aria-label="Jarak baris" value={lineSpacing}
              onMouseDown={rememberSelection}
              onChange={(event) => { restoreSelection(); setLineSpacing(event.target.value); applyBlockSpacing("lineHeight", event.target.value); }}>
              <option value="1">1.0</option><option value="1.15">1.15</option>
              <option value="1.5">1.5</option><option value="2">2.0</option>
              <option value="2.5">2.5</option>
            </select>
          </label>
          <label title="Jarak paragraf">Paragraf
            <select aria-label="Jarak paragraf" value={paragraphSpacing}
              onMouseDown={rememberSelection}
              onChange={(event) => { restoreSelection(); setParagraphSpacing(event.target.value); applyBlockSpacing("marginBottom", `${event.target.value}px`); }}>
              <option value="0">0 px</option><option value="6">6 px</option>
              <option value="10">10 px</option><option value="16">16 px</option>
              <option value="24">24 px</option>
            </select>
          </label>
        </div>
        <span className="spa-editor-divider" />
        <div className="spa-editor-control-group">
          <ToolButton title="Superscript (pangkat atas)" icon={Superscript} action={() => command("superscript")} />
        </div>
      </div>
      <div
        ref={editorRef}
        className="spa-rich-editor-content"
        contentEditable
        suppressContentEditableWarning
        role="textbox"
        aria-label={label}
        aria-multiline="true"
        data-placeholder={placeholder}
        onInput={(event) => { rememberSelection(); onChange(event.currentTarget.innerHTML); }}
        onMouseUp={rememberSelection}
        onKeyUp={rememberSelection}
        onBlur={(event) => onChange(event.currentTarget.innerHTML)}
      />
    </div>
  );
}

export default function AdminSchoolProfilePage({ schoolId, onBack }) {
  const [form, setForm] = useState(EMPTY);
  const [published, setPublished] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingAsset, setUploadingAsset] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState(false);
  const [updatedAt, setUpdatedAt] = useState(null);
  const [localPreviews, setLocalPreviews] = useState({ logo: "", cover: "" });
  const localPreviewUrls = useRef({ logo: "", cover: "" });
  const logoInput = useRef(null);
  const coverInput = useRef(null);
  const previousAssets = useRef({ logoUrl: "", coverUrl: "" });

  const load = async () => {
    if (!schoolId) {
      setNotice("Identitas sekolah tidak tersedia pada akun ini.");
      setError(true);
      setLoading(false);
      return;
    }
    setLoading(true);
    setNotice("");
    try {
      const data = await getPublicSchoolProfile(schoolId);
      if (data) {
        const next = { ...EMPTY };
        for (const key of Object.keys(EMPTY)) next[key] = data[key] ?? "";
        setForm(next);
        previousAssets.current = { logoUrl: next.logoUrl, coverUrl: next.coverUrl };
        setPublished(data.isPublished === true);
        setUpdatedAt(data.updatedAt?.toDate?.() || null);
        const user = auth.currentUser;
        if (user) {
          const token = await user.getIdToken();
          const previewEntries = await Promise.all(["logo", "cover"].map(async (type) => {
            const field = type === "logo" ? "logoUrl" : "coverUrl";
            const fileId = getManagedAsset(next[field], type);
            if (!fileId) return [type, ""];
            const response = await fetch(`${DRIVE_API}/school-profile/assets/${type}/${encodeURIComponent(fileId)}/preview`, {
              headers: { Authorization: `Bearer ${token}` },
            });
            if (!response.ok) return [type, ""];
            const blob = await response.blob();
            if (!blob.type.startsWith("image/")) return [type, ""];
            return [type, URL.createObjectURL(blob)];
          }));
          previewEntries.forEach(([type, url]) => {
            if (url) localPreviewUrls.current[type] = url;
          });
          setLocalPreviews(Object.fromEntries(previewEntries));
        }
      } else {
        setForm(EMPTY);
        previousAssets.current = { logoUrl: "", coverUrl: "" };
        setPublished(false);
        setUpdatedAt(null);
      }
    } catch (e) {
      console.error("Gagal memuat profil publik sekolah:", e);
      setNotice(e?.message || "Profil sekolah gagal dimuat.");
      setError(true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, [schoolId]);

  useEffect(() => () => {
    Object.values(localPreviewUrls.current).forEach((url) => { if (url) URL.revokeObjectURL(url); });
  }, []);

  const change = (key, value) => setForm((current) => ({ ...current, [key]: value }));

  const uploadAsset = async (type, file) => {
    if (!file) return;
    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      setNotice("Gambar harus berformat JPG, PNG, atau WebP.");
      setError(true);
      return;
    }
    if (file.size > MAX_IMAGE_SIZE) {
      setNotice("Ukuran gambar maksimal 5 MB.");
      setError(true);
      return;
    }
    const user = auth.currentUser;
    if (!user) {
      setNotice("Sesi login tidak ditemukan. Silakan login kembali.");
      setError(true);
      return;
    }

    const previewUrl = URL.createObjectURL(file);
    if (localPreviewUrls.current[type]) URL.revokeObjectURL(localPreviewUrls.current[type]);
    localPreviewUrls.current[type] = previewUrl;
    setLocalPreviews((current) => ({ ...current, [type]: previewUrl }));
    setUploadingAsset(type);
    setNotice("Mengunggah gambar ke Google Drive sekolah...");
    setError(false);

    try {
      const token = await user.getIdToken();
      const body = new FormData();
      body.append("asset", file);
      const response = await fetch(`${DRIVE_API}/school-profile/assets/${type}`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body,
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok || !result.success || !result.url) {
        throw new Error(result.message || "Upload gambar gagal.");
      }
      const field = type === "logo" ? "logoUrl" : "coverUrl";
      change(field, result.url);
      setNotice(`${type === "logo" ? "Logo sekolah" : "Gambar sampul"} berhasil diunggah. Klik Simpan Draf atau Simpan & Publikasikan untuk menerapkan perubahan.`);
    } catch (e) {
      if (localPreviewUrls.current[type]) URL.revokeObjectURL(localPreviewUrls.current[type]);
      localPreviewUrls.current[type] = "";
      setLocalPreviews((current) => ({ ...current, [type]: "" }));
      console.error("Upload identitas visual gagal:", e);
      setNotice(e?.message || "Upload gambar gagal. Periksa koneksi ONESAY Drive API.");
      setError(true);
    } finally {
      setUploadingAsset("");
    }
  };

  const cleanupReplacedAssets = async (oldAssets, newAssets) => {
    const user = auth.currentUser;
    if (!user) return;
    const token = await user.getIdToken();
    const tasks = [
      ["logo", oldAssets.logoUrl, newAssets.logoUrl],
      ["cover", oldAssets.coverUrl, newAssets.coverUrl],
    ];
    for (const [type, oldUrl, newUrl] of tasks) {
      const oldFileId = getManagedAsset(oldUrl, type);
      if (!oldFileId || oldUrl === newUrl) continue;
      try {
        await fetch(`${DRIVE_API}/school-profile/assets/${type}/${encodeURIComponent(oldFileId)}`, {
          method: "DELETE",
          headers: { Authorization: `Bearer ${token}` },
        });
      } catch (cleanupError) {
        console.warn("Pembersihan aset profil lama ditunda:", cleanupError);
      }
    }
  };

  const save = async (nextPublished = published) => {
    if (!schoolId) return;
    if (!form.namaSekolah.trim()) {
      setNotice("Nama sekolah wajib diisi sebelum disimpan.");
      setError(true);
      return;
    }
    if (form.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      setNotice("Format email resmi belum valid.");
      setError(true);
      return;
    }
    const urlError = validOptionalUrl(form.website, "Website");
    if (urlError) {
      setNotice(urlError);
      setError(true);
      return;
    }
    if (uploadingAsset) {
      setNotice("Tunggu hingga upload gambar selesai.");
      setError(true);
      return;
    }

    setSaving(true);
    setNotice("");
    setError(false);
    try {
      const oldAssets = previousAssets.current;
      await savePublicSchoolProfile(schoolId, form, nextPublished);
      await cleanupReplacedAssets(oldAssets, form);
      previousAssets.current = { logoUrl: form.logoUrl, coverUrl: form.coverUrl };
      setPublished(nextPublished);
      setUpdatedAt(new Date());
      setNotice(nextPublished
        ? "Profil berhasil disimpan dan dipublikasikan."
        : "Profil berhasil disimpan sebagai draf.");
    } catch (e) {
      console.error("Gagal menyimpan profil publik sekolah:", e);
      setNotice(e?.message || "Profil sekolah gagal disimpan. Periksa koneksi dan hak akses.");
      setError(true);
    } finally {
      setSaving(false);
    }
  };

  const renderAsset = (type, label, hint, inputRef) => {
    const field = type === "logo" ? "logoUrl" : "coverUrl";
    const preview = localPreviews[type] || form[field];
    const isUploading = uploadingAsset === type;
    return (
      <div className={`spa-upload-card ${type === "cover" ? "is-cover" : "is-logo"}`} key={type}>
        <div className="spa-upload-copy">
          <span className="spa-upload-label">{label}</span>
          <p>{hint}</p>
        </div>
        <div className={`spa-upload-preview ${type === "logo" ? "is-logo" : "is-cover"}`}>
          {preview ? (
            <img src={preview} alt={`Pratinjau ${label}`} onError={(e) => { e.currentTarget.style.display = "none"; }} />
          ) : (
            <div className="spa-upload-empty"><ImageIcon size={type === "logo" ? 32 : 38} /><span>Belum ada gambar</span></div>
          )}
        </div>
        <input
          ref={inputRef}
          className="spa-upload-input"
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) uploadAsset(type, file);
            e.target.value = "";
          }}
        />
        <div className="spa-upload-actions">
          <button type="button" className="spa-upload-button" disabled={saving || Boolean(uploadingAsset)} onClick={() => inputRef.current?.click()}>
            <Upload size={15} /> {isUploading ? "Mengunggah..." : preview ? "Ganti gambar" : "Upload gambar"}
          </button>
          {form[field] && (
            <button type="button" className="spa-upload-remove" disabled={saving || Boolean(uploadingAsset)} onClick={() => {
              change(field, "");
              if (localPreviewUrls.current[type]) URL.revokeObjectURL(localPreviewUrls.current[type]);
              localPreviewUrls.current[type] = "";
              setLocalPreviews((current) => ({ ...current, [type]: "" }));
            }}>
              <Trash2 size={14} /> Hapus
            </button>
          )}
        </div>
        <small className="spa-upload-hint">{type === "logo" ? "PNG transparan disarankan · Maks. 5 MB" : "Rasio 16:5 atau 16:9 disarankan · Maks. 5 MB"}</small>
      </div>
    );
  };

  return (
    <section className="school-profile-admin">
      <div className="spa-heading">
        <button className="spa-back" onClick={onBack}><ArrowLeft size={17} /> Kembali ke Portal</button>
        <div className="spa-heading-row">
          <div>
            <span className="spa-kicker"><Globe2 size={15} /> PORTAL PUBLIK ONESAY</span>
            <h1>Profil Sekolah</h1>
            <p>Kelola identitas dan informasi resmi yang ditampilkan kepada masyarakat.</p>
          </div>
          <span className={`spa-status ${published ? "is-published" : "is-draft"}`}>
            {published ? "Dipublikasikan" : "Draf"}
          </span>
        </div>
      </div>

      {notice && <div className={`spa-notice ${error ? "is-error" : ""}`} role="status">{notice}</div>}

      <div className="spa-security">
        <ShieldCheck size={19} />
        <span>Logo dan gambar sampul disimpan pada folder <b>8. PUBLIC_PROFILE</b> Google Drive sekolah. Pengunjung hanya dapat melihat gambar ketika profil dipublikasikan.</span>
      </div>

      {loading ? (
        <div className="spa-loading"><RefreshCw className="spa-spin" size={20} /> Memuat profil sekolah...</div>
      ) : (
        <>
          <div className="spa-form-sections">
            {GROUPS.map((group) => {
              const Icon = group.icon;
              return (
                <section className="spa-form-section" key={group.id}>
                  <div className="spa-section-heading">
                    <span className="spa-section-icon"><Icon size={19} /></span>
                    <div><h2>{group.title}</h2><p>{group.description}</p></div>
                  </div>
                  <div className="spa-form-grid">
                    {group.fields.map(([key, label, type, required]) => (
                      type === "textarea" && group.id === "about" ? (
                        <div className="spa-field is-wide" key={key}>
                          <span>{label}{required && " *"}</span>
                          <RichTextEditor
                            label={label}
                            value={form[key]}
                            onChange={(value) => change(key, value)}
                            placeholder={`Tuliskan ${label.toLowerCase()}...`}
                          />
                        </div>
                      ) : (
                        <label className={`spa-field ${type === "textarea" ? "is-wide" : ""}`} key={key}>
                          <span>{label}{required && " *"}</span>
                          {type === "textarea" ? (
                            <textarea
                              rows={key === "sejarah" || key === "sambutan" ? 5 : 3}
                              value={form[key]}
                              onChange={(e) => change(key, e.target.value)}
                              placeholder={`Tuliskan ${label.toLowerCase()}...`}
                            />
                          ) : (
                            <input
                              type={type}
                              value={form[key]}
                              onChange={(e) => change(key, e.target.value)}
                              placeholder={`Masukkan ${label.toLowerCase()}`}
                            />
                          )}
                        </label>
                      )
                    ))}
                  </div>
                </section>
              );
            })}
            <section className="spa-form-section spa-visual-section">
              <div className="spa-section-heading">
                <span className="spa-section-icon"><ImageIcon size={19} /></span>
                <div><h2>Identitas Visual</h2><p>Upload logo dan foto sampul yang akan ditampilkan pada profil publik sekolah.</p></div>
              </div>
              <div className="spa-upload-grid">
                {renderAsset("logo", "Logo Sekolah", "Logo resmi untuk identitas sekolah pada portal publik.", logoInput)}
                {renderAsset("cover", "Gambar Sampul", "Foto utama sekolah untuk memperkuat tampilan profil publik.", coverInput)}
              </div>
            </section>
          </div>

          <div className="spa-actions">
            <div className="spa-publish-toggle">
              <span>Status publikasi</span>
              <b>{published ? "Profil dapat dilihat pengunjung" : "Profil hanya tersimpan sebagai draf"}</b>
              {updatedAt && <small>Terakhir diperbarui: {updatedAt.toLocaleString("id-ID")}</small>}
            </div>
            <div className="spa-action-buttons">
              <button className="spa-save-draft" disabled={saving || Boolean(uploadingAsset)} onClick={() => save(false)}>
                <EyeOff size={16} /> Simpan Draf
              </button>
              <button className="spa-publish" disabled={saving || Boolean(uploadingAsset)} onClick={() => save(true)}>
                <Eye size={16} /> {saving ? "Menyimpan..." : "Simpan & Publikasikan"}
              </button>
            </div>
          </div>
        </>
      )}
    </section>
  );
}
