import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, Eye, EyeOff, Images, Plus, RefreshCw, Trash2, UploadCloud } from 'lucide-react';
import { auth } from '../../config/firebase';
import './admin-public-gallery.css';

const API = (import.meta.env.VITE_ONESAY_DRIVE_API_URL || 'http://localhost:8080').replace(/\/$/, '');
async function request(path, options = {}) {
  const user = auth.currentUser;
  if (!user) throw new Error('Sesi login berakhir. Silakan login kembali.');
  const token = await user.getIdToken();
  const response = await fetch(`${API}${path}`, { ...options, headers: { Authorization: `Bearer ${token}`, ...(options.headers || {}) } });
  const data = await response.json().catch(() => ({}));
  if (!response.ok || !data.success) throw new Error(data.message || 'Permintaan galeri gagal.');
  return data;
}
const empty = { judul: '', deskripsi: '', kategori: 'Kegiatan Sekolah', tanggal: new Date().toISOString().slice(0, 10), urutan: 0 };
export default function AdminPublicGalleryPage({ schoolId, onBack }) {
  const [form, setForm] = useState(empty);
  const [files, setFiles] = useState([]);
  const [albums, setAlbums] = useState([]);
  const [photos, setPhotos] = useState({});
  const [expanded, setExpanded] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const load = useCallback(async () => {
    setBusy(true); setError('');
    try { const data = await request('/gallery/albums'); setAlbums(data.albums || []); }
    catch (e) { setError(e.message); }
    finally { setBusy(false); }
  }, []);
  useEffect(() => { load(); }, [load]);
  const change = (key, value) => setForm(v => ({ ...v, [key]: value }));
  const createAlbum = async e => {
    e.preventDefault(); setBusy(true); setError(''); setMessage('');
    try {
      const body = new FormData(); Object.entries(form).forEach(([k,v]) => body.append(k, String(v)));
      Array.from(files).forEach(file => body.append('photos', file));
      await request('/gallery/albums', { method: 'POST', body });
      setForm({ ...empty, urutan: albums.length + 1 }); setFiles([]);
      const picker = document.getElementById('gallery-photo-picker'); if (picker) picker.value = '';
      setMessage('Album berhasil disimpan sebagai draf.'); await load();
    } catch (e) { setError(e.message); }
    finally { setBusy(false); }
  };
  const togglePublish = async album => {
    setBusy(true); setError(''); setMessage('');
    try { await request(`/gallery/albums/${encodeURIComponent(album.id)}/publish`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ isPublished: !album.isPublished }) }); setMessage(album.isPublished ? 'Publikasi album ditarik.' : 'Album berhasil diterbitkan.'); await load(); }
    catch (e) { setError(e.message); } finally { setBusy(false); }
  };
  const removeAlbum = async album => {
    if (!window.confirm(`Hapus album “${album.judul}” beserta seluruh fotonya?`)) return;
    setBusy(true); setError('');
    try { await request(`/gallery/albums/${encodeURIComponent(album.id)}`, { method: 'DELETE' }); setMessage('Album berhasil dihapus.'); await load(); }
    catch (e) { setError(e.message); } finally { setBusy(false); }
  };
  const showPhotos = async album => {
    if (expanded === album.id) { setExpanded(''); return; }
    setExpanded(album.id);
    if (photos[album.id]) return;
    try { const data = await request(`/gallery/albums/${encodeURIComponent(album.id)}/photos`); setPhotos(v => ({ ...v, [album.id]: data.photos || [] })); }
    catch (e) { setError(e.message); }
  };
  const addPhotos = async (album, selectedFiles) => {
    if (!selectedFiles?.length) return;
    setBusy(true); setError(''); setMessage('');
    try { const body = new FormData(); Array.from(selectedFiles).forEach(file => body.append('photos', file)); await request(`/gallery/albums/${encodeURIComponent(album.id)}/photos`, { method: 'POST', body }); setMessage('Foto berhasil ditambahkan ke album.'); setExpanded(album.id); const data = await request(`/gallery/albums/${encodeURIComponent(album.id)}/photos`); setPhotos(v => ({ ...v, [album.id]: data.photos || [] })); await load(); }
    catch (e) { setError(e.message); } finally { setBusy(false); }
  };
  const removePhoto = async (album, photo) => {
    if (!window.confirm('Hapus foto ini dari album?')) return;
    setBusy(true); setError('');
    try { await request(`/gallery/albums/${encodeURIComponent(album.id)}/photos/${encodeURIComponent(photo.id)}`, { method: 'DELETE' }); setPhotos(v => ({ ...v, [album.id]: (v[album.id] || []).filter(p => p.id !== photo.id) })); await load(); setMessage('Foto berhasil dihapus.'); }
    catch (e) { setError(e.message); } finally { setBusy(false); }
  };
  return <main className="admin-public-gallery">
    <header className="apg-heading"><button type="button" onClick={onBack}><ArrowLeft size={16}/> Kembali</button><div><span>ADMIN INDUK · PORTAL PUBLIK</span><h1>Galeri Kegiatan Sekolah</h1><p>Kelola album dokumentasi kegiatan dan foto yang ditampilkan kepada pengunjung Public Portal.</p></div></header>
    {error && <div className="apg-alert error">{error}</div>}{message && <div className="apg-alert">{message}</div>}
    <div className="apg-layout">
      <form className="apg-form" onSubmit={createAlbum}>
        <div className="apg-form-title"><Images size={19}/><h2>Buat Album Kegiatan</h2></div>
        <label>Judul album<input required maxLength="160" value={form.judul} onChange={e=>change('judul',e.target.value)} placeholder="Contoh: Peringatan Hari Guru Nasional"/></label>
        <label>Deskripsi<textarea rows="4" maxLength="1500" value={form.deskripsi} onChange={e=>change('deskripsi',e.target.value)} placeholder="Deskripsi singkat kegiatan..."/></label>
        <div className="apg-form-row"><label>Kategori<select value={form.kategori} onChange={e=>change('kategori',e.target.value)}><option>Kegiatan Sekolah</option><option>Akademik</option><option>Kesiswaan</option><option>Olahraga</option><option>Seni dan Budaya</option><option>Upacara</option><option>Pelatihan</option><option>Lainnya</option></select></label><label>Tanggal<input required type="date" value={form.tanggal} onChange={e=>change('tanggal',e.target.value)}/></label></div>
        <label>Urutan tampilan<input type="number" min="0" value={form.urutan} onChange={e=>change('urutan',e.target.value)}/></label>
        <label className="apg-upload"><UploadCloud size={20}/><span>Pilih foto (maksimal 20 foto, 8 MB per foto)</span><input id="gallery-photo-picker" type="file" accept="image/jpeg,image/png,image/webp" multiple required onChange={e=>setFiles(e.target.files || [])}/></label>
        <small>{files.length ? `${files.length} foto dipilih.` : 'Format JPG, PNG, atau WEBP. Foto disimpan di Google Drive sekolah, bukan di Firestore.'}</small>
        <button className="apg-primary" type="submit" disabled={busy}><Plus size={16}/> Simpan Album sebagai Draf</button>
      </form>
      <section className="apg-list"><div className="apg-list-head"><div><h2>Daftar Album</h2><p>{albums.length} album terdaftar · Sekolah {schoolId || '-'}</p></div><button type="button" onClick={load} disabled={busy}><RefreshCw size={15}/> Muat ulang</button></div>
        {busy && !albums.length ? <p>Memuat album...</p> : !albums.length ? <p className="apg-empty">Belum ada album kegiatan.</p> : albums.map(album => <article className="apg-album" key={album.id}>
          <div className="apg-album-info"><strong>{album.judul}</strong><span>{album.kategori} · {album.tanggal} · {album.photoCount || 0} foto · {album.isPublished ? 'Terbit' : 'Draf'}</span>{album.deskripsi && <small>{album.deskripsi}</small>}</div>
          <div className="apg-album-actions"><button type="button" onClick={()=>showPhotos(album)}>Foto</button><button type="button" className={album.isPublished?'apg-muted':'apg-publish'} disabled={busy} onClick={()=>togglePublish(album)}>{album.isPublished?<><EyeOff size={15}/> Tarik</>:<><Eye size={15}/> Terbitkan</>}</button><button type="button" className="apg-danger" disabled={busy} onClick={()=>removeAlbum(album)} aria-label="Hapus album"><Trash2 size={15}/></button></div>
          {expanded === album.id && <div className="apg-photos"><label className="apg-upload apg-upload-inline"><UploadCloud size={16}/><span>Tambah foto ke album (maks. 20 foto, 8 MB/foto)</span><input type="file" accept="image/jpeg,image/png,image/webp" multiple disabled={busy} onChange={e=>{addPhotos(album,e.target.files);e.target.value="";}}/></label>{(photos[album.id] || []).map(photo => <div className="apg-photo" key={photo.id}><img src={`${API}${photo.url}`} alt={photo.originalName || 'Foto kegiatan'}/><button type="button" disabled={busy} onClick={()=>removePhoto(album, photo)}><Trash2 size={14}/></button></div>)}</div>}
        </article>)}
      </section>
    </div>
  </main>;
}
