/** Every string a user reads. Turkish in the interface, English in code. */

import { formatQuantity, type Unit } from "../domain/items";
import { formatMinor } from "../domain/money";
import { dateTimeLabel, shared } from "../kit/i18n/shared";

const DATE = new Intl.DateTimeFormat("tr-TR", { dateStyle: "long" });

const MONTH = new Intl.DateTimeFormat("tr-TR", { month: "short" });
const MONTH_LONG = new Intl.DateTimeFormat("tr-TR", { month: "long", year: "numeric" });

const DAY_SHORT = new Intl.DateTimeFormat("tr-TR", { day: "numeric", month: "short" });

/** A calendar day (`YYYY-MM-DD`) read at its local noon, so no zone moves it to the day before. */
const localDay = (day: string) => new Date(`${day}T12:00:00`);

function dateLabel(iso: string): string {
  const value = new Date(iso);
  return Number.isNaN(value.getTime()) ? iso : DATE.format(value);
}

/** How far a shop has got, on a list's card and above its items alike. */
function basketProgress(done: number, total: number): string {
  return done === total ? "Hepsi sepette" : `${done}/${total} sepette`;
}

export const tr = {
  /** The browser tab, the search result and a shared link's headline: what Gital is for, not its name alone. */
  meta: { title: "Gital · Ne eksik?", social: "Evin alışveriş listesi, hafızası ve istekleri tek yerde." },
  /**
   * Rotating examples (`src/kit/ui/placeholders.ts`): each pool is written
   * WITHOUT a prefix, and `example` adds the one "Ör." the app uses, so no
   * field says it twice.
   */
  placeholders: {
    ...shared.placeholders,
    listName: ["Market", "Pazar", "Eczane", "Manav", "Kasap", "Fırın", "Hafta sonu"],
    itemAdd: ["2 kg domates, süt ve ekmek", "1 lt süt ve 10 yumurta", "3 limon, maydanoz", "deterjan ve çamaşır suyu", "1 kg kıyma, 2 soğan", "iki kilo elma ve bir de peynir"],
    itemNote: ["Pınar olsun", "Laktozsuz", "Tam buğday", "Büyük boy", "İndirimdeyse iki tane", "Son kullanma tarihine bak"],
    instead: ["Sütaş", "Başka marka", "Küçük paket", "Organik olanı"],
    price: ["45,90", "129,50", "18,75", "89,00", "7,50"],
    setName: ["Kahvaltı", "Mangal", "Temizlik", "Misafir", "Bebek", "Aylık erzak"],
    collectionName: ["Ev", "Mutfak", "Hediye", "Bahçe", "Kitaplar", "Giyim"],
    wishAdd: ["Kahve makinesi", "Yürüyüş ayakkabısı", "https://www.trendyol.com/…", "Kitaplık", "https://www.hepsiburada.com/…"],
    wishNote: ["Siyah, 42 numara", "Mat renk", "XL beden", "İndirimi bekle", "Doğum gününe"],
    link: ["https://www.trendyol.com/…", "https://www.hepsiburada.com/…", "https://www.amazon.com.tr/…"],
    estimate: ["1.250", "349,90", "4.500", "89,90"],
    shopTotal: ["612,75", "248,40", "1.085,30", "96,50"],
    memberName: ["Ayşe", "Mehmet", "Elif", "Can", "Zeynep"],
    pantryAdd: ["2 kg un", "Zeytinyağı", "5 paket makarna", "1 kg pirinç", "Salça"],
    feedback: [
      "Listede sütü işaretleyince öteki telefonda görünmedi",
      "Kilere eklediğim ürün kayboldu",
      "Fotoğraf eklerken uygulama dondu",
      "Geçmişte toplam yanlış görünüyor",
      "Karanlık temada bir yazı okunmuyor",
    ],
  },
  common: {
    ...shared.common,
    /** The parts that are there, on one line. */
    joined: (...parts: (string | undefined)[]) => parts.filter(Boolean).join(tr.common.separator),
  },
  /** Choosing rows to act on together (SPEC 4.5, `docs/UI.md` section 6). */
  selection: {
    ...shared.selection,
    title: (count: number) => `${count}\u00A0seçildi`,
    /** The nouns a bulk delete counts, so the undo bar says what went. */
    nouns: { item: "ürün", wish: "istek", list: "liste", collection: "koleksiyon" },
    deleted: (count: number, noun: string) => `${count}\u00A0${noun} silindi`,
  },
  a11y: shared.a11y,
  errors: {
    ...shared.errors,
    bootFailedTitle: "Listeler açılamadı",
    bootFailedHint: "Listelerin cihazında duruyor. Tekrar denemek çoğu zaman yeterli olur; sürerse uygulamayı kapatıp açmayı dene.",
    bootHeldElsewhere: "Gital başka bir sekmede açık. O sekmeyi kapatınca bu sayfa kendiliğinden açılır.",
    databaseRebuilt: "Cihazdaki kopya bozulmuştu, yeniden kuruldu. Listelerin hesabından geri geliyor; internete çıkmadan yaptığın son değişiklikler kaybolmuş olabilir.",
    readFailedTitle: "Listeler okunamadı",
    appCrashedHint: "Gital bu ekranı gösteremedi. Yeniden dene; sorun sürerse uygulamayı kapatıp aç.",
  },
  /** Leaving a form with a draft that was not saved. */
  forms: {
    ...shared.forms,
    nameRequired: "Adını yaz.",
    priceInvalid: "Geçerli bir fiyat yaz.",
  },
  tabs: {
    ...shared.tabs,
    lists: "Listeler",
    pantry: "Kiler",
    wishes: "İstekler",
    history: "Geçmiş",
  },
  lists: {
    notFound: "Bu liste artık yok ya da paylaşımdan çıkarıldın.",
    create: "Yeni Liste",
    createTitle: "Yeni liste",
    createMessage: "Listeye bir ad ver. Sonra değiştirebilirsin.",
    createConfirm: "Oluştur",
    edit: (name: string) => `${name} listesini düzenle`,
    nameLabel: "Listenin adı",
    pantry: "Alınanlar kilere gitsin",
    color: "Renk",
    picture: "Resim",
    /** The default: one of the theme's three tones, picked by the list's id. */
    colorAuto: "Kendiliğinden",
    pictureLetter: "Baş harfi",
    colors: { terracotta: "Kiremit", mustard: "Hardal", green: "Yeşil", teal: "Deniz", lavender: "Lavanta", rose: "Gül" },
    pictures: {
      cart: "Market arabası",
      vegetables: "Sebze",
      fruit: "Meyve",
      bakery: "Fırın",
      breakfast: "Kahvaltılık",
      meat: "Et",
      fish: "Balık",
      coffee: "Kahve",
      dessert: "Tatlı",
      care: "Kişisel bakım",
      cleaning: "Temizlik",
      laundry: "Çamaşır",
      pharmacy: "Eczane",
      baby: "Bebek",
      pet: "Evcil hayvan",
      home: "Ev",
      hardware: "Hırdavat",
      garden: "Bahçe",
      gift: "Hediye",
      party: "Kutlama",
    },
    delete: (name: string) => `${name} listesini sil`,
    share: (name: string) => `${name} listesini paylaş`,
    copied: "Liste panoya kopyalandı",
    openHint: "Listeyi aç",
    emptyTitle: "Henüz liste yok",
    emptyHint: "Market, pazar, eczane — her alışveriş için bir liste aç.",
    /** A list card's second line: what is on it, and how far the shop has got. */
    summary: (total: number, inBasket: number) =>
      total === 0 ? "Boş" : inBasket === 0 ? `${total} ürün` : basketProgress(inBasket, total),
  },
  items: {
    add: "Ekle",
    addLabel: "Listeye ürün ekle",
    emptyTitle: "Bu liste boş",
    emptyHint: "Yukarıya yaz. Virgülle ya da “ve” ile ayırırsan birkaç ürün birden eklenir.",
    /** With what its priced items cost so far (SPEC 3.8). */
    basket: (spentMinor: number | null) => tr.common.joined("Sepette", tr.history.spent(spentMinor)),
    progress: basketProgress,
    openHint: "Düzenlemek için aç",
    sort: "Sırala",
    sortDone: "Bitti",
    reorder: (name: string) => `${name}: sırasını değiştir`,
    moveUp: "Yukarı taşı",
    moveDown: "Aşağı taşı",
    nameLabel: "Ürünün adı",
    quantity: "Miktar",
    noteLabel: "Not",
    urgent: "Acil",
    favourite: "Favori",
    aisle: "Reyon",
    notFound: "Bulunamadı",
    boughtNothing: "Hiçbir şey almadım",
    boughtOther: "Yerine başka bir şey aldım",
    boughtNothingHint: "Ürün listede “bulunamadı” işaretiyle kalır.",
    boughtOtherHint: "Aldığını yaz; kaydedince ürün sepete girer ve yerine ne alındığı görünür.",
    insteadLabel: "Yerine alınan",
    instead: (name: string) => `Yerine: ${name}`,
    priceLabel: "Ödenen fiyat",
    priceRise: (percent: number) => `Son alışlardan %${percent} pahalı`,
    /** When a product was last bought on any list, and what it cost then (SPEC 3.9). */
    lastBought: (at: string, priceMinor: number | null) =>
      `Son alış: ${dateLabel(at)}${priceMinor == null ? "" : `${tr.common.separator}${formatMinor(priceMinor)}`}`,
    lastPrices: (prices: readonly number[]) => `Son fiyatlar: ${prices.map(formatMinor).join(" → ")}`,
    list: "Liste",
    keepHere: "Bu listede de kalsın",
    moved: (name: string, list: string) => `${name}, ${list} listesine taşındı`,
    copied: (name: string, list: string) => `${name}, ${list} listesine kopyalandı`,
    less: (name: string) => `${name} miktarını azalt`,
    more: (name: string) => `${name} miktarını artır`,
    delete: (name: string) => `${name} ürününü sil`,
    /** The tick's swipe, as a screen reader is offered it. */
    toBasket: (name: string) => `${name} ürününü sepete at`,
    fromBasket: (name: string) => `${name} ürününü sepetten çıkar`,
    /** A tick taken back with its price, offered back. */
    unticked: (name: string) => `${name} sepetten çıktı`,
    suggestion: (name: string) => `${name} ürününü ekle`,
    restockTitle: "Bitmiş olabilir",
    restockAside: (name: string) => `${name} önerisini şimdilik kaldır`,
    restockChip: (name: string, everyDays: number) => `${name} · ${everyDays === 1 ? "her gün" : `${everyDays} günde bir`}`,
    restock: (name: string, everyDays: number) =>
      `${name} ürününü ekle, genelde ${everyDays === 1 ? "her gün" : `${everyDays} günde bir`} alınıyor`,
    paste: (list: string) => `${list} listesine metinden ekle`,
    pasteTitle: "Metinden ekle",
    pasteMessage: "Bir listeyi yapıştır: her satır ya da virgül bir ürün. Gital’dan paylaşılan bir listenin notları ve acilleri de gelir.",
    pastePlaceholder: "• 2 kg domates\n• süt (Pınar olsun)",
    pasted: (count: number) => `${count} ürün listeye eklendi`,
    pastedNothing: "Eklenecek yeni ürün yok",
    alreadyListed: (names: readonly string[]) => `${names.join(", ")} zaten listede`,
    finish: "Alışverişi Bitir",
    carryTitle: "Bulunamayanlar",
    carryMessage: (names: readonly string[]) =>
      `${names.length > 1 ? `${names.slice(0, -1).join(", ")} ve ${names.at(-1)}` : names[0]} bulunamadı. Sonraki alışverişte hangi listede olsun?`,
  },
  celebration: {
    title: "Alışveriş bitti",
    bought: (count: number) => `${count}\u00a0ürün alındı`,
    stayed: (count: number) => `${count}\u00a0ürün listede kaldı`,
    stocked: (count: number) => `${count}\u00a0ürün kilere gitti`,
    month: (spent: string) => `Bu ay: ${spent}`,
  },
  photos: {
    ...shared.photos,
    denied: "Kamera izni verilmedi. Telefonun ayarlarından Gital'a kamera izni verebilirsin.",
    refused: "Bu fotoğraf buluta yüklenemedi: depolama alanın dolu olabilir. Yalnız bu cihazda duruyor; başka cihazların ve paylaştığın kişiler göremez.",
  },
  calc: {
    title: "Hesap Makinesi",
    open: (field: string) => `${field}: hesap makinesini aç`,
    error: "Hata",
    use: (amount: string) => `Sonucu Kullan · ${amount}`,
    unusable: "Sonuç bir tutar olamaz",
    notQuantity: "Sonuç bir miktar olamaz",
    display: (value: string, preview?: string) => `Hesap makinesi ekranı: ${value}${preview ? `. Önizleme: ${preview}` : ""}`,
    key: (key: string) =>
      ({
        "⌫": "Son basamağı sil",
        C: "Hesabı temizle",
        "÷": "Böl",
        "×": "Çarp",
        "-": "Çıkar",
        "+": "Topla",
        "=": "Sonucu hesapla",
        ",": "Ondalık ayırıcı",
      })[key] ?? key,
  },
  catalogue: {
    open: "Katalogdan seç",
    title: "Katalog",
    aisle: "Reyon",
    favourites: "Favoriler",
    noFavourites: "Bir ürünün panelindeki yıldız onu buraya ekler.",
    sets: "Setler",
    search: "Katalogda ara",
    clearSearch: "Aramayı temizle",
    notFound: (typed: string) => `“${typed}” bulunamadı.`,
    didYouMean: (name: string) => `Bunu mu demek istediniz: ${name}?`,
    keep: (typed: string) => `${typed} olarak ekle`,
    aisles: {
      produce: "Sebze",
      fruit: "Meyve",
      bakery: "Fırın",
      dairy: "Kahvaltılık ve süt",
      meat: "Et ve tavuk",
      fish: "Balık",
      staples: "Temel gıda",
      frozen: "Donuk",
      snacks: "Atıştırmalık",
      drinks: "İçecek",
      cleaning: "Temizlik",
      laundry: "Çamaşır",
      paper: "Kağıt ve mutfak",
      care: "Kişisel bakım",
      baby: "Bebek",
      pet: "Evcil hayvan",
      pharmacy: "Sağlık",
      home: "Ev gereçleri",
      other: "Diğer",
    },
  },
  sets: {
    make: "Bu listeden set yap",
    makeTitle: "Yeni set",
    makeMessage: (count: number) => `Listede alınacak ${count} ürün sete girer.`,
    empty: "Listedeki alınacakları set olarak sakla; tek dokunuşla her listeye eklenir.",
    add: (name: string) => `${name} setindekileri ekle`,
    added: (name: string, count: number) => `${name}: ${count} ürün eklendi`,
    delete: (name: string) => `${name} setini sil`,
  },
  wishes: {
    notFound: "Bu koleksiyon artık yok.",
    orders: { wanted: "Öncelik", cheapest: "En ucuz", dearest: "En pahalı" },
    orderLabel: (order: string) => `Sıralama: ${order}. Değiştirmek için dokun`,
    create: "Yeni Koleksiyon",
    createTitle: "Yeni koleksiyon",
    createMessage: "Ev, giyim, hediye… İsteklerini koleksiyonlara ayır.",
    emptyTitle: "Henüz istek yok",
    emptyHint: "“Keşke bende olsa” dediklerin için bir koleksiyon aç. Trendyol, Hepsiburada ya da Amazon'dan bir bağlantı yapıştırabilir, ya da yalnız adını yazabilirsin.",
    /** A collection's card: how many are open and what they come to. */
    summary: (open: number, totalMinor: number | null) =>
      tr.common.joined(`${open}\u00a0istek`, totalMinor == null ? undefined : formatMinor(totalMinor)),
    openHint: "Koleksiyonu aç",
    /** On a wish's row while its link's page is being read (SPEC 7.2). */
    reading: "Bilgileri okunuyor…",
    edit: (name: string) => `${name} koleksiyonunu düzenle`,
    delete: (name: string) => `${name} koleksiyonunu sil`,
    add: "Ekle",
    addLabel: "Koleksiyona istek ekle",
    itemsEmptyTitle: "Bu koleksiyon boş",
    itemsEmptyHint: "Beğendiğin bir şeyin adını ya da mağazadaki sayfasının bağlantısını yukarıya yapıştır.",
    openTotal: (totalMinor: number) => `Açık isteklerin toplamı: ${formatMinor(totalMinor)}`,
    bought: "Alındı",
    markBought: (name: string) => `${name} isteğini alındı say`,
    markNotBought: (name: string) => `${name} isteğini alınmadı say`,
    openWishHint: "Düzenlemek için aç",
    viewWishHint: "Bağlantılarını gör",
    priority: "Öncelik",
    priorities: ["Düşük", "Normal", "Yüksek"] as const,
    wanted: "Öncelikli",
    estimated: (minor: number) => `Tahmini ${formatMinor(minor)}`,
    nameLabel: "İsteğin adı",
    noteLabel: "Not",
    due: "Şu tarihe kadar",
    clearDue: "Tarihi kaldır",
    dueOn: (day: string) => `Son gün ${DAY_SHORT.format(localDay(day))}`,
    estimateLabel: "Tahmini fiyat",
    links: "Bağlantılar",
    linkAdd: "Bağlantı ekle",
    linkInvalid: "Bu bir web sayfası bağlantısı değil.",
    linkPrice: (shop: string) => `${shop} fiyatı`,
    linkOpen: (shop: string) => `${shop} sayfasını aç`,
    linkRemove: (shop: string) => `${shop} bağlantısını kaldır`,
    cheapest: "En ucuz",
    deleteWish: (name: string) => `${name} isteğini sil`,
    /** The web's search, which the computer's gital uygun fiyat extension runs (SPEC 7.9). */
    searchStores: "Diğer Mağazalarda Ara",
    searchStoresHint: "Bu bilgisayardaki gital uygun fiyat eklentisinde açılır.",
  },
  history: {
    notFound: "Bu alışveriş artık yok.",
    receipt: "Fiş",
    receiptOf: (list: string) => `${list} alışverişinin fişi`,
    enlargeReceipt: "Fişi büyüt",
    emptyTitle: "Henüz biten alışveriş yok",
    emptyHint: "Sepete attıklarını “Alışverişi Bitir” ile buraya taşı. Her birini tek dokunuşla listesine geri ekleyebilirsin.",
    /** A shop's card and the line above what it bought; the count never parts from its noun. */
    summary: (finishedAt: string, bought: number) => `${dateTimeLabel(finishedAt)}${tr.common.separator}${bought}\u00a0ürün`,
    /** What a shop's priced items cost (SPEC 3.8); nothing when none was priced, which is not ₺0. */
    spent: (spentMinor: number | null) => (spentMinor == null ? undefined : formatMinor(spentMinor)),
    openHint: "Alınanları gör",
    older: "Daha eski alışverişler",
    total: "Alışverişin toplamı",
    totalHint: "Fişteki tutarı yaz. Boş bırakırsan girilen fiyatların toplamı kalır.",
    addBack: (name: string) => `${name} ürününü listeye geri ekle`,
    addedBack: (name: string) => `${name} listeye eklendi`,
    months: "Son 6 ay",
    month: (start: string) => MONTH.format(new Date(start)),
    /** Every bar read aloud as the eye reads it: the month, and what it cost or that nothing was priced. */
    monthsLabel: (months: readonly { start: string; spentMinor: number | null }[]) =>
      `Son 6 ay: ${months.map((month) => `${MONTH_LONG.format(new Date(month.start))} ${month.spentMinor == null ? "fiyat yok" : formatMinor(month.spentMinor)}`).join(", ")}`,
    aisles: "Bu ay reyonlar",
    aislesLabel: (rows: readonly { name: string; spentMinor: number }[]) => `Bu ay reyonlar: ${rows.map((row) => `${row.name} ${formatMinor(row.spentMinor)}`).join(", ")}`,
  },
  pantry: {
    emptyTitle: "Kiler boş",
    emptyHint: "Evde zaten olanları yukarıdan yaz; alışverişi bitirince sepettekiler de buraya gelir. Azaldıkça eksilt; biten, geldiği listeye döner.",
    add: "Ekle",
    addLabel: "Kilere ürün ekle",
    less: (name: string) => `${name}: bir azalt`,
    finish: (name: string) => `${name} bitti, listeye ekle`,
    /** Said as a product is added (SPEC 12.6), without stopping the add. */
    atHome: (held: readonly { name: string; quantityMilli: number; unit: Unit }[]) =>
      `Evde var: ${held.map((item) => `${item.name} ${formatQuantity(item)}`).join(", ")}`,
    openHint: "Son kullanma tarihini gir",
    expiry: "Son kullanma tarihi",
    clearExpiry: "Tarihi kaldır",
    /** On the row: the day while it is far, how near it is once it is soon (SPEC 12.3). */
    expiresOn: (day: string) => `SKT ${DAY_SHORT.format(localDay(day))}`,
    expiryLeft: (days: number) => (days < 0 ? "Tarihi geçti" : days === 0 ? "Bugün son gün" : `${days}\u00a0gün kaldı`),
    /** The undo bar's line; a list deleted since takes nothing back. */
    finished: (name: string, list: string | null) => (list == null ? `${name} bitti` : `${name} bitti, ${list} listesine eklendi`),
    paste: "Kilere metinden ekle",
    pasteMessage: "Bir listeyi yapıştır: her satır ya da virgül bir ürün, miktarıyla.",
    pasted: (count: number) => `${count} ürün kilere eklendi`,
    another: (name: string) => `Kilere bir ${name} daha eklendi`,
    share: "Kileri paylaş",
    copied: "Kiler panoya kopyalandı",
    remove: "Kilerden çıkar",
  },
  calendar: {
    pick: "Tarih seç",
    previous: "Önceki ay",
    next: "Sonraki ay",
    weekdays: ["Pt", "Sa", "Ça", "Pe", "Cu", "Ct", "Pz"],
    month: (key: string) => MONTH_LONG.format(localDay(`${key}-01`)),
    day: (day: string) => DATE.format(localDay(day)),
  },
  tour: {
    ...shared.tour,
    slides: [
      { title: "Her alışverişe bir liste", body: "Market, pazar, eczane: her yer için ayrı bir liste tut. Rengini ve resmini sen seçersin." },
      { title: "Yazdığın gibi ekle", body: "“2 kg domates, süt ve ekmek” tek satırda üç ürün olur. Söyleyerek de ekleyebilir, bir mesajdaki listeyi yapıştırabilirsin." },
      { title: "Markette tek elle", body: "Aldığını daireye dokunarak ya da sağa kaydırarak sepete at. Satıra dokunursan ödediğin fiyatı yazarsın." },
      { title: "Alışverişi bitir", body: "Sepettekiler Geçmiş'e gider, ne kadar tuttuğuyla. Alınmayanlar listede kalır." },
      { title: "Gital hatırlar", body: "Bir ürünü en son ne zaman, kaça aldığını söyler; fiyat yükseldiyse uyarır, bitme vakti gelen ürünü önerir." },
    ],
  },
  settings: {
    ...shared.settings,
    welcome: (name: string | null) => (name ? `Hoş geldin, ${name}.` : "Gital'a hoş geldin."),
    name: "Adın",
    nameDesc: (name: string | null) => (name ? `${name} · paylaştığın listelerde böyle görünürsün` : "Paylaştığın listelerde görünecek adın"),
    nameMessage: "Paylaştığın listelerdeki herkes seni bu adla görür.",
    stayAwake: "Ekran açık kalsın",
    stayAwakeHint: "Gital açıkken ekran kendiliğinden kararmaz.",
    shoppingNotices: "Alışveriş bildirimleri",
    shoppingNoticesHint: "Listendeki biri alışverişe başlayınca Gital'ın içinde haber verir.",
    syncExplain: "Değişikliklerin önce bu cihazda saklanır. İnternet geldiğinde diğer cihazlarınla ve listeyi paylaştığın kişilerle kendiliğinden eşitlenir.",
    footer: "Gital · Evin alışveriş listesi, hafızası ve istekleri tek yerde.",
  },
  auth: {
    ...shared.auth,
    /** The one greeting over all three forms, so the card does not move between them. */
    welcomeTitle: "Gital'a hoş geldin",
    welcomeBody: "Evin alışveriş listeleri, aldıklarının hafızası ve isteklerin tek yerde.",
    signInSubtitle: "E-posta adresin ve şifrenle listelerine gir.",
    offlineNote: "Listelerin cihazında saklanır, internet yokken de çalışır.",
    /** The three-step picture under the greeting, told for a household's shopping. */
    journeyWrite: "Yaz",
    journeyShop: "Al",
    errSessionExpired: "Oturumun sona ermiş. Yeniden giriş yap; listelerin kaybolmadı.",
    errNotConfigured: "Hesaplar bu sürümde kapalı; listelerin yalnızca bu cihazda.",
    errWorkspaceOwner: "Bu cihazdaki listelerin kime ait olduğu kaydedilemedi. Uygulamayı kapatıp açmayı dene.",
    errWorkspaceReset: "Bu cihazdaki listeler temizlenemedi. Uygulamayı kapatıp açmayı dene.",
    takeOverBody: "Bu cihazda başka bir hesabın buluta gönderilememiş kayıtları var. Devam edersen o kayıtlar ve fotoğraflar kalıcı olarak silinir. O hesabın bulutta duran kayıtlarına bir şey olmaz.",
  },
  /* The KVKK notice. `docs/PRIVACY.md` is its engineering
     source; this is the text a person reads, before an account exists. */
  legal: {
    ...shared.legal,
    updated: "Son güncelleme: 17 Ekim 2026",
    intro: "Bu metin, 6698 sayılı Kişisel Verilerin Korunması Kanunu'nun 10. maddesi uyarınca hazırlanmıştır. Gital'ı kullandığınızda hangi kişisel verilerinizin, hangi amaçla ve hangi hukuki sebeple işlendiğini, kimlere aktarıldığını, ne kadar saklandığını ve Kanunun size tanıdığı hakları açıklar.",

    controllerBody: (name: string, email: string) =>
      `Veri sorumlusu, Gital'ı geliştiren gerçek kişi ${name}'dir. Gital bir şirket bünyesinde yürütülmemektedir; bu nedenle veri sorumlusu temsilcisi bulunmamaktadır. Her türlü talep ve başvurunuz için: ${email}`,

    collectedIntro: "Aşağıdakiler dışında hiçbir kişisel veri işlenmez. Gital'da reklam, analitik, davranış takibi veya hata kaydı toplayan hiçbir bileşen yoktur.",
    collected: [
      "**Kimlik ve iletişim verisi:** E-posta adresiniz ve şifrenizin doğrulama özeti; şifrenin kendisi hiçbir yerde saklanmaz. Gital hesapsız kullanılamadığı için bu veri her kullanıcı için oluşur.",
      "**Alışveriş verisi:** Listeleriniz ve üzerlerindeki ürünler, notlar, miktarlar ve fiyatlar; bitirdiğiniz alışverişler, kileriniz, ürün hafızanız, setleriniz, istekleriniz ve bağlantıları. Bunlar sizin girdiğiniz verilerdir.",
      "**Görsel veri:** Ürünlere ve isteklere eklediğiniz fotoğraflar.",
      "**Paylaşım verisi:** Bir listeyi paylaştığınızda ya da bir listeye katıldığınızda, o listede görünen adınız, rolünüz, bir ürünü sizin eklediğiniz ya da işaretlediğiniz ve o an alışverişte olduğunuz. Bu sonuncusu hiçbir yere kaydedilmez.",
      "**Talep ve şikâyet verisi:** Geri bildirim formuyla gönderdiğiniz mesaj, kategori, ekran görüntüleri, cihazınızın platformu ve uygulama sürümü.",
    ],

    methodBody: "Kişisel verileriniz doğrudan sizden, sizin uygulamaya girdiğiniz, eklediğiniz ve gönderdiğiniz kadarıyla toplanır. Paylaşılan bir listede, diğer üyelerin o listeye girdikleri de size ulaşır. Üçüncü kişilerden veri temin edilmez, satın alınmaz ve herhangi bir veri tabanıyla eşleştirilmez.",

    purposes: [
      "**Hizmetin sunulması, cihazlarınız arasında eşitlenmesi ve seçtiğiniz kişilerle paylaşılması** — kimlik, iletişim, alışveriş, görsel ve paylaşım verisi. Hukuki sebep: KVKK m. 5/2-c, bir sözleşmenin kurulması veya ifasıyla doğrudan ilgili olması.",
      "**Talebinizin karşılanması ve size dönülmesi** — talep ve şikâyet verisi. Hukuki sebep: KVKK m. 5/1, açık rızanız. Formu göndermedikçe bu veri oluşmaz.",
    ],

    transferIntro: "Gital bir hesapla kullanılır; kayıt olmadan kullanılabilen bir sürümü yoktur. Her satır alıcıyı, aktarılan veriyi ve aktarımın ne zaman yapıldığını söyler:",
    transfers: [
      "**Supabase** — barındırma Amazon Web Services, **Frankfurt / Almanya**. Hesap açtığınızda ve her eşitlemede. Aktarılan veri: kimlik ve iletişim, alışveriş, görsel ve paylaşım verisi. Hesap doğrulama ve şifre yenileme e-postalarını Supabase tetikler; e-postaların kendisi Gmail üzerinden gönderilir. Verilerinizin asıl bulunduğu yer burasıdır.",
      "**Paylaştığınız kişiler** — bir listeyi paylaştığınızda o listenin satırları, fotoğrafları, adınız ve kimin neyi eklediği o listenin üyelerine görünür. Kileriniz, hafızanız ve setleriniz kimseye görünmez.",
      "**Google (Gmail)** — Amerika Birleşik Devletleri. Gital'ın e-postalarını gönderen servistir. Şifre yenileme, e-posta doğrulama ve e-posta değişikliği iletilerinde aktarılan veri: e-posta adresiniz ve iletideki tek kullanımlık kod. Geri bildirim gönderdiğinizde aktarılan veri: mesajınız, kategori, ekran görüntüleriniz, size dönülebilmesi için e-posta adresiniz (giriş yapmadan gönderdiyseniz formda yazdığınız adres), cihazınızın platformu ve uygulama sürümü.",
      "**Open Food Facts** — Fransa. Yalnız telefonda bir barkod okuttuğunuzda. Aktarılan veri: barkod numarası ve bağlantı bilgisi; hesabınız ve listeleriniz gönderilmez.",
      "**Bağlantısını eklediğiniz mağaza** — Trendyol, Hepsiburada, Amazon ya da başka bir site. Yalnız telefonda. Bir isteğe bağlantı eklediğinizde telefon, ürünün adı, resmi ve fiyatı için o sayfayı sizin yerinize, görünmeden açar. Hatırlatıcılar açıksa Gital açıkken, sahibi ya da düzenleyicisi olduğunuz koleksiyonlarda fiyatı yazılmış Trendyol, Hepsiburada, Amazon ve n11 bağlantılarını, başka bir üyenin eklediklerini de, en çok altı saatte bir yeniden okur. Mağaza, sayfayı tarayıcınızda açmışsınız gibi bağlantı bilgisini (IP adresi, tarayıcı bilgisi) görür; hesabınız ve listeleriniz gönderilmez.",
      "**GitHub Pages** — Amerika Birleşik Devletleri. Web sürümünü ya da bir davet sayfasını açtığınızda. Aktarılan veri: bağlantı bilgisi (IP adresi, tarayıcı bilgisi).",
      "**Expo (Expo Go)** — Amerika Birleşik Devletleri. Telefonda uygulama açılırken güncelleme sorulduğunda. Aktarılan veri: güncelleme sorgusu ve bağlantı bilgisi.",
    ],
    transferNote: "Türkiye dışına yapılan bu aktarımlar KVKK m. 9 hükümlerine tabidir. Gital hesap açmadan kullanılamadığı için bu aktarımların dışında kalmanın yolu, hesap oluşturmamanızdır. Kayıtlarınız ve fotoğraflarınız yalnız Supabase'e ve paylaştığınız kişilere; Gital'ın gönderdiği e-postalar ve geri bildiriminiz yalnız Google'a (Gmail) gider. Open Food Facts'e, mağazalara, GitHub Pages'e ve Expo'ya kayıtlarınız gitmez; yalnız bağlantı bilginiz, okuttuğunuz barkod ve açılan sayfanın adresi.",

    retention: [
      "**Cihazınızdaki veriler**, çıkış yapana, verileri sıfırlayana ya da uygulamayı kaldırana kadar saklanır.",
      "**Buluttaki veriler ve fotoğraflar**, hesabınızı silene kadar saklanır. Hesabı sildiğinizde kimliğiniz, listeleriniz, fotoğraflarınız ve diğer kayıtlarınız silinir; sahibi olduğunuz paylaşılmış listeler üyeleri için de silinir.",
      "**Başkasının paylaştığı bir listeye** eklediğiniz ürünler o listenin parçasıdır: listeden ayrılsanız ya da hesabınızı silseniz de liste sahibinde kalır.",
      "**Geri bildirim e-postaları**, talebiniz sonuçlandıktan sonra e-posta kutusunda kalır; silinmesini istediğinizde silinir.",
    ],

    selfService: [
      "**Hesabınızı ve buluttaki verilerinizi silmek için:** Ayarlar → Hesabı Sil.",
      "**Belirli kayıtları her cihazınızdan silmek için:** Ayarlar → Verileri Sıfırla.",
      "**Paylaşılan bir listeden çıkmak için:** listenin Kişiler panelinde Listeden ayrıl.",
      "**Yalnız bu cihazı temizlemek için:** Ayarlar → Çıkış Yap.",
    ],

    signUpNotice: "Hesap oluşturduğunda e-postan ve listelerin cihazından çıkıp bulut sunucusunda tutulmaya başlar. Nereye ve neden olduğu Aydınlatma Metni'nde yazıyor.",
  },
  feedback: {
    ...shared.feedback,
    categoryHint: {
      visual: "Bozuk görünüm, kayan hizalama, üst üste binen ya da kesilen yazı.",
      functional: "Basınca tepki vermeyen bir kontrol, açılmayan bir ekran.",
      performance: "Çalışıyor ama yavaş, takılıyor ya da pili tüketiyor.",
      data: "Bir liste, kiler ya da tutar yanlış; bir cihazdan ötekine gitmeyen bir şey.",
      suggestion: "Bozuk bir şey yok; şöyle olsa daha iyi olur.",
      other: "Yukarıdakilerden hiçbiri.",
    },
    privacy: "Yalnızca yazdığın metin, seçtiğin kategori, eklediğin görseller ve hesabının e-posta adresi gönderilir. Listelerinin hiçbiri gitmez.",
  },
  sharing: {
    ...shared.sharing,
    errNotOwner: "Liste henüz sunucuya ulaşmadı. İnternete bağlanınca tekrar dene.",
    errInvite: "Bu davet geçersiz: kullanılmış, süresi dolmuş ya da liste silinmiş olabilir.",
    errOtherHousehold: "Başka bir evin kilerindesin. Önce o evden ayrıl.",
    errHasHousehold: "Kilerinde başkaları var. Başka bir eve katılmak için önce onları çıkar.",
    errUpdate: "Bu davet için Gital'ın yeni sürümü gerekiyor. Uygulamayı güncelleyip tekrar dene.",
    errAlreadyIn: "Bu kişi zaten içeride. Eşitlenince yetkisi burada görünür.",
    errNotShared: "Bu kişiyle artık ortak bir listen yok, bu yüzden davet gidemez.",
    open: (name: string) => `${name} kişileri`,
    /** The owner's, whose button shows "Davet et": the name it is called by begins with that word. */
    inviteOpen: (name: string) => `Davet et, ${name} kişileri`,
    fresh: "Yeni",
    freshCount: (count: number) => `${count} yeni`,
    /** SPEC 1.6, on the list the others are shopping. */
    shopping: (names: readonly string[]) => `${names.join(", ")} şu an markette`,
    shoppingCount: (count: number) => (count === 1 ? "Biri şu an markette" : `${count} kişi şu an markette`),
    /** The banner when someone starts a shop on a list this person is in. */
    shoppingNotice: (names: readonly string[]) => `${names.join(", ")} alışverişte`,
    /** Initials, as a row shows them (SPEC 1.5). */
    by: (added: string | null, checked: string | null) =>
      [added ? `${added}\u00A0ekledi` : "", checked ? `${checked}\u00A0aldı` : ""].filter(Boolean).join(", "),
    title: "Kişiler",
    roles: { owner: "Sahibi", editor: "Düzenleyebilir", viewer: "Yalnız görür" },
    alone: "Henüz kimseyle paylaşılmadı.",
    removeTitle: "Kişiyi çıkar",
    removeMessage: (name: string) => `${name} bunu artık görmeyecek. Geri gelmesi için yeni bir davet gerekir.`,
    invite: "Davet et",
    inviteText: (name: string, link: string) => `Gital'da "${name}" listesine katıl: ${link}`,
    leave: (name: string) => `${name} listesinden ayrıl`,
    leaveTitle: "Listeden ayrıl",
    leaveMessage: (name: string) => `${name} tüm cihazlarından kalkar. Geri dönmek için yeni bir davet gerekir.`,
    left: (name: string) => `${name} listesinden ayrıldın`,
    /** The household's Kiler (SPEC 12.13). */
    inviteHousehold: "Kilerine davet et",
    householdInviteText: (link: string) => `Gital'da evimin kilerine katıl: ${link}`,
    leaveHousehold: "Evden ayrıl",
    leaveHouseholdMessage: "Evin kileri tüm cihazlarından kalkar ve boş bir kilerle devam edersin. Geri dönmek için yeni bir davet gerekir.",
    leftHousehold: "Evden ayrıldın",
    viewOnly: "Bunu yalnız görebilirsin; değiştiremezsin.",
    /** An empty list or collection to someone who can only look: the hint to write above would point at a field they do not have. */
    emptyToViewer: "Düzenleyebilenler ekledikçe burada görünecek.",
    join: "Davetle katıl",
    /** Beside the join button's mark in a tab's header, where "Davetle katıl" would squeeze the title. */
    joinShort: "Katıl",
    /** What the link is to, asked before it is spent (SPEC 1.4). */
    invitedTo: (inviter: string, kind: "shop" | "wish" | "pantry", name: string) =>
      `${inviter || "Biri"} seni ${kind === "pantry" ? "evinin kilerine" : kind === "wish" ? `“${name}” istek koleksiyonuna` : `“${name}” listesine`} davet ediyor.`,
    joinBody: "Katılınca tüm cihazlarına gelir.",
    joinPantryBody: "Katılınca evin kilerini birlikte görür ve düzenlersiniz.",
    bring: "Kilerimdekileri de getir",
    bringHint: (count: number) => `Kilerindeki ${count} ürün evin kilerine eklenir.`,
    bringNone: "Boş katıl",
    bringNoneHint: "Kilerindekiler silinir; evin kileriyle devam edersin.",
    bringChoice: "Kilerindekiler",
    joinLinkInvalid: "Bu bir Gital davet bağlantısı değil.",
    joinedLater: "Katıldın; liste bağlantı gelince görünecek.",
    clipboardMessage: "Panoda bir davet bağlantısı var. Açmak ister misin?",
    clipboardOpen: "Aç",
    /** One person's access to what this person owns, and the offers it sends (SPEC 1.4). */
    openPerson: (name: string) => `${name}: yetkiler`,
    personHint: (name: string) => `${name} içinde olmadığı yere davet olarak gider; kabul ederse katılır.`,
    personNothing: "Paylaşabileceğin bir listen yok.",
    access: (name: string) => `${name} için yetki`,
    accessNone: "Yok",
    member: "İçinde",
    offered: "Davet gönderildi, cevap bekleniyor",
    offers: "Davetler",
    declined: "Davet reddedildi",
  },
  sync: {
    ...shared.sync,
    errReauth: "Eşitlemek için yeniden giriş yapman gerekiyor. Listelerin bu cihazda duruyor.",
    errNetwork: "İnternete bağlanılamadı. Bağlanınca listelerin kendiliğinden eşitlenecek.",
    // A dead letter can name a table a newer build added; `record` is its fallback.
    tables: {
      lists: "Liste",
      shops: "Alışveriş",
      items: "Listedeki ürün",
      wishes: "İstek",
      wish_links: "İstek bağlantısı",
      products: "Ürün",
      sets: "Set",
      set_items: "Setteki ürün",
      pantry_items: "Kilerdeki ürün",
      pantry_moves: "Kiler hareketi",
      settings: "Ayar",
      photos: "Fotoğraf",
    } as Record<string, string>,
  },
  /** The waiting page, one per account operation, each named. */
  operation: {
    ...shared.operation,
    delete: { title: "Hesap siliniyor", body: "Hesabın, listelerin ve fotoğrafların kalıcı olarak kaldırılıyor" },
  },
  account: {
    ...shared.account,
    signOutDescription: "Bu cihazdaki oturum kapanır; hesabın ve buluttaki listelerin korunur.",
    freezeSignatureDescription: "Hesabın geçici olarak askıya alınır; listelerin korunur ve tekrar girişte yeniden açılır.",
    deleteSignatureDescription: "Hesabın, listelerin, geçmişin ve isteklerin geri döndürülemeyecek şekilde silinir.",
    deleteBody: "Hesabın, bütün listelerin, geçmişin, isteklerin ve fotoğrafların hem bu cihazdan hem sunucudan kalıcı olarak silinir. Bu geri alınamaz.",
    deleteWipeFailed: "Hesabın silindi, ama bu cihazdaki listeler temizlenemedi. Bu cihazda bir sonraki girişte temizlenecekler.",
    freezeBody: "Listelerin, geçmişin ve isteklerin silinmez. Bu cihazdan çıkış yapılır; diğer cihazlarında hesap, şifrenle yeniden açılana kadar kilitli kalır. Yeniden giriş yapınca hesabın açılır.",
  },
  dataReset: {
    ...shared.dataReset,
    scope: {
      lists: "Listeler",
      history: "Geçmiş",
      wishes: "İstekler",
      products: "Ürünler",
      sets: "Setler",
      pantry: "Kiler",
    },
    scopeHint: {
      lists: "Alışveriş listelerin, üzerlerindekiler ve bitirdiğin alışverişleri.",
      history: "Bitirdiğin alışverişler ve aldıkların; listeler ve üzerlerinde bekleyenler kalır.",
      wishes: "İstek koleksiyonların, istekler ve bağlantıları.",
      products: "Yıldızladığın ürünler, eklediğin ürünler ve reyon değişikliklerin.",
      sets: "Hazır setlerin ve içindekiler.",
      pantry: "Kilerdeki ürünler ve miktarları. Bir evin kileriyse evdeki herkes için silinir.",
    },
    /** SPEC 12.13: the household's Kiler is its owner's to reset. */
    pantryHousehold: "Evin kilerini yalnız sahibi sıfırlayabilir. Sen evden ayrılabilirsin.",
  },
  clipboard: {
    title: "Panoda bir bağlantı var",
    message: "İsteklerine ekleyeyim mi?",
    pasteMessage: "Kopyaladığın bağlantıyı buraya yapıştır, isteklerine ekleyeyim.",
    add: "İsteklere ekle",
    /** The collection a link starts when there is none yet. */
    collection: "İsteklerim",
  },
  barcode: {
    scan: "Barkod okut",
    looking: "Ürün aranıyor…",
    title: "Okunan ürün",
    found: (brand: string | null) =>
      brand ? `Open Food Facts'te ${brand} markasıyla buldum. Adını düzeltebilirsin.` : "Open Food Facts'te buldum. Adını düzeltebilirsin.",
    unknown: "Bu barkodu tanımadım. Adını yaz, listene ekleyeyim; fotoğrafını ürüne dokunup ekleyebilirsin.",
    offline: "Ürünü arayamadım, bağlantı yok gibi. Adını yaz, listene ekleyeyim.",
    add: "Listeye ekle",
    denied: "Kamera izni verilmedi. Telefonun ayarlarından Gital'a kamera izni verebilirsin.",
    failed: "Barkod okuyucu açılamadı.",
  },
  reminders: {
    title: "Hatırlatıcılar",
    hint: "Alışveriş gününde, kilerdeki bir tarih yaklaşınca, bir ürün bitmiş olabilecekken ve bir isteğin fiyatı düşünce telefonuna bildirim gelir.",
    denied: "Bildirim izni verilmedi. Telefonun ayarlarından Gital'a bildirim izni verebilirsin.",
    day: "Alışveriş günü",
    noDay: "Yok",
    /** From Monday, as a Turkish week starts; each with `Date.getDay`'s number. */
    weekdays: [[1, "Pzt", "Pazartesi"], [2, "Sal", "Salı"], [3, "Çar", "Çarşamba"], [4, "Per", "Perşembe"], [5, "Cum", "Cuma"], [6, "Cmt", "Cumartesi"], [0, "Paz", "Pazar"]] as const,
    time: "Saat",
    shoppingTitle: "Bugün alışveriş günü",
    shoppingBody: (lists: readonly { name: string; open: number }[] | null) =>
      lists == null ? "Listelerine bir göz at." : lists.length === 0 ? "Listelerin boş; eklenecek bir şey var mı?" : lists.map((list) => `${list.name}: ${list.open} ürün`).join(" · "),
    expiryTitle: "Son kullanma tarihi",
    wishTitle: "İstek tarihi",
    expiryBody: (name: string, days: 0 | 1) => `${name} için ${days === 1 ? "yarın" : "bugün"} son gün.`,
    restockTitle: (name: string) => `${name} bitmiş olabilir`,
    restockBody: (list: string) => `${list} listesine eklemek ister misin?`,
  },
} as const;
