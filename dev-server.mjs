import { copyFileSync, existsSync, readFileSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const dashboardRoot = resolve(fileURLToPath(new URL(".", import.meta.url)));
const repositoryRoot = resolve(dashboardRoot, "..");
const sourceCsv = resolve(repositoryRoot, "data", "clean", "dataset_sukoharjo_dashboard_2021_2025.csv");
const deployedCsv = resolve(dashboardRoot, "data", "regions.csv");

if (sourceCsv !== deployedCsv && existsSync(sourceCsv)) {
  copyFileSync(sourceCsv, deployedCsv);
  console.log(`CSV sumber disinkronkan (${statSync(deployedCsv).size.toLocaleString()} byte).`);
} else if (statSync(deployedCsv).size > 0) {
  console.log(`Memakai CSV yang disertakan (${statSync(deployedCsv).size.toLocaleString()} byte).`);
} else {
  throw new Error("CSV tidak ditemukan. Pastikan data/regions.csv tersedia.");
}

const contentTypes = {
  ".css": "text/css; charset=utf-8",
  ".csv": "text/csv; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".webp": "image/webp",
  ".xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
};

const server = createServer((request, response) => {
  const pathname = decodeURIComponent(new URL(request.url, "http://localhost").pathname);
  const relativePath = pathname === "/" ? "index.html" : pathname.replace(/^\/+/, "");
  const filePath = resolve(dashboardRoot, relativePath);
  if (filePath !== dashboardRoot && !filePath.startsWith(dashboardRoot + sep)) {
    response.writeHead(403).end("Forbidden");
    return;
  }

  try {
    const contents = readFileSync(filePath);
    response.writeHead(200, {
      "Cache-Control": "no-store",
      "Content-Type": contentTypes[extname(filePath)] || "application/octet-stream",
    });
    response.end(contents);
  } catch {
    response.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" }).end("Not found");
  }
});

const port = Number(process.env.PORT || 8000);
server.listen(port, "127.0.0.1", () => {
  console.log(`Dashboard lokal: http://127.0.0.1:${port}/`);
  console.log("Tekan Ctrl+C untuk menghentikan server.");
});
