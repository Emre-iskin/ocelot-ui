# Ocelot

Modern, açık kaynaklı mesajlaşma platformu arayüzü.

> Bu reporitory only contains the UI/frontend code. Backend (Supabase) configuration is not included.

## Ekran Görüntüleri

![Discover](screenshots/discover.png)
![Chat](screenshots/chat.png)
![Voice Call](screenshots/voice.png)

## Özellikler

- Sunucu keşfetme ve katılma
- Doğrudan mesajlaşma
- Sesli kanallar (WebRTC P2P)
- GIF desteği
- Tema kişiselleştirme
- Mobil uyumlu tasarım
- Bildirimler

## Kurulum

```bash
# Depoyu klonlayın
git clone https://github.com/username/ocelot-ui.git
cd ocelot-ui

# Bağımlılıkları yükleyin
npm install

# .env dosyasını yapılandırın
cp .env.example .env
# .env dosyasını düzenleyin

# Geliştirme sunucusunu başlatın
npm run dev
```

## Ortam Değişkenleri

`.env.example` dosyasını `.env` olarak kopyalayın ve aşağıdaki değerleri doldurun:

| Değişken | Açıklama |
|----------|----------|
| `VITE_SUPABASE_URL` | Supabase proje URL'i |
| `VITE_SUPABASE_ANON_KEY` | Supabase anon anahtarı |
| `VITE_IMGBB_API_KEY` | imgbb API anahtarı (görsel yükleme için) |

## Teknolojiler

- **Frontend:** Preact, TypeScript, Vite
- **Styling:** Styled Components, SCSS
- **State:** MobX
- **Backend:** Supabase (ayrı yapılandırma gerektirir)
- **Mobil:** Capacitor
- **Desktop:** Electron

## Lisans

MIT License
