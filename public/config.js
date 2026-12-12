// 1) Firebase console → Project settings → Your apps → Web app → "SDK setup and configuration" → Config.
//    Paste the values here.
export const firebaseConfig = {
  apiKey: ,
  authDomain: ,
  projectId: ,
  storageBucket: ,
  messagingSenderId: ,
  appId: "
};

// 2) Cloudinary console → Settings → Upload → Upload presets → add an UNSIGNED preset.
//    cloudName is shown on your Cloudinary dashboard.
export const cloudinary = {
  cloudName: ,
  uploadPreset: ,
  folder: "viora"            // product photos go to viora/products, QR to viora/shop, receipts to viora/receipts
};
