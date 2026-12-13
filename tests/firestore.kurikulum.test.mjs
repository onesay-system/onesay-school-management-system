
import { readFileSync } from "node:fs";
import {
  before,
  beforeEach,
  after,
  test,
} from "node:test";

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
  writeBatch,
  serverTimestamp,
} from "firebase/firestore";

// ============================================================
// KONFIGURASI
// ============================================================

let testEnv;

const PROJECT_ID = "demo-onesay-security";
const SCHOOL_ID = "SCH001";
const ADMIN_UID = "admin-kurikulum-test";
const WAKA_UID = "waka-kurikulum-test";

const ADMIN_CLAIMS = {
  role: "admin_induk",
  schoolId: SCHOOL_ID,
  modules: {
    gtk: true,
    sarpras: true,
    kurikulum: true,
    peserta_didik: true,
  },
};

const WAKA_CLAIMS = {
  role: "waka_kurikulum",
  schoolId: SCHOOL_ID,
  modules: {
    kurikulum: true,
  },
};

// ============================================================
// FIXTURE
// ============================================================

function yearFixture(id, tahunPelajaran = "2026/2027") {
  return {
    schoolId: SCHOOL_ID,
    tahunPelajaran,
    tanggalMulai: "2026-07-01",
    tanggalSelesai: "2027-06-30",
    status: "aktif",
    semesterAktif: "ganjil",

    semester: [
      {
        kode: "ganjil",
        nama: "Semester Ganjil",
        tanggalMulai: "2026-07-01",
        tanggalSelesai: "2026-12-31",
      },
      {
        kode: "genap",
        nama: "Semester Genap",
        tanggalMulai: "2027-01-01",
        tanggalSelesai: "2027-06-30",
      },
    ],

    isDeleted: false,
    createdBy: ADMIN_UID,
    updatedBy: ADMIN_UID,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
}

function configFixture(yearId) {
  return {
    schoolId: SCHOOL_ID,
    tahunPelajaranAktifId: yearId,
    updatedBy: ADMIN_UID,
    updatedAt: serverTimestamp(),
  };
}

// ============================================================
// SETUP
// ============================================================

before(async () => {
  const rules = readFileSync("firestore.rules", "utf8");

  testEnv = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: { rules },
  });
});

beforeEach(async () => {
  await testEnv.clearFirestore();
});

after(async () => {
  if (testEnv) {
    await testEnv.cleanup();
  }
});

// ============================================================
// HELPER
// ============================================================

function adminDb() {
  return testEnv
    .authenticatedContext(ADMIN_UID, ADMIN_CLAIMS)
    .firestore();
}

function wakaDb() {
  return testEnv
    .authenticatedContext(WAKA_UID, WAKA_CLAIMS)
    .firestore();
}

async function seedActiveYear(yearId = "YEAR_2026") {
  await testEnv.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();

    await setDoc(
      doc(db, "kurikulum_tahun_pelajaran", yearId),
      {
        schoolId: SCHOOL_ID,
        tahunPelajaran: "2026/2027",
        tanggalMulai: "2026-07-01",
        tanggalSelesai: "2027-06-30",
        status: "aktif",
        semesterAktif: "ganjil",
        semester: [
          {
            kode: "ganjil",
            nama: "Semester Ganjil",
            tanggalMulai: "2026-07-01",
            tanggalSelesai: "2026-12-31",
          },
          {
            kode: "genap",
            nama: "Semester Genap",
            tanggalMulai: "2027-01-01",
            tanggalSelesai: "2027-06-30",
          },
        ],
        isDeleted: false,
        createdBy: ADMIN_UID,
        updatedBy: ADMIN_UID,
        createdAt: new Date("2026-01-01T00:00:00Z"),
        updatedAt: new Date("2026-01-01T00:00:00Z"),
      }
    );

    await setDoc(
      doc(db, "kurikulum_konfigurasi", SCHOOL_ID),
      {
        schoolId: SCHOOL_ID,
        tahunPelajaranAktifId: yearId,
        updatedBy: ADMIN_UID,
        updatedAt: new Date("2026-01-01T00:00:00Z"),
      }
    );
  });
}

// ============================================================
// TEST 1 — PEMBUATAN TAHUN PERTAMA
// ============================================================

test("Admin dapat membuat tahun pertama dan konfigurasi secara atomik", async () => {
  const db = adminDb();
  const batch = writeBatch(db);

  batch.set(
    doc(db, "kurikulum_tahun_pelajaran", "YEAR_2026"),
    yearFixture("YEAR_2026")
  );

  batch.set(
    doc(db, "kurikulum_konfigurasi", SCHOOL_ID),
    configFixture("YEAR_2026")
  );

  await assertSucceeds(batch.commit());

  const snapshot = await getDoc(
    doc(db, "kurikulum_konfigurasi", SCHOOL_ID)
  );

  if (snapshot.data().tahunPelajaranAktifId !== "YEAR_2026") {
    throw new Error("Konfigurasi tahun aktif tidak sesuai.");
  }
});

// ============================================================
// TEST 2 — AKSES WAKA KURIKULUM
// ============================================================

test("Waka Kurikulum dapat membaca tahun pelajaran sekolahnya", async () => {
  await seedActiveYear();

  const db = wakaDb();

  await assertSucceeds(
    getDoc(doc(db, "kurikulum_tahun_pelajaran", "YEAR_2026"))
  );

  await assertSucceeds(
    getDoc(doc(db, "kurikulum_konfigurasi", SCHOOL_ID))
  );
});

// ============================================================
// TEST 3 — PENGGUNA TANPA AKSES KURIKULUM
// ============================================================

test("Pengguna tanpa klaim Kurikulum tidak dapat membaca data", async () => {
  await seedActiveYear();

  const db = testEnv
    .authenticatedContext("user-no-kurikulum", {
      role: "admin_induk",
      schoolId: SCHOOL_ID,
      modules: { kurikulum: false },
    })
    .firestore();

  await assertFails(
    getDoc(doc(db, "kurikulum_tahun_pelajaran", "YEAR_2026"))
  );
});

// ============================================================
// TEST 4 — PERGANTIAN SEMESTER
// ============================================================

test("Admin dapat mengubah semester aktif", async () => {
  await seedActiveYear();

  const db = adminDb();

  await assertSucceeds(
    updateDoc(
      doc(db, "kurikulum_tahun_pelajaran", "YEAR_2026"),
      {
        semesterAktif: "genap",
        updatedBy: ADMIN_UID,
        updatedAt: serverTimestamp(),
      }
    )
  );

  const snapshot = await getDoc(
    doc(db, "kurikulum_tahun_pelajaran", "YEAR_2026")
  );

  if (snapshot.data().semesterAktif !== "genap") {
    throw new Error("Semester aktif tidak berubah.");
  }
});

// ============================================================
// TEST 5 — PENGARSIPAN TANPA PINDAH KONFIGURASI
// ============================================================

test("Tahun aktif tidak dapat diarsipkan tanpa memindahkan konfigurasi", async () => {
  await seedActiveYear();

  const db = adminDb();

  await assertFails(
    updateDoc(
      doc(db, "kurikulum_tahun_pelajaran", "YEAR_2026"),
      {
        status: "arsip",
        updatedBy: ADMIN_UID,
        updatedAt: serverTimestamp(),
      }
    )
  );
});

// ============================================================
// TEST 6 — MENCEGAH DUA TAHUN AKTIF
// ============================================================

test("Tahun aktif kedua tanpa perubahan konfigurasi ditolak", async () => {
  await seedActiveYear();

  const db = adminDb();

  await assertFails(
    setDoc(
      doc(db, "kurikulum_tahun_pelajaran", "YEAR_2027"),
      {
        ...yearFixture("YEAR_2027", "2027/2028"),
        tanggalMulai: "2027-07-01",
        tanggalSelesai: "2028-06-30",
      }
    )
  );
});

// ============================================================
// TEST 7 — PERGANTIAN TAHUN SECARA ATOMIK
// ============================================================

test("Tahun lama dapat diarsipkan dan tahun baru diaktifkan secara atomik", async () => {
  await seedActiveYear();

  const db = adminDb();
  const batch = writeBatch(db);

  // Arsipkan tahun sebelumnya.
  batch.update(
    doc(db, "kurikulum_tahun_pelajaran", "YEAR_2026"),
    {
      status: "arsip",
      updatedBy: ADMIN_UID,
      updatedAt: serverTimestamp(),
    }
  );

  // Buat tahun pelajaran baru.
  batch.set(
    doc(db, "kurikulum_tahun_pelajaran", "YEAR_2027"),
    {
      ...yearFixture("YEAR_2027", "2027/2028"),
      tanggalMulai: "2027-07-01",
      tanggalSelesai: "2028-06-30",
      semester: [
        {
          kode: "ganjil",
          nama: "Semester Ganjil",
          tanggalMulai: "2027-07-01",
          tanggalSelesai: "2027-12-31",
        },
        {
          kode: "genap",
          nama: "Semester Genap",
          tanggalMulai: "2028-01-01",
          tanggalSelesai: "2028-06-30",
        },
      ],
    }
  );

  // Pindahkan konfigurasi ke tahun baru.
  batch.update(
    doc(db, "kurikulum_konfigurasi", SCHOOL_ID),
    {
      tahunPelajaranAktifId: "YEAR_2027",
      updatedBy: ADMIN_UID,
      updatedAt: serverTimestamp(),
    }
  );

  await assertSucceeds(batch.commit());

  const oldYear = await getDoc(
    doc(db, "kurikulum_tahun_pelajaran", "YEAR_2026")
  );

  const newYear = await getDoc(
    doc(db, "kurikulum_tahun_pelajaran", "YEAR_2027")
  );

  const config = await getDoc(
    doc(db, "kurikulum_konfigurasi", SCHOOL_ID)
  );

  if (oldYear.data().status !== "arsip") {
    throw new Error("Tahun lama belum diarsipkan.");
  }

  if (newYear.data().status !== "aktif") {
    throw new Error("Tahun baru belum aktif.");
  }

  if (config.data().tahunPelajaranAktifId !== "YEAR_2027") {
    throw new Error("Konfigurasi tidak menunjuk ke tahun baru.");
  }
});

// ============================================================
// TEST 8 — PERLINDUNGAN DOKUMEN ARSIP
// ============================================================

test("Tahun arsip tidak dapat diperbarui atau dihapus permanen", async () => {
  await seedActiveYear();

  const db = adminDb();

  // Arsipkan melalui mekanisme transaksi yang sah.
  const batch = writeBatch(db);

  batch.update(
    doc(db, "kurikulum_tahun_pelajaran", "YEAR_2026"),
    {
      status: "arsip",
      updatedBy: ADMIN_UID,
      updatedAt: serverTimestamp(),
    }
  );

  batch.set(
    doc(db, "kurikulum_tahun_pelajaran", "YEAR_2027"),
    {
      ...yearFixture("YEAR_2027", "2027/2028"),
      tanggalMulai: "2027-07-01",
      tanggalSelesai: "2028-06-30",
      semester: [
        {
          kode: "ganjil",
          nama: "Semester Ganjil",
          tanggalMulai: "2027-07-01",
          tanggalSelesai: "2027-12-31",
        },
        {
          kode: "genap",
          nama: "Semester Genap",
          tanggalMulai: "2028-01-01",
          tanggalSelesai: "2028-06-30",
        },
      ],
    }
  );

  batch.update(
    doc(db, "kurikulum_konfigurasi", SCHOOL_ID),
    {
      tahunPelajaranAktifId: "YEAR_2027",
      updatedBy: ADMIN_UID,
      updatedAt: serverTimestamp(),
    }
  );

  await assertSucceeds(batch.commit());

  await assertFails(
    updateDoc(
      doc(db, "kurikulum_tahun_pelajaran", "YEAR_2026"),
      {
        tahunPelajaran: "2028/2029",
        updatedBy: ADMIN_UID,
        updatedAt: serverTimestamp(),
      }
    )
  );

  await assertFails(
    deleteDoc(
      doc(db, "kurikulum_tahun_pelajaran", "YEAR_2026")
    )
  );
});
