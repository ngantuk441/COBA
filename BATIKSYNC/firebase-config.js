// ISI dengan konfigurasi Firebase Anda (Firebase Console > Project settings > Your apps > Web app).
// Jangan memakai nilai karangan. Selama masih "ISI_...", login tidak akan aktif.
const FIREBASE_CONFIG = {
  apiKey: "ISI_API_KEY",
  authDomain: "ISI_PROJECT_ID.firebaseapp.com",
  databaseURL: "ISI_DATABASE_URL",
  projectId: "ISI_PROJECT_ID",
  appId: "ISI_APP_ID"
};
// Rentang suhu ideal malam canting (sesuai tampilan Smart Canting: 130–140 °C).
// staleSeconds: data dianggap lama bila timestamp lebih tua dari ini (pengaturan tampilan, bukan spesifikasi alat).
window.APP_CONFIG = { idealMin: 130, idealMax: 140, staleSeconds: 60 };
