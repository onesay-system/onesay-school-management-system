import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, Save, Eye, EyeOff, Users, RefreshCw, Trash2 } from "lucide-react";
import { getManagedPublicGtk, savePublicGtkEntry, setPublicGtkPublished, deletePublicGtkEntry } from "../../services/firestoreService";
import { uploadPublicContentImage } from "../../services/publicContentUpload";
import "./admin-public-gtk.css";

const empty = { namaTampil: "", jabatanTampil: "", fotoUrl: "", kelompok: "Pendidik", urutan: 1 };
export default function AdminPublicGtkPage({ schoolId, onBack }) {
 const [rows,setRows]=useState([]),[form,setForm]=useState(empty),[editing,setEditing]=useState(null),[busy,setBusy]=useState(false),[message,setMessage]=useState(""),[error,setError]=useState("");
  const [imageFile, setImageFile] = useState(null);
  const [uploading, setUploading] = useState(false);
 const load=useCallback(async()=>{if(!schoolId)return;setBusy(true);try{setRows(await getManagedPublicGtk(schoolId));setError("");}catch(e){setError(e.message||"Gagal memuat PTK publik.");}finally{setUploading(false);setBusy(false);}},[schoolId]);
 useEffect(()=>{load();},[load]);
 const change=(key,value)=>setForm(v=>({...v,[key]:value}));
 const edit=(row)=>{setEditing(row.id);setForm({namaTampil:row.namaTampil||"",jabatanTampil:row.jabatanTampil||"",fotoUrl:row.fotoUrl||"",kelompok:row.kelompok||"Pendidik",urutan:Number(row.urutan||0)});setMessage("");};
 const reset=()=>{setImageFile(null);setEditing(null);setForm({...empty,urutan:rows.length+1});};
 const save=async(e)=>{e.preventDefault();setBusy(true);setError("");setMessage("");try{if(imageFile){setUploading(true);const fotoUrl=await uploadPublicContentImage("ptk",imageFile);form.fotoUrl=fotoUrl;setUploading(false);}await savePublicGtkEntry(schoolId,form,editing||undefined);setMessage("Data PTK publik berhasil disimpan sebagai draf.");reset();await load();}catch(err){setError(err.message||"Gagal menyimpan data.");}finally{setUploading(false);setBusy(false);}};
 const publish=async(row)=>{setBusy(true);setError("");try{await setPublicGtkPublished(schoolId,row.id,!row.isPublished);await load();setMessage(row.isPublished?"Publikasi PTK ditarik.":"PTK berhasil dipublikasikan.");}catch(e){setError(e.message||"Gagal mengubah status publikasi.");}finally{setUploading(false);setBusy(false);}};
 const remove=async(row)=>{
  const confirmed=window.confirm(`Hapus data PTK "${row.namaTampil}" dari daftar PTK Publik? Data akan diarsipkan dan tidak langsung dihapus permanen.`);
  if(!confirmed)return;
  setBusy(true);setError("");setMessage("");
  try{
   await deletePublicGtkEntry(schoolId,row.id);
   if(editing===row.id)reset();
   await load();
   setMessage(`Data PTK "${row.namaTampil}" berhasil dihapus dari daftar aktif.`);
  }catch(e){setError(e.message||"Gagal menghapus data PTK.");}
  finally{setUploading(false);setBusy(false);}
 };
 return <main className="admin-public-gtk"><header className="aptk-heading"><button type="button" onClick={onBack}><ArrowLeft size={16}/> Kembali</button><div><span>ADMIN INDUK · PORTAL PUBLIK</span><h1>Pengelolaan PTK Publik</h1><p>Atur informasi Pendidik dan Tenaga Kependidikan yang boleh ditampilkan kepada masyarakat.</p></div></header>
 {error&&<div className="aptk-alert error">{error}</div>}{message&&<div className="aptk-alert">{message}</div>}
 <div className="aptk-layout"><form className="aptk-form" onSubmit={save}><div className="aptk-form-title"><Users size={19}/><h2>{editing?"Edit PTK Publik":"Tambah PTK Publik"}</h2></div>
 <label>Nama tampilan<input required maxLength="100" value={form.namaTampil} onChange={e=>change("namaTampil",e.target.value)} placeholder="Nama yang ditampilkan"/></label>
 <label>Jabatan / peran<input required maxLength="100" value={form.jabatanTampil} onChange={e=>change("jabatanTampil",e.target.value)} placeholder="Contoh: Guru Matematika"/></label>
 <label>Unggah foto PTK (JPG/PNG/WEBP, maks. 5 MB)<input type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>setImageFile(e.target.files?.[0]||null)}/></label>{form.fotoUrl&&<img className="public-content-preview" src={form.fotoUrl} alt="Pratinjau foto PTK"/>}
 <label>Kelompok<select value={form.kelompok} onChange={e=>change("kelompok",e.target.value)}><option>Pendidik</option><option>Kepala Sekolah</option><option>Tenaga Kependidikan</option></select></label>
 <label>Urutan tampilan<input type="number" min="0" value={form.urutan} onChange={e=>change("urutan",e.target.value)}/></label>
 <div className="aptk-actions"><button disabled={busy||uploading} type="submit"><Save size={16}/> {uploading?"Mengunggah...":"Simpan Draf"}</button>{editing&&<button type="button" className="aptk-light" onClick={reset}>Batal</button>}</div><small>Hanya nama tampilan, jabatan, foto, kelompok, dan urutan yang disimpan. Jangan masukkan NIP, NIK, nomor pribadi, atau data kepegawaian sensitif.</small></form>
 <section className="aptk-list"><div className="aptk-list-head"><div><h2>Daftar PTK</h2><p>{rows.length} data terdaftar</p></div><button type="button" onClick={load} disabled={busy}><RefreshCw size={15}/> Muat ulang</button></div>
 {busy&&!rows.length?<p>Memuat data...</p>:rows.length===0?<p className="aptk-empty">Belum ada data PTK publik.</p>:rows.map(row=><article className="aptk-row" key={row.id}><div className="aptk-avatar">{row.fotoUrl?<img src={row.fotoUrl} alt=""/>:<Users size={20}/>}</div><div className="aptk-row-info"><strong>{row.namaTampil}</strong><span>{row.jabatanTampil} · {row.kelompok}</span><small>{row.isPublished?"Dipublikasikan":"Draf"}</small></div><div className="aptk-row-actions"><button type="button" className="aptk-light" onClick={()=>edit(row)} disabled={busy}>Edit</button><button type="button" className="aptk-delete" onClick={()=>remove(row)} disabled={busy} title={`Hapus ${row.namaTampil}`} aria-label={`Hapus ${row.namaTampil}`}><Trash2 size={15}/><span>Hapus</span></button></div><button type="button" className={row.isPublished?"aptk-unpublish":"aptk-publish"} disabled={busy} onClick={()=>publish(row)}>{row.isPublished?<><EyeOff size={15}/> Tarik</>:<><Eye size={15}/> Terbitkan</>}</button></article>)}
 </section></div></main>;
}
