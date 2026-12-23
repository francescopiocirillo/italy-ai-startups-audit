# Italy AI Startups Audit (2026)

Interactive static explorer for the v2 two-pass public AI signal audit of all **11,536** Italian innovative startups registered in InfoCamere / Registro Imprese (*Sezione Speciale Startup Innovative*, snapshot dated 21 December 2026).

Live explorer: https://francescopiocirillo.github.io/italy-ai-startups-audit/

## Headline Findings (v2 Two-Pass Audit)

Every company was checked via Pass 1 (static HTTP GET) and Pass 2 (headless Chromium rendering for all 1,182 empty/JS shells plus 1,573 retryable failures), respecting `robots.txt` with zero WAF or login bypass:

- **Readable homepage:** 6,430 (55.7%) = 5,705 static HTML + 725 browser-rendered (681 JS apps + 44 recovered on retry).
- **No website listed:** 1,878 (16.3%) = 1,860 blank/placeholder entries + 18 social/registry-only links.
- **Dead, parked or empty:** 2,668 (23.1%) = 980 non-resolving DNS, 890 parked/placeholder, 267 empty after JS render, 531 HTTP/TLS/connection errors.
- **Unverifiable (access controls):** 560 (4.9%) = 353 HTTP 403, 107 WAF/bot checks, 77 `robots.txt`, 8 HTTP 401, 8 HTTP 429, 7 login walls.

### AI Signal Metrics

- **Def A (Strict branding):** 480 startups (4.2% of registry) with an explicit AI term in the cleaned legal name or a `.ai` domain.
- **Def B (Broad homepage mention):** 2,710 startups (42.1% of readable sites, 23.5% of registry). Manual validation across 200 static sites (88.0% precision), 60 browser-rendered AI sites (91.7% precision), and 80 browser-rendered non-AI sites (0 missed explicit mentions) gives a precision-adjusted estimate of **~2,400 startups** (**37.3%** of readable sites).
- **Def C (Central positioning):** 1,380 startups (21.5% of readable sites, 12.0% of registry) mentioning AI in `<title>`, meta description, or `<h1>`.
- **GenAI / LLM / AI agents:** 576 startups (9.0% of readable sites).
- **Def A or B:** 2,871 startups.
- **2026 cohort:** 51.1% Def B (928 of 1,815 readable), 29.4% Def C, 6.7% Def A.
- **Sector and patent contrast:** Software and IT consulting (ATECO K 62, 3,610 readable) reaches 55.3% Def B / 31.7% Def C vs. 26.5% Def B / 8.4% Def C in Scientific R&D (N 72, 901 readable). Startups claiming patents or registered software show 32.9% Def B vs. 44.3% for those without.

## Public Dataset (`data/startups.json`)

The static bundle uses dictionary-encoded company records containing only public business attributes:

- Company name, region, province, and municipality (comune)
- ATECO 2025 code and division
- Startup registry cohort year
- Normalized website URL, 4-bucket reachability status, and sub-status
- Classification flags (Def A, Def B, Def C, GenAI/LLM) and patent/registered-software flag

Tax IDs (*codice fiscale*) and personal contact information are omitted.

## Running Locally

No build step is required. Serve the repository root with any static HTTP server:

```bash
python3 -m http.server 8000
```

Then open `http://localhost:8000`.

## Author

Francesco Pio Cirillo ([@francescopio_c](https://x.com/francescopio_c))

## License

MIT
