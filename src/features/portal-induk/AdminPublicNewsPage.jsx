import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowLeft, Eye, EyeOff, Newspaper, RefreshCw, Save,
  Bold, Italic, Underline, List, ListOrdered, Indent, Outdent,
  AlignLeft, AlignCenter, AlignRight, AlignJustify, Superscript,
  Minus, Plus, Type, ALargeSmall,
} from "lucide-react";
import { getManagedPublicNews, savePublicNews, setPublicNewsPublished } from "../../services/firestoreService";
import { uploadPublicContentImage } from "../../services/publicContentUpload";
import "./admin-public-news.css";

const empty = { judul: "", ringkasan: "", isi: "", coverUrl: "", kategori: "Berita", urutan: 0 };
export default function AdminPublicNewsPage({ schoolId, onBack }) {
  const [rows,setRows]=useState([]),[form,setForm]=useState(empty),[editing,setEditing]=useState(null),[busy,setBusy]=useState(false),[message,setMessage]=useState(""),[error,setError]=useState("");
  const [imageFile, setImageFile] = useState(null);
  const editorRef = useRef(null);
  const savedSelectionRef = useRef(null);

  const saveEditorSelection = () => {
    const selection = window.getSelection();
    if (selection?.rangeCount && editorRef.current?.contains(selection.anchorNode)) {
      savedSelectionRef.current = selection.getRangeAt(0).cloneRange();
    }
  };

  const restoreEditorSelection = () => {
    const selection = window.getSelection();
    if (savedSelectionRef.current && editorRef.current) {
      editorRef.current.focus();
      selection.removeAllRanges();
      selection.addRange(savedSelectionRef.current);
    } else {
      editorRef.current?.focus();
    }
  };

  const runEditorCommand = (command, value = null) => {
    restoreEditorSelection();
    document.execCommand(command, false, value);
    if (editorRef.current) change("isi", editorRef.current.innerHTML);
    saveEditorSelection();
  };

  const applyBlockStyle = (property, value) => {
    restoreEditorSelection();
    const selection = window.getSelection();
    const editor = editorRef.current;
    if (!editor) return;
    const blocks = new Set();
    if (selection?.rangeCount) {
      const range = selection.getRangeAt(0);
      const start = range.startContainer.nodeType === 1 ? range.startContainer : range.startContainer.parentElement;
      const end = range.endContainer.nodeType === 1 ? range.endContainer : range.endContainer.parentElement;
      [start, end].forEach(node => {
        const block = node?.closest?.("p, div, li, h1, h2, h3, blockquote");
        if (block && editor.contains(block)) blocks.add(block);
      });
    }
    if (!blocks.size) {
      const block = selection?.anchorNode?.parentElement?.closest?.("p, div, li, h1, h2, h3, blockquote");
      if (block && editor.contains(block)) blocks.add(block);
      else blocks.add(editor);
    }
    blocks.forEach(block => { block.style[property] = value; });
    change("isi", editor.innerHTML);
    saveEditorSelection();
  };

  const applyFontSize = (value) => {
    restoreEditorSelection();
    const selection = window.getSelection();
    if (!selection?.rangeCount || selection.isCollapsed) return;
    const range = selection.getRangeAt(0);
    const span = document.createElement("span");
    span.style.fontSize = value;
    try {
      range.surroundContents(span);
    } catch {
      span.appendChild(range.extractContents());
      range.insertNode(span);
    }
    selection.removeAllRanges();
    const nextRange = document.createRange();
    nextRange.selectNodeContents(span);
    selection.addRange(nextRange);
    change("isi", editorRef.current.innerHTML);
    saveEditorSelection();
  };
  const [uploading, setUploading] = useState(false);
  const [editorVersion, setEditorVersion] = useState(0);
  const load=useCallback(async()=>{if(!schoolId)return;setBusy(true);try{setRows(await getManagedPublicNews(schoolId));setError("");}catch(e){setError(e.message||"Gagal memuat berita.");}finally{setUploading(false);setBusy(false);}},[schoolId]);
  useEffect(()=>{load();},[load]);
  const change=(key,value)=>setForm(v=>({...v,[key]:value}));
  const reset=()=>{setImageFile(null);setEditing(null);setForm({...empty,urutan:rows.length+1});savedSelectionRef.current=null;setEditorVersion(v=>v+1);};
  const edit=row=>{setEditing(row.id);setForm({judul:row.judul||"",ringkasan:row.ringkasan||"",isi:row.isi||"",coverUrl:row.coverUrl||"",kategori:row.kategori||"Berita",urutan:Number(row.urutan||0)});setMessage("");savedSelectionRef.current=null;setEditorVersion(v=>v+1);};
  const save=async e=>{e.preventDefault();setBusy(true);setError("");setMessage("");try{if(imageFile){setUploading(true);const coverUrl=await uploadPublicContentImage("news",imageFile);form.coverUrl=coverUrl;setUploading(false);}await savePublicNews(schoolId,form,editing||undefined);setMessage("Berita berhasil disimpan sebagai draf.");reset();await load();}catch(e){setError(e.message||"Gagal menyimpan berita.");}finally{setUploading(false);setBusy(false);}};
  const publish=async row=>{setBusy(true);setError("");try{await setPublicNewsPublished(schoolId,row.id,!row.isPublished);await load();setMessage(row.isPublished?"Publikasi berita ditarik.":"Berita berhasil diterbitkan.");}catch(e){setError(e.message||"Gagal mengubah status.");}finally{setUploading(false);setBusy(false);}};
  return <main className="admin-public-news"><header className="apn-heading"><button type="button" onClick={onBack}><ArrowLeft size={16}/> Kembali</button><div><span>ADMIN INDUK · PORTAL PUBLIK</span><h1>Berita dan Pengumuman</h1><p>Kelola informasi resmi yang akan ditampilkan kepada masyarakat.</p></div></header>
  {error&&<div className="apn-alert error">{error}</div>}{message&&<div className="apn-alert">{message}</div>}
  <div className="apn-layout"><form className="apn-form" onSubmit={save}><div className="apn-form-title"><Newspaper size={19}/><h2>{editing?"Edit Berita":"Tambah Berita"}</h2></div>
  <label>Judul berita<input required maxLength="180" value={form.judul} onChange={e=>change("judul",e.target.value)} placeholder="Judul berita atau pengumuman"/></label>
  <label>Ringkasan<textarea required maxLength="400" rows="3" value={form.ringkasan} onChange={e=>change("ringkasan",e.target.value)} placeholder="Ringkasan singkat untuk kartu berita"/></label>
  <div className="apn-editor-field">
    <label htmlFor="apn-news-editor">Isi berita</label>
    <div className="apn-editor-shell">
      <div className="apn-editor-toolbar" role="toolbar" aria-label="Pemformatan isi berita">
        <div className="apn-toolbar-group apn-toolbar-selects">
          <label className="apn-toolbar-select" title="Jenis huruf"><Type size={15}/><select aria-label="Jenis huruf" defaultValue="Arial" onMouseDown={saveEditorSelection} onChange={e=>runEditorCommand("fontName",e.target.value)}><option value="Arial">Arial</option><option value="Georgia">Georgia</option><option value="Times New Roman">Times New Roman</option><option value="Verdana">Verdana</option><option value="Tahoma">Tahoma</option><option value="Courier New">Courier New</option></select></label>
          <label className="apn-toolbar-select" title="Ukuran huruf"><ALargeSmall size={15}/><select aria-label="Ukuran huruf" defaultValue="14px" onMouseDown={saveEditorSelection} onChange={e=>applyFontSize(e.target.value)}><option value="10px">10</option><option value="12px">12</option><option value="14px">14</option><option value="16px">16</option><option value="18px">18</option><option value="20px">20</option><option value="24px">24</option><option value="28px">28</option><option value="32px">32</option></select></label>
        </div>
        <div className="apn-toolbar-group">
          <button type="button" title="Tebal" aria-label="Tebal" onMouseDown={e=>e.preventDefault()} onClick={()=>runEditorCommand("bold")}><Bold/></button>
          <button type="button" title="Miring" aria-label="Miring" onMouseDown={e=>e.preventDefault()} onClick={()=>runEditorCommand("italic")}><Italic/></button>
          <button type="button" title="Garis bawah" aria-label="Garis bawah" onMouseDown={e=>e.preventDefault()} onClick={()=>runEditorCommand("underline")}><Underline/></button>
          <button type="button" title="Superscript / pangkat" aria-label="Superscript atau pangkat" onMouseDown={e=>e.preventDefault()} onClick={()=>runEditorCommand("superscript")}><Superscript/></button>
        </div>
        <div className="apn-toolbar-group">
          <button type="button" title="Bullet list" aria-label="Bullet list" onMouseDown={e=>e.preventDefault()} onClick={()=>runEditorCommand("insertUnorderedList")}><List/></button>
          <button type="button" title="Numbering" aria-label="Numbering" onMouseDown={e=>e.preventDefault()} onClick={()=>runEditorCommand("insertOrderedList")}><ListOrdered/></button>
          <button type="button" title="Kurangi indentasi" aria-label="Kurangi indentasi" onMouseDown={e=>e.preventDefault()} onClick={()=>runEditorCommand("outdent")}><Outdent/></button>
          <button type="button" title="Tambah indentasi / multilevel" aria-label="Tambah indentasi atau multilevel list" onMouseDown={e=>e.preventDefault()} onClick={()=>runEditorCommand("indent")}><Indent/></button>
        </div>
        <div className="apn-toolbar-group">
          <button type="button" title="Rata kiri" aria-label="Rata kiri" onMouseDown={e=>e.preventDefault()} onClick={()=>runEditorCommand("justifyLeft")}><AlignLeft/></button>
          <button type="button" title="Rata tengah" aria-label="Rata tengah" onMouseDown={e=>e.preventDefault()} onClick={()=>runEditorCommand("justifyCenter")}><AlignCenter/></button>
          <button type="button" title="Rata kanan" aria-label="Rata kanan" onMouseDown={e=>e.preventDefault()} onClick={()=>runEditorCommand("justifyRight")}><AlignRight/></button>
          <button type="button" title="Rata kiri-kanan" aria-label="Rata kiri kanan" onMouseDown={e=>e.preventDefault()} onClick={()=>runEditorCommand("justifyFull")}><AlignJustify/></button>
        </div>
        <div className="apn-toolbar-group apn-toolbar-spacing">
          <label title="Jarak antarbaris"><span>Baris</span><select aria-label="Jarak antarbaris" defaultValue="1.5" onMouseDown={saveEditorSelection} onChange={e=>applyBlockStyle("lineHeight",e.target.value)}><option value="1">1,0</option><option value="1.15">1,15</option><option value="1.5">1,5</option><option value="2">2,0</option><option value="2.5">2,5</option></select></label>
          <label title="Jarak antarparagraf"><span>Paragraf</span><select aria-label="Jarak antarparagraf" defaultValue="12px" onMouseDown={saveEditorSelection} onChange={e=>applyBlockStyle("marginBottom",e.target.value)}><option value="0">0 pt</option><option value="6px">6 pt</option><option value="12px">12 pt</option><option value="18px">18 pt</option><option value="24px">24 pt</option></select></label>
        </div>
      </div>
      <div
        id="apn-news-editor"
        key={`${editing || "new-news"}-${editorVersion}`}
        ref={editorRef}
        className="apn-rich-editor"
        contentEditable
        suppressContentEditableWarning
        role="textbox"
        aria-label="Isi berita"
        aria-multiline="true"
        data-placeholder="Tulis isi berita lengkap di sini..."
        dangerouslySetInnerHTML={{__html: form.isi || ""}}
        onInput={e=>change("isi",e.currentTarget.innerHTML)}
        onKeyUp={saveEditorSelection}
        onMouseUp={saveEditorSelection}
        onBlur={e=>change("isi",e.currentTarget.innerHTML)}
      />
      <div className="apn-editor-hint">Pilih teks untuk memformatnya. Gunakan Tab/indentasi pada daftar untuk membuat tingkatan.</div>
    </div>
  </div>
  <label>Unggah gambar sampul (JPG/PNG/WEBP, maks. 5 MB)<input type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>setImageFile(e.target.files?.[0]||null)}/></label>{form.coverUrl&&<img className="public-content-preview" src={form.coverUrl} alt="Pratinjau sampul"/>}
  <div className="apn-form-row"><label>Kategori<select value={form.kategori} onChange={e=>change("kategori",e.target.value)}><option>Berita</option><option>Pengumuman</option><option>Agenda</option><option>Kegiatan</option></select></label><label>Urutan<input type="number" min="0" value={form.urutan} onChange={e=>change("urutan",e.target.value)}/></label></div>
  <div className="apn-actions"><button disabled={busy||uploading} type="submit"><Save size={16}/> {uploading?"Mengunggah...":"Simpan Draf"}</button>{editing&&<button type="button" className="apn-light" onClick={reset}>Batal</button>}</div><small>Konten hanya dapat dibaca publik setelah diterbitkan. Jangan masukkan informasi pribadi atau data internal.</small></form>
  <section className="apn-list"><div className="apn-list-head"><div><h2>Daftar Konten</h2><p>{rows.length} berita terdaftar</p></div><button type="button" onClick={load} disabled={busy}><RefreshCw size={15}/> Muat ulang</button></div>
  {busy&&!rows.length?<p>Memuat data...</p>:rows.length===0?<p className="apn-empty">Belum ada berita.</p>:rows.map(row=><article className="apn-row" key={row.id}>{row.coverUrl&&<img src={row.coverUrl} alt=""/>}<div className="apn-row-info"><strong>{row.judul}</strong><span>{row.kategori} · {row.isPublished?"Terbit":"Draf"}</span><small>{row.ringkasan}</small></div><button type="button" className="apn-light" onClick={()=>edit(row)}>Edit</button><button type="button" className={row.isPublished?"apn-unpublish":"apn-publish"} disabled={busy} onClick={()=>publish(row)}>{row.isPublished?<><EyeOff size={15}/> Tarik</>:<><Eye size={15}/> Terbitkan</>}</button></article>)}</section></div></main>;
}
