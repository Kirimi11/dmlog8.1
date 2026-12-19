// クラウド保存（Googleログイン・Firebase）の設定。Vercel の環境変数 VITE_FIREBASE_* から読む。
// 入っていなければ、今までどおりこの端末（localStorage）だけに保存する（ログイン画面も出さない）。
const env = import.meta.env || {};
export const firebaseConfig = env.VITE_FIREBASE_API_KEY && env.VITE_FIREBASE_PROJECT_ID
  ? {
      apiKey: env.VITE_FIREBASE_API_KEY,
      authDomain: env.VITE_FIREBASE_AUTH_DOMAIN || `${env.VITE_FIREBASE_PROJECT_ID}.firebaseapp.com`,
      projectId: env.VITE_FIREBASE_PROJECT_ID,
      appId: env.VITE_FIREBASE_APP_ID || undefined,
      messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID || undefined,
      storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET || undefined,
    }
  : null;
export const cloudEnabled = !!firebaseConfig;
// テストだけ：エミュレーター（自分のPCの中の仮の Firebase）につなぐ
export const useEmulator = env.VITE_FIREBASE_EMULATOR === "1";
