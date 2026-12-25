
import {
  collection,
  doc,
  addDoc,
  getDoc,
  getDocs,
  updateDoc,
  query,
  where,
  limit,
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
  const yearMatch = /^(\d{4})\/(\d{4})$/.exec(data.tahunPelajaran || "");
  if (!yearMatch || Number(yearMatch[2]) !== Number(yearMatch[1]) + 1) {
    throw new Error("Format tahun pelajaran harus berurutan, misalnya 2027/2028.");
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
    data.tanggalMulai.slice(0, 4) !== yearMatch[1] ||
    data.tanggalSelesai.slice(0, 4) !== yearMatch[2] ||
    data.semesterGanjilMulai < data.tanggalMulai ||
    data.semesterGanjilSelesai > data.tanggalSelesai ||
    data.semesterGenapMulai < data.tanggalMulai ||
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

    const oldYearMatch = /^(\d{4})\/(\d{4})$/.exec(oldYear.tahunPelajaran || "");
    const newYearMatch = /^(\d{4})\/(\d{4})$/.exec(data.tahunPelajaran || "");

    if (!oldYearMatch || !newYearMatch) {
      throw new Error("Format tahun pelajaran sebelumnya atau tahun baru tidak valid.");
    }

    if (
      Number(newYearMatch[1]) !== Number(oldYearMatch[1]) + 1 ||
      Number(newYearMatch[2]) !== Number(oldYearMatch[2]) + 1
    ) {
      throw new Error("Tahun pelajaran baru harus berurutan satu tahun setelah tahun aktif.");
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


// ============================================================
// 13. PROFIL SEKOLAH PUBLIK
// ============================================================

const PUBLIC_SCHOOL_PROFILE_COLLECTION = "public_profil";

/** Membaca profil publik sekolah tertentu untuk area Admin Induk. */
export async function getPublicSchoolProfile(schoolId: string) {
  if (!schoolId || typeof schoolId !== "string") {
    throw new Error("Identitas sekolah tidak valid.");
  }

  const user = getAuthenticatedUser();
  const token = await getIdTokenResult(user, true);
  if (token.claims.role !== "admin_induk" || token.claims.schoolId !== schoolId) {
    throw new Error("Hanya Admin Induk sekolah terkait yang dapat mengelola profil publik.");
  }

  const snapshot = await getDoc(doc(db, PUBLIC_SCHOOL_PROFILE_COLLECTION, schoolId));
  if (!snapshot.exists()) return null;
  const data = snapshot.data();
  if (data.schoolId !== schoolId) {
    throw new Error("Data profil publik tidak cocok dengan identitas sekolah.");
  }
  return { id: snapshot.id, ...data };
}

/** Menyimpan draf atau menerbitkan proyeksi profil sekolah yang aman untuk publik. */
export async function savePublicSchoolProfile(
  schoolId: string,
  input: Record<string, unknown>,
  isPublished: boolean
): Promise<void> {
  if (!schoolId || typeof schoolId !== "string") {
    throw new Error("Identitas sekolah tidak valid.");
  }
  if (!input || typeof input !== "object" || typeof isPublished !== "boolean") {
    throw new Error("Data profil publik tidak valid.");
  }

  const user = getAuthenticatedUser();
  const token = await getIdTokenResult(user, true);
  if (token.claims.role !== "admin_induk" || token.claims.schoolId !== schoolId) {
    throw new Error("Hanya Admin Induk sekolah terkait yang dapat mengelola profil publik.");
  }

  const allowedFields = [
    "namaSekolah", "npsn", "alamat", "kecamatan", "kabupaten", "provinsi",
    "kodePos", "email", "telepon", "website", "logoUrl", "coverUrl",
    "visi", "misi", "sejarah", "sambutan", "kepalaSekolah",
  ] as const;
  const profile: Record<string, unknown> = {};
  for (const key of allowedFields) {
    const value = input[key];
    profile[key] = typeof value === "string" ? value.trim() : "";
  }
  if (!String(profile.namaSekolah || "").trim()) {
    throw new Error("Nama sekolah wajib diisi.");
  }

  const ref = doc(db, PUBLIC_SCHOOL_PROFILE_COLLECTION, schoolId);
  await runTransaction(db, async (transaction) => {
    const snapshot = await transaction.get(ref);
    if (!snapshot.exists()) {
      transaction.set(ref, {
        ...profile, schoolId, isPublished,
        createdBy: user.uid, updatedBy: user.uid,
        createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
      });
      return;
    }

    const existing = snapshot.data();
    if (existing.schoolId !== schoolId) {
      throw new Error("Profil publik tidak termasuk sekolah yang sedang digunakan.");
    }
    transaction.update(ref, {
      ...profile, isPublished, updatedBy: user.uid, updatedAt: serverTimestamp(),
    });
  });
}

/** Pengunjung hanya mengambil satu profil yang telah dipublikasikan. */
export async function getPublishedSchoolProfile() {
  const publishedQuery = query(
    collection(db, PUBLIC_SCHOOL_PROFILE_COLLECTION),
    where("isPublished", "==", true),
    limit(1)
  );
  const snapshot = await getDocs(publishedQuery);
  if (snapshot.empty) return null;
  return { id: snapshot.docs[0].id, ...snapshot.docs[0].data() };
}


// ============================================================
// 14. GTK PUBLIK — PROYEKSI DATA AMAN
// ============================================================
const PUBLIC_GTK_COLLECTION = "public_gtk";

export async function getPublicGtkEntries(schoolId?: string) {
  const constraints = [where("isPublished", "==", true)];
  if (schoolId) constraints.push(where("schoolId", "==", schoolId));
  const snap = await getDocs(query(collection(db, PUBLIC_GTK_COLLECTION), ...constraints));
  return snap.docs.map((item) => ({ id: item.id, ...item.data() }))
    .filter((item: any) => item.isDeleted !== true)
    .sort((a: any, b: any) => Number(a.urutan || 0) - Number(b.urutan || 0));
}

export async function getManagedPublicGtk(schoolId: string) {
  const user = getAuthenticatedUser();
  const token = await getIdTokenResult(user, true);
  if (token.claims.role !== "admin_induk" || token.claims.schoolId !== schoolId) {
    throw new Error("Hanya Admin Induk sekolah terkait yang dapat mengelola GTK publik.");
  }
  const snap = await getDocs(query(collection(db, PUBLIC_GTK_COLLECTION), where("schoolId", "==", schoolId)));
  return snap.docs.map((item) => ({ id: item.id, ...item.data() }))
    .filter((item: any) => item.isDeleted !== true)
    .sort((a: any, b: any) => Number(a.urutan || 0) - Number(b.urutan || 0));
}

export async function savePublicGtkEntry(schoolId: string, input: Record<string, unknown>, id?: string) {
  const user = getAuthenticatedUser();
  const token = await getIdTokenResult(user, true);
  if (token.claims.role !== "admin_induk" || token.claims.schoolId !== schoolId) {
    throw new Error("Hanya Admin Induk sekolah terkait yang dapat mengelola GTK publik.");
  }
  const namaTampil = String(input.namaTampil || "").trim();
  const jabatanTampil = String(input.jabatanTampil || "").trim();
  const fotoUrl = String(input.fotoUrl || "").trim();
  const kelompok = String(input.kelompok || "Guru").trim();
  const urutan = Number(input.urutan || 0);
  if (!namaTampil || !jabatanTampil) throw new Error("Nama dan jabatan tampilan wajib diisi.");
  if (fotoUrl && !/^https:\/\//i.test(fotoUrl)) throw new Error("URL foto harus menggunakan HTTPS.");
  if (!Number.isFinite(urutan) || urutan < 0) throw new Error("Urutan tampilan tidak valid.");
  const ref = id ? doc(db, PUBLIC_GTK_COLLECTION, id) : doc(collection(db, PUBLIC_GTK_COLLECTION));
  const payload = { schoolId, namaTampil, jabatanTampil, fotoUrl, kelompok, urutan, updatedBy: user.uid, updatedAt: serverTimestamp() };
  if (id) {
    const existing = await getDoc(ref);
    if (!existing.exists() || existing.data().schoolId !== schoolId || existing.data().isDeleted === true) {
      throw new Error("Data GTK publik tidak ditemukan atau sudah dihapus.");
    }
    await updateDoc(ref, payload);
  } else {
    await runTransaction(db, async (tx) => tx.set(ref, { ...payload, isPublished: false, createdBy: user.uid, createdAt: serverTimestamp() }));
  }
}

export async function setPublicGtkPublished(schoolId: string, id: string, isPublished: boolean) {
  const user = getAuthenticatedUser();
  const token = await getIdTokenResult(user, true);
  if (token.claims.role !== "admin_induk" || token.claims.schoolId !== schoolId) throw new Error("Akses ditolak.");
  const ref = doc(db, PUBLIC_GTK_COLLECTION, id);
  const snap = await getDoc(ref);
  if (!snap.exists() || snap.data().schoolId !== schoolId || snap.data().isDeleted === true) {
    throw new Error("Data GTK publik tidak ditemukan atau sudah dihapus.");
  }
  await updateDoc(ref, { isPublished, updatedBy: user.uid, updatedAt: serverTimestamp() });
}

/**
 * Mengarsipkan data PTK publik (soft delete).
 * Dokumen tetap tersimpan di Firestore dan hanya dapat dihapus
 * oleh Admin Induk dari sekolah yang sama.
 */
export async function deletePublicGtkEntry(schoolId: string, id: string): Promise<void> {
  const user = getAuthenticatedUser();
  const token = await getIdTokenResult(user, true);

  if (token.claims.role !== "admin_induk" || token.claims.schoolId !== schoolId) {
    throw new Error("Hanya Admin Induk sekolah terkait yang dapat menghapus data GTK publik.");
  }

  if (!id || typeof id !== "string") {
    throw new Error("ID data PTK tidak valid.");
  }

  const ref = doc(db, PUBLIC_GTK_COLLECTION, id);

  await runTransaction(db, async (transaction) => {
    const snapshot = await transaction.get(ref);

    if (!snapshot.exists() || snapshot.data().schoolId !== schoolId) {
      throw new Error("Data PTK publik tidak ditemukan.");
    }

    if (snapshot.data().isDeleted === true) {
      throw new Error("Data PTK sudah dihapus sebelumnya.");
    }

    transaction.update(ref, {
      isDeleted: true,
      isPublished: false,
      deletedAt: serverTimestamp(),
      deletedBy: user.uid,
      updatedAt: serverTimestamp(),
      updatedBy: user.uid,
    });
  });
}


// ============================================================
// 15. BERITA DAN PENGUMUMAN PUBLIK
// ============================================================
const PUBLIC_NEWS_COLLECTION = "public_berita";

function makeNewsSlug(value: string): string {
  return value.toLowerCase().trim().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 120);
}

async function assertPublicPortalAdmin(schoolId: string) {
  const user = getAuthenticatedUser();
  const token = await getIdTokenResult(user, true);
  if (token.claims.role !== "admin_induk" || token.claims.schoolId !== schoolId) {
    throw new Error("Hanya Admin Induk sekolah terkait yang dapat mengelola konten publik.");
  }
  return user;
}

export async function getManagedPublicNews(schoolId: string) {
  await assertPublicPortalAdmin(schoolId);
  const snap = await getDocs(query(collection(db, PUBLIC_NEWS_COLLECTION), where("schoolId", "==", schoolId)));
  return snap.docs.map((item) => ({ id: item.id, ...item.data() }))
    .sort((a: any, b: any) => Number(b.urutan || 0) - Number(a.urutan || 0));
}

export async function getPublishedPublicNews() {
  const snap = await getDocs(query(collection(db, PUBLIC_NEWS_COLLECTION), where("isPublished", "==", true)));
  return snap.docs.map((item) => ({ id: item.id, ...item.data() }))
    .sort((a: any, b: any) => {
      const ad = a.publishedAt?.toMillis?.() || 0;
      const bd = b.publishedAt?.toMillis?.() || 0;
      return bd - ad || Number(a.urutan || 0) - Number(b.urutan || 0);
    });
}

export async function savePublicNews(schoolId: string, input: Record<string, unknown>, id?: string) {
  const user = await assertPublicPortalAdmin(schoolId);
  const judul = String(input.judul || "").trim();
  const ringkasan = String(input.ringkasan || "").trim();
  const isi = String(input.isi || "").trim();
  const coverUrl = String(input.coverUrl || "").trim();
  const kategori = String(input.kategori || "Berita").trim();
  const urutan = Number(input.urutan || 0);
  if (!judul || !ringkasan || !isi) throw new Error("Judul, ringkasan, dan isi berita wajib diisi.");
  if (coverUrl && !/^https:\/\//i.test(coverUrl)) throw new Error("URL gambar sampul harus menggunakan HTTPS.");
  if (!Number.isFinite(urutan) || urutan < 0) throw new Error("Urutan tidak valid.");
  const ref = id ? doc(db, PUBLIC_NEWS_COLLECTION, id) : doc(collection(db, PUBLIC_NEWS_COLLECTION));
  const payload = { schoolId, judul, slug: makeNewsSlug(judul), ringkasan, isi, coverUrl, kategori, urutan, updatedBy: user.uid, updatedAt: serverTimestamp() };
  if (id) {
    const existing = await getDoc(ref);
    if (!existing.exists() || existing.data().schoolId !== schoolId) throw new Error("Berita tidak ditemukan.");
    await updateDoc(ref, payload);
  } else {
    await addDoc(collection(db, PUBLIC_NEWS_COLLECTION), { ...payload, isPublished: false, publishedAt: null, createdBy: user.uid, createdAt: serverTimestamp() });
  }
}

export async function setPublicNewsPublished(schoolId: string, id: string, isPublished: boolean) {
  const user = await assertPublicPortalAdmin(schoolId);
  const ref = doc(db, PUBLIC_NEWS_COLLECTION, id);
  const snap = await getDoc(ref);
  if (!snap.exists() || snap.data().schoolId !== schoolId) throw new Error("Berita tidak ditemukan.");
  await updateDoc(ref, { isPublished, publishedAt: isPublished ? serverTimestamp() : null, updatedBy: user.uid, updatedAt: serverTimestamp() });
}


// ============================================================
// 16. PRESTASI PUBLIK SEKOLAH DAN MURID
// ============================================================
const PUBLIC_ACHIEVEMENTS_COLLECTION = "public_prestasi";

export async function getManagedPublicAchievements(schoolId: string) {
  await assertPublicPortalAdmin(schoolId);
  const snap = await getDocs(query(collection(db, PUBLIC_ACHIEVEMENTS_COLLECTION), where("schoolId", "==", schoolId)));
  return snap.docs.map((item) => ({ id: item.id, ...item.data() }))
    .sort((a: any, b: any) => String(b.tanggal || "").localeCompare(String(a.tanggal || "")) || Number(a.urutan || 0) - Number(b.urutan || 0));
}

export async function getPublishedPublicAchievements() {
  const snap = await getDocs(query(collection(db, PUBLIC_ACHIEVEMENTS_COLLECTION), where("isPublished", "==", true)));
  return snap.docs.map((item) => ({ id: item.id, ...item.data() }))
    .sort((a: any, b: any) => String(b.tanggal || "").localeCompare(String(a.tanggal || "")) || Number(a.urutan || 0) - Number(b.urutan || 0));
}

export async function savePublicAchievement(schoolId: string, input: Record<string, unknown>, id?: string) {
  const user = await assertPublicPortalAdmin(schoolId);
  const judul = String(input.judul || "").trim();
  const deskripsi = String(input.deskripsi || "").trim();
  const tingkat = String(input.tingkat || "Sekolah").trim();
  const peringkat = String(input.peringkat || "").trim();
  const tanggal = String(input.tanggal || "").trim();
  const fotoUrl = String(input.fotoUrl || "").trim();
  const urutan = Number(input.urutan || 0);
  if (!judul || !deskripsi || !tanggal) throw new Error("Judul, deskripsi, dan tanggal prestasi wajib diisi.");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(tanggal) || Number.isNaN(Date.parse(tanggal))) throw new Error("Tanggal prestasi tidak valid.");
  if (fotoUrl && !/^https:\/\//i.test(fotoUrl)) throw new Error("URL dokumentasi harus menggunakan HTTPS.");
  if (!Number.isFinite(urutan) || urutan < 0) throw new Error("Urutan tidak valid.");
  const ref = id ? doc(db, PUBLIC_ACHIEVEMENTS_COLLECTION, id) : doc(collection(db, PUBLIC_ACHIEVEMENTS_COLLECTION));
  const payload = { schoolId, judul, deskripsi, tingkat, peringkat, tanggal, fotoUrl, urutan, updatedBy: user.uid, updatedAt: serverTimestamp() };
  if (id) {
    const existing = await getDoc(ref);
    if (!existing.exists() || existing.data().schoolId !== schoolId) throw new Error("Data prestasi tidak ditemukan.");
    await updateDoc(ref, payload);
  } else {
    await addDoc(collection(db, PUBLIC_ACHIEVEMENTS_COLLECTION), { ...payload, isPublished: false, createdBy: user.uid, createdAt: serverTimestamp() });
  }
}

export async function setPublicAchievementPublished(schoolId: string, id: string, isPublished: boolean) {
  const user = await assertPublicPortalAdmin(schoolId);
  const ref = doc(db, PUBLIC_ACHIEVEMENTS_COLLECTION, id);
  const snap = await getDoc(ref);
  if (!snap.exists() || snap.data().schoolId !== schoolId) throw new Error("Data prestasi tidak ditemukan.");
  await updateDoc(ref, { isPublished, updatedBy: user.uid, updatedAt: serverTimestamp() });
}


// ============================================================
// 17. INFORMASI AKADEMIK PUBLIK
// ============================================================
const PUBLIC_ACADEMIC_COLLECTION = "public_akademik";

export async function getManagedPublicAcademic(schoolId: string) {
  await assertPublicPortalAdmin(schoolId);
  const snap = await getDocs(query(
    collection(db, PUBLIC_ACADEMIC_COLLECTION),
    where("schoolId", "==", schoolId)
  ));
  return snap.docs.map(item => ({ id: item.id, ...item.data() }))
    .sort((a: any, b: any) => Number(a.urutan || 0) - Number(b.urutan || 0));
}

export async function getPublishedPublicAcademic() {
  const snap = await getDocs(query(
    collection(db, PUBLIC_ACADEMIC_COLLECTION),
    where("isPublished", "==", true)
  ));
  return snap.docs.map(item => ({ id: item.id, ...item.data() }))
    .sort((a: any, b: any) =>
      Number(a.urutan || 0) - Number(b.urutan || 0) ||
      String(a.judul || "").localeCompare(String(b.judul || ""), "id")
    );
}

export async function savePublicAcademic(
  schoolId: string,
  input: Record<string, unknown>,
  id?: string
) {
  const user = await assertPublicPortalAdmin(schoolId);
  const judul = String(input.judul || "").trim();
  const ringkasan = String(input.ringkasan || "").trim();
  const isi = String(input.isi || "").trim();
  const kategori = String(input.kategori || "Informasi Kurikulum").trim();
  const tahunPelajaran = String(input.tahunPelajaran || "").trim();
  const semester = String(input.semester || "").trim();
  const coverUrl = String(input.coverUrl || "").trim();
  const tautan = String(input.tautan || "").trim();
  const urutan = Number(input.urutan || 0);

  if (!judul || !ringkasan || !isi) {
    throw new Error("Judul, ringkasan, dan isi informasi wajib diisi.");
  }
  if (coverUrl && !/^https:\/\//i.test(coverUrl)) {
    throw new Error("URL gambar sampul harus menggunakan HTTPS.");
  }
  if (tautan && !/^https:\/\//i.test(tautan)) {
    throw new Error("Tautan dokumen harus menggunakan HTTPS.");
  }
  if (!Number.isFinite(urutan) || urutan < 0) {
    throw new Error("Urutan tampilan tidak valid.");
  }

  const ref = id
    ? doc(db, PUBLIC_ACADEMIC_COLLECTION, id)
    : doc(collection(db, PUBLIC_ACADEMIC_COLLECTION));
  const payload = {
    schoolId, judul, ringkasan, isi, kategori, tahunPelajaran, semester,
    coverUrl, tautan, urutan, updatedBy: user.uid, updatedAt: serverTimestamp()
  };

  if (id) {
    await runTransaction(db, async transaction => {
      const existing = await transaction.get(ref);
      if (!existing.exists() || existing.data().schoolId !== schoolId) {
        throw new Error("Informasi akademik tidak ditemukan.");
      }
      transaction.update(ref, payload);
    });
  } else {
    await runTransaction(db, async transaction => {
      transaction.set(ref, {
        ...payload, isPublished: false,
        createdBy: user.uid, createdAt: serverTimestamp()
      });
    });
  }
}

export async function setPublicAcademicPublished(
  schoolId: string,
  id: string,
  isPublished: boolean
) {
  if (typeof isPublished !== "boolean") throw new Error("Status publikasi tidak valid.");
  const user = await assertPublicPortalAdmin(schoolId);
  const ref = doc(db, PUBLIC_ACADEMIC_COLLECTION, id);
  await runTransaction(db, async transaction => {
    const snap = await transaction.get(ref);
    if (!snap.exists() || snap.data().schoolId !== schoolId) {
      throw new Error("Informasi akademik tidak ditemukan.");
    }
    transaction.update(ref, {
      isPublished, updatedBy: user.uid, updatedAt: serverTimestamp()
    });
  });
}


// ============================================================
// 18. INFORMASI SARANA DAN PRASARANA PUBLIK
// ============================================================
const PUBLIC_SARPRAS_COLLECTION = "public_sarpras";

export async function getManagedPublicSarpras(schoolId: string) {
  await assertPublicPortalAdmin(schoolId);
  const snap = await getDocs(query(
    collection(db, PUBLIC_SARPRAS_COLLECTION),
    where("schoolId", "==", schoolId)
  ));
  return snap.docs.map(item => ({ id: item.id, ...item.data() }))
    .sort((a: any, b: any) =>
      Number(a.urutan || 0) - Number(b.urutan || 0) ||
      String(a.nama || "").localeCompare(String(b.nama || ""), "id")
    );
}

export async function getPublishedPublicSarpras() {
  const snap = await getDocs(query(
    collection(db, PUBLIC_SARPRAS_COLLECTION),
    where("isPublished", "==", true)
  ));
  return snap.docs.map(item => ({ id: item.id, ...item.data() }))
    .sort((a: any, b: any) =>
      Number(a.urutan || 0) - Number(b.urutan || 0) ||
      String(a.nama || "").localeCompare(String(b.nama || ""), "id")
    );
}

export async function savePublicSarpras(
  schoolId: string,
  input: Record<string, unknown>,
  id?: string
) {
  const user = await assertPublicPortalAdmin(schoolId);
  const nama = String(input.nama || "").trim();
  const deskripsi = String(input.deskripsi || "").trim();
  const kategori = String(input.kategori || "Fasilitas Lainnya").trim();
  const fotoUrl = String(input.fotoUrl || "").trim();
  const urutan = Number(input.urutan || 0);

  if (!nama || !deskripsi || !kategori) {
    throw new Error("Nama, kategori, dan deskripsi fasilitas wajib diisi.");
  }
  if (fotoUrl && !/^https:\/\//i.test(fotoUrl)) {
    throw new Error("URL foto fasilitas harus menggunakan HTTPS.");
  }
  if (!Number.isFinite(urutan) || urutan < 0) {
    throw new Error("Urutan tampilan tidak valid.");
  }

  const ref = id
    ? doc(db, PUBLIC_SARPRAS_COLLECTION, id)
    : doc(collection(db, PUBLIC_SARPRAS_COLLECTION));
  const payload = {
    schoolId, nama, deskripsi, kategori, fotoUrl, urutan,
    updatedBy: user.uid, updatedAt: serverTimestamp()
  };

  await runTransaction(db, async transaction => {
    if (id) {
      const existing = await transaction.get(ref);
      if (!existing.exists() || existing.data().schoolId !== schoolId) {
        throw new Error("Data fasilitas tidak ditemukan.");
      }
      transaction.update(ref, payload);
    } else {
      transaction.set(ref, {
        ...payload,
        isPublished: false,
        createdBy: user.uid,
        createdAt: serverTimestamp()
      });
    }
  });
}

export async function setPublicSarprasPublished(
  schoolId: string,
  id: string,
  isPublished: boolean
) {
  if (typeof isPublished !== "boolean") {
    throw new Error("Status publikasi tidak valid.");
  }
  const user = await assertPublicPortalAdmin(schoolId);
  const ref = doc(db, PUBLIC_SARPRAS_COLLECTION, id);

  await runTransaction(db, async transaction => {
    const snap = await transaction.get(ref);
    if (!snap.exists() || snap.data().schoolId !== schoolId) {
      throw new Error("Data fasilitas tidak ditemukan.");
    }
    transaction.update(ref, {
      isPublished,
      updatedBy: user.uid,
      updatedAt: serverTimestamp()
    });
  });
}


// ============================================================
// 19. INFORMASI KESISWAAN PUBLIK
// ============================================================
const PUBLIC_KESISWAAN_COLLECTION = "public_kesiswaan";

export async function getManagedPublicKesiswaan(schoolId: string) {
  await assertPublicPortalAdmin(schoolId);
  const snap = await getDocs(query(collection(db, PUBLIC_KESISWAAN_COLLECTION), where("schoolId", "==", schoolId)));
  return snap.docs.map(item => ({ id: item.id, ...item.data() })).sort((a: any, b: any) => Number(a.urutan || 0) - Number(b.urutan || 0) || String(a.judul || "").localeCompare(String(b.judul || ""), "id"));
}

export async function getPublishedPublicKesiswaan() {
  const snap = await getDocs(query(collection(db, PUBLIC_KESISWAAN_COLLECTION), where("isPublished", "==", true)));
  return snap.docs.map(item => ({ id: item.id, ...item.data() })).sort((a: any, b: any) => Number(a.urutan || 0) - Number(b.urutan || 0) || String(a.judul || "").localeCompare(String(b.judul || ""), "id"));
}

export async function savePublicKesiswaan(schoolId: string, input: Record<string, unknown>, id?: string) {
  const user = await assertPublicPortalAdmin(schoolId);
  const judul = String(input.judul || "").trim();
  const deskripsi = String(input.deskripsi || "").trim();
  const kategori = String(input.kategori || "").trim();
  const fotoUrl = String(input.fotoUrl || "").trim();
  const urutan = Number(input.urutan || 0);
  if (!judul || !deskripsi || !kategori) throw new Error("Judul, kategori, dan deskripsi wajib diisi.");
  if (fotoUrl && !/^https:\/\//i.test(fotoUrl)) throw new Error("Foto hasil unggahan tidak valid.");
  if (!Number.isFinite(urutan) || urutan < 0) throw new Error("Urutan tampilan tidak valid.");
  const allowed = ["Kegiatan Murid", "Organisasi Murid", "Ekstrakurikuler", "Layanan Kesiswaan", "Dokumentasi"];
  if (!allowed.includes(kategori)) throw new Error("Kategori kesiswaan tidak valid.");
  const ref = id ? doc(db, PUBLIC_KESISWAAN_COLLECTION, id) : doc(collection(db, PUBLIC_KESISWAAN_COLLECTION));
  const payload = { schoolId, judul, deskripsi, kategori, fotoUrl, urutan, updatedBy: user.uid, updatedAt: serverTimestamp() };
  await runTransaction(db, async transaction => {
    if (id) { const existing = await transaction.get(ref); if (!existing.exists() || existing.data().schoolId !== schoolId) throw new Error("Informasi kesiswaan tidak ditemukan."); transaction.update(ref, payload); }
    else transaction.set(ref, { ...payload, isPublished: false, createdBy: user.uid, createdAt: serverTimestamp() });
  });
}

export async function setPublicKesiswaanPublished(schoolId: string, id: string, isPublished: boolean) {
  if (typeof isPublished !== "boolean") throw new Error("Status publikasi tidak valid.");
  const user = await assertPublicPortalAdmin(schoolId); const ref = doc(db, PUBLIC_KESISWAAN_COLLECTION, id);
  await runTransaction(db, async transaction => { const snap = await transaction.get(ref); if (!snap.exists() || snap.data().schoolId !== schoolId) throw new Error("Informasi kesiswaan tidak ditemukan."); transaction.update(ref, { isPublished, updatedBy: user.uid, updatedAt: serverTimestamp() }); });
}
