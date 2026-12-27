import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowLeft, ArrowRight, Building2, Check, CheckCircle2, ClipboardCheck,
  ClipboardList, DoorOpen, Info, LoaderCircle, Package, Plus, RefreshCw,
  Save, Search, Sparkles, Target, Trash2, TriangleAlert, WandSparkles,
  Eye, FileDown,
} from "lucide-react";
import { createRecord, getRecords, updateRecord } from "../../services/firestoreService";
import { jsPDF } from "jspdf";
import pdfHeaderImage from "../../assets/onesay-pdf-header.jpg";
import "./kebutuhan-barang-per-ruangan.css";

const NEED_COLLECTION = "sarpras_kebutuhan_ruang";
const ROOM_TYPE_UNSPECIFIED = "__jenis_belum_diisi__";

// Rekomendasi awal ONESAY berbasis kapasitas/fungsi ruang. Ini bukan standar regulasi.
const ROOM_SUGGESTIONS = [
  { match: /kelas/i, items: [
    ["Meja Siswa", "Perabot", "unit", "capacity"],
    ["Kursi Siswa", "Perabot", "unit", "capacity"],
    ["Meja Guru", "Perabot", "unit", 1],
    ["Kursi Guru", "Perabot", "unit", 1],
    ["Papan Tulis", "Peralatan Pendidikan", "unit", 1],
  ]},
  { match: /perpustakaan/i, items: [
    ["Rak Buku", "Perabot", "unit", 2],
    ["Meja Baca", "Perabot", "unit", "quarter"],
    ["Kursi Baca", "Perabot", "unit", "capacity"],
    ["Meja Petugas", "Perabot", "unit", 1],
    ["Kursi Petugas", "Perabot", "unit", 1],
  ]},
  { match: /laboratorium|lab/i, items: [
    ["Meja Praktikum", "Perabot", "unit", "half"],
    ["Kursi Laboratorium", "Perabot", "unit", "capacity"],
    ["Lemari Alat", "Perabot", "unit", 1],
    ["Papan Tulis", "Peralatan Pendidikan", "unit", 1],
  ]},
  { match: /guru/i, items: [
    ["Meja Kerja", "Perabot", "unit", "half"],
    ["Kursi Kerja", "Perabot", "unit", "capacity"],
    ["Lemari Arsip", "Perabot", "unit", 1],
  ]},
];

const toQty = (value) => Math.max(0, Number(value) || 0);
const normalize = (value) => String(value || "").trim().toLocaleLowerCase("id-ID");
const makeKey = (name, category, unit) => [normalize(name), normalize(category), normalize(unit)].join("::");
const formatNumber = (value) => new Intl.NumberFormat("id-ID").format(Number(value || 0));

function suggestedQuantity(rule, capacity) {
  if (rule === "capacity") return capacity;
  if (rule === "half") return Math.max(1, Math.ceil(capacity / 2));
  if (rule === "quarter") return Math.max(1, Math.ceil(capacity / 4));
  return Number(rule) || 0;
}

function getUsableQuantity(assetRows) {
  return assetRows.reduce((sum, asset) => {
    const usable = asset.kondisi === "Baik" && asset.statusAset === "Aktif";
    return sum + (usable ? toQty(asset.jumlah || 1) : 0);
  }, 0);
}

function createInitialItems(room, roomAssets) {
  const capacity = toQty(room.kapasitas);
  const inventory = new Map();
  roomAssets.forEach((asset) => {
    const key = makeKey(asset.namaAset, asset.kategori, asset.satuan || "unit");
    const current = inventory.get(key) || {
      key, namaBarang: asset.namaAset, kategori: asset.kategori || "Lainnya",
      satuan: asset.satuan || "unit", jumlahTercatat: 0, jumlahLayak: 0,
      sumber: "inventaris", standarJumlah: 0, targetJumlah: 0,
    };
    current.jumlahTercatat += toQty(asset.jumlah || 1);
    current.jumlahLayak += asset.kondisi === "Baik" && asset.statusAset === "Aktif" ? toQty(asset.jumlah || 1) : 0;
    inventory.set(key, current);
  });

  const profile = ROOM_SUGGESTIONS.find((entry) => entry.match.test(room.jenisRuang || ""));
  (profile?.items || []).forEach(([namaBarang, kategori, satuan, rule]) => {
    const key = makeKey(namaBarang, kategori, satuan);
    const existing = inventory.get(key);
    const standard = suggestedQuantity(rule, capacity);
    if (existing) {
      existing.standarJumlah = standard;
      existing.targetJumlah = standard || existing.jumlahLayak;
      existing.sumber = "inventaris+rekomendasi";
    } else {
      inventory.set(key, {
        key, namaBarang, kategori, satuan, jumlahTercatat: 0, jumlahLayak: 0,
        sumber: "rekomendasi", standarJumlah: standard, targetJumlah: standard,
      });
    }
  });

  return [...inventory.values()].map((item) => ({
    ...item,
    prioritas: item.targetJumlah > item.jumlahLayak ? (item.jumlahLayak === 0 ? "Tinggi" : "Sedang") : "Rendah",
    prioritasManual: false,
    alasan: "",
  })).sort((a, b) => a.namaBarang.localeCompare(b.namaBarang, "id"));
}

function getPriority(item) {
  const target = toQty(item.targetJumlah);
  const usable = toQty(item.jumlahLayak);
  const gap = Math.max(0, target - usable);
  if (!gap) return "Terpenuhi";
  if (item.prioritasManual && ["Tinggi", "Sedang", "Rendah"].includes(item.prioritas)) return item.prioritas;
  return usable === 0 || (target > 0 && gap / target >= 0.5) ? "Tinggi" : "Sedang";
}

function buildNeedsPdf(plans) {
  const pdf = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const margin = 12;
  const contentWidth = pageWidth - margin * 2;
  const columns = [
    { label: "NAMA BARANG", width: 55, field: "namaBarang" },
    { label: "TARGET", width: 22, field: "target" },
    { label: "TERCATAT", width: 22, field: "recorded" },
    { label: "LAYAK", width: 22, field: "usable" },
    { label: "KEKURANGAN", width: 25, field: "gap" },
    { label: "PRIORITAS", width: 29, field: "priority" },
    { label: "ALASAN / CATATAN", width: contentWidth - 175, field: "reason" },
  ];
  const dateLabel = new Intl.DateTimeFormat("id-ID", { dateStyle: "long" }).format(new Date());
  const sortedPlans = [...plans].sort((a, b) => String(a.namaRuangSnapshot || "").localeCompare(String(b.namaRuangSnapshot || ""), "id"));
  const totals = sortedPlans.reduce((acc, plan) => {
    (Array.isArray(plan.items) ? plan.items : []).forEach((item) => {
      const target = toQty(item.targetJumlah);
      const usable = toQty(item.jumlahLayak);
      acc.target += target;
      acc.usable += usable;
      acc.gap += Math.max(0, target - usable);
      acc.items += 1;
      if (target > usable && getPriority(item) === "Tinggi") acc.high += 1;
    });
    return acc;
  }, { target: 0, usable: 0, gap: 0, items: 0, high: 0 });

  const headerHeight = pageWidth * (427 / 1901);
  const headerTitleBandHeight = 10;
  const contentStartY = headerHeight + 7;

  const drawPageHeader = (continued = false) => {
    // KOP visual ONESAY menggunakan banner resmi yang diberikan pengguna.
    pdf.addImage(pdfHeaderImage, "JPEG", 0, 0, pageWidth, headerHeight, "ONESAY_PDF_HEADER", "FAST");

    // Pita hijau gelap menjaga judul laporan tetap terbaca di atas gambar.
    pdf.setFillColor(4, 70, 52);
    pdf.rect(0, headerHeight - headerTitleBandHeight, pageWidth, headerTitleBandHeight, "F");
    pdf.setTextColor(255, 255, 255);
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(10);
    pdf.text("REKAPITULASI KEBUTUHAN BARANG", margin, headerHeight - 3.7);
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(7);
    pdf.text(continued ? "LANJUTAN LAPORAN" : `Dihasilkan ${dateLabel}`, pageWidth - margin, headerHeight - 3.7, { align: "right" });
    pdf.setTextColor(35, 73, 56);
  };
  const drawFooter = (pageNumber) => {
    pdf.setDrawColor(210, 224, 214);
    pdf.line(margin, pageHeight - 9, pageWidth - margin, pageHeight - 9);
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(7);
    pdf.setTextColor(105, 125, 113);
    pdf.text("Dokumen rekapitulasi internal ONESAY · Data berdasarkan rencana yang telah disimpan", margin, pageHeight - 5);
    pdf.text(`Halaman ${pageNumber}`, pageWidth - margin, pageHeight - 5, { align: "right" });
  };
  const drawTableHeader = (y) => {
    let x = margin;
    pdf.setFillColor(224, 241, 230);
    pdf.setDrawColor(194, 216, 200);
    pdf.rect(margin, y, contentWidth, 8, "FD");
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(7);
    pdf.setTextColor(24, 77, 53);
    columns.forEach((column) => {
      pdf.text(column.label, x + 2, y + 5.2);
      x += column.width;
    });
    return y + 8;
  };

  drawPageHeader();
  let y = contentStartY;
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(10);
  pdf.text("RINGKASAN SELURUH RUANGAN", margin, y);
  y += 5;
  const metricGap = 4;
  const metricWidth = (contentWidth - metricGap * 3) / 4;
  const metrics = [
    ["RUANGAN TEREKAM", formatNumber(sortedPlans.length)],
    ["JENIS BARANG", formatNumber(totals.items)],
    ["TOTAL TARGET", formatNumber(totals.target)],
    ["TOTAL KEKURANGAN", formatNumber(totals.gap)],
  ];
  metrics.forEach(([label, value], index) => {
    const x = margin + index * (metricWidth + metricGap);
    pdf.setFillColor(246, 250, 247);
    pdf.setDrawColor(218, 231, 221);
    pdf.roundedRect(x, y, metricWidth, 17, 2, 2, "FD");
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(6.5);
    pdf.setTextColor(100, 123, 108);
    pdf.text(label, x + 3, y + 6);
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(11);
    pdf.setTextColor(8, 112, 78);
    pdf.text(value, x + 3, y + 13.2);
  });
  y += 25;

  if (!sortedPlans.length) {
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(10);
    pdf.text("Belum ada rencana kebutuhan yang tersimpan.", margin, y + 5);
  }

  sortedPlans.forEach((plan, planIndex) => {
    const rows = Array.isArray(plan.items) ? plan.items : [];
    if (y > pageHeight - 38) {
      pdf.addPage(); drawPageHeader(true); y = contentStartY;
    }
    pdf.setFillColor(250, 247, 235);
    pdf.setDrawColor(231, 218, 180);
    pdf.roundedRect(margin, y, contentWidth, 13, 2, 2, "FD");
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(9);
    pdf.setTextColor(26, 78, 55);
    pdf.text(`${planIndex + 1}. ${String(plan.namaRuangSnapshot || "Ruangan tanpa nama")}`, margin + 3, y + 5.2);
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(7);
    pdf.setTextColor(104, 119, 103);
    const roomMeta = [plan.kodeRuangSnapshot, plan.jenisRuangSnapshot, `Kapasitas ${formatNumber(plan.kapasitasSnapshot)} orang`].filter(Boolean).join(" · ");
    pdf.text(roomMeta || "Informasi ruangan tidak tersedia", margin + 3, y + 10);
    y += 16;
    y = drawTableHeader(y);

    rows.forEach((item, rowIndex) => {
      const target = toQty(item.targetJumlah);
      const recorded = toQty(item.jumlahTercatat);
      const usable = toQty(item.jumlahLayak);
      const gap = Math.max(0, target - usable);
      const priority = gap ? getPriority(item) : "Terpenuhi";
      const values = [
        `${String(item.namaBarang || "-")}\n${String(item.kategori || "Lainnya")}`,
        `${formatNumber(target)} ${item.satuan || "unit"}`,
        `${formatNumber(recorded)} ${item.satuan || "unit"}`,
        `${formatNumber(usable)} ${item.satuan || "unit"}`,
        `${formatNumber(gap)} ${item.satuan || "unit"}`,
        priority,
        String(item.alasan || "-")
      ];
      const wrapped = values.map((value, index) => pdf.splitTextToSize(value, columns[index].width - 4));
      const rowHeight = Math.max(9, ...wrapped.map((lines) => lines.length * 3.2 + 3));
      if (y + rowHeight > pageHeight - 14) {
        pdf.addPage(); drawPageHeader(true); y = contentStartY;
        pdf.setFont("helvetica", "bold"); pdf.setFontSize(8); pdf.setTextColor(26, 78, 55);
        pdf.text(`Lanjutan: ${String(plan.namaRuangSnapshot || "Ruangan tanpa nama")}`, margin, y);
        y += 5; y = drawTableHeader(y);
      }
      if (rowIndex % 2 === 0) { pdf.setFillColor(249, 252, 249); pdf.rect(margin, y, contentWidth, rowHeight, "F"); }
      pdf.setDrawColor(226, 235, 228);
      pdf.line(margin, y + rowHeight, margin + contentWidth, y + rowHeight);
      let x = margin;
      wrapped.forEach((lines, index) => {
        pdf.setFont("helvetica", index === 0 ? "bold" : "normal");
        pdf.setFontSize(index === 0 ? 7.2 : 7);
        if (index === 4) pdf.setTextColor(priority === "Tinggi" ? 173 : priority === "Sedang" ? 151 : 35, priority === "Tinggi" ? 55 : priority === "Sedang" ? 105 : 112, priority === "Tinggi" ? 48 : priority === "Sedang" ? 34 : 75);
        else pdf.setTextColor(49, 71, 57);
        pdf.text(lines, x + 2, y + 4.2, { baseline: "top" });
        x += columns[index].width;
      });
      y += rowHeight;
    });
    if (plan.catatan) {
      const noteLines = pdf.splitTextToSize(`Catatan: ${plan.catatan}`, contentWidth - 6);
      const noteHeight = noteLines.length * 3.4 + 5;
      if (y + noteHeight > pageHeight - 14) { pdf.addPage(); drawPageHeader(true); y = contentStartY; }
      pdf.setFont("helvetica", "italic"); pdf.setFontSize(7); pdf.setTextColor(91, 111, 98);
      pdf.text(noteLines, margin + 2, y + 4, { baseline: "top" });
      y += noteHeight;
    }
    y += 7;
  });

  for (let page = 1; page <= pdf.internal.getNumberOfPages(); page += 1) {
    pdf.setPage(page);
    drawFooter(page);
  }
  return pdf;
}

export default function KebutuhanBarangPerRuangan({ onNavigate = () => {}, assets = [], rooms = [], loading = false }) {
  const [step, setStep] = useState(1);
  const [selectedRoomId, setSelectedRoomId] = useState("");
  const [roomTypeFilter, setRoomTypeFilter] = useState("Semua Jenis Ruang");
  const [items, setItems] = useState([]);
  const [planId, setPlanId] = useState("");
  const [planLoading, setPlanLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [newItem, setNewItem] = useState({ namaBarang: "", kategori: "Perabot", satuan: "unit", targetJumlah: "1" });
  const [catatan, setCatatan] = useState("");
  const [pdfLoading, setPdfLoading] = useState("");

  const selectedRoom = rooms.find((room) => room.id === selectedRoomId) || null;
  const roomTypes = useMemo(() => {
    const types = [...new Set(rooms
      .map((room) => String(room.jenisRuang || "").trim())
      .filter(Boolean))].sort((a, b) => a.localeCompare(b, "id"));
    if (rooms.some((room) => !String(room.jenisRuang || "").trim())) types.push(ROOM_TYPE_UNSPECIFIED);
    return types;
  }, [rooms]);
  const filteredRooms = useMemo(() => {
    if (roomTypeFilter === "Semua Jenis Ruang") return rooms;
    if (roomTypeFilter === ROOM_TYPE_UNSPECIFIED) return rooms.filter((room) => !String(room.jenisRuang || "").trim());
    return rooms.filter((room) => String(room.jenisRuang || "").trim() === roomTypeFilter);
  }, [rooms, roomTypeFilter]);
  const roomAssets = useMemo(() => assets.filter((asset) => asset.ruangId === selectedRoomId), [assets, selectedRoomId]);
  const filteredItems = useMemo(() => {
    const keyword = normalize(search);
    if (!keyword) return items;
    return items.filter((item) => [item.namaBarang, item.kategori].some((value) => normalize(value).includes(keyword)));
  }, [items, search]);
  const summary = useMemo(() => {
    const gapItems = items.filter((item) => toQty(item.targetJumlah) > toQty(item.jumlahLayak));
    return {
      types: items.length,
      totalTarget: items.reduce((sum, item) => sum + toQty(item.targetJumlah), 0),
      totalUsable: items.reduce((sum, item) => sum + toQty(item.jumlahLayak), 0),
      gap: gapItems.reduce((sum, item) => sum + Math.max(0, toQty(item.targetJumlah) - toQty(item.jumlahLayak)), 0),
      high: gapItems.filter((item) => getPriority(item) === "Tinggi").length,
    };
  }, [items]);

  const loadRoomPlan = useCallback(async (room) => {
    if (!room) return;
    setPlanLoading(true);
    setError("");
    try {
      const plans = await getRecords(NEED_COLLECTION);
      const existing = plans.find((plan) => plan.ruangId === room.id);
      setPlanId(existing?.id || "");
      setCatatan(existing?.catatan || "");
      if (existing && Array.isArray(existing.items)) {
        setItems(existing.items.map((item) => ({
          ...item,
          jumlahTercatat: toQty(item.jumlahTercatat),
          jumlahLayak: toQty(item.jumlahLayak),
          standarJumlah: toQty(item.standarJumlah),
          targetJumlah: toQty(item.targetJumlah),
        })));
      } else {
        setItems(createInitialItems(room, assets.filter((asset) => asset.ruangId === room.id)));
      }
    } catch (err) {
      console.error("Gagal memuat rencana kebutuhan Sarpras:", err);
      setError(err?.message || "Rencana kebutuhan belum dapat dimuat. Periksa aturan akses Firestore.");
      setPlanId("");
      setItems(createInitialItems(room, assets.filter((asset) => asset.ruangId === room.id)));
    } finally {
      setPlanLoading(false);
    }
  }, [assets]);

  useEffect(() => {
    if (selectedRoom) loadRoomPlan(selectedRoom);
  }, [selectedRoomId]); // eslint-disable-line react-hooks/exhaustive-deps

  const chooseRoom = (roomId) => {
    setSelectedRoomId(roomId);
    setStep(1);
    setNotice("");
    setError("");
  };

  const updateItem = (key, field, value) => {
    setItems((current) => current.map((item) => item.key === key ? { ...item, [field]: field === "targetJumlah" ? toQty(value) : value, ...(field === "prioritas" ? { prioritasManual: true } : {}) } : item));
  };

  const addManualItem = () => {
    const name = newItem.namaBarang.trim();
    if (!name) { setError("Nama barang tambahan wajib diisi."); return; }
    const key = makeKey(name, newItem.kategori, newItem.satuan);
    if (items.some((item) => item.key === key)) { setError("Barang tersebut sudah ada dalam daftar."); return; }
    const target = toQty(newItem.targetJumlah);
    setItems((current) => [...current, {
      key, namaBarang: name, kategori: newItem.kategori, satuan: newItem.satuan,
      jumlahTercatat: 0, jumlahLayak: 0, standarJumlah: 0, targetJumlah: target,
      sumber: "manual", prioritas: "Tinggi", prioritasManual: false, alasan: "Ditambahkan secara manual",
    }]);
    setNewItem({ namaBarang: "", kategori: "Perabot", satuan: "unit", targetJumlah: "1" });
    setError("");
  };

  const savePlan = async () => {
    if (!selectedRoom) { setError("Pilih ruangan terlebih dahulu."); setStep(1); return; }
    if (!items.length) { setError("Tambahkan setidaknya satu jenis barang."); setStep(2); return; }
    if (items.some((item) => !item.namaBarang.trim() || !Number.isFinite(Number(item.targetJumlah)) || toQty(item.targetJumlah) < 0)) {
      setError("Periksa nama barang dan jumlah target kebutuhan."); setStep(2); return;
    }
    setSaving(true); setError(""); setNotice("");
    const payload = {
      ruangId: selectedRoom.id,
      kodeRuangSnapshot: String(selectedRoom.kodeRuang || ""),
      namaRuangSnapshot: String(selectedRoom.namaRuang || ""),
      jenisRuangSnapshot: String(selectedRoom.jenisRuang || ""),
      kapasitasSnapshot: toQty(selectedRoom.kapasitas),
      metodePenentuan: "standar_dan_manual",
      items: items.map((item) => ({
        key: String(item.key), namaBarang: String(item.namaBarang).trim(),
        kategori: String(item.kategori || "Lainnya"), satuan: String(item.satuan || "unit"),
        jumlahTercatat: toQty(item.jumlahTercatat), jumlahLayak: toQty(item.jumlahLayak),
        standarJumlah: toQty(item.standarJumlah), targetJumlah: toQty(item.targetJumlah),
        sumber: String(item.sumber || "manual"), prioritas: getPriority(item), prioritasManual: Boolean(item.prioritasManual),
        alasan: String(item.alasan || ""),
      })),
      catatan: String(catatan || "").trim(),
      statusRencana: "draf",
    };
    try {
      if (planId) await updateRecord(NEED_COLLECTION, planId, payload);
      else {
        const id = await createRecord(NEED_COLLECTION, payload);
        setPlanId(id);
      }
      setNotice("Rencana kebutuhan ruangan berhasil disimpan.");
    } catch (err) {
      console.error("Gagal menyimpan rencana kebutuhan:", err);
      setError(err?.message || "Rencana belum dapat disimpan. Pastikan Firestore Rules untuk sarpras_kebutuhan_ruang sudah diterapkan.");
    } finally {
      setSaving(false);
    }
  };

  const createAllRoomsPdf = async (mode) => {
    let previewWindow = null;
    if (mode === "view") {
      previewWindow = window.open("about:blank", "_blank");
      if (!previewWindow) {
        setError("Pratinjau PDF diblokir browser. Izinkan pop-up untuk situs ONESAY, lalu coba kembali.");
        return;
      }
      previewWindow.document.write("<title>Menyiapkan PDF ONESAY...</title><p style='font:16px Arial;padding:24px;color:#17543d'>Menyiapkan laporan PDF...</p>");
      previewWindow.document.close();
    }
    setPdfLoading(mode);
    setError(""); setNotice("");
    try {
      const savedPlans = await getRecords(NEED_COLLECTION);
      const validPlans = savedPlans.filter((plan) => plan.isDeleted !== true && Array.isArray(plan.items));
      if (!validPlans.length) throw new Error("Belum ada rencana kebutuhan tersimpan untuk dibuatkan PDF.");
      const pdf = buildNeedsPdf(validPlans);
      const fileName = `ONESAY-Rekap-Kebutuhan-Barang-${new Date().toISOString().slice(0, 10)}.pdf`;
      if (mode === "view") {
        const blobUrl = URL.createObjectURL(pdf.output("blob"));
        previewWindow.location.href = blobUrl;
      } else {
        pdf.save(fileName);
        setNotice("PDF rekap seluruh ruangan berhasil disiapkan untuk diunduh.");
      }
    } catch (err) {
      if (previewWindow && !previewWindow.closed) previewWindow.close();
      console.error("Gagal membuat PDF rekap kebutuhan:", err);
      setError(err?.message || "PDF belum dapat dibuat. Periksa koneksi dan akses data Firestore.");
    } finally {
      setPdfLoading("");
    }
  };

  const goToStep = (next) => {
    if (!selectedRoom && next > 1) { setError("Selesaikan identifikasi ruang terlebih dahulu."); setStep(1); return; }
    if (next === 3 && !items.length) { setError("Petakan atau tambahkan inventaris terlebih dahulu."); setStep(2); return; }
    setError(""); setNotice(""); setStep(next);
  };

  return (
    <section className="kbr-page" aria-labelledby="kbr-title">
      <div className="kbr-aurora kbr-aurora-one" aria-hidden="true" />
      <div className="kbr-aurora kbr-aurora-two" aria-hidden="true" />
      <header className="kbr-hero kbr-hero-functional">
        <div className="kbr-hero-copy">
          <span className="kbr-kicker"><i /> ONESAY · PERENCANAAN SARANA PRASARANA</span>
          <h1 id="kbr-title">Setiap ruang, <em>kebutuhan</em> yang terpetakan.</h1>
          <p>Identifikasi ruangan, petakan inventaris yang layak digunakan, lalu susun prioritas pemenuhan berdasarkan rekomendasi awal yang dapat disesuaikan.</p>
          <div className="kbr-actions">
            <button type="button" className="kbr-button kbr-button-primary" onClick={() => onNavigate({ id: "ruang", view: "ruang" })}><DoorOpen size={17} /> Data ruangan</button>
            <button type="button" className="kbr-button kbr-button-secondary" onClick={() => onNavigate({ id: "barang", view: "aset" })}><Package size={17} /> Data inventaris</button>
          </div>
        </div>
        <div className="kbr-visual" aria-hidden="true"><span className="kbr-orbit kbr-orbit-a"/><span className="kbr-orbit kbr-orbit-b"/><span className="kbr-visual-glow"/><div className="kbr-glass-card"><div className="kbr-glass-top"><span>ONESAY · SPACES</span><span className="kbr-live"><i/> LIVE PLANNING</span></div><div className="kbr-building-mark"><Building2 size={46}/></div><div className="kbr-glass-lines"><i/><i/><i/></div><div className="kbr-glass-caption">ROOM PLANNING <b>•</b> INVENTORY MAPPING</div></div><span className="kbr-spark kbr-spark-a"/><span className="kbr-spark kbr-spark-b"/><span className="kbr-spark kbr-spark-c"/></div>
        <div className="kbr-hero-shine" aria-hidden="true"/>
      </header>

      <section className="kbr-report-toolbar" aria-label="Laporan PDF seluruh ruangan">
        <div className="kbr-report-copy"><span className="kbr-eyebrow">DOKUMEN REKAPITULASI</span><strong>Rekap kebutuhan seluruh ruangan</strong><p>Gabungkan seluruh rencana tersimpan menjadi satu dokumen PDF ukuran A4.</p></div>
        <div className="kbr-report-actions">
          <button type="button" className="kbr-button kbr-button-secondary" onClick={() => createAllRoomsPdf("view")} disabled={Boolean(pdfLoading)} title="Lihat PDF"><Eye size={17}/>{pdfLoading === "view" ? "Menyiapkan…" : "Lihat PDF"}</button>
          <button type="button" className="kbr-button kbr-button-primary" onClick={() => createAllRoomsPdf("download")} disabled={Boolean(pdfLoading)} title="Unduh PDF"><FileDown size={17}/>{pdfLoading === "download" ? "Menyiapkan…" : "Unduh PDF"}</button>
        </div>
      </section>

      <div className="kbr-workflow" role="tablist" aria-label="Tahapan perencanaan kebutuhan">
        {[
          { id: 1, title: "Identifikasi Ruang", desc: "Pilih ruang", icon: DoorOpen },
          { id: 2, title: "Petakan Inventaris", desc: "Atur target", icon: Package },
          { id: 3, title: "Tentukan Prioritas", desc: "Analisis kekurangan", icon: Target },
        ].map(({ id, title, desc, icon: Icon }) => (
          <button key={id} type="button" role="tab" aria-selected={step === id} className={`kbr-workflow-step ${step === id ? "is-active" : ""} ${step > id ? "is-done" : ""}`} onClick={() => goToStep(id)}>
            <span className="kbr-workflow-number">{step > id ? <Check size={16}/> : `0${id}`}</span><span className="kbr-workflow-icon"><Icon size={19}/></span><span className="kbr-workflow-copy"><strong>{title}</strong><small>{desc}</small></span>
          </button>
        ))}
      </div>

      {(error || notice) && <div className={`kbr-feedback ${error ? "is-error" : "is-success"}`} role="status">{error ? <TriangleAlert size={18}/> : <CheckCircle2 size={18}/>}<span>{error || notice}</span><button type="button" onClick={() => { setError(""); setNotice(""); }} aria-label="Tutup pemberitahuan">×</button></div>}

      {step === 1 && <section className="kbr-panel">
        <div className="kbr-panel-heading"><div><span className="kbr-eyebrow">TAHAP 01 · IDENTIFIKASI</span><h2>Pilih ruangan yang akan direncanakan</h2><p>Data diambil dari Data Ruangan sekolah yang sedang aktif.</p></div><div className="kbr-room-heading-tools"><label className="kbr-room-filter-label" htmlFor="kbr-room-type-filter">Jenis Ruang</label><select id="kbr-room-type-filter" className="kbr-room-filter-select" value={roomTypeFilter} onChange={(event) => setRoomTypeFilter(event.target.value)}><option value="Semua Jenis Ruang">Semua Jenis Ruang</option>{roomTypes.map((type) => <option key={type} value={type}>{type === ROOM_TYPE_UNSPECIFIED ? "Belum ditentukan" : type}</option>)}</select><span className="kbr-count"><Building2 size={16}/> {filteredRooms.length} dari {rooms.length} ruangan</span></div></div>
        {loading ? <div className="kbr-empty"><LoaderCircle className="kbr-spin"/><strong>Memuat data ruangan…</strong></div> : rooms.length === 0 ? <div className="kbr-empty"><DoorOpen size={30}/><strong>Belum ada data ruangan aktif</strong><span>Tambahkan ruangan terlebih dahulu melalui Data Ruangan.</span><button className="kbr-button kbr-button-primary" onClick={() => onNavigate({ id: "ruang", view: "ruang" })}>Buka Data Ruangan</button></div> : <>
          {filteredRooms.length > 0 ? <div className="kbr-room-grid">{filteredRooms.map((room) => <button type="button" key={room.id} className={`kbr-room-card ${selectedRoomId === room.id ? "is-selected" : ""}`} onClick={() => chooseRoom(room.id)}><span className="kbr-room-card-icon"><DoorOpen size={21}/></span><span className="kbr-room-code">{room.kodeRuang || "Tanpa kode"}</span><strong>{room.namaRuang}</strong><small>{room.jenisRuang || "Jenis ruang belum diisi"}</small><span className="kbr-room-meta">Kapasitas <b>{formatNumber(room.kapasitas)} orang</b></span>{selectedRoomId === room.id && <span className="kbr-selected-mark"><Check size={14}/></span>}</button>)}</div> : <div className="kbr-empty kbr-room-filter-empty"><DoorOpen size={27}/><strong>Tidak ada ruangan untuk jenis ini</strong><span>Pilih jenis ruang lainnya atau tampilkan semua ruangan.</span></div>}
          {selectedRoom && <div className="kbr-selected-summary"><div><span>RUANGAN TERPILIH</span><strong>{selectedRoom.namaRuang}</strong><small>{selectedRoom.kodeRuang} · {selectedRoom.jenisRuang} · {formatNumber(selectedRoom.kapasitas)} orang</small></div><button className="kbr-button kbr-button-primary" onClick={() => goToStep(2)}>Lanjut petakan inventaris <ArrowRight size={16}/></button></div>}
        </>}
      </section>}

      {step === 2 && <section className="kbr-panel">
        <div className="kbr-panel-heading"><div><span className="kbr-eyebrow">TAHAP 02 · PEMETAAN</span><h2>Inventaris dan target kebutuhan</h2><p>{selectedRoom?.namaRuang || "Pilih ruangan"} · Rekomendasi awal dapat Anda ubah sesuai kondisi sekolah.</p></div><button className="kbr-icon-button" onClick={() => selectedRoom && loadRoomPlan(selectedRoom)} title="Muat ulang"><RefreshCw size={17}/></button></div>
        <div className="kbr-info-note"><Info size={17}/><span>Rekomendasi ONESAY dihitung dari jenis dan kapasitas ruangan sebagai titik awal, <b>bukan standar regulasi</b>. Silakan sesuaikan target secara manual.</span></div>
        {planLoading ? <div className="kbr-empty"><LoaderCircle className="kbr-spin"/>Memuat rencana…</div> : <>
          <div className="kbr-table-tools"><label className="kbr-search"><Search size={16}/><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Cari nama atau kategori barang…"/></label><span>{items.length} jenis barang terpetakan</span></div>
          <div className="kbr-table-wrap"><table className="kbr-table"><thead><tr><th>Nama barang</th><th>Inventaris tercatat</th><th>Layak digunakan</th><th>Saran awal</th><th>Target kebutuhan</th><th>Sumber</th></tr></thead><tbody>{filteredItems.map((item) => <tr key={item.key}><td><strong>{item.namaBarang}</strong><small>{item.kategori}</small></td><td>{formatNumber(item.jumlahTercatat)} {item.satuan}</td><td><b className="kbr-usable">{formatNumber(item.jumlahLayak)}</b> {item.satuan}</td><td>{formatNumber(item.standarJumlah)} {item.satuan}</td><td><input className="kbr-qty-input" type="number" min="0" step="1" value={item.targetJumlah} onChange={(event) => updateItem(item.key, "targetJumlah", event.target.value)} aria-label={`Target ${item.namaBarang}`}/></td><td><span className={`kbr-source-pill ${item.sumber === "manual" ? "is-manual" : ""}`}>{item.sumber === "manual" ? "Manual" : "Saran + data"}</span></td></tr>)}</tbody></table></div>
          <div className="kbr-add-item"><div><span className="kbr-eyebrow">TAMBAH KEBUTUHAN LAIN</span><strong>Barang yang belum tercantum</strong></div><div className="kbr-add-fields"><input value={newItem.namaBarang} onChange={(event) => setNewItem((current) => ({ ...current, namaBarang: event.target.value }))} placeholder="Nama barang"/><select value={newItem.kategori} onChange={(event) => setNewItem((current) => ({ ...current, kategori: event.target.value }))}><option>Perabot</option><option>Peralatan Pendidikan</option><option>Elektronik</option><option>Perlengkapan</option><option>Lainnya</option></select><input type="number" min="0" value={newItem.targetJumlah} onChange={(event) => setNewItem((current) => ({ ...current, targetJumlah: event.target.value }))} aria-label="Target barang tambahan"/><button type="button" className="kbr-button kbr-button-secondary" onClick={addManualItem}><Plus size={16}/> Tambahkan</button></div></div>
          <div className="kbr-panel-actions"><button className="kbr-button kbr-button-secondary" onClick={() => goToStep(1)}><ArrowLeft size={16}/> Kembali</button><button className="kbr-button kbr-button-primary" onClick={() => goToStep(3)}>Tentukan prioritas <ArrowRight size={16}/></button></div>
        </>}
      </section>}

      {step === 3 && <section className="kbr-panel">
        <div className="kbr-panel-heading"><div><span className="kbr-eyebrow">TAHAP 03 · PRIORITAS</span><h2>Analisis kekurangan dan pemenuhan</h2><p>Prioritas awal dihitung otomatis dan dapat disesuaikan sebelum disimpan.</p></div><span className="kbr-count"><Target size={16}/> {selectedRoom?.namaRuang}</span></div>
        <div className="kbr-metric-grid"><div><span>Total target</span><strong>{formatNumber(summary.totalTarget)}</strong></div><div><span>Inventaris layak</span><strong>{formatNumber(summary.totalUsable)}</strong></div><div><span>Jumlah kekurangan</span><strong>{formatNumber(summary.gap)}</strong></div><div><span>Prioritas tinggi</span><strong>{formatNumber(summary.high)}</strong></div></div>
        <div className="kbr-table-wrap"><table className="kbr-table kbr-priority-table"><thead><tr><th>Barang</th><th>Target</th><th>Layak</th><th>Kekurangan</th><th>Prioritas</th><th>Alasan / catatan</th></tr></thead><tbody>{items.map((item) => { const gap = Math.max(0, toQty(item.targetJumlah) - toQty(item.jumlahLayak)); const priority = gap ? getPriority(item) : "Terpenuhi"; return <tr key={item.key}><td><strong>{item.namaBarang}</strong><small>{item.kategori}</small></td><td>{formatNumber(item.targetJumlah)}</td><td>{formatNumber(item.jumlahLayak)}</td><td><b className={gap ? "kbr-gap" : "kbr-usable"}>{formatNumber(gap)}</b></td><td><select className={`kbr-priority-select priority-${priority.toLowerCase()}`} value={priority === "Terpenuhi" ? "Rendah" : priority} disabled={!gap} onChange={(event) => updateItem(item.key, "prioritas", event.target.value)}><option value="Tinggi">Tinggi</option><option value="Sedang">Sedang</option><option value="Rendah">Rendah</option></select>{!gap && <small>Sudah terpenuhi</small>}</td><td><input className="kbr-reason-input" value={item.alasan || ""} onChange={(event) => updateItem(item.key, "alasan", event.target.value)} placeholder="Tambahkan alasan (opsional)"/></td></tr>; })}</tbody></table></div>
        <label className="kbr-notes-field"><span>Catatan rencana ruangan</span><textarea rows="3" value={catatan} onChange={(event) => setCatatan(event.target.value)} placeholder="Contoh: kebutuhan disesuaikan dengan jumlah murid dan kondisi ruang saat ini…"/></label>
        <div className="kbr-info-note"><WandSparkles size={17}/><span>Perhitungan kekurangan = target kebutuhan dikurangi jumlah barang yang berstatus <b>Baik</b> dan <b>Aktif</b>. Barang rusak, dipinjam, atau tidak aktif tidak dihitung sebagai persediaan layak.</span></div>
        <div className="kbr-panel-actions"><button className="kbr-button kbr-button-secondary" onClick={() => goToStep(2)}><ArrowLeft size={16}/> Kembali ke pemetaan</button><button className="kbr-button kbr-button-primary" onClick={savePlan} disabled={saving}>{saving ? <LoaderCircle className="kbr-spin" size={16}/> : <Save size={16}/>} {saving ? "Menyimpan…" : planId ? "Perbarui rencana" : "Simpan rencana kebutuhan"}</button></div>
      </section>}

      <div className="kbr-footer-note"><ClipboardList size={17}/><span>Data rencana disimpan terpisah dari inventaris. Perubahan target dan prioritas tidak mengubah catatan aset pada Data Barang.</span></div>
    </section>
  );
}
