import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowLeft, BookOpen, Eye, EyeOff, Plus, RefreshCw, Save,
  Bold, Italic, Underline, List, ListOrdered, AlignLeft, AlignCenter,
  AlignRight, AlignJustify, Superscript, Indent,
} from "lucide-react";
import { getManagedPublicAcademic, savePublicAcademic, setPublicAcademicPublished } from "../../services/firestoreService";
import { uploadPublicContentImage } from "../../services/publicContentUpload";
import "./admin-public-academic.css";


const FONT_OPTIONS = ["Arial", "Georgia", "Times New Roman", "Verdana", "Tahoma", "Trebuchet MS"];
const FONT_SIZE_OPTIONS = ["10", "11", "12", "14", "16", "18", "20", "24", "28", "32", "36"];

function academicInitialHtml(value = "") {
  const text = String(value ?? "");
  if (/<\/?(?:p|div|span|strong|b|em|i|u|ol|ul|li|br|sup|sub|font)\b/i.test(text)) return text;
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/\r?\n/g, "<br>");
}

function AcademicRichTextEditor({ value, onChange }) {
  const editorRef = useRef(null);
  const savedSelection = useRef(null);
  const [lineSpacing, setLineSpacing] = useState("1.5");
  const [paragraphSpacing, setParagraphSpacing] = useState("10");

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
    if (editor && editor.innerHTML !== academicInitialHtml(value)) {
      editor.innerHTML = academicInitialHtml(value);
    }
  }, [value]);

  const command = (name, argument = null) => {
    restoreSelection();
    document.execCommand(name, false, argument);
    if (editorRef.current) onChange(editorRef.current.innerHTML);
    rememberSelection();
  };

  const applyFontSize = (size) => {
    if (!size) return;
    restoreSelection();
    document.execCommand("fontSize", false, "7");
    editorRef.current?.querySelectorAll('font[size="7"]').forEach((font) => {
      const span = document.createElement("span");
      span.style.fontSize = `${size}pt`;
      span.innerHTML = font.innerHTML;
      font.replaceWith(span);
    });
    if (editorRef.current) onChange(editorRef.current.innerHTML);
    rememberSelection();
  };

  const applySpacing = (property, value) => {
    restoreSelection();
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
    rememberSelection();
  };

  const ToolButton = ({ title, icon: Icon, action }) => (
    <button type="button" className="apa-editor-tool" title={title} aria-label={title}
      onMouseDown={(event) => event.preventDefault()} onClick={action}>
      <Icon size={15} />
    </button>
  );

  return (
    <div className="apa-rich-editor">
      <div className="apa-editor-toolbar" role="toolbar" aria-label="Pemformatan isi informasi">
        <div className="apa-editor-control-group">
          <select aria-label="Jenis huruf" title="Jenis huruf" defaultValue="Arial"
            onMouseDown={rememberSelection}
            onChange={(event) => { restoreSelection(); command("fontName", event.target.value); }}>
            {FONT_OPTIONS.map((font) => <option key={font} value={font}>{font}</option>)}
          </select>
          <select aria-label="Ukuran huruf" title="Ukuran huruf" defaultValue="14"
            onMouseDown={rememberSelection}
            onChange={(event) => { restoreSelection(); applyFontSize(event.target.value); }}>
            {FONT_SIZE_OPTIONS.map((size) => <option key={size} value={size}>{size} pt</option>)}
          </select>
        </div>
        <span className="apa-editor-divider" />
        <div className="apa-editor-control-group">
          <ToolButton title="Tebal" icon={Bold} action={() => command("bold")} />
          <ToolButton title="Miring" icon={Italic} action={() => command("italic")} />
          <ToolButton title="Garis bawah" icon={Underline} action={() => command("underline")} />
        </div>
        <span className="apa-editor-divider" />
        <div className="apa-editor-control-group">
          <ToolButton title="Bullets" icon={List} action={() => command("insertUnorderedList")} />
          <ToolButton title="Numbering" icon={ListOrdered} action={() => command("insertOrderedList")} />
          <ToolButton title="Multilevel list — tambah tingkat" icon={Indent} action={() => command("indent")} />
        </div>
        <span className="apa-editor-divider" />
        <div className="apa-editor-control-group">
          <ToolButton title="Rata kiri" icon={AlignLeft} action={() => command("justifyLeft")} />
          <ToolButton title="Rata tengah" icon={AlignCenter} action={() => command("justifyCenter")} />
          <ToolButton title="Rata kanan" icon={AlignRight} action={() => command("justifyRight")} />
          <ToolButton title="Rata kiri-kanan" icon={AlignJustify} action={() => command("justifyFull")} />
        </div>
        <span className="apa-editor-divider" />
        <div className="apa-editor-control-group apa-editor-spacing">
          <label>Baris
            <select aria-label="Jarak baris" value={lineSpacing} onMouseDown={rememberSelection}
              onChange={(event) => { setLineSpacing(event.target.value); applySpacing("lineHeight", event.target.value); }}>
              <option value="1">1.0</option><option value="1.15">1.15</option>
              <option value="1.5">1.5</option><option value="2">2.0</option><option value="2.5">2.5</option>
            </select>
          </label>
          <label>Paragraf
            <select aria-label="Jarak paragraf" value={paragraphSpacing} onMouseDown={rememberSelection}
              onChange={(event) => { setParagraphSpacing(event.target.value); applySpacing("marginBottom", `${event.target.value}px`); }}>
              <option value="0">0 px</option><option value="6">6 px</option>
              <option value="10">10 px</option><option value="16">16 px</option><option value="24">24 px</option>
            </select>
          </label>
        </div>
        <span className="apa-editor-divider" />
        <div className="apa-editor-control-group">
          <ToolButton title="Superscript (pangkat atas)" icon={Superscript} action={() => command("superscript")} />
        </div>
      </div>
      <div ref={editorRef} className="apa-rich-editor-content" contentEditable suppressContentEditableWarning
        role="textbox" aria-label="Isi informasi" aria-multiline="true"
        data-placeholder="Tuliskan informasi akademik secara lengkap..."
        onInput={(event) => { rememberSelection(); onChange(event.currentTarget.innerHTML); }}
        onMouseUp={rememberSelection} onKeyUp={rememberSelection}
        onBlur={(event) => onChange(event.currentTarget.innerHTML)} />
    </div>
  );
}

const empty = { judul: "", ringkasan: "", isi: "", kategori: "Informasi Kurikulum", tahunPelajaran: "", semester: "", coverUrl: "", urutan: 0 };

export default function AdminPublicAcademicPage({ schoolId, onBack }) {
  const [rows, setRows] = useState([]);
  const [form, setForm] = useState(empty);
  const [editing, setEditing] = useState(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const [imageFile, setImageFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const load = useCallback(async () => {
    if (!schoolId) return;
    setBusy(true);
    try { setRows(await getManagedPublicAcademic(schoolId)); setError(""); }
    catch (e) { setError(e.message || "Gagal memuat informasi akademik."); }
    finally { setUploading(false); setBusy(false); }
  }, [schoolId]);
  useEffect(() => { load(); }, [load]);

  const change = (key, value) => setForm(current => ({ ...current, [key]: value }));
  const reset = () => { setImageFile(null); setEditing(null); setForm({ ...empty, urutan: rows.length + 1 }); };
  const edit = row => {
    setEditing(row.id);
    setForm({ judul: row.judul || "", ringkasan: row.ringkasan || "", isi: row.isi || "", kategori: row.kategori || "Informasi Kurikulum", tahunPelajaran: row.tahunPelajaran || "", semester: row.semester || "", coverUrl: row.coverUrl || "", urutan: Number(row.urutan || 0) });
    setMessage(""); setError("");
  };
  const save = async event => {
    event.preventDefault();
    if (!String(form.isi || "").replace(/<[^>]*>/g, "").replace(/&nbsp;/g, " ").trim()) {
      setError("Isi informasi wajib diisi.");
      setMessage("");
      return;
    }
    setBusy(true); setError(""); setMessage("");
    try { if(imageFile){setUploading(true);const coverUrl=await uploadPublicContentImage("academic",imageFile);form.coverUrl=coverUrl;setUploading(false);}await savePublicAcademic(schoolId, form, editing || undefined); setMessage("Informasi akademik berhasil disimpan sebagai draf."); reset(); await load(); }
    catch (e) { setError(e.message || "Gagal menyimpan informasi akademik."); }
    finally { setUploading(false); setBusy(false); }
  };
  const togglePublish = async row => {
    setBusy(true); setError(""); setMessage("");
    try { await setPublicAcademicPublished(schoolId, row.id, !row.isPublished); await load(); setMessage(row.isPublished ? "Publikasi ditarik." : "Informasi akademik berhasil diterbitkan."); }
    catch (e) { setError(e.message || "Gagal mengubah status publikasi."); }
    finally { setUploading(false); setBusy(false); }
  };

  return <main className="admin-public-academic">
    <header className="apa-heading"><button type="button" onClick={onBack}><ArrowLeft size={16}/> Kembali</button><div><span>ADMIN INDUK · PORTAL PUBLIK</span><h1>Informasi Akademik</h1><p>Kelola kalender pendidikan, kurikulum, tahun pelajaran, program pembelajaran, dan pengumuman akademik.</p></div></header>
    {error && <div className="apa-alert error">{error}</div>}{message && <div className="apa-alert">{message}</div>}
    <div className="apa-layout">
      <form className="apa-form" onSubmit={save}>
        <div className="apa-form-title"><BookOpen size={19}/><h2>{editing ? "Edit Informasi" : "Tambah Informasi"}</h2></div>
        <label>Judul informasi<input required maxLength="180" value={form.judul} onChange={e => change("judul", e.target.value)} placeholder="Contoh: Kalender Pendidikan 2026/2027"/></label>
        <label>Ringkasan<textarea required rows="2" maxLength="500" value={form.ringkasan} onChange={e => change("ringkasan", e.target.value)} placeholder="Ringkasan yang tampil pada portal publik"/></label>
        <div className="apa-field apa-field-wide">
          <span>Isi informasi</span>
          <AcademicRichTextEditor value={form.isi} onChange={(value) => change("isi", value)} />
        </div>
        <div className="apa-form-row"><label>Kategori<select value={form.kategori} onChange={e => change("kategori", e.target.value)}><option>Kalender Pendidikan</option><option>Informasi Kurikulum</option><option>Tahun Pelajaran</option><option>Program Pembelajaran</option><option>Pengumuman Akademik</option><option>Dokumen Akademik</option></select></label><label>Semester<select value={form.semester} onChange={e => change("semester", e.target.value)}><option value="">Tidak ditentukan</option><option>Ganjil</option><option>Genap</option></select></label></div>
        <label>Tahun pelajaran<input maxLength="20" value={form.tahunPelajaran} onChange={e => change("tahunPelajaran", e.target.value)} placeholder="2026/2027"/></label>
        <label>Unggah gambar sampul (JPG/PNG/WEBP, maks. 5 MB)<input type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>setImageFile(e.target.files?.[0]||null)}/></label>{form.coverUrl&&<img className="public-content-preview" src={form.coverUrl} alt="Pratinjau sampul"/>}
        <label>Urutan tampilan<input type="number" min="0" value={form.urutan} onChange={e => change("urutan", e.target.value)}/></label>
        <div className="apa-actions"><button disabled={busy||uploading} type="submit"><Save size={16}/> {uploading?"Mengunggah...":"Simpan Draf"}</button>{editing && <button type="button" className="apa-light" onClick={reset}>Batal</button>}</div>
      </form>
      <section className="apa-list"><div className="apa-list-head"><div><h2>Daftar Informasi Akademik</h2><p>{rows.length} konten terdaftar</p></div><button type="button" onClick={load} disabled={busy}><RefreshCw size={15}/> Muat ulang</button></div>
        {busy && !rows.length ? <p>Memuat data...</p> : !rows.length ? <p className="apa-empty">Belum ada informasi akademik.</p> : rows.map(row => <article className="apa-row" key={row.id}><div className="apa-row-info"><strong>{row.judul}</strong><span>{row.kategori} · {row.tahunPelajaran || "Tahun pelajaran tidak ditentukan"} · {row.isPublished ? "Terbit" : "Draf"}</span><small>{row.ringkasan}</small></div><button type="button" className="apa-light" onClick={() => edit(row)}>Edit</button><button type="button" className={row.isPublished ? "apa-unpublish" : "apa-publish"} disabled={busy} onClick={() => togglePublish(row)}>{row.isPublished ? <><EyeOff size={15}/> Tarik</> : <><Eye size={15}/> Terbitkan</>}</button></article>)}
      </section>
    </div>
  </main>;
}
