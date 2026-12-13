
import { readFileSync } from "node:fs";
import { before, after, test } from "node:test";
import assert from "node:assert/strict";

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
  collection,
  getDocs,
  query,
  where,
  deleteDoc,
  serverTimestamp,
  Timestamp,
} from "firebase/firestore";

// ============================================================
// KONFIGURASI PENGUJIAN
// ============================================================

let testEnv;

const SCHOOL_ID = "SCH001";
const ADMIN_UID = "admin-induk-test";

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

// Fixture GTK valid untuk pengujian update dan soft delete.
const validGtkFixture = {
  nama: "GTK Pengujian Valid",
  nip: "198801012010011001",
  jabatan: "Guru",
  statusKepegawaian: "PNS",
  pendidikanTerakhir: "S1",
  sumberData: "Manual",
  syncStatus: "Belum disinkronkan",
  schoolId: SCHOOL_ID,
  isDeleted: false,
  createdBy: ADMIN_UID,
  updatedBy: ADMIN_UID,
  createdAt: Timestamp.fromDate(
    new Date("2026-01-01T00:00:00Z")
  ),
  updatedAt: Timestamp.fromDate(
    new Date("2026-01-01T00:00:00Z")
  ),
};

// ============================================================
// SETUP DAN SEED DATA
// ============================================================

before(async () => {
  const rules = readFileSync("firestore.rules", "utf8");

  testEnv = await initializeTestEnvironment({
    projectId: "demo-onesay-security",
    firestore: { rules },
  });

  await testEnv.clearFirestore();

  await testEnv.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();

    // Profil pengguna Admin Induk
    await setDoc(doc(db, "pengguna", ADMIN_UID), {
      uid: ADMIN_UID,
      email: "admin-test@onesay.local",
      nama: "Admin Induk Test",
      role: "admin_induk",
      schoolId: SCHOOL_ID,
      status: "aktif",
      modules: ADMIN_CLAIMS.modules,
    });

    // Data sekolah sendiri
    await setDoc(doc(db, "sekolah", SCHOOL_ID), {
      schoolId: SCHOOL_ID,
      status: "aktif",
      namaSekolah: "Sekolah Pengujian ONESAY",
    });

    // Data sekolah lain
    await setDoc(doc(db, "sekolah", "SCH999"), {
      schoolId: "SCH999",
      status: "aktif",
      namaSekolah: "Sekolah Lain",
    });

    // Data GTK lama untuk pengujian akses baca
    await setDoc(doc(db, "gtk", "GTK001"), {
      schoolId: SCHOOL_ID,
      nama: "GTK Pengujian",
      isDeleted: false,
      createdBy: ADMIN_UID,
      updatedBy: ADMIN_UID,
    });

    // Data GTK valid untuk pengujian update
    await setDoc(doc(db, "gtk", "GTK_VALID_UPDATE"), {
      ...validGtkFixture,
    });

    // Data GTK valid untuk pengujian soft delete
    await setDoc(doc(db, "gtk", "GTK_VALID_DELETE"), {
      ...validGtkFixture,
    });

    // Data GTK yang sudah diarsipkan
    await setDoc(doc(db, "gtk", "GTK_ARCHIVED"), {
      ...validGtkFixture,
      nama: "GTK Arsip Pengujian",
      isDeleted: true,
      deletedAt: Timestamp.fromDate(
        new Date("2026-02-01T00:00:00Z")
      ),
      deletedBy: ADMIN_UID,
    });
  });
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

// ============================================================
// TEST 1–14: PENGUJIAN AKSES DASAR DAN PERLINDUNGAN DATA
// ============================================================

// TEST 1
test("Admin dapat membaca profil sendiri", async () => {
  const db = adminDb();

  await assertSucceeds(
    getDoc(doc(db, "pengguna", ADMIN_UID))
  );
});

// TEST 2
test("Admin dapat membaca sekolah sendiri", async () => {
  const db = adminDb();

  await assertSucceeds(
    getDoc(doc(db, "sekolah", SCHOOL_ID))
  );
});

// TEST 3
test("Admin tidak dapat membaca sekolah lain", async () => {
  const db = adminDb();

  await assertFails(
    getDoc(doc(db, "sekolah", "SCH999"))
  );
});

// TEST 4
test("Admin dapat membaca data GTK sekolah sendiri", async () => {
  const db = adminDb();

  const gtkQuery = query(
    collection(db, "gtk"),
    where("schoolId", "==", SCHOOL_ID)
  );

  await assertSucceeds(getDocs(gtkQuery));
});

// TEST 5
test("Pengguna tidak dapat mengubah role sendiri", async () => {
  const db = adminDb();

  await assertFails(
    updateDoc(doc(db, "pengguna", ADMIN_UID), {
      role: "admin_gtk",
    })
  );
});

// TEST 6
test("Pengguna tidak dapat mengubah schoolId sendiri", async () => {
  const db = adminDb();

  await assertFails(
    updateDoc(doc(db, "pengguna", ADMIN_UID), {
      schoolId: "SCH999",
    })
  );
});

// TEST 7
test("Pengguna tidak dapat mengubah modules sendiri", async () => {
  const db = adminDb();

  await assertFails(
    updateDoc(doc(db, "pengguna", ADMIN_UID), {
      "modules.gtk": false,
    })
  );
});

// TEST 8
test("Pengguna tidak dapat mengubah status sendiri", async () => {
  const db = adminDb();

  await assertFails(
    updateDoc(doc(db, "pengguna", ADMIN_UID), {
      status: "nonaktif",
    })
  );
});

// TEST 9
test("Pengguna tanpa login tidak dapat membaca data GTK", async () => {
  const db = testEnv.unauthenticatedContext().firestore();

  await assertFails(
    getDoc(doc(db, "gtk", "GTK001"))
  );
});

// TEST 10
test("Pengguna sekolah lain tidak dapat membaca data GTK sekolah ini", async () => {
  const db = testEnv
    .authenticatedContext("admin-sekolah-lain", {
      role: "admin_induk",
      schoolId: "SCH999",
      modules: {
        gtk: true,
      },
    })
    .firestore();

  await assertFails(
    getDoc(doc(db, "gtk", "GTK001"))
  );
});

// TEST 11
test("Pengguna tanpa akses modul GTK tidak dapat membaca data GTK", async () => {
  const db = testEnv
    .authenticatedContext("user-tanpa-gtk", {
      role: "admin_induk",
      schoolId: SCHOOL_ID,
      modules: {
        gtk: false,
      },
    })
    .firestore();

  await assertFails(
    getDoc(doc(db, "gtk", "GTK001"))
  );
});

// TEST 12
test("Pengguna dengan role tidak berwenang tidak dapat membaca data GTK", async () => {
  const db = testEnv
    .authenticatedContext("user-role-tidak-sah", {
      role: "guru",
      schoolId: SCHOOL_ID,
      modules: {
        gtk: true,
      },
    })
    .firestore();

  await assertFails(
    getDoc(doc(db, "gtk", "GTK001"))
  );
});

// TEST 13
test("Pengguna tidak dapat membuat data GTK untuk sekolah lain", async () => {
  const db = adminDb();

  await assertFails(
    setDoc(doc(db, "gtk", "GTK999"), {
      schoolId: "SCH999",
      nama: "Data GTK Sekolah Lain",
      isDeleted: false,
      createdBy: ADMIN_UID,
      updatedBy: ADMIN_UID,
    })
  );
});

// TEST 14
test("Pengguna tidak dapat menghapus data GTK secara permanen", async () => {
  const db = adminDb();

  await assertFails(
    deleteDoc(doc(db, "gtk", "GTK001"))
  );
});

// ============================================================
// TEST 15–19: PENGUJIAN OPERASI GTK DAN ARSIP
// ============================================================

// TEST 15
test("Admin dapat membuat data GTK valid", async () => {
  const db = adminDb();

  await assertSucceeds(
    setDoc(doc(db, "gtk", "GTK_VALID_CREATE"), {
      ...validGtkFixture,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    })
  );
});

// TEST 16
test("Admin dapat memperbarui data GTK yang valid", async () => {
  const db = adminDb();

  await assertSucceeds(
    updateDoc(doc(db, "gtk", "GTK_VALID_UPDATE"), {
      nama: "GTK Pengujian Diperbarui",
      updatedBy: ADMIN_UID,
      updatedAt: serverTimestamp(),
    })
  );
});

// TEST 17
test("Admin dapat melakukan soft delete data GTK", async () => {
  const db = adminDb();

  await assertSucceeds(
    updateDoc(doc(db, "gtk", "GTK_VALID_DELETE"), {
      isDeleted: true,
      deletedAt: serverTimestamp(),
      deletedBy: ADMIN_UID,
      updatedBy: ADMIN_UID,
      updatedAt: serverTimestamp(),
    })
  );
});

// TEST 18
test("Admin GTK tetap dapat membaca data GTK yang diarsipkan", async () => {
  const db = adminDb();

  const snapshot = await assertSucceeds(
    getDoc(doc(db, "gtk", "GTK_ARCHIVED"))
  );

  assert.equal(snapshot.exists(), true);
  assert.equal(snapshot.data().isDeleted, true);
});

// TEST 19
test("Data GTK yang sudah diarsipkan tidak dapat diperbarui", async () => {
  const db = adminDb();

  await assertFails(
    updateDoc(doc(db, "gtk", "GTK_ARCHIVED"), {
      nama: "Percobaan Mengubah Arsip",
      updatedBy: ADMIN_UID,
      updatedAt: serverTimestamp(),
    })
  );
});

// ============================================================
// TEST 20–27: PENGUJIAN INTEGRITAS DAN MANIPULASI METADATA
// ============================================================

// TEST 20
test("Pengguna tidak dapat mengubah createdBy", async () => {
  const db = adminDb();

  await assertFails(
    updateDoc(doc(db, "gtk", "GTK_VALID_UPDATE"), {
      createdBy: "user-palsu",
      updatedBy: ADMIN_UID,
      updatedAt: serverTimestamp(),
    })
  );
});

// TEST 21
test("Pengguna tidak dapat mengubah createdAt", async () => {
  const db = adminDb();

  await assertFails(
    updateDoc(doc(db, "gtk", "GTK_VALID_UPDATE"), {
      createdAt: Timestamp.fromDate(
        new Date("2027-01-01T00:00:00Z")
      ),
      updatedBy: ADMIN_UID,
      updatedAt: serverTimestamp(),
    })
  );
});

// TEST 22
test("Pengguna tidak dapat memalsukan updatedBy", async () => {
  const db = adminDb();

  await assertFails(
    updateDoc(doc(db, "gtk", "GTK_VALID_UPDATE"), {
      nama: "Percobaan Pemalsuan",
      updatedBy: "user-palsu",
      updatedAt: serverTimestamp(),
    })
  );
});

// TEST 23
test("Pengguna tidak dapat memalsukan updatedAt", async () => {
  const db = adminDb();

  await assertFails(
    updateDoc(doc(db, "gtk", "GTK_VALID_UPDATE"), {
      nama: "Percobaan Manipulasi Waktu",
      updatedBy: ADMIN_UID,
      updatedAt: Timestamp.fromDate(
        new Date("2027-01-01T00:00:00Z")
      ),
    })
  );
});

// TEST 24
test("Pengguna tidak dapat menambahkan field yang tidak diizinkan", async () => {
  const db = adminDb();

  await assertFails(
    updateDoc(doc(db, "gtk", "GTK_VALID_UPDATE"), {
      nik: "1234567890123456",
      updatedBy: ADMIN_UID,
      updatedAt: serverTimestamp(),
    })
  );
});

// TEST 25
test("Data GTK dengan tipe nama yang tidak valid ditolak", async () => {
  const db = adminDb();

  await assertFails(
    updateDoc(doc(db, "gtk", "GTK_VALID_UPDATE"), {
      nama: 12345,
      updatedBy: ADMIN_UID,
      updatedAt: serverTimestamp(),
    })
  );
});

// TEST 26
test("Data GTK dengan status kepegawaian tidak valid ditolak", async () => {
  const db = adminDb();

  await assertFails(
    updateDoc(doc(db, "gtk", "GTK_VALID_UPDATE"), {
      statusKepegawaian: "HONORER-TIDAK-VALID",
      updatedBy: ADMIN_UID,
      updatedAt: serverTimestamp(),
    })
  );
});

// TEST 27
test("Pengguna tidak dapat memanipulasi metadata penghapusan data aktif", async () => {
  const db = adminDb();

  await assertFails(
    updateDoc(doc(db, "gtk", "GTK_VALID_UPDATE"), {
      deletedAt: serverTimestamp(),
      deletedBy: ADMIN_UID,
      updatedBy: ADMIN_UID,
      updatedAt: serverTimestamp(),
    })
  );
});
