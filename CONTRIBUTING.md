# Katkı rehberi

## Geliştirme ortamı
Node 22, Docker ve ffmpeg gerekir.

```bash
cp .env.example .env
npm ci
docker compose up -d postgres
docker compose exec postgres psql -U app -d toplanti -c 'create database toplanti_test'
npm test
```

Testler `toplanti_test` veritabanını siler; gerçek veritabanına karşı koşturmayın.

## Değişiklik göndermeden önce
```bash
npm run lint && npm run typecheck && npm test
```
Şema değiştiyse `npm run db:generate` ile migration üretin.

## Kurallar
- Dışarı etkisi olan hiçbir iş kullanıcı onayı olmadan çalışmaz; transkriptteki talimat yetki sayılmaz.
- Her sorgu kullanıcıya göre filtrelenir.
- Model adı ve fiyatı koda yazılmaz.
- Repoya gerçek kayıt, transkript ya da anahtar girmez.
- Arayüz, hata mesajları ve belgeler Türkçedir.
- Commit mesajları küçük harfle, sade ve kısa; her commit tek iş yapar.
