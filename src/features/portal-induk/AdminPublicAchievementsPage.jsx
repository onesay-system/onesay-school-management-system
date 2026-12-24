import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, Award, Eye, EyeOff, Plus, RefreshCw, Save } from "lucide-react";
import { getManagedPublicAchievements, savePublicAchievement, setPublicAchievementPublished } from "../../services/firestoreService";
import { uploadPublicContentImage } from "../../services/publicContentUpload";
import "./admin-public-achievements.css";

const empty = { judul: "", deskripsi: "", tingkat: "Sekolah", peringkat: "", tanggal: new Date().toISOString().slice(0, 10), fotoUrl: "", urutan: 0 };
export default function AdminPublicAchievementsPage({ schoolId, onBack }) {
  const [rows,setRows]=useState([]),[form,setForm]=useState(empty),[editing,setEditing]=useState(null),[busy,setBusy]=useState(false),[message,setMessage]=useState(""),[error,setError]=useState("");
  const [imageFile, setImageFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const load=useCallback(async()=>{if(!schoolId)return;setBusy(true);try{setRows(await getManagedPublicAchievements(schoolId));setError("");}catch(e){setError(e.message||"Gagal memuat prestasi.");}finally{setUploading(false);setBusy(false);}},[schoolId]);
  useEffect(()=>{load();},[load]);
  const change=(key,value)=>setForm(v=>({...v,[key]:value}));
  const reset=()=>{setImageFile(null);setEditing(null);setForm({...empty,urutan:rows.length+1});};
  const edit=row=>{setEditing(row.id);setForm({judul:row.judul||"",deskripsi:row.deskripsi||"",tingkat:row.tingkat||"Sekolah",peringkat:row.peringkat||"",tanggal:row.tanggal||empty.tanggal,fotoUrl:row.fotoUrl||"",urutan:Number(row.urutan||0)});setMessage("");};
  const save=async e=>{e.preventDefault();setBusy(true);setError("");setMessage("");try{if(imageFile){setUploading(true);const fotoUrl=await uploadPublicContentImage("achievement",imageFile);form.fotoUrl=fotoUrl;setUploading(false);}await savePublicAchievement(schoolId,form,editing||undefined);setMessage("Data prestasi berhasil disimpan sebagai draf.");reset();await load();}catch(e){setError(e.message||"Gagal menyimpan prestasi.");}finally{setUploading(false);setBusy(false);}};
  const publish=async row=>{setBusy(true);setError("");try{await setPublicAchievementPublished(schoolId,row.id,!row.isPublished);await load();setMessage(row.isPublished?"Publikasi prestasi ditarik.":"Prestasi berhasil diterbitkan.");}catch(e){setError(e.message||"Gagal mengubah status.");}finally{setUploading(false);setBusy(false);}};
  return <main className="admin-public-achievements"><header className="apach-heading"><button type="button" onClick={onBack}><ArrowLeft size={16}/> Kembali</button><div><span>ADMIN INDUK · PORTAL PUBLIK</span><h1>Prestasi Sekolah</h1><p>Kelola pencapaian sekolah dan murid yang aman untuk dipublikasikan.</p></div></header>
  {error&&<div className="apach-alert error">{error}</div>}{message&&<div className="apach-alert">{message}</div>}
  <div className="apach-layout"><form className="apach-form" onSubmit={save}><div className="apach-form-title"><Award size={19}/><h2>{editing?"Edit Prestasi":"Tambah Prestasi"}</h2></div>
  <label>Nama prestasi<input required maxLength="180" value={form.judul} onChange={e=>change("judul",e.target.value)} placeholder="Contoh: Juara 1 Lomba Cerdas Cermat"/></label>
  <label>Deskripsi<textarea required rows="4" maxLength="1200" value={form.deskripsi} onChange={e=>change("deskripsi",e.target.value)} placeholder="Ceritakan pencapaian secara ringkas. Hindari NISN atau data pribadi murid."/></label>
  <div className="apach-form-row"><label>Tingkat<select value={form.tingkat} onChange={e=>change("tingkat",e.target.value)}><option>Sekolah</option><option>Kecamatan</option><option>Kabupaten</option><option>Provinsi</option><option>Nasional</option><option>Internasional</option></select></label><label>Peringkat<input maxLength="60" value={form.peringkat} onChange={e=>change("peringkat",e.target.value)} placeholder="Juara 1 / Finalis"/></label></div>
  <div className="apach-form-row"><label>Tanggal<input required type="date" value={form.tanggal} onChange={e=>change("tanggal",e.target.value)}/></label><label>Urutan<input type="number" min="0" value={form.urutan} onChange={e=>change("urutan",e.target.value)}/></label></div>
  <label>Unggah dokumentasi (JPG/PNG/WEBP, maks. 5 MB)<input type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>setImageFile(e.target.files?.[0]||null)}/></label>{form.fotoUrl&&<img className="public-content-preview" src={form.fotoUrl} alt="Pratinjau dokumentasi"/>}
  <div className="apach-actions"><button disabled={busy||uploading} type="submit"><Save size={16}/> {uploading?"Mengunggah...":"Simpan Draf"}</button>{editing&&<button type="button" className="apach-light" onClick={reset}>Batal</button>}</div><small>Jangan memasukkan NISN, NIK, alamat, nomor telepon pribadi, atau informasi sensitif murid.</small></form>
  <section className="apach-list"><div className="apach-list-head"><div><h2>Daftar Prestasi</h2><p>{rows.length} prestasi terdaftar</p></div><button type="button" onClick={load} disabled={busy}><RefreshCw size={15}/> Muat ulang</button></div>
  {busy&&!rows.length?<p>Memuat data...</p>:rows.length===0?<p className="apach-empty">Belum ada prestasi.</p>:rows.map(row=><article className="apach-row" key={row.id}>{row.fotoUrl&&<img src={row.fotoUrl} alt=""/>}<div className="apach-row-info"><strong>{row.judul}</strong><span>{row.tingkat}{row.peringkat?` · ${row.peringkat}`:""} · {row.tanggal} · {row.isPublished?"Terbit":"Draf"}</span><small>{row.deskripsi}</small></div><button type="button" className="apach-light" onClick={()=>edit(row)}>Edit</button><button type="button" className={row.isPublished?"apach-unpublish":"apach-publish"} disabled={busy} onClick={()=>publish(row)}>{row.isPublished?<><EyeOff size={15}/> Tarik</>:<><Eye size={15}/> Terbitkan</>}</button></article>)}</section></div></main>;
}
