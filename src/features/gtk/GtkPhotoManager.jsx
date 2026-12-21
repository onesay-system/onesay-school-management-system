import { useEffect, useRef, useState } from "react";
import { auth } from "../../config/firebase";
import { Camera, Eye, Download, Trash2, RefreshCw, X, UserRound } from "lucide-react";

const API_BASE = (
  import.meta.env.VITE_ONESAY_DRIVE_API_URL ||
  (import.meta.env.PROD
    ? "https://onesay-api-743d74fe.reverhost.com"
    : "http://localhost:8080")
).replace(/\/$/, "");

async function fetchPhotoApi(url, options = {}) {
  let response;
  try {
    response = await fetch(url, options);
  } catch (error) {
    if (error instanceof TypeError) {
      throw new Error(
        `Tidak dapat terhubung ke ONESAY Drive API (${API_BASE}). Periksa alamat API, status layanan backend, dan konfigurasi CORS.`
      );
    }
    throw error;
  }

  const contentType = response.headers.get("content-type") || "";
  let payload = null;
  if (contentType.includes("application/json")) {
    try { payload = await response.json(); } catch { payload = null; }
  }

  if (!response.ok) {
    if (response.status === 404) {
      throw new Error("Endpoint foto PTK tidak ditemukan pada backend. Rute /gtk/:gtkId/photo perlu dipasang dan backend perlu di-deploy ulang.");
    }
    throw new Error(payload?.message || `Permintaan foto gagal (HTTP ${response.status}).`);
  }

  return { response, payload };
}

export default function GtkPhotoManager({ gtkId, gtkName, photoFileId, onPhotoChanged, compact = false }) {
  const inputRef = useRef(null);
  const [photoUrl, setPhotoUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [previewOpen, setPreviewOpen] = useState(false);

  const requestPhoto = async (download = false) => {
    const user = auth.currentUser;
    if (!user) throw new Error("Sesi login berakhir. Silakan login kembali.");
    const { response } = await fetchPhotoApi(
      `${API_BASE}/gtk/${encodeURIComponent(gtkId)}/photo${download ? "?download=1" : ""}`,
      { headers: { Authorization: `Bearer ${await user.getIdToken()}` } }
    );
    return response.blob();
  };

  useEffect(() => {
    let active = true; let objectUrl = "";
    if (photoFileId) requestPhoto().then(blob => { if (active) { objectUrl = URL.createObjectURL(blob); setPhotoUrl(objectUrl); } }).catch(error => { if (active) { setPhotoUrl(""); setMessage(error.message); } });
    else setPhotoUrl("");
    return () => { active = false; if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [gtkId, photoFileId]);

  const uploadPhoto = async file => {
    if (!file) return;
    if (!/^image\/(jpeg|png|webp)$/.test(file.type)) { setMessage("Format foto harus JPG, PNG, atau WEBP."); return; }
    if (file.size > 2 * 1024 * 1024) { setMessage("Ukuran foto maksimal 2 MB."); return; }
    setBusy(true); setMessage("");
    try {
      const user = auth.currentUser; if (!user) throw new Error("Sesi login berakhir. Silakan login kembali.");
      const body = new FormData(); body.append("file", file);
      const { payload: result } = await fetchPhotoApi(
        `${API_BASE}/gtk/${encodeURIComponent(gtkId)}/photo`,
        { method: "POST", headers: { Authorization: `Bearer ${await user.getIdToken()}` }, body }
      );
      if (!result?.success) throw new Error(result?.message || "Backend tidak mengonfirmasi penyimpanan foto.");
      setMessage("Foto PTK berhasil disimpan."); onPhotoChanged?.(result.photo);
    } catch (error) { setMessage(error.message || "Unggah foto gagal."); } finally { setBusy(false); if (inputRef.current) inputRef.current.value = ""; }
  };
  const downloadPhoto = async () => {
    setBusy(true); setMessage("");
    try { const blob = await requestPhoto(true); const url = URL.createObjectURL(blob); const link = document.createElement("a"); link.href = url; link.download = `foto-${gtkId}`; document.body.appendChild(link); link.click(); link.remove(); URL.revokeObjectURL(url); }
    catch (error) { setMessage(error.message); } finally { setBusy(false); }
  };
  const deletePhoto = async () => {
    if (!window.confirm(`Hapus foto profil ${gtkName || "PTK ini"}?`)) return;
    setBusy(true); setMessage("");
    try { const user = auth.currentUser; if (!user) throw new Error("Sesi login berakhir. Silakan login kembali."); const { payload: result } = await fetchPhotoApi(`${API_BASE}/gtk/${encodeURIComponent(gtkId)}/photo`, { method: "DELETE", headers: { Authorization: `Bearer ${await user.getIdToken()}` } }); if (!result?.success) throw new Error(result?.message || "Backend tidak mengonfirmasi penghapusan foto."); setMessage("Foto PTK berhasil dihapus."); onPhotoChanged?.({ photoFileId: "", photoMimeType: "", photoSize: 0, photoUpdatedAt: new Date().toISOString() }); }
    catch (error) { setMessage(error.message); } finally { setBusy(false); }
  };

  if (compact) return <div className="gtk-photo-table-manager">
    <div className="gtk-photo-table-actions gtk-photo-actions-left">
      <input ref={inputRef} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={e => uploadPhoto(e.target.files?.[0])}/>
      <button type="button" title={photoFileId ? "Ganti foto" : "Unggah foto"} aria-label={photoFileId ? "Ganti foto" : "Unggah foto"} disabled={busy} onClick={() => inputRef.current?.click()}><Camera size={14}/></button>
      <button type="button" title="Hapus foto" aria-label="Hapus foto" disabled={busy || !photoFileId} onClick={deletePhoto}><Trash2 size={14}/></button>
    </div>
    <div className="gtk-photo-thumb">{photoUrl ? <img src={photoUrl} alt={`Foto ${gtkName || "PTK"}`}/> : <UserRound size={21}/>}</div>
    <div className="gtk-photo-table-actions gtk-photo-actions-right">
      <button type="button" title="Lihat foto" aria-label="Lihat foto" disabled={busy || !photoFileId || !photoUrl} onClick={() => setPreviewOpen(true)}><Eye size={14}/></button>
      <button type="button" title="Unduh foto" aria-label="Unduh foto" disabled={busy || !photoFileId} onClick={downloadPhoto}><Download size={14}/></button>
    </div>
    {previewOpen && photoUrl && <div className="gtk-photo-preview-backdrop" onMouseDown={e => { if (e.target === e.currentTarget) setPreviewOpen(false); }}><div className="gtk-photo-preview"><button type="button" onClick={() => setPreviewOpen(false)} aria-label="Tutup"><X size={20}/></button><img src={photoUrl} alt={`Foto ${gtkName || "PTK"}`}/><strong>{gtkName}</strong></div></div>}
  </div>;

  return <section className="gtk-photo-manager">
    <div className="gtk-photo-manager-heading"><div><strong>Foto Profil PTK</strong><small>JPG, PNG, WEBP · Maksimal 2 MB · tersimpan di Google Drive privat</small></div><Camera size={20}/></div>
    <div className="gtk-photo-manager-content"><div className="gtk-photo-avatar">{photoUrl ? <img src={photoUrl} alt={`Foto ${gtkName || "PTK"}`}/> : <span><Camera size={26}/></span>}</div><div className="gtk-photo-actions">
      <input ref={inputRef} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={e => uploadPhoto(e.target.files?.[0])}/>
      <button type="button" className="gtk-button primary" disabled={busy} onClick={() => inputRef.current?.click()}><Camera size={15}/>{photoFileId ? "Ganti Foto" : "Upload Foto"}</button>
      <button type="button" className="gtk-button secondary" disabled={busy || !photoFileId || !photoUrl} onClick={() => setPreviewOpen(true)}><Eye size={15}/>Lihat Foto</button>
      <button type="button" className="gtk-button secondary" disabled={busy || !photoFileId} onClick={downloadPhoto}><Download size={15}/>Unduh Foto</button>
      <button type="button" className="gtk-button danger" disabled={busy || !photoFileId} onClick={deletePhoto}><Trash2 size={15}/>Hapus Foto</button>
      {busy && <small><RefreshCw size={13}/> Memproses foto...</small>}
    </div></div>
    {message && <p className="gtk-photo-message" role="status">{message}</p>}
    {previewOpen && photoUrl && <div className="gtk-photo-preview-backdrop" onMouseDown={e => { if (e.target === e.currentTarget) setPreviewOpen(false); }}><div className="gtk-photo-preview"><button type="button" onClick={() => setPreviewOpen(false)} aria-label="Tutup"><X size={20}/></button><img src={photoUrl} alt={`Foto ${gtkName || "PTK"}`}/><strong>{gtkName}</strong></div></div>}
  </section>;
}
