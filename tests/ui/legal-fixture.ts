/** This app's own part of the kit's legal-notice test. */
export const LEGAL = {
  scanned: ["src/services/barcode.ts", "src/sync/sharing.ts"],
  disclosedAs: {
    "world.openfoodfacts.org": "Open Food Facts",
    "images.openfoodfacts.org": "Open Food Facts",
    // The invitation page the app links to: the site itself.
    "topraksv.github.io": "GitHub Pages",
  },
  // The phone opens a wish's page itself (`src/ui/page-reader.native.tsx`): any host the person links.
  transfers: [/\*\*Bağlantısını eklediğiniz mağaza\*\*/],
  retention: [/paylaş/],
  basis: /Hukuki sebep: KVKK m\. 5/,
  collected: [
    ["NSPrivacyCollectedDataTypeName", /görünen adınız/],
    ["NSPrivacyCollectedDataTypeOtherUserContent", /Alışveriş verisi/],
    ["NSPrivacyCollectedDataTypePhotosorVideos", /fotoğraflar/],
  ] as const,
};
