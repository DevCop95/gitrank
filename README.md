# GitTop

<p align="center">
  <img src="https://img.shields.io/badge/Release-v1.0-007ACC?style=for-the-badge&logo=github&logoColor=white" alt="Release v1.0" />
  <img src="https://img.shields.io/badge/React-20232A?style=for-the-badge&logo=react&logoColor=61DAFB" alt="React" />
  <img src="https://img.shields.io/badge/Vite-646CFF?style=for-the-badge&logo=vite&logoColor=white" alt="Vite" />
  <img src="https://img.shields.io/badge/Tailwind_CSS-38B2AC?style=for-the-badge&logo=tailwind-css&logoColor=white" alt="Tailwind CSS" />
  <img src="https://img.shields.io/badge/Python-3776AB?style=for-the-badge&logo=python&logoColor=white" alt="Python" />
  <img src="https://img.shields.io/badge/GitHub_Actions-2088FF?style=for-the-badge&logo=github-actions&logoColor=white" alt="GitHub Actions" />
  <img src="https://img.shields.io/badge/License-MIT-green.svg?style=for-the-badge" alt="License MIT" />
</p>

> **[HIGH-PRECISION] [GLOBAL-LEADERBOARD] [OPEN-SOURCE]**  
> A top 30 for each supported country and a combined worldwide ranking, with GitHub profile metrics and contribution graph totals.

---

## 🚀 Release v1.0 Overview

GitTop **v1.0** delivers a high-precision, real-time leaderboard platform for tracking open-source contributions globally.

### Key Highlights of Release v1.0
- **⚡ Multithreaded Engine**: Reads GitHub contribution graphs and fetches profile and repository metrics through the GitHub API.
- **🌍 73+ Country & Regional Filters**: Quick access pill bar + search-enabled drawer supporting ISO codes (`[CO]`, `[GLOBAL]`, `[US]`, etc.).
- **📊 Responsive Views & Heatmaps**: Interactive Grid and Table layout options with 52-week activity heatmap preview and direct profile modals.
- **🤖 Automated 12-Hour Sync**: GitHub Actions scheduled background sync updating 20-country rotating batches seamlessly.
- **✨ Enhanced UX**: Click-outside auto-close dropdowns, smooth country switching, and high-contrast accessible layout tags.
- **🌐 Bilingual UI (EN / ES)**: Language toggle in the header; defaults to the browser language and is remembered. Country search understands Spanish names and ignores accents.
- **📱 Mobile-first popups**: Every dropdown/menu closes when you tap outside (pointer events, so it also works on iOS), with `Esc` and keyboard navigation (arrow keys, focus trap in dialogs).
- **🔎 Smarter search**: Accent-insensitive developer search across name, login, bio, location and company.
- **🖼️ Per-developer share previews**: The share button copies `…/gitrank/share/<login>/`. Each deploy refreshes the profile HTML, the social metadata, and the preview card from the latest dataset. The card gets a new image URL when its JPEG changes. Chat apps may keep a cached preview until they fetch the page again.
- **🔎 Search indexing**: Profile pages display their data without JavaScript and link to the interactive ranking. The build lists their canonical URLs in `sitemap.xml` alongside the homepage.

---

## 🛠️ Technologies & Stack

### Frontend & UI
| Technology | Description | Badge |
| :--- | :--- | :--- |
| **React 18** | UI component library powering dynamic state and modals | ![React](https://img.shields.io/badge/-React-61DAFB?logo=react&logoColor=black) |
| **Vite 5** | Next-generation fast frontend build tool | ![Vite](https://img.shields.io/badge/-Vite-646CFF?logo=vite&logoColor=white) |
| **Tailwind CSS** | Utility-first CSS framework for modern styling | ![Tailwind](https://img.shields.io/badge/-Tailwind-38B2AC?logo=tailwind-css&logoColor=white) |
| **Lucide Icons** | Clean, modern UI icon system | ![Lucide](https://img.shields.io/badge/-Lucide_Icons-F59E0B) |

### Data Pipeline & Backend Engine
| Technology | Description | Badge |
| :--- | :--- | :--- |
| **Python 3.10+** | Multithreaded scraping engine (`ThreadPoolExecutor`) | ![Python](https://img.shields.io/badge/-Python-3776AB?logo=python&logoColor=white) |
| **urllib / GitHub GraphQL API** | Live parsing of GitHub profiles & contribution graphs (standard library, no extra dependencies) | ![Scraping](https://img.shields.io/badge/-Web_Scraping-FF6F61) |

### Automation & CI/CD
| Technology | Description | Badge |
| :--- | :--- | :--- |
| **GitHub Actions** | Automated 12-hour scheduled background scraper workflows | ![GitHub Actions](https://img.shields.io/badge/-GitHub_Actions-2088FF?logo=github-actions&logoColor=white) |
| **GitHub Pages** | Automated deployment workflow via GH-Pages action | ![GitHub Pages](https://img.shields.io/badge/-GitHub_Pages-22C55E?logo=github&logoColor=white) |

---

## Key Features

- **[REAL-DATA] Profile & Contribution Sync**: Reads the last-year contribution total from the GitHub profile calendar. GitHub can include private activity when the profile owner chooses to display it.
- **[METRICS] Ranking and profile data**: The default rank uses public commits from the last year in the `committers.top` snapshot. Worldwide considers all stored country profiles and counts each login once. Stars come from public repositories owned by the user, excluding forks. Languages are inferred from the 100 highest-starred repositories in that same set.
- **[GLOBAL-COVERAGE] 73 Countries & Regional Tabs**: Filter developers by country or region (*Worldwide/Global*, *LATAM*, *North America*, *Europe*, *Asia & Oceania*, *Africa*).
- **[AUTOMATED] Rotating 12-Hour Sync**: GitHub Actions updates an interleaved batch of up to 20 countries every 12 hours, completing all countries in four runs without exhausting API quotas.
- **[PROFILES] Interactive Profile Modal**: Inspect 52-week contribution heatmaps, primary stack languages, company, location, and verified GitHub profile links.
- **[LAYOUT] Strict Reading Order**: Clean cards and table views sorted strictly left-to-right (`#1`, `#2`, `#3`...).
- **[PAGES] GitHub Pages Deploy**: Fully automated CI/CD deployment to GitHub Pages via GitHub Actions (`.github/workflows/deploy_gh_pages.yml`).

---

## Quick Country Selection Pills

GitTop supports **73 countries** with ISO code pills:

- `[GLOBAL] Worldwide`
- `[CO] Colombia`
- `[US] United States`
- `[ES] Spain`
- `[DE] Germany`
- `[BR] Brazil`
- `[GB] United Kingdom`
- `[JP] Japan`
- `[MX] Mexico`
- `[AR] Argentina`
- *And 63+ more countries...*

---

## Architecture & Data Pipeline

```mermaid
graph LR
    A[committers.top] -->|1. Extract Candidates| B[Python Multithreaded Engine]
    B -->|2. Scrape Live Graph| C[github.com/users/username/contributions]
    B -->|3. Fetch Profile and Repository Metrics| D[GitHub REST and GraphQL APIs]
    C -->|Updated Contribution Total| E[public/data/committers.json]
    D -->|Real Followers, Repos, Stars, Stack| E
    E -->|Rotating 20-country batches| F[React + Vite Web App]
    F -->|Deploy Pages Action| G[GitHub Pages Live Site]
```

---

## GitHub Pages Deployment Guide

Hosting **GitTop** on **GitHub Pages** is 100% free and automated.

### Step-by-Step Instructions

1. **Push your code to GitHub**:
   ```bash
   git add .
   git commit -m "feat: setup GitTop GitHub Pages deployment"
   git push origin main
   ```

2. **Enable GitHub Actions Pages Deployment**:
   - Navigate to your repository on GitHub: `https://github.com/{your-username}/{your-repo}`
   - Click on **Settings** -> **Pages** (in the left sidebar).
   - Under **Build and deployment** -> **Source**, select **GitHub Actions**.

3. **Automatic Deployment**:
   - The workflow `.github/workflows/deploy_gh_pages.yml` will automatically build and publish your site to:
     `https://{your-username}.github.io/{your-repo}/`

---

## Local Development & Setup

### Prerequisites
- **Node.js**: `v18.0` or higher
- **Python**: `v3.10` or higher

### 1. Clone & Install Dependencies
```bash
git clone https://github.com/DevCop95/gitrank.git
cd gitrank
npm install
```

### 2. Run Local Development Server
```bash
npm run dev
```
Open `http://localhost:3000` in your browser.

### 3. Quality checks
```bash
npm run lint        # ESLint (React + hooks rules)
npm test            # Vitest: utils, i18n parity, components, App smoke tests
npm run check:data  # Validates public/data/committers.json
npm run assets      # Regenerates icons / og-image (needs: pip install pillow)
python scripts/build_share_pages.py public/data/committers.json dist   # Per-developer share pages (after npm run build)
python -m unittest discover -s scripts -p "test_*.py"                  # Python tests
```
The deploy workflow runs lint, tests and the dataset check before building, so a broken dataset is never published.

### 4. Manually Run Live Contribution & Profile Scraper Engine
```bash
python scripts/build_fast_multithreaded_real_stats.py
```
This updates the next rotating batch of countries in `public/data/committers.json` (written with one developer per line so git diffs stay small). Set `SCRAPE_MODE=full` only when a complete refresh is explicitly required.

---

## Repository Structure

```
gittop/
├── .github/workflows/
│   ├── update_rankings.yml          # 12-hour rotating batch scraper (also on scripts/ changes)
│   └── deploy_gh_pages.yml          # Lint + tests + dataset check + Pages deployment
├── public/
│   ├── data/committers.json         # Live updated dataset
│   ├── favicon.svg, icon-*.png, apple-touch-icon.png, og-image.png
│   ├── manifest.webmanifest, robots.txt, sitemap.xml
├── scripts/
│   ├── build_fast_multithreaded_real_stats.py   # Live Python engine (+ unit tests)
│   ├── check-dataset.mjs            # Dataset sanity check used by CI
│   ├── build_share_pages.py         # Per-developer share pages + preview cards (run at deploy)
│   └── generate_assets.py           # Icons / social preview generator
├── src/
│   ├── components/                  # Navbar, CountrySelector, DeveloperCard, LeaderboardTable,
│   │                                # DeveloperModal, DeveloperCompareModal, TechStackFilter, ...
│   ├── data/countriesList.js        # Metadata for 73 countries + regions
│   ├── i18n/                        # EN/ES dictionaries and provider
│   ├── utils/                       # useDismiss, useFocusTrap, filterDevelopers, copyText, export, ...
│   ├── test/setup.js                # Vitest setup
│   ├── App.jsx
│   └── main.jsx
├── eslint.config.js
├── index.html
├── vite.config.js
└── package.json
```

---

## License

Distributed under the **MIT License**. See `LICENSE` for more information.

