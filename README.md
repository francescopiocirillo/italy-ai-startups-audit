# Italy AI Startups Audit (2026)

Interactive static explorer for the public AI signal audit of all **11,536** Italian innovative startups registered in InfoCamere / Registro Imprese (*Sezione Speciale Startup Innovative*, snapshot dated 21 December 2026).

Live explorer: https://francescopiocirillo.github.io/italy-ai-startups-audit/

## Headline Findings

- **Registry size:** 11,536 unique innovative startups (1 duplicate provincial seat transfer removed).
- **Static homepage reachability:** 5,843 readable static homepages (50.7%) vs. 5,693 unreadable or missing (49.3%: 2,277 unreachable, 1,860 no valid site, 1,182 JS-only/empty shells, 356 parked/placeholder, 18 social/portal only).
- **Def A (Strict branding):** 480 startups (4.2% of registry) with an explicit AI term in the cleaned legal name or a `.ai` domain.
- **Def B (Broad homepage mention):** 2,387 startups (40.9% of readable sites, 20.7% of registry). Two disjoint manual validation rounds (200 sites total) measured 88% true-positive precision on Def B, giving a precision-adjusted estimate of roughly 2,100 startups (~36% of readable sites).
- **Def C (Central positioning):** 1,207 startups (20.7% of readable sites) mentioning AI in `<title>`, meta description, or `<h1>`.
- **GenAI / LLM / AI agents:** 507 startups (8.7% of readable sites, 21.2% of Def B).
- **2026 cohort:** 49.5% Def B among readable sites (805 of 1,625).
- **Sector and patent contrast:** Software and IT consulting (ATECO K 62) reaches 54.2% Def B vs. 25.1% in Scientific R&D (N 72). Startups claiming patents or registered software show 31.7% Def B vs. 43.0% for those without.

## Public Dataset (`data/startups.json`)

The static bundle uses dictionary-encoded company records containing only public business attributes:

- Company name, region, province, and municipality (comune)
- ATECO 2025 code and division
- Startup registry cohort year
- Normalized website URL and static fetch status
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
