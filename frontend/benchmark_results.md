# V05 · Tam ölçüm · Node v24.24.0

60 ms hop. Ham = ortak RMS ve normalizasyon sonrası dedektör çıktısı. Filtreli = uygulama çıktısı.
±10/25/50 ve VDR tüm voiced pencerelerin yüzdesi. FPR unvoiced pencerelerin yüzdesi.
MAE (cent) ve oktav hatası (±1200 çevresinde 50 cent, %) yalnız algılanan voiced pencerelerde.
SD = sabit notalar içinde birleştirilmiş standart sapma (cent). Karma pencereler bu skorlara girmez.
Geçiş = yakalanan / farklı notaya geçiş (ara ≤60 ms). G50/G95 = yeni notanın başlangıcından
merkezi yeni notada olan ilk ±50 cent pencerenin sonuna kadar geçen ms. Kaçırılanlar süreye girmez.
Süreler yalnız dedektör çağrılarıdır. RMS ile elenen kareler, ısınma, ortak hazırlık ve I/O hariç.
— = uygulanamaz veya yeterli veri yok. Skorlar pencere bazında birleştirilir.

## Kontrollü · 1 kayıt · 48000 Hz / 2048 örnek

Pencere 566 · voiced 466 · unvoiced 32 · karma 68 · referans dışı 0

| Yöntem | Çıktı | MAE | ±10 | ±25 | ±50 | VDR | FPR | Oktav | SD | Geçiş | G50 | G95 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| YIN | Ham | 0.020 | 100.000 | 100.000 | 100.000 | 100.000 | 0.000 | 0.000 | 0.017 | 21/21 | 60.000 | 80.000 |
| YIN | Filtreli | 0.020 | 100.000 | 100.000 | 100.000 | 100.000 | 0.000 | 0.000 | 0.017 | 21/21 | 60.000 | 80.000 |
| MPM | Ham | 0.002 | 100.000 | 100.000 | 100.000 | 100.000 | 0.000 | 0.000 | 0.009 | 21/21 | 60.000 | 80.000 |
| MPM | Filtreli | 0.002 | 100.000 | 100.000 | 100.000 | 100.000 | 0.000 | 0.000 | 0.009 | 21/21 | 60.000 | 80.000 |

| Yöntem | Çağrı | p50 ms | p95 ms |
| --- | --- | --- | --- |
| YIN | 534 | 2.567 | 3.556 |
| MPM | 534 | 0.089 | 0.190 |

## Vocadito · 40 kayıt · 44100 Hz / 2048 örnek

Pencere 13600 · voiced 8070 · unvoiced 3764 · karma 1763 · referans dışı 3

| Yöntem | Çıktı | MAE | ±10 | ±25 | ±50 | VDR | FPR | Oktav | SD | Geçiş | G50 | G95 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| YIN | Ham | 32.263 | 57.497 | 81.190 | 88.810 | 92.057 | 3.427 | 1.333 | — | — | — | — |
| YIN | Filtreli | 30.829 | 57.472 | 81.140 | 88.748 | 91.896 | 2.258 | 1.254 | — | — | — | — |
| MPM | Ham | 49.573 | 84.052 | 92.962 | 94.721 | 97.187 | 25.372 | 1.058 | — | — | — | — |
| MPM | Filtreli | 16.601 | 80.731 | 87.819 | 88.674 | 89.616 | 1.674 | 0.788 | — | — | — | — |

| Yöntem | Çağrı | p50 ms | p95 ms |
| --- | --- | --- | --- |
| YIN | 10268 | 2.556 | 3.768 |
| MPM | 10268 | 0.088 | 0.117 |
