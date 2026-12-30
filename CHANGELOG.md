# Değişiklik Kaydı

Her sürümde neyin değiştiği, en yeni üstte. Sürüm numarası `app.json`
içindeki `expo.version`'dır; yeni bir yetenek küçük sürümü, bir düzeltme yamayı,
senden bir şey yapmanı isteyen değişiklik büyük sürümü artırır.

Notlar kısa tutulur: ne değişti, tek cümle. Sebebi ve ölçümü commit'te.
`scripts/release-notes.mjs` bir bölümü etiketinin GitHub sürüm notuna çevirir;
bölümü olmayan sürüm yayımlanamaz.

## 2.2.0

### Minor Changes

- Uygulamanın işareti canlı: yaprağı hafifçe sallanıyor, dokununca ve eşitleme bitince karşılık veriyor. "Canlı zemin" kapalıyken duruyor.
- Silinen ya da seninle paylaşımı biten bir liste, koleksiyon ya da alışveriş bunu kendi sayfasında söylüyor. Önceden seni sessizce başka bir sayfaya atıyordu.
- Bağlantıyla gelen daveti "Reddet" ile kapatabiliyorsun. Geçersiz bir davetin altında "Listeler" düğmesi var.
- Geçmişten listeye eklediğin ürünü "Geri Al" ile çıkarabiliyorsun, hangi listeye eklendiği de yazıyor.
- Acil, bulunamadı, öncelikli, yeni ve tarihi yaklaşan ürünler renkli birer etiketle gösteriliyor.
- Ürün paneli kısaldı: ad, miktar, acil ve bulunamadı önde, not, fotoğraf, reyon ve liste "Ayrıntılar" altında. Notu ya da fotoğrafı olan ürün açık geliyor.
- Listelerini sıralarken yukarı ve aşağı düğmeleri var.
- Ayarlar'daki "Bekleyen Kayıtlar" satırı kaç kayıt olduğunu söylüyor.
- Kaydeden ve gönderen büyük düğmeler iş sürerken halkaya dönüşüyor, bitince yeniden açılıyor.

### Patch Changes

- Telefonda tema ya da renk paleti değişince ekran takılmıyor: bastığın anda daire açılıyor, sayfa altında değişip yumuşakça geliyor.
- Açılışta sepetin örülmesi telefonda takılmadan akıyor.
- Kiler'deki kişiler "İçinde" ve "Sahibi" diye yazıyor. "Düzenleyebilir" Kiler için bir şey anlatmıyordu.
- Liste seçerken listenin kendi resmi adının yanında görünüyor.
- Yeşillik artık yeşil yaprak resmini kullanıyor.
- Dar ekranda hızlı ekleme satırının artı düğmesi kesilmiyor.

## 2.1.0

### Minor Changes

- Uygulamanın işareti yeniden çizildi: simgesi, açılışı, girişteki ve ayarlardaki hâli yeni. Rengi her palette Amber. Açılışta G harfi biçimindeki sepet örülüyor, yaprağı açılıyor.
- Telefonda tema ya da renk paleti değişince yeni görünüm, bastığın kutudan daire gibi açılıyor.
- Bir satırı silmek ya da işaretlemek için kaydırınca işlemin rengi satırı boydan boya geçiyor, iş ondan sonra yapılıyor. Önceden parmağını kaldırdığın anda yapılıyordu.
- Açılan bir pencere kapanırken sönerek iniyor, arkadaki sayfa yerine yumuşakça geliyor. Önceden ikisi de bir anda değişiyordu.
- Tanıtım turunda adımlar yana kayarak geçiyor, pencere boy değiştirmiyor.
- Hesap Güvenliği'nde "Cihazlar" bölümü kalktı. Eşitleme kartı Ayarlar'da "Hesap ve Güvenlik" altında duruyor.

### Patch Changes

- Kiler'in kataloğundaki set düğmesi "Buradakilerden Set Yap" diyor. Önceden Kiler'de de "Bu Listeden" yazıyordu.
- Expo Go'da başka bir uygulamadan geçince ya da aynı uygulamaya yeniden girince arkadaki canlı zemin görünüyor. Önceden Expo Go tamamen kapatılana kadar düz renk kalıyordu.

## 2.0.0

### Minor Changes

- Ayarlar'da tema ve renk paleti, ekranın küçük resmini gösteren kutulardan seçiliyor. Paletler Amber, Petrol ve Adaçayı; Servi kullanıyorsan uygulama Adaçayı ile açılıyor.
- Ekranların arkasına yavaşça hareket eden bir zemin geliyor, kartlar cam gibi görünüyor. Ayarlar'da "Canlı zemin" hareketi durduruyor, "Saydamlığı azalt" kartları düz renkle çiziyor.
- Yazılar büyüyor ve cihazın kendi yazı tipiyle gösteriliyor.
- Art arda silinen kayıtların her biri kendi "Geri Al" çubuğunu alıyor. Çubuktaki çizgi kalan süreyi gösteriyor.
- Hesap silmek ve Bekleyen Kayıtlar'da bir kayıttan vazgeçmek için düğmeyi basılı tutman gerekiyor.
- Hesap makinesi ve takvim ayrı bir pencerede değil, alanın altında açılıyor.
- Bir listeye davet tek basışla hazırlanıyor: bağlantı oluşunca paylaşma ekranı kendiliğinden açılıyor.
- Geçmiş'teki aylık çubuklar ve ürünün fiyat çizgisi, parmakla ya da klavyeyle gezilerek okunuyor. Seçilen ay ve tutarı grafiğin üstünde yazıyor.
- Biten alışverişin fişi, toplamı ve hesap makinesi tek kartta, ürünlerin üstünde duruyor.
- Ürün ve Kiler panellerinde miktar eksi ve artı düğmeleriyle değişiyor.
- Bütün alanların adı üstünde yazıyor, alan dolunca da görünüyor.
- Alttaki çubukta seçilen her simge kendi hareketini yapıyor. Seçili sekmenin arkasındaki yuvarlak sekmenin adına göre genişliyor.
- E-posta alanı "@" yazınca gmail.com, hotmail.com, outlook.com ve icloud.com'u öneriyor.
- Düğmelerin, başlıkların ve menü satırlarının yazısında kelimeler büyük harfle başlıyor ("Giriş Yap", "Geri Bildirim").
- Geri Bildirim'de konular iki sütunda duruyor, bölüm adları başlık gibi büyük yazılıyor.

### Patch Changes

- Fiyat alanına noktasıyla yazılan "1.234,56" olduğu gibi kalıyor. Önceden noktadan sonrası kuruş sayılıyor, alanda 1,23 kalıyordu.
- Fiyat alanına yapıştırılan "45.90" 45,90 olarak okunuyor. Önceden 4.590 oluyordu.
- Edge'de şifre alanında tek göz düğmesi var. Önceden tarayıcının kendi düğmesi de görünüyordu.
- Tema seçimi görünümü değiştirmediğinde (açık telefonda "Sistem"den "Açık"a) telefonda ekranın üstünde soluk bir örtü kalmıyor.
- Kiler'de bir ürünün panelini kaydetmeden kapatınca değişiklikler sessizce kaybolmuyor, önce soruluyor.
- Davet bağlantısı hazırlanırken rol değiştirilemiyor. Önceden bağlantı, ekranda seçili görünenden başka bir rol taşıyabiliyordu.

## 1.9.2

### Patch Changes

- Fiyat aramasında "7,25 ml", "1.25 kg" gibi ondalık ölçüler artık 25 olarak okunmuyor.
- Fiyat aramasında aynı ölçünün farklı yazılışları aynı sayılıyor: "1.000 ml" ile "1000 ml", "2.200 W" ile "2200 W", 1 kg ile 1000 g.
- Fiyat aramasında gram, kilogram, litre ya da mililitresi farklı ürünler (200 gr ile 100 gr, 1 lt ile 500 ml) artık aynı ürün sayılmıyor.
- Fiyat aramasında milimetreyle yazılan ölçüler ("600x300 mm") santimetreye çevriliyor ve aynı ürünün cm ile yazılmış ilanıyla eşleşiyor.
- Fiyat aramasının mağazalara yazdığı ondalık ölçü "7,5 ml" biçiminde, virgülle gidiyor.
- Bir isteğe yazılıp + ile eklenmemiş bağlantı, Kaydet'e basınca artık kaybolmuyor, kaydediliyor.
- "Bunu mu demek istediniz" sorusu açıkken listeden çıkılırsa yazılanlar artık kaybolmuyor, yazıldığı gibi ekleniyor.
- Eşitleme sürerken bir listeden ayrılınca ayrılma artık kaybolmuyor. Liste, sunucu ayrılmayı duyduktan sonra cihazdan kalkıyor.
- Sunucunun kabul etmediği bir fotoğrafın ürünü, uygulama yeniden açıldıktan sonra da "yalnız bu cihazda" uyarısını gösteriyor.
- "Bekleyen Kayıtlar"da vazgeçilen bir fotoğrafın satırındaki uyarı, uygulama yeniden açılmayı beklemeden kalkıyor.
- Listeden silinen ya da başka listeye taşınan ürünün fotoğrafını eski listenin üyeleri artık göremiyor.
- Oturum başka bir cihazdan kapatıldıktan hemen sonra yeniden giriş yapınca, cihazdaki temizlik artık yeni girişin kayıtlarını silmiyor.
- Oturum kapatılırken cihaz temizlenemezse hatırlatmalar artık silinmiyor, eşitleme kaldığı yerden sürüyor.
- Hatırlatmaları ya da oturumu kapatınca bildirim alanında duran hatırlatmalar da siliniyor.
- İnternet yokken şifre doğrulaması artık deneme sayılmıyor. Bağlantı gelince doğru şifre beklemeden kabul ediliyor.
- Hesabını sildikten sonra bu cihazda açılan bir sonraki hesap artık senin tercihlerini devralmıyor.
- Gizlilik bildirimi, düzenleyicisi olduğun koleksiyonlarda fiyat takibinin başka üyelerin eklediği bağlantıları da okuduğunu açıkça yazıyor.

## 1.9.1

### Patch Changes

- Açılışta G harfi çizilirken görülen kesintiler giderildi; harf baştan sona tek akışla çiziliyor.
- Barkod tarandıktan sonra zayıf bağlantıda yanıt yarıda kalırsa uygulama beklemede takılmıyor: birkaç saniye sonra bağlantı sorunu söyleniyor ve yeni barkod taranabiliyor.

## 1.9.0

### Minor Changes

- Hesap Güvenliği sayfasında "Cihazlar" kartı: hesaba giriş yapılan cihazlar ve son girişleri görünüyor; "Diğer Cihazlarda Oturumu Kapat" ile kaybedilen ya da artık kullanılmayan bir cihazdaki oturum kapatılabiliyor.

### Patch Changes

- Fiyat aramasında hiçbir mağazaya ulaşılamayınca "başka mağazada bulunamadı" yerine bağlantı hatası yazıyor.
- Hesaptan çıkınca, önceki hesabın yarım kalan fiyat okuması yeni hesaba bildirim göndermiyor.
- Katalogdaki ürün resimleri daha keskin; büyük ekranlarda bulanık görünmüyor.
- Açılıştaki logo çizimi daha akıcı; çizimin sonunda bir an görünen ince beyaz şerit giderildi.
- Buluta yüklenemeyen bir fotoğrafın yalnız bu cihazda durduğu, fotoğrafın yanında yazıyor.

## 1.8.9

### Minor Changes

- İsteğin panelinde "Diğer Mağazalarda Ara": telefon ürünün cinsini satan mağazalara bakar, aynı ürünü en ucuzu üstte gösterir; "+" ile bağlantı olarak eklenir. Bağlantısı olmayan istekte adıyla satılan modeller listelenir; birine dokununca o modelin fiyatlarına bakılır.
- Hatırlatıcılar açıksa, bir isteğin bağlantısındaki fiyat düşünce telefona bildirim gelir; fiyatlar Gital açıldığında, en çok altı saatte bir okunur.
- Bilgisayarda gital uygun fiyat eklentisi kuruluysa, web'deki istek panelinden de "Diğer Mağazalarda Ara" ile eklentide arama açılır.

### Patch Changes

- Bir isteğin bağlantısındaki sayfa, eklentinin okuyucusuyla okunur: istek mağazanın uzun başlık cümlesiyle değil ürünün adıyla, Amazon'un büyük resmiyle kaydolur; başka para birimindeki fiyat atlanır.
- Açılışta logo çizilirken görülen kısa takılma giderildi; ilk ekran artık çizim bittikten sonra hazırlanıyor.
- Expo SDK 58'in son düzeltme sürümleri kuruldu; web'de arkada kalan ekran artık dokunuş ve klavye odağı almıyor.

## 1.8.8

### Patch Changes

- Bulutun kalıcı olarak kabul etmediği bir fotoğraf artık eşitlemeyi ve çıkışı bekletmiyor; hangi ürünün fotoğrafı olduğuyla "Bekleyen Kayıtlar"da görünüyor, oradan yeniden denenip bırakılabiliyor.
- Girişte düğmeye iki kez dokununca hesap devralma sorusu iki kez açılmıyor.
- Açılış ekranı, seçili renk paletine geçerek açılıyor; başka palet seçenlerde renk sıçraması olmuyor.
- Hesap silindikten sonra başka bir cihazın yüklediği fotoğraflar da buluttan en geç bir gün içinde siliniyor.

## 1.8.7

### Patch Changes

- Bu cihazda başka bir hesabın gönderilmemiş kayıtları dururken yeni hesapla giriş yapılınca artık ne silineceği söylenip soruluyor; onaylanırsa giriş yapılıyor. Eskiden o hesap geri gelemiyorsa cihaz kilitli kalıyordu.
- Güncellemeden sonra bekleyen kayıtlar yeniden gönderilirken, o sırada başka cihazda yapılmış daha yeni değişikliğin üstüne artık yazılmıyor.

## 1.8.6

### Patch Changes

- Çıkış yaparken sunucunun kabul etmediği kayıtlar ve henüz yüklenmemiş fotoğraflar için de önce soruluyor; eskiden sorulmadan siliniyorlardı.
- Çıkıştan önce bekleyen fotoğraflar da gönderiliyor.
- Hesap dondurulamayınca çıkan uyarı, gönderilemeyen kayıtların Ayarlar'da nerede görüleceğini de söylüyor.

## 1.8.5

### Patch Changes

- Silinmiş ya da paylaşımdan çıkarıldığın bir listeyi, koleksiyonu veya alışverişi bağlantıyla açınca boş ekran yerine "artık yok" yazıyor; yüklenirken bu yazı görünmüyor.

## 1.8.4

### Patch Changes

- Uygulama Expo SDK 58'e geçti: telefonda Expo Go'yu güncellemen gerekiyor (App Store'da 58.0.5 ve sonrası).
- Ortak bir listede yapılan değişiklik, uygulama açılır açılmaz diğer cihaza anında düşüyor; açılıştaki ilk saniyelerde gelen değişiklik artık kaçmıyor.
- İlk açılış turu açılış logosunun üstünde açılmıyor; logo bitince geliyor.

## 1.8.3

### Patch Changes

- Giriş ekranında "Hesap oluştur" bağlantısı "Şifremi unuttum"un üstünde; kod e-postası gelmezse gereksiz (spam) klasörüne bakman hatırlatılıyor.
- Çıkış soru sormadan yapılıyor; gönderilmemiş değişiklik varsa uyarıyor.
- Kaydet düğmeleri eksik alanda sönmüyor; dokununca eksik ad ya da geçersiz fiyat kırmızıyla gösteriliyor.
- Açılış logosu Expo Go'da da yalnız ilk açılışta ve bir kez çiziliyor.
- İç düzen: liste, kiler ve istek listesindeki ekleme satırı tek bileşen; veritabanı, cihaz deposu ve paylaşma için testler eklendi.

## 1.8.2

### Patch Changes

- Kayıt onayı, şifre sıfırlama ve e-posta değişikliği bağlantıyla değil, e-postana gelen 6 haneli kodla yapılıyor; kodu uygulamaya yazıyorsun.
- E-posta değişikliğinde şu anki ve yeni adresine birer kod geliyor; ikisini de Hesap ve Güvenlik'te aynı karta yazıyorsun. Yanlış yazılan kodun hangi adrese ait olduğu söyleniyor, doğru olan saklanıyor.
- Hesap ve Güvenlik'te "Şifremi unuttum" kodu ve yeni şifreyi aynı kartta istiyor; kodu tekrar isteyebilir ya da vazgeçebilirsin.
- iOS ve Android'de şifre ve kod alanları klavyenin üstünde otomatik doldurma öneriyor.
- Daha çok ürünün kendi resmi var.
- Açılış ekranında logo bir kez çiziliyor; önce sabit hâli görünüp sonra yeniden çizilmiyor.
- Gizlilik bildirimi, hesap e-postalarında bağlantı yerine kod gittiğini yazıyor.

## 1.8.1

### Patch Changes

- Kayıt onayı ve e-posta değişikliği bağlantısını bir e-posta tarayıcısı açınca bağlantı harcanmıyor; açılan uygulama sonucu gösteriyor.
- Süresi dolmuş şifre sıfırlama bağlantısı açık bir hata gösteriyor.
- Geri bildirim sınırı aynı anda gönderilen isteklerde aşılamıyor.
- Boş gövdeli bir geri bildirim isteği sunucu hatası vermiyor.
- Web'de boyutunu bildiren bir fotoğraf indirilmeden önce denetleniyor.
- Birkaç ekranda veriler hazır olmadan içerik gösterilmiyor.
- Hesap silme cihazda yarıda kalırsa, cihazda giriş yapan sonraki hesap silinen hesabın listelerini devralmıyor.
- E-posta bağlantısı internet yokken açılırsa harcanmıyor; internet gelince sayfa yenilenebiliyor.

## 1.8.0

### Minor Changes

- Listelerin sırasını kendin belirleyebiliyorsun; sıra her cihazında aynı kalıyor.
- Giriş yapmadan da geri bildirim gönderebiliyorsun; yanıt yazdığın e-postaya geliyor.
- Yeniden alma önerisine "şimdi değil" diyebiliyorsun; o ürün bir dahaki alınışına kadar o listede önerilmiyor.

### Patch Changes

- Bozulan yerel veritabanı yeniden kuruluyor; uygulama açılışta takılı kalmıyor.
- Uygulama ikinci bir sekmede açılınca ilk sekme kapanana kadar bekliyor, sonra kendiliğinden açılıyor.
- Ortak listelerde düzelttiğin adın, eşitlemeden sonra eski hâline dönmüyor.
- Ürün panelinde yalnız değiştirdiğin alan kaydediliyor; başka cihazın aynı anda yaptığı değişiklik ezilmiyor.
- İşaretlemeyi ve işareti kaldırmayı geri alabiliyorsun.
- Geçmiş uzun olunca sayfa sayfa yükleniyor.
- Silinen listeler bir hafta sonra cihazdan da temizleniyor.
- Bir hatırlatıcıya dokununca ilgili ekran açılıyor.
- "Üç" gibi sayı sözcükleri ürün adında kalıyor, miktara çevrilmiyor.
- Uzun sayfalarda başlık kayarken üstte kalıyor; Android'de klavye açılınca sekme çubuğu gizleniyor.

## 1.7.2

### Patch Changes

- İlk eşitleme sürerken Listeler, İstekler, Geçmiş ve Kiler "henüz bir şey yok" demiyor; gelecek kartların yerini gösteriyor.
- Bitir'e basıldığı anda işaretlenen ürün de kutlama kartındaki toplama giriyor.
- Bir ortak üyenin bitirdiği alışveriş, aldıkları ondan sonra gelse de Geçmiş'te doğru sayıyla görünüyor.
- Kiler'de zaten olan bir ürün yeniden eklenince "bir tane daha eklendi" deniyor; hazır set kartlarında uzun adlar kesilmiyor.
- Güncellemeden sonraki ilk eşitlemeden önce yapılan bir düzenleme, başka bir cihazın eklediği fiş fotoğrafını silmiyor.
- Aynı anda yazılmış çok sayıda kayıtta eşitleme takılıp kalmıyor.
- 1.000.000.000,00 TL'den büyük fiyat yazılamıyor; önceden cihazda kalıp hiç eşitlenmiyordu.
- Bir isteğin bağlantıları yalnızca kendi koleksiyonundan geliyor.
- Bir listenin sahibi başka birini ikinci sahip yapamıyor; bir fotoğraf başkasının kaydına taşınamıyor.

## 1.7.1

### Patch Changes

- Logo yalnızca uygulama açılırken kendini çiziyor; giriş ekranında ve Ayarlar'da sabit duruyor.
- Girişten sonraki ilk eşitleme kısaldı: tablolar tek tek değil aynı anda isteniyor.
- Çıkış ve hesap silme daha çabuk bitiyor.

## 1.7.0

### Minor Changes

- Uzun basınca seçim: listeler, koleksiyonlar, bir listenin ürünleri, bir koleksiyonun istekleri ve Kiler'de birden çok satır seçilip tek seferde siliniyor; Geri Al hepsini geri getiriyor.
- Bir listenin kişilerinden birine dokununca yetki sayfası açılıyor: sahip olduğun her liste, koleksiyon ve Kiler için Yok, Görür ya da Düzenler. İçinde olmadığı yere davet uygulamanın içinden gidiyor, Listeler'de görünüyor, kabul ya da reddediliyor; yalnız zaten ortak bir listen olan kişiye.
- Listendeki biri ürün işaretlemeye başlayınca "X alışverişte" uyarısı çıkıyor; Ayarlar'dan kapatılıyor. Yeni bir veri gitmiyor, işaretlerden çıkarılıyor.
- Katalogda arama.
- Geçmişte fişin toplamı ve fotoğrafı tek kartta; fiş tam ekran açılıp iki parmakla ya da çift dokunarak yakınlaştırılıyor.
- Açılışta Gital'ın logosu kendini çiziyor; Ayarlar günün saatine göre adınla selamlıyor; alışveriş bitince kutlama küçük bir kartta.

### Patch Changes

- Ekran geçişlerinde kenarlarda beyaz görünmüyor.
- "Önceki giriş" bu cihazın son açılışını da hesaba katıyor ve açılış iki kez sayılmıyor.
- Favoriler ve Setler'de aralıklar ve düğme hizalandı; sekme başlığındaki davet düğmesi simgesiyle "Katıl" diyor.
- Bir davet gidemediğinde nedeni doğru söyleniyor: kişi zaten içeride ya da artık ortak bir listeniz yok.
- Ekran okuyucu kaydırarak işaretlemeyi "sepete at" ve "sepetten çıkar" diye okuyor.

## 1.6.0

### Minor Changes

- Kiler artık evce paylaşılabiliyor: Kiler'in başlığındaki kişiler düğmesinden davet bağlantısı oluşturuluyor; katılan, aynı kileri görüp düzenliyor. Katılırken kendi kilerindekileri getirmeyi ya da boş katılmayı seçiyor; evden ayrılan ya da çıkarılan boş bir kilerle devam ediyor.
- Davet sayfası daveti tek onayla açıyor: kimin neye davet ettiğini baştan söylüyor, adı sayfada soruyor; web'de giriş yapınca davet kaldığı yerden açılıyor, giriş ekranı bir davetin beklediğini söylüyor.

### Patch Changes

- Bir listeden ayrılmadan hemen önce yapılan değişiklikler artık ayrılmadan önce gönderiliyor; önceden sunucu reddedip siliniyordu.
- Kilerden biten bir ürün, yalnız görüntüleyebildiğin bir listeye geri eklenmiyor.

## 1.5.0

### Minor Changes

- Alışverişi bitirirken bulunamayan bir şey varsa sonraki alışverişte hangi listede olacağı soruluyor; seçilen listede işaretsiz bekliyor ve bitişin geri alınması onu da geri getiriyor.

### Patch Changes

- Yalnız görüntüleyebildiğin bir listeye ya da koleksiyona artık hiçbir şey gönderilmiyor; sunucu reddedip "Bazı kayıtlar bekliyor"a düşürüyordu: ürün taşıma hedefi olarak çıkmıyor, panodaki bağlantı oraya eklenmiyor, geçmiş sayfasında "+", toplam ve fiş değiştirme görünmüyor (fiş yine görülüyor).

## 1.4.2

### Patch Changes

- Eski bir sürümün gönderemeyip "Bazı kayıtlar bekliyor" diye kenara ayırdığı kayıtlar, yeni sürüm açılınca kendiliğinden bir kez daha gönderiliyor; bunun için çıkış yapmak ya da Tekrar Dene'ye basmak gerekmiyor.

## 1.4.1

### Patch Changes

- Bir ürünün penceresinde kamera, bir düğme ya da bir anahtar sonrası çıkan onay veya hata artık iPhone'da ekranı kilitlemiyor; soru, açık pencerenin içinde soruluyor.

## 1.4.0

### Minor Changes

- Fotoğraf alanı yeniden çizildi: ürün, istek ve fişte aynı alan; "Fotoğraf çek" ve "Galeriden seç" büyük karolar, fotoğraf varken kaldırma ve değiştirme görselin köşesinde.
- "Bulunamadı" işaretlenince ne olduğu soruluyor: "Hiçbir şey almadım" ya da "Yerine başka bir şey aldım"; ikincisi yerine alınanı ve ödenen fiyatı ister.
- Ekran, Gital açıkken uygulamanın her yerinde açık kalıyor; ayar yalnız telefonda görünüyor.
- Uzun pencereler (katalog, istek) ekranın tepesine yapışmıyor; tutamaçtan ya da başlıktan aşağı çekince kapanıyor.
- İsteğe eklenen bağlantı okunurken satır "Bilgileri okunuyor…" diyor; ad ve fiyat görselden önce geliyor. Webde eklenen isteğin bilgileri, koleksiyon telefonda açılınca kendiliğinden okunuyor.
- Bir mağazanın paylaş metni ("… https://ty.gl/…") yapıştırılınca içindeki bağlantı bulunuyor, yazı not olarak kalıyor.

### Patch Changes

- Gönderilmeden silinip geri alınan bir kayıt artık "Bazı kayıtlar bekliyor" diye takılı kalmıyor. Daha önce takılanlar için Ayarlar → Bekleyen Kayıtlar → Tekrar Dene.

## 1.3.0

### Minor Changes

- Yeni Gital işareti: sepet örgülü, yapraklı G. Uygulama simgesi, açılış ekranı, web simgeleri ve e-postalar bu işaretle geliyor.
- Giriş ekranında işaret kendini çiziyor; "hareketi azalt" açıksa sabit duruyor.
- Gital bağlantısı bir mesaja yapıştırılınca kendi kartıyla görünüyor.

## 1.2.3

### Patch Changes

- Uygulamanın adı Türkçe ekleri doğru alıyor: "Gital'a hoş geldin", "Gital'da", "Gital'ın".
- Kayıt onayı ve e-posta değişikliği e-postaları, şifre yenilemedeki gibi Gital'ın kendi tasarımıyla gidiyor.

## 1.2.2

### Patch Changes

- Bir alana dokununca klavye alanın altında açılıyor, Helix'teki gibi; yazdığın alanı artık kapatmıyor.
- Onay e-postası gönderilemediğinde kayıt "İşlem tamamlanamadı" yerine e-postanın gönderilemediğini söylüyor.

## 1.2.1

### Patch Changes

- "Davet Bağlantısı Oluştur" bazen hiçbir şey göstermiyordu: adın ve olası hata artık panelin içinde soruluyor ve yazılıyor, bağlantı eşitlemeyi beklemeden geliyor.

## 1.2.0

### Minor Changes

- Bir isteğe Trendyol, Hepsiburada ya da Amazon bağlantısı eklenince telefon sayfayı görünmeden açıyor; ürünün adı, resmi ve fiyatı kendiliğinden geliyor, senin yazdığın hiçbir şeyin üstüne yazılmıyor.

## 1.1.0

### Minor Changes

- Biten bir alışverişin fişinin fotoğrafı, Geçmiş'teki sayfasından çekilip ya da seçilip saklanıyor; listenin her üyesi görüyor.
- Giriş, çıkış, hesap dondurma ve silme sürerken Helix'teki gibi, işlemin adını ve kendi rengini taşıyan, nefes alan bir bekleme ekranı gösteriliyor.
- Hesap ve Güvenlik'teki "Önceki giriş" satırı hangi cihazdan girildiğini de söylüyor ("iPhone · Safari", "bu cihaz"); hesabın bütün cihazları sayılıyor.
- Gital'ın kendi logosu var: alevler içinde hızla giden bir market arabası; uygulama simgesi, web simgeleri ve giriş ekranında alevleri kıpırdayan hâli.
- Yeni bir liste adına göre resmini kendisi seçiyor: "Pazar" sebze, "Eczane" eczane; listenin panelinden yine değiştirilebiliyor.
- İstek koleksiyonu açık istekleri önceliğe, en ucuza ya da en pahalıya göre sıralıyor.
- Kiler bir liste gibi kullanılıyor: sürükleyerek sıralanıyor, mesajdan yapıştırılıyor, katalogdan ya da bir setten dolduruluyor, metin olarak paylaşılıyor ve bir ürün listeye gitmeden panelinden çıkarılabiliyor.
- Kiler ve İstekler de yazarken öneri veriyor: Kiler'de ürünler, İstekler'de daha önce yazılan istekler.
- Alışverişte ekranın açık kalıp kalmayacağı Ayarlar'dan seçiliyor.

### Patch Changes

- Paylaşım güncellemesinden sonra açılan liste sunucuya ulaşmıyordu ve davet "yalnız sahip gönderebilir" diyordu; artık liste gidiyor ve davet bağlantısı çalışıyor.
- Davet tek bir bağlantı: tamamı görünüyor ve listeden paylaşılıyor.
- Ekleme alanı ve düğmeleri her ekranda aynı yükseklikte; Kiler'de bir tane kalan üründe − görünmüyor.
- Dar ekranda Eşitle düğmesi satırının altına kaymıyor, yanında kalıyor.
- Kiler'in katalog düğmesi listedeki gibi + düğmesinin önünde; set düğmesi hangi seti eklediğini söylüyor.

## 1.0.0

### Minor Changes

- Listeler: liste açılıyor, yeniden adlandırılıyor, siliniyor; silme altı saniye geri alınabiliyor; her listenin rengi ve yirmi çizimden bir resmi var.
- Tek alan "2 kg domates, 1,5 lt süt ve ekmek" yazısını miktarlarıyla üç ürün olarak ekliyor; yazarak da söyleyerek de.
- İşaretlenen ürün üstü çizili "Sepette" grubuna iniyor; telefonda sağa kaydırmak işaretliyor, sola kaydırmak siliyor.
- Ürünün paneli not, marka, "Acil", "Bulunamadı", "Yerine: …", fiyat, fotoğraf, reyon, başka listeye taşıma ya da kopyalama alıyor.
- "Alışverişi Bitir" sepettekileri Geçmiş'e taşıyor, alınmayanlar listede kalıyor; bitiş konfeti ve ayın özetiyle kutlanıyor.
- Geçmiş biten alışverişleri, harcananı, altı aylık toplamları ve reyonların payını gösteriyor; her ürün tek dokunuşla listesine dönüyor.
- Yazarken evin daha önce aldıkları ve yaklaşık 350 ürünlük katalog öneriliyor; "sut" Süt'ü, "domtes" Domates'i buluyor.
- Katalog reyon reyon açılıyor; ürünler yıldızlanıyor, "Kahvaltı" gibi setler tek dokunuşla listeye ekleniyor.
- Liste market sırasına göre reyonlara ayrılıyor, sürükleyerek sıralanıyor, metin olarak paylaşılıyor ve yapıştırılan bir mesajı okuyor.
- Fiyat ve toplam Helix'in hesap makinesiyle hesaplanıyor; son alışlardan pahalı bir fiyat işaretleniyor.
- Liste kendi geçmişinden biteni öneriyor ("Süt · 5 günde bir").
- Kiler evde olanı reyon reyon tutuyor: biten alışveriş dolduruyor, − kullanıyor, biten ürün listesine dönüyor; son kullanma tarihi geri sayıyor.
- İstekler koleksiyonlarda tutuluyor: ad ya da Trendyol, Hepsiburada, Amazon bağlantısı; öncelik, tahmini fiyat, birkaç mağazanın fiyatı ve istenen gün.
- Telefonda barkod okutunca ürünün adı, markası ve resmi Open Food Facts'ten geliyor.
- Hatırlatıcılar: haftalık alışveriş günü, kilerde tarihi yaklaşan ürün, bitmiş olabilecek ürün, istenen gün.
- Hesap: e-posta onaylı kayıt, giriş, şifre yenileme, e-posta ve şifre değiştirme, dondurma, veri sıfırlama ve silme; ekranlar Helix'in.
- Listeler, ürünler, setler, kiler ve fotoğraflar hesabın bütün cihazları arasında eşitleniyor; önce cihazda, bağlantı gelince bulutta.
- Liste ve istek koleksiyonu davet bağlantısıyla paylaşılıyor: düzenleyebilir ya da yalnız görür; değişiklikler saniyeler içinde geliyor, kimin eklediği ve aldığı görünüyor.
- Ayarlar tema (Sistem, Açık, Koyu) ve Helix'in üç paletini seçiyor, geri bildirim ekran görüntüleriyle gönderiliyor, tanıtım turu yeniden oynatılıyor.
- Aydınlatma Metni kayıttan, geri bildirimden ve Ayarlar'dan açılıyor; hesap onu kabul etmeden açılmıyor.
- Web uygulaması https://topraksv.github.io/gital/ adresinde; ana ekrana eklenip bağlantısız da açılıyor.
