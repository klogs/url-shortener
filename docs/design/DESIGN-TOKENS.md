# klo.gs — Tasarım token'ları (A görünümü)

## Renkler (light)

| Token | Değer | Kullanım |
|---|---|---|
| `--color-ink` | `#0B1B3F` | Ana metin, primary buton zemini, logo kutusu, koyu kartlar |
| `--color-accent` | `#2148D8` | Vurgu, link, aktif menü metni, odak kenarı, grafik çizgisi |
| `--color-accent-hover` | `#16349F` | Link hover |
| `--color-accent-soft` | `#E7EDFF` | Aktif menü zemini, rozet zemini, ikon kutusu zemini |
| `--color-accent-softer` | `#F3F6FF` | Seçili plan kartı zemini |
| `--color-bg` | `#F6F7FB` | Sayfa zemini |
| `--color-surface` | `#FFFFFF` | Kart, sidebar, topbar, input zemini |
| `--color-surface-muted` | `#F8F9FC` | Tablo başlık zemini |
| `--color-track` | `#EEF1F7` | Progress track, segmented control zemini, nötr rozet |
| `--color-border` | `#E1E5EE` | Kart kenarı, sidebar ayırıcısı |
| `--color-border-subtle` | `#EEF1F6` | Tablo satır çizgisi, kart içi ayırıcı |
| `--color-border-strong` | `#CDD3E0` | Input ve secondary buton kenarı |
| `--color-text-secondary` | `#4A5368` | İkincil metin, etiket (AA geçer) |
| `--color-text-tertiary` | `#5B6478` | `klo.gs/` öneki, küçük meta (AA geçer) |
| `--color-text-nav` | `#2E3850` | Pasif menü öğesi |
| `--color-placeholder` | `#7A8296` | Placeholder |
| `--color-success` / `-bg` | `#0F6B3E` / `#E3F6EC` | Active / Verified durum pill'i |
| `--color-danger` / `-border` | `#B42318` / `#F3C9C4` | Delete / Remove butonları |
| `--color-warning` / `-bg` | `#8A4B0F` / `#FFF3E5` | Kota uyarısı, "Admin only" rozeti |
| `--color-warning-bar` | `#D9822B` | Dolmuş kota çubuğu |
| `--color-on-ink-accent` | `#A9BCFF` | Koyu zemin üstünde vurgu |
| `--color-on-ink-muted` | `#C5CEE6` | Koyu zemin üstünde ikincil metin |

Public sayfanın zemininde 48 px aralıklı, `#E9ECF3` renkli ince bir ızgara deseni var:
`background-image: linear-gradient(#E9ECF3 1px, transparent 1px), linear-gradient(90deg, #E9ECF3 1px, transparent 1px); background-size: 48px 48px;`

## Tipografi

| Rol | Font | Boyut / ağırlık |
|---|---|---|
| Public hero başlık | Manrope | 60px / 800, letter-spacing -0.035em, line-height 1.05 |
| Sayfa başlığı (h1) | Manrope | 34px / 800, -0.03em |
| Kart başlığı (h2) | Manrope | 18px / 700 |
| Stat değeri | Manrope | 40px / 800, -0.03em |
| Gövde | Inter | 15–16px / 400–500 |
| İkincil metin | Inter | 13–14px |
| Etiket ve tablo başlığı (üst kısım) | Inter | 11–12px / 600, uppercase, letter-spacing .06–.1em |
| Buton | Inter | 14–17px / 600 |
| URL, kısa kod, anahtar, DNS | JetBrains Mono | 13–17px / 400–500 |

## Ölçüler

- **Yarıçap:** kart 16px; büyük input çubuğu 18px (public) ve 12–14px (panel); buton ve input 10–12px; küçük buton 8px; pill 999px.
- **Boşluk:** sayfa içi padding 36px 40px; kart padding 24px; kartlar arası gap 16px; bölümler arası 24px.
- **Kontrol yüksekliği:** buton ve input 44–46px; public "Shorten" butonu 56px; ikon buton 36px (dokunmatikte 44px).
- **Sidebar:** 264px, beyaz, sağ kenar `#E1E5EE`. Aktif öğe: zemin `#E7EDFF`, metin `#2148D8`, 600.
- **İçerik genişliği:** panelde en fazla 1160px, public sayfada 880px.

## İmza bileşen: kısaltma çubuğu

Beyaz zemin, `1.5px solid #2148D8` kenar, odak halkası `0 0 0 5px rgba(33,72,216,.12)`, gölge `0 18px 40px -18px rgba(11,27,63,.35)`. Solda vurgu renginde küre/link ikonu, ortada JetBrains Mono ile URL alanı, sağda içeride lacivert "Shorten →" butonu. Panelde (topbar, Overview, Domains) aynı bileşen küçük boyutta tekrar kullanılıyor.

## Diğer bileşenler

- **Status pill:** 6px nokta ve metin, 13px/600, `4px 10px` padding, pill yarıçapı.
- **Tablo:** `border-collapse: separate; border-spacing: 0`; başlık zemini `#F8F9FC`; hücre padding `14px 16px`; satır çizgisi `#EEF1F6`; son satırda çizgi yok.
- **Kartlar:** gölge yok; yalnızca form kartında ve odakta hafif gölge.
- **Kaçınılacaklar:** gradient dolgular, sol kenarlı renkli kartlar, emoji ikonlar.
