# Görev: klo.gs arayüzünü yeni tasarıma göre yeniden düzenle

Sen bu repodaki klo.gs (Klogs URL Shortener) uygulamasının frontend'ini, bu paketteki tasarıma birebir uyacak şekilde yeniden düzenleyeceksin. Davranış, API çağrıları, yetkilendirme ve iş kuralları **değişmeyecek**; değişen yalnızca görünüm, yerleşim ve bileşen yapısı.

## Paket içeriği

- `screens/*.html`: Her ekranın statik, tarayıcıda açılabilen referans tasarımı. Görsel kaynak bunlardır; renk, boşluk, font boyutu ve köşe yarıçapı değerlerini buradaki inline stillerden al.
- `DESIGN-TOKENS.md`: Renk, tipografi, boşluk, yarıçap ve bileşen kuralları.
- Bu dosya (`PROMPT.md`): Görev tanımı ve kabul kriterleri.

| Referans dosya | Mevcut sayfa |
|---|---|
| `screens/public-home.html` | `/` (public kısaltma sayfası) |
| `screens/panel-overview.html` | `/app` |
| `screens/panel-links.html` | `/app/links` |
| `screens/panel-link-detail.html` | `/app/links/:id` |
| `screens/panel-domains.html` | `/app/domains` |
| `screens/panel-api-keys.html` | `/app/api-keys` (+ "New API key" formu) |
| `screens/panel-usage.html` | `/app/usage` |
| `screens/panel-admin-tenants.html` | `/app/admin` ve `/app/admin/tenants` (tek ekranda birleştirildi) |
| `screens/panel-tenant-detail.html` | `/app/admin/tenants/:id` |

## Çalışma adımları

1. **Önce keşfet, sonra plan yap.** Repoyu incele: frontend framework'ü, routing, stil yaklaşımı (CSS modules, Tailwind, styled-components vb.), mevcut layout/sidebar bileşenleri, tema (light/dark) mekanizması ve API istemcisi. Kod yazmadan önce bana kısa bir plan sun: hangi dosyalar değişecek, hangi ortak bileşenler oluşacak, tasarımla çelişen ya da belirsiz noktalar neler. Onayımı bekle.
2. **Tasarım token'larını tek yerde tanımla.** `DESIGN-TOKENS.md`'deki değerleri projenin stil sistemine uygun biçimde (CSS değişkenleri, Tailwind theme, theme objesi vb.) ekle. Bileşenlerde sabit hex değeri kullanma; token'lara bağla.
3. **Fontları ekle:** Manrope (600/700/800, başlıklar), Inter (400/500/600, gövde), JetBrains Mono (400/500, URL, kısa kod, anahtar ve DNS kayıtları).
4. **Ortak bileşenleri kur:** AppShell (sol sidebar ve üst bar), Sidebar (Dashboard ve Administration grupları, aktif öğe stili, tema anahtarı, kullanıcı kartı, "Back to klo.gs"), TopBar (hızlı kısaltma alanı ve plan rozeti), PageHeader, Card / CardHeader, StatCard, StatusPill, Button (primary, secondary, danger), IconButton, Input, MonoInput, SegmentedControl, ProgressBar, DataTable, EmptyState. Admin menüsü yalnızca admin kullanıcıya görünmeye devam etmeli.
5. **Sayfaları tek tek dönüştür.** Sıra: public sayfa → AppShell → Overview → Links → Link detayı → Domains → API keys → Usage → Admin → Tenant detayı. Her sayfadan sonra uygulamayı çalıştırıp sayfanın açıldığını ve var olan işlevlerin (oluşturma, düzenleme, silme, QR, kopyalama, domain ekleme ve doğrulama, API anahtarı oluşturma, plan değiştirme) hâlâ çalıştığını doğrula.
6. **Dark tema:** Mevcut uygulamada light/dark anahtarı var, tasarım ise yalnızca light. Dark modu kaldırma; token'ların dark karşılıklarını aynı hiyerarşiyle (zemin `#0A0F1E`, kart `#121A30`, kenar `#2A3557`, metin `#E8ECF7`, ikincil metin `#A6AEC6`, vurgu `#A9BCFF`) türet ve her iki temada kontrast oranının WCAG AA'yı (4.5:1) karşıladığını kontrol et.
7. **Responsive:** Tasarımlar 1280–1440 px genişlik için çizildi. Telefon genişliğinde sidebar içeriğin üstüne yığılmalı veya hamburger menüye dönmeli, tablolar yatay kaydırılabilir bir kutuda kalmalı, kart grid'leri tek sütuna düşmeli.

## Kurallar

- **Var olmayan özellik uydurma.** Tasarımdaki her öğe mevcut bir veriye ya da işleve bağlanmalı. Backend'de karşılığı olmayanları aşağıdaki listeye göre ele al ve bana bildir.
- Tasarımdaki örnek veriler (link kodları, tıklama sayıları, tenant'lar) yalnızca yer tutucudur; gerçek veriyi API'den çek.
- Erişilebilirlik: gerçek `<button>`, `<a>`, `<label for>` kullan; ikon-only butonlara `aria-label` ekle; tablo başlıklarında `scope` kullan; odak durumları görünür olsun (tasarımdaki mavi halka: `0 0 0 4px rgba(33,72,216,.12)` ve `1.5px #2148D8` kenar).
- Emoji ikon kullanma; tasarımdaki gibi 2px stroke'lu çizgi ikonlar kullan (projede bir ikon kütüphanesi varsa, örneğin lucide, onu tercih et).
- Mevcut testleri kırma; değiştirdiğin bileşenler için varsa snapshot ve görsel testleri güncelle.
- Commit, push veya PR'ı ben istemeden yapma.

## Tasarımda olup mevcut uygulamada olmayabilecek öğeler

Bunlar için önce backend'de karşılığı olup olmadığını kontrol et. Varsa bağla, yoksa ya gizle ya da yalnızca istemci tarafında yap, ve hangisini seçtiğini bana raporla:

1. **Links listesi:** arama alanı ve All/Active/Expired filtresi (istemci tarafında filtreleme yeterli olabilir), satırdaki kopyalama butonu, "Showing X of Y" alt bilgisi.
2. **Link detayı:** "Copy" butonu, başlık kartındaki "Expires …" satırı, A/B varyant ve geo route formlarının alanları. Mevcut formdaki gerçek alanları kullan; tasarımdaki tek alanlı formlar yalnızca yerleşimi gösterir.
3. **TopBar hızlı kısaltma alanı:** Mevcut link oluşturma endpoint'ini kullan; başarılı olunca yeni linki gösteren bir toast veya satır ekle.
4. **Overview "Create a link" kartı:** Aynı endpoint.
5. **Usage "Available plans" ve Tenant detayındaki plan kartları:** Pro ve Enterprise limitleri bilinmediği için tasarımda `[Plan limits]` yazıyor. Limitler API'den geliyorsa onları göster, gelmiyorsa bu satırı kaldır.
6. **Usage "Upgrade plan" butonu:** Gerçek bir yükseltme akışı yoksa gizle ya da iletişim sayfasına bağla; bana sor.
7. **Admin ekranı:** Eski `/app/admin` (istatistikler) ve `/app/admin/tenants` (liste) tek ekranda birleştirildi. Route'ları koru: `/app/admin` birleşik ekranı göstersin, `/app/admin/tenants` ya aynı ekrana yönlensin ya da aynı bileşeni render etsin.
8. **Kota uyarısı:** Mevcut uygulamada "Quota reached" uyarısı plan kartında genel olarak duruyor. Tasarımda uyarı, dolmuş olan kotanın (örneğin 0/0 custom domains) altında yer alıyor. Mantığı her kota için ayrı hesapla.

## Kabul kriterleri

- [ ] Her sayfa referans HTML ile yan yana açıldığında renk, tipografi, boşluk ve yerleşim olarak eşleşiyor.
- [ ] Tüm mevcut işlevler önceki gibi çalışıyor; hiçbir API sözleşmesi değişmedi.
- [ ] Light ve dark tema AA kontrastını karşılıyor.
- [ ] 375 px genişlikte yatay taşma yok (tablo kutuları hariç).
- [ ] Token'lar tek bir dosyada; bileşenlerde sabit renk yok.
- [ ] Sonunda bana değişen dosyaların listesi, eklenen bileşenler ve yukarıdaki 8 maddeden hangilerini nasıl çözdüğünü özetleyen bir rapor ver.
