# PrintSmart — Smart Printing. Less Cost. Zero Hassle.

Privacy-first, lightweight academic PDF color/black-and-white page splitter and printing cost optimizer built by **Sagor Kumar Pal** (`https://github.com/SagorKumarPal45`).

## Key Features
- **100% Local Browser PDF Processing**: Uses `PDF.js` + Web Workers + pure TypeScript computer vision (`ColorDetectorEngine`) so your thesis or research paper **never leaves your device**.
- **Intelligent 3-Way Page Classification**: Classifies pages into `BLACK_WHITE`, `COLOR`, or `NEEDS_REVIEW` using dual-gate Chroma + HSV Saturation analysis, paper-cast normalization, connected components, thin graph-line rescue, and recurring margin logo detection.
- **Needs-Review Priority Queue**: Any uncertain pages appear first right below the summary dashboard for instant verification.
- **Lossless PDF Separation**: Exports `*_BW.pdf`, `*_Color.pdf`, `*_Printing_Report.pdf`, and `*_PrintSmart.zip` via `pdf-lib` + `fflate` without rasterizing vectors, text, or embedded fonts.
- **Printing Cost Calculator (BDT ৳)**: Real-time estimated savings calculation in **English** and **Bangla (বাংলা)**.
- **PWA Offline Support**: Installable web app that works offline after initial load.

## Hosting & Local Setup (`pdf.innospherebd.com`, Port `5788`)

1. **Import Database (`database/schema.sql`):**
   ```powershell
   Get-Content database/schema.sql -Raw | C:\xampp\mysql\bin\mysql.exe -u root
   ```
   *(See [database/README.md](database/README.md) for Linux/phpMyAdmin instructions.)*

2. **Install dependencies & build:**
   ```bash
   npm install
   npm run build
   ```

3. **Start the server on port `5788`:**
   ```bash
   npm run server
   ```
   - Local access: `http://localhost:5788`
   - Production domain: `https://pdf.innospherebd.com` (reverse-proxy configs provided in `deploy/nginx-pdf.innospherebd.com.conf` and `deploy/apache-pdf.innospherebd.com.conf`)

4. **Development mode (hot-reload):**
   ```bash
   npm run dev:all
   ```

5. **Run tests & benchmarks:**
   ```bash
   npm test
   npm run benchmark
   ```
