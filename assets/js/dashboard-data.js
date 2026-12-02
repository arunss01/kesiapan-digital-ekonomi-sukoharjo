/* Load the deployment's CSV and build dashboard-ready values in the browser. */
(() => {
  const CSV_URL = "./data/regions.csv";
  const REFERENCE_URL = "./data/methodology.json";

  function parseCsv(text) {
    const rows = [];
    let row = [];
    let field = "";
    let quoted = false;

    for (let i = 0; i < text.length; i += 1) {
      const char = text[i];
      if (quoted) {
        if (char === '"' && text[i + 1] === '"') {
          field += '"';
          i += 1;
        } else if (char === '"') {
          quoted = false;
        } else {
          field += char;
        }
      } else if (char === '"') {
        quoted = true;
      } else if (char === ",") {
        row.push(field);
        field = "";
      } else if (char === "\n" || char === "\r") {
        if (char === "\r" && text[i + 1] === "\n") i += 1;
        row.push(field);
        if (row.some((value) => value !== "")) rows.push(row);
        row = [];
        field = "";
      } else {
        field += char;
      }
    }
    if (field !== "" || row.length) {
      row.push(field);
      if (row.some((value) => value !== "")) rows.push(row);
    }

    if (rows.length < 2) throw new Error("CSV tidak berisi baris data.");
    const headers = rows[0].map((name, index) => (index === 0 ? name.replace(/^\uFEFF/, "") : name));
    const records = rows.slice(1).map((values) =>
      Object.fromEntries(headers.map((header, index) => [header, values[index] ?? ""]))
    );
    return { headers: new Set(headers), records };
  }

  const numeric = (row, key) => {
    if (!row) return null;
    const value = row[key];
    if (value == null || value.trim() === "") return null;
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  };

  const rounded = (value) => (value == null ? null : Math.round(value * 100) / 100);
  const displayName = (value) => value.toLowerCase().replace(/\b\p{L}/gu, (letter) => letter.toUpperCase())
    .replace(/^Dki /, "DKI ").replace(/^Di /, "DI ");

  function quantile(sorted, probability) {
    const position = (sorted.length - 1) * probability;
    const lower = Math.floor(position);
    const fraction = position - lower;
    return sorted[lower] + ((sorted[Math.min(lower + 1, sorted.length - 1)] - sorted[lower]) * fraction);
  }

  function componentColumn(year, name) {
    if (name === "Skor total IMDI") return `imdi_${year}`;
    const pillars = {
      "Infrastruktur & Ekosistem": "infrastruktur_ekosistem",
      "Keterampilan Digital": "keterampilan_digital",
      "Literasi Digital": "literasi_digital",
      Pemberdayaan: "pemberdayaan",
      Pekerjaan: "pekerjaan",
    };
    if (pillars[name]) return `imdi_${year}_pilar_${pillars[name]}`;
    return `y${String(year).slice(-2)}_Subpilar ${name}`;
  }

  function buildData(csv, reference) {
    const { headers, records } = parseCsv(csv);
    if (records.length !== 514) {
      throw new Error(`Jumlah baris CSV ${records.length}; dashboard mengharapkan 514 daerah.`);
    }

    const regions = records.map((row) => {
      const province = row.nama_provinsi;
      const quadrant = row.kuadran_perkembangan || "";
      const q = quadrant.startsWith("Kuadran I:") ? "K-I"
        : quadrant.startsWith("Kuadran II:") ? "K-II"
        : quadrant.startsWith("Kuadran III:") ? "K-III" : "K-IV";
      return {
        prov: displayName(province),
        kab: displayName(row.nama_kabupaten_kota),
        jt: province === "JAWA TENGAH",
        i22: rounded(numeric(row, "imdi_2022")),
        i23: rounded(numeric(row, "imdi_2023")),
        i24: rounded(numeric(row, "imdi_2024")),
        i25: rounded(numeric(row, "imdi_2025")),
        pilar: Object.fromEntries([2022, 2023, 2024, 2025].map((year) => [year, [
          "infrastruktur_ekosistem",
          year === 2025 ? "literasi_digital" : "keterampilan_digital",
          "pemberdayaan",
          "pekerjaan",
        ].map((key) => rounded(numeric(row, `imdi_${year}_pilar_${key}`)))])),
        subpillar: Object.fromEntries([...headers]
          .filter((header) => /^y(?:22|23|24|25)_Subpilar /.test(header))
          .map((header) => [header, rounded(numeric(row, header))])),
        p1: rounded(numeric(row, "imdi_2025_pilar_infrastruktur_ekosistem")),
        p2: rounded(numeric(row, "imdi_2025_pilar_literasi_digital")),
        p3: rounded(numeric(row, "imdi_2025_pilar_pemberdayaan")),
        p4: rounded(numeric(row, "imdi_2025_pilar_pekerjaan")),
        d_imdi: rounded(numeric(row, "delta_imdi_2022_2024")),
        cagr: rounded(numeric(row, "cagr_pct")),
        kap25: rounded(numeric(row, "pdrb_kap_25_jt")),
        q,
        // Index zero is 2021; the clean CSV begins annual growth in 2022.
        g: [null, 2022, 2023, 2024, 2025].map((year) => year === null ? null : rounded(numeric(row, `laju_pdrb_${year}`))),
        k: [2021, 2022, 2023, 2024, 2025].map((year) => {
          const value = numeric(row, `pdrb_per_kapita_${year}`);
          return value == null ? null : rounded(value / 1000);
        }),
      };
    });

    const jateng = regions.filter((region) => region.jt);
    if (jateng.length !== 35) throw new Error(`Jumlah kabupaten/kota Jateng ${jateng.length}; diharapkan 35.`);
    const JN = jateng.map((region) => region.kab);
    const byName = new Map(regions.map((region) => [region.kab, region]));
    const sourceJatengByName = new Map(records
      .filter((row) => row.nama_provinsi === "JAWA TENGAH")
      .map((row) => [displayName(row.nama_kabupaten_kota), row]));
    const suko = byName.get("Sukoharjo");
    if (!suko) throw new Error("Kabupaten Sukoharjo tidak ditemukan di CSV.");

    const IY = {};
    const referenceIndex = new Map(reference.JN.map((name, index) => [name, index]));
    for (const [year, sourceYear] of Object.entries(reference.IY)) {
      IY[year] = {
        w: sourceYear.w,
        c: sourceYear.c.map((sourceComponent) => {
          const column = componentColumn(Number(year), sourceComponent.n);
          if (!headers.has(column)) {
            return {
              ...sourceComponent,
              v: JN.map((name) => sourceComponent.v?.[referenceIndex.get(name)] ?? null),
            };
          }

          const values = records.map((row) => numeric(row, column));
          const national = values.filter((value) => value != null).sort((a, b) => a - b);
          const jatengValues = JN.map((name) => {
            const value = numeric(sourceJatengByName.get(name), column);
            return value == null ? null : rounded(value);
          });
          const sukoharjoValue = numeric(sourceJatengByName.get("Sukoharjo"), column);
          if (national.length && sukoharjoValue != null) {
            const stats = [0, 0.25, 0.5, 0.75, 1].map((p) => rounded(quantile(national, p)));
            stats.push(1 + national.filter((value) => value > sukoharjoValue).length);
            return { n: sourceComponent.n, par: sourceComponent.par, v: jatengValues, s: stats };
          }
          return { ...sourceComponent };
        }),
      };
    }

    const median = (items) => {
      const sorted = items.filter((value) => value != null).sort((a, b) => a - b);
      return rounded(quantile(sorted, 0.5));
    };
    return {
      DATA: {
        regions,
        med_delta: median(regions.map((region) => region.d_imdi)),
        med_cagr: median(regions.map((region) => region.cagr)),
      },
      IY,
      JN,
    };
  }

  window.loadDashboardData = async () => {
    const [csvResponse, referenceResponse] = await Promise.all([
      fetch(CSV_URL, { cache: "no-store" }),
      fetch(REFERENCE_URL, { cache: "no-store" }),
    ]);
    if (!csvResponse.ok) throw new Error(`CSV gagal dimuat (HTTP ${csvResponse.status}).`);
    if (!referenceResponse.ok) throw new Error(`Metadata gagal dimuat (HTTP ${referenceResponse.status}).`);
    const [csv, reference] = await Promise.all([csvResponse.text(), referenceResponse.json()]);
    return buildData(csv, reference);
  };

  window.loadSourceCsv = async (url) => {
    const response = await fetch(url, { cache: "no-store" });
    if (!response.ok) throw new Error(`Data sumber gagal dimuat (HTTP ${response.status}).`);
    const parsed = parseCsv(await response.text());
    return { headers: [...parsed.headers], records: parsed.records };
  };
})();
