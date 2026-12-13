import { readFileSync } from "node:fs";
import { before, after, test } from "node:test";
import {
  initializeTestEnvironment,
  assertFails,
  assertSucceeds,
} from "@firebase/rules-unit-testing";
import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  serverTimestamp,
  Timestamp,
} from "firebase/firestore";

let testEnv;
const SCHOOL_ID = "SCH001";
const ADMIN_UID = "admin-sarpras-test";
const ADMIN_CLAIMS = {
  role: "admin_induk",
  schoolId: SCHOOL_ID,
  modules: { sarpras: true },
};

const assetFixture = {
  modelPencatatan: "individual",
  kodeInventaris: "INV-TEST-001",
  namaAset: "Laptop Pengujian",
  kategori: "Elektronik",
  jumlah: 1,
  satuan: "unit",
  kondisi: "Baik",
  statusAset: "Aktif",
  lokasi: "Ruang Guru",
  ruangId: "",
  tanggalPerolehan: "2026-01-01",
  sumberDana: "BOS",
  keterangan: "Data fixture pengujian",
  schoolId: SCHOOL_ID,
  isDeleted: false,
  createdBy: ADMIN_UID,
  updatedBy: ADMIN_UID,
  createdAt: Timestamp.fromDate(new Date("2026-01-01T00:00:00Z")),
  updatedAt: Timestamp.fromDate(new Date("2026-01-01T00:00:00Z")),
};

const roomFixture = {
  kodeRuang: "R-TEST-01",
  namaRuang: "Ruang Pengujian",
  jenisRuang: "Ruang Kelas",
  luas: 48,
  kapasitas: 30,
  kondisi: "Baik",
  keterangan: "Fixture pengujian",
  schoolId: SCHOOL_ID,
  isDeleted: false,
  createdBy: ADMIN_UID,
  updatedBy: ADMIN_UID,
  createdAt: Timestamp.fromDate(new Date("2026-01-01T00:00:00Z")),
  updatedAt: Timestamp.fromDate(new Date("2026-01-01T00:00:00Z")),
};

const maintenanceFixture = {
  asetId: "SARPRAS_ASSET_FIXTURE",
  namaAsetSnapshot: "Laptop Pengujian",
  kodeInventarisSnapshot: "INV-TEST-001",
  tanggal: "2026-01-02",
  jenisPemeliharaan: "Perawatan",
  uraian: "Pembersihan dan pemeriksaan perangkat",
  biaya: 0,
  statusPemeliharaan: "Diajukan",
  schoolId: SCHOOL_ID,
  isDeleted: false,
  createdBy: ADMIN_UID,
  updatedBy: ADMIN_UID,
  createdAt: Timestamp.fromDate(new Date("2026-01-01T00:00:00Z")),
  updatedAt: Timestamp.fromDate(new Date("2026-01-01T00:00:00Z")),
};

before(async () => {
  const rules = readFileSync("firestore.rules", "utf8");
  testEnv = await initializeTestEnvironment({
    projectId: "demo-onesay-security",
    firestore: { rules },
  });

  await testEnv.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    await setDoc(doc(db, "sarpras_aset", "SARPRAS_ASSET_FIXTURE"), assetFixture);
    await setDoc(doc(db, "sarpras_aset", "SARPRAS_ASSET_ARCHIVED"), {
      ...assetFixture,
      isDeleted: true,
      deletedAt: Timestamp.fromDate(new Date("2026-02-01T00:00:00Z")),
      deletedBy: ADMIN_UID,
    });
    await setDoc(doc(db, "sarpras_ruang", "SARPRAS_ROOM_FIXTURE"), roomFixture);
    await setDoc(doc(db, "sarpras_pemeliharaan", "SARPRAS_MAINT_FIXTURE"), maintenanceFixture);
  });
});

after(async () => {
  if (testEnv) await testEnv.cleanup();
});

function adminDb() {
  return testEnv.authenticatedContext(ADMIN_UID, ADMIN_CLAIMS).firestore();
}

test("Admin Induk dapat membuat aset individual", async () => {
  const db = adminDb();
  await assertSucceeds(setDoc(doc(db, "sarpras_aset", "ASSET_INDIVIDUAL_NEW"), {
    ...assetFixture,
    kodeInventaris: "INV-TEST-NEW-001",
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  }));
});

test("Admin Induk dapat membuat aset kelompok", async () => {
  const db = adminDb();
  await assertSucceeds(setDoc(doc(db, "sarpras_aset", "ASSET_GROUP_NEW"), {
    ...assetFixture,
    modelPencatatan: "kelompok",
    kodeInventaris: "",
    namaAset: "Kursi Siswa",
    jumlah: 25,
    satuan: "buah",
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  }));
});

test("Aset individual dengan jumlah selain satu ditolak", async () => {
  const db = adminDb();
  await assertFails(setDoc(doc(db, "sarpras_aset", "ASSET_INVALID_QTY"), {
    ...assetFixture,
    jumlah: 2,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  }));
});

test("Aset kelompok dengan kode inventaris individual ditolak", async () => {
  const db = adminDb();
  await assertFails(setDoc(doc(db, "sarpras_aset", "ASSET_INVALID_GROUP"), {
    ...assetFixture,
    modelPencatatan: "kelompok",
    jumlah: 10,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  }));
});

test("Pengguna tidak dapat membuat aset untuk sekolah lain", async () => {
  const db = adminDb();
  await assertFails(setDoc(doc(db, "sarpras_aset", "ASSET_OTHER_SCHOOL"), {
    ...assetFixture,
    schoolId: "SCH999",
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  }));
});

test("Pengguna tanpa klaim modul Sarpras tidak dapat membaca aset", async () => {
  const db = testEnv.authenticatedContext("user-no-sarpras", {
    role: "admin_induk",
    schoolId: SCHOOL_ID,
    modules: { sarpras: false },
  }).firestore();
  await assertFails(getDoc(doc(db, "sarpras_aset", "SARPRAS_ASSET_FIXTURE")));
});

test("Waka Sarpras dengan klaim modul dapat membaca aset", async () => {
  const db = testEnv.authenticatedContext("waka-sarpras-test", {
    role: "waka_sarpras",
    schoolId: SCHOOL_ID,
    modules: { sarpras: true },
  }).firestore();
  await assertSucceeds(getDoc(doc(db, "sarpras_aset", "SARPRAS_ASSET_FIXTURE")));
});

test("Admin dapat memperbarui aset aktif", async () => {
  const db = adminDb();
  await assertSucceeds(updateDoc(doc(db, "sarpras_aset", "SARPRAS_ASSET_FIXTURE"), {
    kondisi: "Rusak Ringan",
    updatedBy: ADMIN_UID,
    updatedAt: serverTimestamp(),
  }));
});

test("Admin dapat mengarsipkan aset dengan soft delete", async () => {
  const db = adminDb();
  await assertSucceeds(updateDoc(doc(db, "sarpras_aset", "SARPRAS_ASSET_FIXTURE"), {
    isDeleted: true,
    deletedAt: serverTimestamp(),
    deletedBy: ADMIN_UID,
    updatedBy: ADMIN_UID,
    updatedAt: serverTimestamp(),
  }));
});

test("Aset arsip tetap dapat dibaca", async () => {
  const db = adminDb();
  const snapshot = await assertSucceeds(getDoc(doc(db, "sarpras_aset", "SARPRAS_ASSET_ARCHIVED")));
  if (!snapshot.exists() || snapshot.data().isDeleted !== true) {
    throw new Error("Dokumen arsip tidak ditemukan atau status arsip salah.");
  }
});

test("Aset arsip tidak dapat diperbarui", async () => {
  const db = adminDb();
  await assertFails(updateDoc(doc(db, "sarpras_aset", "SARPRAS_ASSET_ARCHIVED"), {
    namaAset: "Percobaan ubah arsip",
    updatedBy: ADMIN_UID,
    updatedAt: serverTimestamp(),
  }));
});

test("Penghapusan permanen aset ditolak", async () => {
  const db = adminDb();
  await assertFails(deleteDoc(doc(db, "sarpras_aset", "SARPRAS_ASSET_ARCHIVED")));
});

test("Admin dapat membuat data ruangan valid", async () => {
  const db = adminDb();
  await assertSucceeds(setDoc(doc(db, "sarpras_ruang", "ROOM_NEW"), {
    ...roomFixture,
    kodeRuang: "R-NEW-01",
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  }));
});

test("Admin dapat membuat riwayat pemeliharaan valid", async () => {
  const db = adminDb();
  await assertSucceeds(setDoc(doc(db, "sarpras_pemeliharaan", "MAINT_NEW"), {
    ...maintenanceFixture,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  }));
});

test("Pengguna tidak dapat mengubah schoolId aset", async () => {
  const db = adminDb();
  await assertFails(updateDoc(doc(db, "sarpras_aset", "SARPRAS_ASSET_ARCHIVED"), {
    schoolId: "SCH999",
    updatedBy: ADMIN_UID,
    updatedAt: serverTimestamp(),
  }));
});
