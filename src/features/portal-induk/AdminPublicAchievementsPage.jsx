import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, Award, Eye, EyeOff, Plus, RefreshCw, Save } from "lucide-react";
import { getManagedPublicAchievements, savePublicAchievement, setPublicAchievementPublished } from "../../services/firestoreService";
import "./admin-public-achievements.css";

const empty = { judul: "", deskripsi: "", tingkat: "Sekolah", peringkat: "", tanggal: new Date().toISOString().slice(0, 10), fotoUrl: "", urutan: 0 };
export default function AdminPublicAchievementsPage({ schoolId, onBack }) {
  const [rows,setRows]=useState([]),[form,setForm]=useState(empty),[editing,setEditing]=useState(null),[busy,setBusy]=useState(false),[message,setMessage]=useState(""),[error,setError]=useState("");
  const load=useCallback(async()=>{if(!schoolId)return;setBusy(true);try{setRows(await getManagedPublicAchievements(schoolId));setError("");}catch(e){setError(e.message||"Gagal memuat prestasi.");}finally{setBusy(false);}},[schoolId]);
  useEffect(()=>{load();},[load]);
  const change=(key,value)=>setForm(v=>({...v,[key]:value}));
  const reset=()=>{setEditing(null);setForm({...empty,urutan:rows.length+1});};
  const edit=row=>{setEditing(row.id);setForm({judul:row.judul||"",deskripsi:row.deskripsi||"",tingkat:row.tingkat||"Sekolah",peringkat:row.peringkat||"",tanggal:row.tanggal||empty.tanggal,fotoUrl:row.fotoUrl||"",urutan:Number(row.urutan||0)});setMessage("");};
  const save=async e=>{e.preventDefault();setBusy(true);setError("");setMessage("");try{await savePublicAchievement(schoolId,form,editing||undefined);setMessage("Data prestasi berhasil disimpan sebagai draf.");reset();await load();}catch(e){setError(e.message||"Gagal menyimpan prestasi.");}finally{setBusy(false);}};
  const publish=async row=>{setBusy(true);setError("");try{await setPublicAchievementPublished(schoolId,row.id,!row.isPublished);await load();setMessage(row.isPublished?"Publikasi prestasi ditarik.":"Prestasi berhasil diterbitkan.");}catch(e){setError(e.message||"Gagal mengubah status.");}finally{setBusy(false);}};
  return <main className="admin-public-achievements"><header className="apa-heading"><button type="button" onClick={onBack}><ArrowLeft size={16}/> Kembali</button><div><span>ADMIN INDUK · PORTAL PUBLIK</span><h1>Prestasi Sekolah</h1><p>Kelola pencapaian sekolah dan murid yang aman untuk dipublikasikan.</p></div></header>
  {error&&<div className="apa-alert error">{error}</div>}{message&&<div className="apa-alert">{message}</div>}
  <div className="apa-layout"><form className="apa-form" onSubmit={save}><div className="apa-form-title"><Award size={19}/><h2>{editing?"Edit Prestasi":"Tambah Prestasi"}</h2></div>
  <label>Nama prestasi<input required maxLength="180" value={form.judul} onChange={e=>change("judul",e.target.value)} placeholder="Contoh: Juara 1 Lomba Cerdas Cermat"/></label>
  <label>Deskripsi<textarea required rows="4" maxLength="1200" value={form.deskripsi} onChange={e=>change("deskripsi",e.target.value)} placeholder="Ceritakan pencapaian secara ringkas. Hindari NISN atau data pribadi murid."/></label>
  <div className="apa-form-row"><label>Tingkat<select value={form.tingkat} onChange={e=>change("tingkat",e.target.value)}><option>Sekolah</option><option>Kecamatan</option><option>Kabupaten</option><option>Provinsi</option><option>Nasional</option><option>Internasional</option></select></label><label>Peringkat<input maxLength="60" value={form.peringkat} onChange={e=>change("peringkat",e.target.value)} placeholder="Juara 1 / Finalis"/></label></div>
  <div className="apa-form-row"><label>Tanggal<input required type="date" value={form.tanggal} onChange={e=>change("tanggal",e.target.value)}/></label><label>Urutan<input type="number" min="0" value={form.urutan} onChange={e=>change("urutan",e.target.value)}/></label></div>
  <label>URL dokumentasi (HTTPS)<input type="url" value={form.fotoUrl} onChange={e=>change("fotoUrl",e.target.value)} placeholder="https://..."/></label>
  <div className="apa-actions"><button disabled={busy} type="submit"><Save size={16}/> Simpan Draf</button>{editing&&<button type="button" className="apa-light" onClick={reset}>Batal</button>}</div><small>Jangan memasukkan NISN, NIK, alamat, nomor telepon pribadi, atau informasi sensitif murid.</small></form>
  <section className="apa-list"><div className="apa-list-head"><div><h2>Daftar Prestasi</h2><p>{rows.length} prestasi terdaftar</p></div><button type="button" onClick={load} disabled={busy}><RefreshCw size={15}/> Muat ulang</button></div>
  {busy&&!rows.length?<p>Memuat data...</p>:rows.length===0?<p className="apa-empty">Belum ada prestasi.</p>:rows.map(row=><article className="apa-row" key={row.id}>{row.fotoUrl&&<img src={row.fotoUrl} alt=""/>}<div className="apa-row-info"><strong>{row.judul}</strong><span>{row.tingkat}{row.peringkat?` · ${row.peringkat}`:""} · {row.tanggal} · {row.isPublished?"Terbit":"Draf"}</span><small>{row.deskripsi}</small></div><button type="button" className="apa-light" onClick={()=>edit(row)}>Edit</button><button type="button" className={row.isPublished?"apa-unpublish":"apa-publish"} disabled={busy} onClick={()=>publish(row)}>{row.isPublished?<><EyeOff size={15}/> Tarik</>:<><Eye size={15}/> Terbitkan</>}</button></article>)}</section></div></main>;
}
