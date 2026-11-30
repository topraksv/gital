/**
 * The price search's strings (SPEC 7.9), apart from `./tr` because only the phone shows them: Metro does not
 * tree-shake, and `tr` is in the web's entry bundle, which carries nothing of the search.
 */

import { formatMinor } from "../domain/money";
import { tr } from "./tr";

export const prices = {
  search: tr.wishes.searchStores,
  searchHint: (stores: number) => `Hepsiburada, Amazon ve ${stores} mağazaya telefonundan bakar.`,
  searching: "Mağazalara bakılıyor…",
  /** No count for a typed name: its listings are not results until they are sorted into models. */
  progress: (looked: number, asked: number, found?: number) => tr.common.joined(`${looked}/${asked} mağaza`, found === undefined ? undefined : `${found} sonuç`),
  show: (stores: number) => (stores > 0 ? `Fiyatları Gör · ${stores} mağaza` : "Sonuçları Gör"),
  again: "Yeniden ara",
  none: "Başka mağazada aynısı bulunamadı.",
  unreachable: tr.auth.errNetwork,
  vague: 'Mağazalarda aramak için isteğin adına ürünün türünü ("buharlı temizleyici") ya da markasını ve modelini ("Karcher SC 3") yaz.',
  showModels: (count: number) => `Modelleri Gör · ${count}`,
  noModels: "Bu adla satılan bir model bulunamadı. Adı daha belirgin yazıp yeniden ara.",
  modelsHint: (count: number) => `${count} model bulundu, en çok mağazada satılan üstte. Birine dokununca o modelin fiyatlarına bakılır.`,
  modelDetail: (stores: number, offers: number) => `${stores} mağazada · ${offers} ilan`,
  cheapestShort: "en ucuz",
  from: (price: string) => `en ucuz ${price}`,
  openModel: "Bu modelin fiyatlarına bakar",
  backToModels: "Modellere Dön",
  title: "Fiyatlar",
  looked: (name: string, stores: number) => tr.common.joined(name, `${stores} mağazaya bakıldı`),
  cheapest: "En ucuz",
  freeShipping: "Kargo bedava",
  saving: (minor: number) => `Bağlantından ${formatMinor(minor)} daha ucuz`,
  tabs: { same: (count: number) => `Aynı ürün · ${count}`, similar: (count: number) => `Benzer · ${count}` },
  tabsLabel: "Sonuçlar",
  sameHint: "Aynı ürünü satanlar, en ucuzu üstte. Eklediğin mağaza isteğin bağlantılarına girer.",
  similarHint: "Aynı ürünün başka seçeneği: renk, beden, kapasite ya da garanti farkı. İsteğine eklenmez; sayfasını açıp bakabilirsin.",
  sameEmpty: "Aynı ürün başka mağazada bulunamadı. Benzer seçeneklerine bakabilirsin.",
  similarEmpty: "Benzer bir ürün bulunamadı.",
  mine: "Senin bağlantın",
  add: (shop: string) => `${shop} bağlantısını isteğe ekle`,
  added: (shop: string) => `${shop} isteğe eklendi`,
  open: (shop: string) => `${shop} sayfasını aç`,
  weak: (count: number) => `Başka modeller · ${count}`,
  hidden: (count: number) => `Başka ürün, parça ya da aksesuar olan ${count} ilan gösterilmedi.`,
  dropTitle: (wish: string) => `${wish} ucuzladı`,
  dropBody: (shop: string, fromMinor: number, toMinor: number) => `${shop}: ${formatMinor(fromMinor)} → ${formatMinor(toMinor)}`,
};
