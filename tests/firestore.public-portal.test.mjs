import { readFileSync } from "node:fs";
import { before, after, test } from "node:test";
import assert from "node:assert/strict";

import {
  initializeTestEnvironment,
  assertFails,
  assertSucceeds,
} from "@firebase/rules-unit-testing";

import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  setDoc,
  where,
  serverTimestamp,
} from "firebase/firestore";

let testEnv;
const SCHOOL_ID = "SCH001";
const ADMIN_UID = "admin-induk-public-test";
const PUBLIC_DOC = {
  schoolId: SCHOOL_ID,
  isPublished: true,
  namaSekolah: "Sekolah Pengujian ONESAY",
  createdBy: ADMIN_UID,
  updatedBy: ADMIN_UID,
};

before(async () => {
  const rules = readFileSync("firestore.rules", "utf8");
  testEnv = await initializeTestEnvironment({
    projectId: "demo-onesay-public-portal",
    firestore: { rules },
  });

  await testEnv.clearFirestore();
  await testEnv.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    await setDoc(doc(db, "public_profil", "published"), {
      ...PUBLIC_DOC,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    await setDoc(doc(db, "public_profil", "draft"), {
      ...PUBLIC_DOC,
      isPublished: false,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    await setDoc(doc(db, "gtk", "private-gtk"), {
      schoolId: SCHOOL_ID,
      nama: "Data internal",
      isDeleted: false,
    });
  });
});

after(async () => {
  if (testEnv) await testEnv.cleanup();
});

function adminDb() {
  return testEnv.authenticatedContext(ADMIN_UID, {
    role: "admin_induk",
    schoolId: SCHOOL_ID,
    modules: {},
  }).firestore();
}

test("Pengunjung tanpa login dapat membaca profil yang dipublikasikan", async () => {
  const db = testEnv.unauthenticatedContext().firestore();
  await assertSucceeds(getDoc(doc(db, "public_profil", "published")));
});

test("Pengunjung tanpa login tidak dapat membaca draft", async () => {
  const db = testEnv.unauthenticatedContext().firestore();
  await assertFails(getDoc(doc(db, "public_profil", "draft")));
});

test("Pengunjung dapat mengambil daftar dokumen yang dipublikasikan", async () => {
  const db = testEnv.unauthenticatedContext().firestore();
  const publishedQuery = query(
    collection(db, "public_profil"),
    where("isPublished", "==", true),
  );
  const result = await assertSucceeds(getDocs(publishedQuery));
  assert.equal(result.size, 1);
});

test("Pengunjung tanpa login tetap tidak dapat membaca koleksi GTK internal", async () => {
  const db = testEnv.unauthenticatedContext().firestore();
  await assertFails(getDoc(doc(db, "gtk", "private-gtk")));
});

test("Admin Induk dapat membuat konten profil publik dengan metadata sah", async () => {
  const db = adminDb();
  await assertSucceeds(setDoc(doc(db, "public_profil", "new-profile"), {
    schoolId: SCHOOL_ID,
    isPublished: false,
    namaSekolah: "Profil Baru",
    createdBy: ADMIN_UID,
    updatedBy: ADMIN_UID,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  }));
});

test("Admin Induk tidak dapat memasukkan field sensitif ke public_gtk", async () => {
  const db = adminDb();
  await assertFails(setDoc(doc(db, "public_gtk", "gtk-sensitive"), {
    schoolId: SCHOOL_ID,
    isPublished: true,
    namaTampil: "GTK Contoh",
    jabatanTampil: "Guru",
    nip: "198801012010011001",
    createdBy: ADMIN_UID,
    updatedBy: ADMIN_UID,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  }));
});

test("Pengguna dengan role selain Admin Induk tidak dapat menerbitkan konten", async () => {
  const db = testEnv.authenticatedContext("waka-test", {
    role: "waka_kurikulum",
    schoolId: SCHOOL_ID,
    modules: { kurikulum: true },
  }).firestore();
  await assertFails(setDoc(doc(db, "public_berita", "unauthorized"), {
    schoolId: SCHOOL_ID,
    isPublished: true,
    judul: "Tidak boleh diterbitkan",
    createdBy: "waka-test",
    updatedBy: "waka-test",
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  }));
});
