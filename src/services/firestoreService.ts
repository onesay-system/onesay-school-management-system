
import {
  collection,
  doc,
  addDoc,
  getDoc,
  getDocs,
  updateDoc,
  query,
  where,
  serverTimestamp,
  runTransaction,
  type DocumentData,
  type QueryConstraint,
} from "firebase/firestore";

import { getIdTokenResult } from "firebase/auth";
import { auth, db } from "../config/firebase";

/**
 * ONESAY FIRESTORE SERVICE V1.2
 * Multi-School Architecture
 *
 * Fitur:
 * - Multi-school data isolation
 * - Firebase Custom Claims integration
 * - Protected system collections
 * - System-managed metadata
 * - Soft Delete
 * - Active and archived data separation
 * - Archived record protection
 * - Transaction-based write operations
 *
 * Firestore Security Rules tetap menjadi
 * lapisan keamanan utama.
 */

// ============================================================
// 1. KONFIGURASI
// ============================================================

const SYSTEM_COLLECTIONS = [
  "pengguna",
  "sekolah",
] as const;

const PROTECTED_FIELDS = [
  "schoolId",
  "createdAt",
  "createdBy",
  "updatedAt",
  "updatedBy",
  "deletedAt",
  "deletedBy",
  "isDeleted",
] as const;

// ============================================================
// 2. AUTENTIKASI
// ============================================================

/**
 * Memastikan pengguna sudah login.
 */
function getAuthenticatedUser() {
  const user = auth.currentUser;

  if (!user) {
    throw new Error(
      "Sesi pengguna tidak ditemukan. Silakan login kembali."
    );
  }

  return user;
}

/**
 * Mengambil schoolId dari Firebase Custom Claims.
 */
export async function getCurrentSchoolId(): Promise<string> {
  const user = getAuthenticatedUser();

  // Paksa mengambil token terbaru untuk pemeriksaan.
  const tokenResult = await getIdTokenResult(user, true);

  console.log("[ONESAY AUTH DIAGNOSTIC]", {
    uid: user.uid,
    role: tokenResult.claims.role,
    schoolId: tokenResult.claims.schoolId,
    modules: tokenResult.claims.modules,
  });

  const schoolId = tokenResult.claims.schoolId;

  if (
    typeof schoolId !== "string" ||
    !schoolId.trim()
  ) {
    throw new Error(
      "Identitas sekolah belum tersedia pada akun pengguna."
    );
  }

  return schoolId;
}

// ============================================================
// 3. VALIDASI
// ============================================================

/**
 * Memastikan operasi hanya menggunakan koleksi operasional.
 * Koleksi pengguna dan sekolah memiliki aturan khusus.
 */
function validateOperationalCollection(
  collectionName: string
): void {
  if (
    !collectionName ||
    SYSTEM_COLLECTIONS.includes(
      collectionName as typeof SYSTEM_COLLECTIONS[number]
    )
  ) {
    throw new Error(
      `Operasi ini tidak diizinkan untuk koleksi ${collectionName}.`
    );
  }
}

/**
 * Memvalidasi ID dokumen.
 */
function validateDocumentId(documentId: string): void {
  if (
    typeof documentId !== "string" ||
    !documentId.trim()
  ) {
    throw new Error("ID dokumen tidak valid.");
  }
}

/**
 * Membersihkan field yang tidak boleh diubah pengguna.
 */
function cleanUserData(data: DocumentData): DocumentData {
  if (
    !data ||
    typeof data !== "object" ||
    Array.isArray(data)
  ) {
    throw new Error("Format data tidak valid.");
  }

  const cleanData = { ...data };

  for (const field of PROTECTED_FIELDS) {
    delete cleanData[field];
  }

  return cleanData;
}

/**
 * Memastikan dokumen berasal dari sekolah pengguna.
 */
function ensureSameSchool(
  data: DocumentData,
  schoolId: string
): void {
  if (data.schoolId !== schoolId) {
    throw new Error(
      "Akses ditolak: data bukan milik sekolah Anda."
    );
  }
}

/**
 * Memastikan dokumen belum diarsipkan.
 */
function ensureActiveRecord(data: DocumentData): void {
  if (data.isDeleted === true) {
    throw new Error(
      "Data sudah diarsipkan dan tidak dapat diubah."
    );
  }
}

// ============================================================
// 4. CREATE RECORD
// ============================================================

/**
 * Membuat dokumen baru dengan ID otomatis.
 *
 * schoolId dan metadata ditentukan oleh sistem.
 * Status awal selalu isDeleted: false.
 */
export async function createRecord(
  collectionName: string,
  data: DocumentData
): Promise<string> {
  validateOperationalCollection(collectionName);

  const user = getAuthenticatedUser();
  const schoolId = await getCurrentSchoolId();

  const collectionRef = collection(
    db,
    collectionName
  );

  const payload = {
    ...cleanUserData(data),

    schoolId,
    isDeleted: false,

    createdBy: user.uid,
    updatedBy: user.uid,

    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  const docRef = await addDoc(
    collectionRef,
    payload
  );

  return docRef.id;
}

// ============================================================
// 5. GET RECORD
// ============================================================

/**
 * Mengambil satu dokumen.
 *
 * Koleksi sistem:
 * - pengguna
 * - sekolah
 *
 * Pembacaannya mengikuti Firestore Security Rules.
 *
 * Koleksi operasional:
 * - Wajib cocok schoolId.
 * - Dokumen arsip tidak dikembalikan.
 */
export async function getRecord<
  T extends DocumentData = DocumentData
>(
  collectionName: string,
  documentId: string
): Promise<(T & { id: string }) | null> {
  if (
    !collectionName ||
    typeof collectionName !== "string"
  ) {
    throw new Error("Nama koleksi tidak valid.");
  }

  validateDocumentId(documentId);

  const docRef = doc(
    db,
    collectionName,
    documentId
  );

  const snapshot = await getDoc(docRef);

  if (!snapshot.exists()) {
    return null;
  }

  const data = snapshot.data();

  // Koleksi sistem mengikuti Firestore Security Rules.
  // Tidak menerapkan pembatasan schoolId di service ini.
  if (
    !SYSTEM_COLLECTIONS.includes(
      collectionName as typeof SYSTEM_COLLECTIONS[number]
    )
  ) {
    const schoolId = await getCurrentSchoolId();

    ensureSameSchool(data, schoolId);

    if (data.isDeleted === true) {
      return null;
    }
  }

  return {
    id: snapshot.id,
    ...data,
  } as T & { id: string };
}

// ============================================================
// 6. GET ARCHIVED RECORD
// ============================================================

/**
 * Mengambil satu dokumen arsip.
 *
 * Hanya untuk koleksi operasional.
 * Tidak menyediakan fungsi pemulihan arsip.
 */
export async function getArchivedRecord<
  T extends DocumentData = DocumentData
>(
  collectionName: string,
  documentId: string
): Promise<(T & { id: string }) | null> {
  validateOperationalCollection(collectionName);
  validateDocumentId(documentId);

  const schoolId = await getCurrentSchoolId();

  const docRef = doc(
    db,
    collectionName,
    documentId
  );

  const snapshot = await getDoc(docRef);

  if (!snapshot.exists()) {
    return null;
  }

  const data = snapshot.data();

  ensureSameSchool(data, schoolId);

  if (data.isDeleted !== true) {
    return null;
  }

  return {
    id: snapshot.id,
    ...data,
  } as T & { id: string };
}

// ============================================================
// 7. GET RECORDS - DATA AKTIF
// ============================================================

/**
 * Mengambil daftar dokumen aktif.
 *
 * Filter otomatis:
 * - schoolId == schoolId pengguna
 * - isDeleted == false
 */
export async function getRecords<
  T extends DocumentData = DocumentData
>(
  collectionName: string,
  constraints: QueryConstraint[] = []
): Promise<(T & { id: string })[]> {
  validateOperationalCollection(collectionName);

  const schoolId = await getCurrentSchoolId();

  const collectionRef = collection(
    db,
    collectionName
  );

  const firestoreQuery = query(
    collectionRef,
    where("schoolId", "==", schoolId),
    where("isDeleted", "==", false),
    ...constraints
  );

  const snapshot = await getDocs(firestoreQuery);

  return snapshot.docs.map((document) => ({
    id: document.id,
    ...document.data(),
  })) as (T & { id: string })[];
}

// ============================================================
// 8. GET ARCHIVED RECORDS
// ============================================================

/**
 * Mengambil daftar dokumen arsip.
 *
 * Filter otomatis:
 * - schoolId == schoolId pengguna
 * - isDeleted == true
 */
export async function getArchivedRecords<
  T extends DocumentData = DocumentData
>(
  collectionName: string,
  constraints: QueryConstraint[] = []
): Promise<(T & { id: string })[]> {
  validateOperationalCollection(collectionName);

  const schoolId = await getCurrentSchoolId();

  const collectionRef = collection(
    db,
    collectionName
  );

  const firestoreQuery = query(
    collectionRef,
    where("schoolId", "==", schoolId),
    where("isDeleted", "==", true),
    ...constraints
  );

  const snapshot = await getDocs(firestoreQuery);

  return snapshot.docs.map((document) => ({
    id: document.id,
    ...document.data(),
  })) as (T & { id: string })[];
}

// ============================================================
// 9. SET RECORD
// ============================================================

/**
 * Menyimpan dokumen menggunakan ID tertentu.
 *
 * Dokumen baru:
 * - Membuat dokumen baru.
 * - Menetapkan schoolId.
 * - Membuat metadata awal.
 * - isDeleted: false.
 *
 * Dokumen yang sudah ada:
 * - Memastikan schoolId sesuai.
 * - Menolak dokumen arsip.
 * - Mempertahankan metadata awal.
 * - Hanya memperbarui field yang diizinkan.
 *
 * Parameter merge dipertahankan untuk kompatibilitas
 * dengan pemanggilan service lama.
 *
 * Untuk dokumen yang sudah ada, operasi selalu update
 * agar metadata awal tidak hilang.
 */
export async function setRecord(
  collectionName: string,
  documentId: string,
  data: DocumentData,
  merge = true
): Promise<void> {
  validateOperationalCollection(collectionName);
  validateDocumentId(documentId);

  // Tidak menggunakan merge=false untuk menimpa
  // keseluruhan dokumen yang sudah ada.
  void merge;

  const user = getAuthenticatedUser();
  const schoolId = await getCurrentSchoolId();

  const cleanData = cleanUserData(data);

  const docRef = doc(
    db,
    collectionName,
    documentId
  );

  await runTransaction(db, async (transaction) => {
    const snapshot = await transaction.get(docRef);

    // Dokumen belum tersedia: buat baru.
    if (!snapshot.exists()) {
      transaction.set(docRef, {
        ...cleanData,

        schoolId,
        isDeleted: false,

        createdBy: user.uid,
        updatedBy: user.uid,

        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      return;
    }

    const existingData = snapshot.data();

    ensureSameSchool(existingData, schoolId);
    ensureActiveRecord(existingData);

    transaction.update(docRef, {
      ...cleanData,
      updatedBy: user.uid,
      updatedAt: serverTimestamp(),
    });
  });
}

// ============================================================
// 10. UPDATE RECORD
// ============================================================

/**
 * Memperbarui dokumen yang sudah tersedia.
 *
 * Tidak dapat:
 * - Mengubah schoolId.
 * - Mengubah metadata awal.
 * - Mengubah status arsip.
 * - Mengubah dokumen milik sekolah lain.
 */
export async function updateRecord(
  collectionName: string,
  documentId: string,
  data: DocumentData
): Promise<void> {
  validateOperationalCollection(collectionName);
  validateDocumentId(documentId);

  const user = getAuthenticatedUser();
  const schoolId = await getCurrentSchoolId();

  const cleanData = cleanUserData(data);

  const docRef = doc(
    db,
    collectionName,
    documentId
  );

  await runTransaction(db, async (transaction) => {
    const snapshot = await transaction.get(docRef);

    if (!snapshot.exists()) {
      throw new Error(
        "Data yang akan diperbarui tidak ditemukan."
      );
    }

    const existingData = snapshot.data();

    ensureSameSchool(existingData, schoolId);
    ensureActiveRecord(existingData);

    transaction.update(docRef, {
      ...cleanData,
      updatedBy: user.uid,
      updatedAt: serverTimestamp(),
    });
  });
}

// ============================================================
// 11. DELETE RECORD - SOFT DELETE
// ============================================================

/**
 * Soft Delete.
 *
 * Dokumen tidak dihapus permanen.
 *
 * Perubahan:
 * - isDeleted = true
 * - deletedAt
 * - deletedBy
 * - updatedAt
 * - updatedBy
 *
 * Dokumen arsip tidak dapat dihapus kembali.
 */
export async function deleteRecord(
  collectionName: string,
  documentId: string
): Promise<void> {
  validateOperationalCollection(collectionName);
  validateDocumentId(documentId);

  const user = getAuthenticatedUser();
  const schoolId = await getCurrentSchoolId();

  const docRef = doc(
    db,
    collectionName,
    documentId
  );

  await runTransaction(db, async (transaction) => {
    const snapshot = await transaction.get(docRef);

    if (!snapshot.exists()) {
      throw new Error(
        "Data yang akan dihapus tidak ditemukan."
      );
    }

    const existingData = snapshot.data();

    ensureSameSchool(existingData, schoolId);
    ensureActiveRecord(existingData);

    transaction.update(docRef, {
      isDeleted: true,

      deletedAt: serverTimestamp(),
      deletedBy: user.uid,

      updatedAt: serverTimestamp(),
      updatedBy: user.uid,
    });
  });
}

// ============================================================
// 12. KURIKULUM - TAHUN PELAJARAN DAN SEMESTER
// ============================================================

const KURIKULUM_YEAR_COLLECTION = "kurikulum_tahun_pelajaran";
const KURIKULUM_CONFIG_COLLECTION = "kurikulum_konfigurasi";

type SemesterCode = "ganjil" | "genap";

interface AcademicYearInput {
  tahunPelajaran: string;
  tanggalMulai: string;
  tanggalSelesai: string;
  semesterGanjilMulai: string;
  semesterGanjilSelesai: string;
  semesterGenapMulai: string;
  semesterGenapSelesai: string;
  semesterAktif?: SemesterCode;
}

function validateAcademicYear(data: AcademicYearInput): void {
  if (!/^\d{4}\/\d{4}$/.test(data.tahunPelajaran)) {
    throw new Error("Format tahun pelajaran harus YYYY/YYYY.");
  }

  const dates = [
    data.tanggalMulai,
    data.tanggalSelesai,
    data.semesterGanjilMulai,
    data.semesterGanjilSelesai,
    data.semesterGenapMulai,
    data.semesterGenapSelesai,
  ];

  for (const date of dates) {
    if (
      typeof date !== "string" ||
      !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
      Number.isNaN(Date.parse(`${date}T00:00:00`))
    ) {
      throw new Error("Tanggal tahun pelajaran atau semester tidak valid.");
    }
  }

  if (
    data.tanggalMulai > data.tanggalSelesai ||
    data.semesterGanjilMulai > data.semesterGanjilSelesai ||
    data.semesterGenapMulai > data.semesterGenapSelesai
  ) {
    throw new Error("Rentang tanggal tidak valid.");
  }

  if (
    data.semesterGanjilMulai < data.tanggalMulai ||
    data.semesterGenapSelesai > data.tanggalSelesai ||
    data.semesterGanjilSelesai >= data.semesterGenapMulai
  ) {
    throw new Error(
      "Rentang semester harus berada dalam tahun pelajaran dan tidak boleh bertumpang tindih."
    );
  }

  if (
    data.semesterAktif &&
    !["ganjil", "genap"].includes(data.semesterAktif)
  ) {
    throw new Error("Semester aktif tidak valid.");
  }
}

function buildAcademicYearPayload(
  data: AcademicYearInput,
  schoolId: string,
  uid: string
) {
  return {
    schoolId,
    tahunPelajaran: data.tahunPelajaran,
    tanggalMulai: data.tanggalMulai,
    tanggalSelesai: data.tanggalSelesai,
    status: "aktif",
    semesterAktif: data.semesterAktif || "ganjil",
    semester: [
      {
        kode: "ganjil",
        nama: "Semester Ganjil",
        tanggalMulai: data.semesterGanjilMulai,
        tanggalSelesai: data.semesterGanjilSelesai,
      },
      {
        kode: "genap",
        nama: "Semester Genap",
        tanggalMulai: data.semesterGenapMulai,
        tanggalSelesai: data.semesterGenapSelesai,
      },
    ],
    isDeleted: false,
    createdBy: uid,
    updatedBy: uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
}

/**
 * Mengambil tahun pelajaran aktif berdasarkan konfigurasi sekolah.
 */
export async function getActiveAcademicYear() {
  const schoolId = await getCurrentSchoolId();

  const configRef = doc(
    db,
    KURIKULUM_CONFIG_COLLECTION,
    schoolId
  );

  const configSnapshot = await getDoc(configRef);

  if (!configSnapshot.exists()) {
    return null;
  }

  const config = configSnapshot.data();

  if (config.schoolId !== schoolId || !config.tahunPelajaranAktifId) {
    throw new Error("Konfigurasi tahun pelajaran tidak valid.");
  }

  const yearRef = doc(
    db,
    KURIKULUM_YEAR_COLLECTION,
    config.tahunPelajaranAktifId
  );

  const yearSnapshot = await getDoc(yearRef);

  if (!yearSnapshot.exists()) {
    throw new Error("Dokumen tahun pelajaran aktif tidak ditemukan.");
  }

  const year = yearSnapshot.data();

  if (
    year.schoolId !== schoolId ||
    year.status !== "aktif" ||
    year.isDeleted !== false
  ) {
    throw new Error("Data tahun pelajaran aktif tidak konsisten.");
  }

  return {
    id: yearSnapshot.id,
    ...year,
  };
}

/**
 * Mengambil seluruh tahun pelajaran milik sekolah,
 * termasuk tahun yang berstatus arsip.
 */
export async function getAcademicYears() {
  const schoolId = await getCurrentSchoolId();

  const yearsQuery = query(
    collection(db, KURIKULUM_YEAR_COLLECTION),
    where("schoolId", "==", schoolId)
  );

  const snapshot = await getDocs(yearsQuery);

  return snapshot.docs
    .map((item) => ({
      id: item.id,
      ...item.data(),
    }))
    .filter((item) => item.isDeleted === false)
    .sort((a, b) =>
      String(b.tahunPelajaran).localeCompare(
        String(a.tahunPelajaran)
      )
    );
}

/**
 * Membuat tahun pelajaran pertama.
 * Tahun dan konfigurasi dibuat secara atomik.
 */
export async function createInitialAcademicYear(
  data: AcademicYearInput
): Promise<string> {
  validateAcademicYear(data);

  const user = getAuthenticatedUser();
  const schoolId = await getCurrentSchoolId();

  const configRef = doc(
    db,
    KURIKULUM_CONFIG_COLLECTION,
    schoolId
  );

  const yearRef = doc(collection(db, KURIKULUM_YEAR_COLLECTION));

  await runTransaction(db, async (transaction) => {
    const configSnapshot = await transaction.get(configRef);

    if (configSnapshot.exists()) {
      throw new Error(
        "Konfigurasi tahun pelajaran sudah tersedia. Gunakan pergantian tahun pelajaran."
      );
    }

    transaction.set(
      yearRef,
      buildAcademicYearPayload(data, schoolId, user.uid)
    );

    transaction.set(configRef, {
      schoolId,
      tahunPelajaranAktifId: yearRef.id,
      updatedBy: user.uid,
      updatedAt: serverTimestamp(),
    });
  });

  return yearRef.id;
}

/**
 * Mengarsipkan tahun aktif dan mengaktifkan tahun baru
 * dalam satu transaksi Firestore.
 */
export async function switchAcademicYear(
  data: AcademicYearInput
): Promise<string> {
  validateAcademicYear(data);

  const user = getAuthenticatedUser();
  const schoolId = await getCurrentSchoolId();

  const configRef = doc(
    db,
    KURIKULUM_CONFIG_COLLECTION,
    schoolId
  );

  const newYearRef = doc(collection(db, KURIKULUM_YEAR_COLLECTION));

  await runTransaction(db, async (transaction) => {
    const configSnapshot = await transaction.get(configRef);

    if (!configSnapshot.exists()) {
      throw new Error(
        "Belum ada tahun pelajaran aktif. Buat tahun pelajaran pertama terlebih dahulu."
      );
    }

    const config = configSnapshot.data();

    if (config.schoolId !== schoolId) {
      throw new Error("Konfigurasi sekolah tidak sesuai.");
    }

    const oldYearRef = doc(
      db,
      KURIKULUM_YEAR_COLLECTION,
      config.tahunPelajaranAktifId
    );

    const oldYearSnapshot = await transaction.get(oldYearRef);

    if (!oldYearSnapshot.exists()) {
      throw new Error("Tahun pelajaran sebelumnya tidak ditemukan.");
    }

    const oldYear = oldYearSnapshot.data();

    if (
      oldYear.schoolId !== schoolId ||
      oldYear.status !== "aktif" ||
      oldYear.isDeleted !== false
    ) {
      throw new Error("Tahun pelajaran sebelumnya tidak valid.");
    }

    if (oldYear.tahunPelajaran === data.tahunPelajaran) {
      throw new Error("Tahun pelajaran baru harus berbeda.");
    }

    transaction.update(oldYearRef, {
      status: "arsip",
      updatedBy: user.uid,
      updatedAt: serverTimestamp(),
    });

    transaction.set(
      newYearRef,
      buildAcademicYearPayload(data, schoolId, user.uid)
    );

    transaction.update(configRef, {
      tahunPelajaranAktifId: newYearRef.id,
      updatedBy: user.uid,
      updatedAt: serverTimestamp(),
    });
  });

  return newYearRef.id;
}

/**
 * Mengubah semester aktif pada tahun pelajaran berjalan.
 */
export async function updateActiveSemester(
  semester: SemesterCode
): Promise<void> {
  if (!["ganjil", "genap"].includes(semester)) {
    throw new Error("Semester yang dipilih tidak valid.");
  }

  const user = getAuthenticatedUser();
  const schoolId = await getCurrentSchoolId();

  const configRef = doc(
    db,
    KURIKULUM_CONFIG_COLLECTION,
    schoolId
  );

  await runTransaction(db, async (transaction) => {
    const configSnapshot = await transaction.get(configRef);

    if (!configSnapshot.exists()) {
      throw new Error("Konfigurasi tahun pelajaran belum tersedia.");
    }

    const config = configSnapshot.data();

    if (config.schoolId !== schoolId) {
      throw new Error("Konfigurasi sekolah tidak sesuai.");
    }

    const yearRef = doc(
      db,
      KURIKULUM_YEAR_COLLECTION,
      config.tahunPelajaranAktifId
    );

    const yearSnapshot = await transaction.get(yearRef);

    if (!yearSnapshot.exists()) {
      throw new Error("Tahun pelajaran aktif tidak ditemukan.");
    }

    const year = yearSnapshot.data();

    if (
      year.schoolId !== schoolId ||
      year.status !== "aktif" ||
      year.isDeleted !== false
    ) {
      throw new Error("Tahun pelajaran tidak dapat diperbarui.");
    }

    transaction.update(yearRef, {
      semesterAktif: semester,
      updatedBy: user.uid,
      updatedAt: serverTimestamp(),
    });
  });
}
