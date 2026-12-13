
import { auth, db } from "../config/firebase";

import {
  doc,
  getDoc,
  collection,
  getDocs,
  query,
  where,
} from "firebase/firestore";

export async function runFirestoreSecurityTest() {
  const user = auth.currentUser;

  if (!user) {
    console.error("Pengguna belum login.");
    return;
  }

  const results: Record<string, unknown> = {};

  // 1. Membaca profil pengguna sendiri
  try {
    const snapshot = await getDoc(
      doc(db, "pengguna", user.uid)
    );

    results.pengguna = {
      status: "BERHASIL",
      exists: snapshot.exists(),
    };
  } catch (error: any) {
    results.pengguna = {
      status: "DITOLAK",
      code: error.code,
      message: error.message,
    };
  }

  // 2. Membaca data sekolah sendiri
  try {
    const snapshot = await getDoc(
      doc(db, "sekolah", "SCH001")
    );

    results.sekolah = {
      status: "BERHASIL",
      exists: snapshot.exists(),
    };
  } catch (error: any) {
    results.sekolah = {
      status: "DITOLAK",
      code: error.code,
      message: error.message,
    };
  }

  // 3. Membaca data GTK sekolah sendiri
  try {
    const tokenResult = await user.getIdTokenResult();
    const schoolId = tokenResult.claims.schoolId as string;

    const gtkQuery = query(
      collection(db, "gtk"),
      where("schoolId", "==", schoolId)
    );

    const snapshot = await getDocs(gtkQuery);

    results.gtk = {
      status: "BERHASIL",
      total: snapshot.size,
    };
  } catch (error: any) {
    results.gtk = {
      status: "DITOLAK",
      code: error.code,
      message: error.message,
    };
  }

  // 4. Menguji penolakan akses ke sekolah lain
  try {
    const snapshot = await getDoc(
      doc(db, "sekolah", "SCH999")
    );

    results.sekolah_lain = {
      status: "TIDAK AMAN",
      exists: snapshot.exists(),
      message: "Akses ke sekolah lain tidak ditolak.",
    };
  } catch (error: any) {
    results.sekolah_lain = {
      status: error.code === "permission-denied"
        ? "DITOLAK SESUAI RULES"
        : "ERROR LAIN",
      code: error.code,
      message: error.message,
    };
  }

  console.table(
    Object.entries(results).map(([pengujian, hasil]) => ({
      pengujian,
      ...hasil as object,
    }))
  );

  console.log("HASIL LENGKAP:", results);

  return results;
}
