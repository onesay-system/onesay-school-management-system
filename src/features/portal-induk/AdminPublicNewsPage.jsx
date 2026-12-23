import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, Eye, EyeOff, Newspaper, Plus, RefreshCw, Save } from "lucide-react";
import { getManagedPublicNews, savePublicNews, setPublicNewsPublished } from "../../services/firestoreService";
import { uploadPublicContentImage } from "../../services/publicContentUpload";
import "./admin-public-news.css";

const empty = { judul: "", ringkasan: "", isi: "", coverUrl: "", kategori: "Berita", urutan: 0 };
export default function AdminPublicNewsPage({ schoolId, onBack }) {
  const [rows,setRows]=useState([]),[form,setForm]=useState(empty),[editing,setEditing]=useState(null),[busy,setBusy]=useState(false),[message,setMessage]=useState(""),[error,setError]=useState("");
  const [imageFile, setImageFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const load=useCallback(async()=>{if(!schoolId)return;setBusy(true);try{setRows(await getManagedPublicNews(schoolId));setError("");}catch(e){setError(e.message||"Gagal memuat berita.");}finally{setUploading(false);setBusy(false);}},[schoolId]);
  useEffect(()=>{load();},[load]);
  const change=(key,value)=>setForm(v=>({...v,[key]:value}));
  const reset=()=>{setImageFile(null);setEditing(null);setForm({...empty,urutan:rows.length+1});};
  const edit=row=>{setEditing(row.id);setForm({judul:row.judul||"",ringkasan:row.ringkasan||"",isi:row.isi||"",coverUrl:row.coverUrl||"",kategori:row.kategori||"Berita",urutan:Number(row.urutan||0)});setMessage("");};
  const save=async e=>{e.preventDefault();setBusy(true);setError("");setMessage("");try{if(imageFile){setUploading(true);const coverUrl=await uploadPublicContentImage("news",imageFile);form.coverUrl=coverUrl;setUploading(false);}await savePublicNews(schoolId,form,editing||undefined);setMessage("Berita berhasil disimpan sebagai draf.");reset();await load();}catch(e){setError(e.message||"Gagal menyimpan berita.");}finally{setUploading(false);setBusy(false);}};
  const publish=async row=>{setBusy(true);setError("");try{await setPublicNewsPublished(schoolId,row.id,!row.isPublished);await load();setMessage(row.isPublished?"Publikasi berita ditarik.":"Berita berhasil diterbitkan.");}catch(e){setError(e.message||"Gagal mengubah status.");}finally{setUploading(false);setBusy(false);}};
  return <main className="admin-public-news"><header className="apn-heading"><button type="button" onClick={onBack}><ArrowLeft size={16}/> Kembali</button><div><span>ADMIN INDUK · PORTAL PUBLIK</span><h1>Berita dan Pengumuman</h1><p>Kelola informasi resmi yang akan ditampilkan kepada masyarakat.</p></div></header>
  {error&&<div className="apn-alert error">{error}</div>}{message&&<div className="apn-alert">{message}</div>}
  <div className="apn-layout"><form className="apn-form" onSubmit={save}><div className="apn-form-title"><Newspaper size={19}/><h2>{editing?"Edit Berita":"Tambah Berita"}</h2></div>
  <label>Judul berita<input required maxLength="180" value={form.judul} onChange={e=>change("judul",e.target.value)} placeholder="Judul berita atau pengumuman"/></label>
  <label>Ringkasan<textarea required maxLength="400" rows="3" value={form.ringkasan} onChange={e=>change("ringkasan",e.target.value)} placeholder="Ringkasan singkat untuk kartu berita"/></label>
  <label>Isi berita<textarea required rows="9" value={form.isi} onChange={e=>change("isi",e.target.value)} placeholder="Tulis isi berita lengkap..."/></label>
  <label>Unggah gambar sampul (JPG/PNG/WEBP, maks. 5 MB)<input type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>setImageFile(e.target.files?.[0]||null)}/></label>{form.coverUrl&&<img className="public-content-preview" src={form.coverUrl} alt="Pratinjau sampul"/>}<label>Atau URL gambar HTTPS<input type="url" value={form.coverUrl} onChange={e=>change("coverUrl",e.target.value)} placeholder="https://..."/></label>
  <div className="apn-form-row"><label>Kategori<select value={form.kategori} onChange={e=>change("kategori",e.target.value)}><option>Berita</option><option>Pengumuman</option><option>Agenda</option><option>Kegiatan</option></select></label><label>Urutan<input type="number" min="0" value={form.urutan} onChange={e=>change("urutan",e.target.value)}/></label></div>
  <div className="apn-actions"><button disabled={busy||uploading} type="submit"><Save size={16}/> {uploading?"Mengunggah...":"Simpan Draf"}</button>{editing&&<button type="button" className="apn-light" onClick={reset}>Batal</button>}</div><small>Konten hanya dapat dibaca publik setelah diterbitkan. Jangan masukkan informasi pribadi atau data internal.</small></form>
  <section className="apn-list"><div className="apn-list-head"><div><h2>Daftar Konten</h2><p>{rows.length} berita terdaftar</p></div><button type="button" onClick={load} disabled={busy}><RefreshCw size={15}/> Muat ulang</button></div>
  {busy&&!rows.length?<p>Memuat data...</p>:rows.length===0?<p className="apn-empty">Belum ada berita.</p>:rows.map(row=><article className="apn-row" key={row.id}>{row.coverUrl&&<img src={row.coverUrl} alt=""/>}<div className="apn-row-info"><strong>{row.judul}</strong><span>{row.kategori} · {row.isPublished?"Terbit":"Draf"}</span><small>{row.ringkasan}</small></div><button type="button" className="apn-light" onClick={()=>edit(row)}>Edit</button><button type="button" className={row.isPublished?"apn-unpublish":"apn-publish"} disabled={busy} onClick={()=>publish(row)}>{row.isPublished?<><EyeOff size={15}/> Tarik</>:<><Eye size={15}/> Terbitkan</>}</button></article>)}</section></div></main>;
}
