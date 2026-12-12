// 1) Firebase console → Project settings → Your apps → Web app → "SDK setup and configuration" → Config.
//    Paste the values here.
export const firebaseConfig = {
  apiKey: "AIzaSyAFYJbNWtvyhjr-f5IWaiy1OjCY2oiI74o",
  authDomain: "viora-5cc3e.firebaseapp.com",
  projectId: "viora-5cc3e",
  storageBucket: "viora-5cc3e.firebasestorage.app",
  messagingSenderId: "851478693282",
  appId: "1:851478693282:web:3e487bd35cfd924813defb"
};

// 2) Cloudinary console → Settings → Upload → Upload presets → add an UNSIGNED preset.
//    cloudName is shown on your Cloudinary dashboard.
export const cloudinary = {
  cloudName: "lx00fksz",
  uploadPreset: "viora-tekids",
  folder: "viora"            // product photos go to viora/products, QR to viora/shop, receipts to viora/receipts
};
