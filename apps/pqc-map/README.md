# Quantum readiness by country

A zoomable world map of how ready each country is for quantum computers: its websites, its phones and computers, whether its sites run TLS 1.3, and how many sit behind a CDN. Compare two countries, see industries and operating systems worldwide, and check the browser you are using.

- **Data:** GeoTrust Research, [The State of SSL/TLS](https://www.geotrust.com/research/state-of-ssl), October 2026 edition, CC BY 4.0. Percentages are GeoTrust's counts. The ranking (countries with at least 1,000 scanned sites) is computed here.
- **Limits:** countries are assigned by GeoTrust, partly by an AI classifier, and 32% of sites are not assigned. Month-to-month changes can come from reclassification (China moved 27 points between September and October 2026), so the app shows one snapshot and no trend.
- **Phones, computers, systems:** Cloudflare Radar, human requests, last 28 days, CC BY-NC 4.0 (non-commercial use only). Ranked: the 150 places with the most human visits, minus those where phones or computers are under 5% of visits (Turkmenistan in this edition), which points to automated traffic. System figures cover identified systems only and are not comparable with the country figures. Optional: without `public/data/traffic.json` the app hides those views.
- **Device check:** the browser opens one connection to Cloudflare's public `/cdn-cgi/trace`, which returns the key exchange used and the visitor's country. Nothing is stored.
- **Map:** Natural Earth 1:50m through world-atlas.

```powershell
npm install
npm run dev
npm run test
npm run build
npm run data -- 2026-10   # rebuild public/data/latest.json from a GeoTrust edition
npm run traffic -- <token file>   # rebuild public/data/traffic.json (Cloudflare token with Account > Radar > Read)
npm run map               # rebuild src/generated/map.json
```
