import * as XLSX from "xlsx";

function safeFilename(name, ext) {
  const base = String(name || "kortex-chart")
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, "-")
    .replace(/(^-|-$)/g, "");
  const dateSuffix = new Date().toISOString().slice(0, 10);
  return `${base || "kortex-chart"}-${dateSuffix}.${ext}`;
}

function triggerDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 100);
}

function sanitizeCell(value) {
  if (value === null || value === undefined) return "";
  const str = String(value);
  return /^[\t\r ]*[=+\-@]/.test(str) ? `'${str}` : str;
}

export function exportChartToCsv(rows = [], title = "kortex-chart") {
  if (!Array.isArray(rows) || rows.length === 0) return;
  const headers = Array.from(
    rows.reduce((set, row) => {
      Object.keys(row || {}).forEach((k) => set.add(k));
      return set;
    }, new Set())
  );
  const escapeCsv = (val) => `"${sanitizeCell(val).replace(/"/g, '""')}"`;
  const lines = [
    headers.map(escapeCsv).join(","),
    ...rows.map((row) => headers.map((h) => escapeCsv(row?.[h])).join(",")),
  ];
  const blob = new Blob(["\uFEFF", lines.join("\n")], {
    type: "text/csv;charset=utf-8;",
  });
  triggerDownload(blob, safeFilename(title, "csv"));
}

export function exportChartToExcel(rows = [], title = "kortex-chart", sheetName = "Chart Data") {
  if (!Array.isArray(rows) || rows.length === 0) return;
  const cleanRows = rows.map((row) =>
    Object.fromEntries(
      Object.entries(row || {}).map(([k, v]) => [k, v === undefined ? "" : v])
    )
  );
  const worksheet = XLSX.utils.json_to_sheet(cleanRows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, sheetName.slice(0, 31));
  XLSX.writeFile(workbook, safeFilename(title, "xlsx"));
}

export function exportChartToJson(rows = [], title = "kortex-chart") {
  if (!Array.isArray(rows) || rows.length === 0) return;
  const blob = new Blob([JSON.stringify(rows, null, 2)], {
    type: "application/json;charset=utf-8;",
  });
  triggerDownload(blob, safeFilename(title, "json"));
}

function cloneChartSvg(containerEl) {
  if (!containerEl) return null;
  const svg =
    containerEl.querySelector("svg.recharts-surface") ||
    containerEl.querySelector("svg");
  if (!svg) return null;

  const rect = svg.getBoundingClientRect();
  const width = Math.max(Math.round(rect.width), 400);
  const height = Math.max(Math.round(rect.height), 240);

  const cloned = svg.cloneNode(true);
  cloned.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  cloned.setAttribute("width", String(width));
  cloned.setAttribute("height", String(height));
  return { cloned, width, height };
}

export function exportChartToSvg(containerEl, title = "kortex-chart") {
  const res = cloneChartSvg(containerEl);
  if (!res) return false;
  const serializer = new XMLSerializer();
  const svgStr = serializer.serializeToString(res.cloned);
  const blob = new Blob([svgStr], { type: "image/svg+xml;charset=utf-8;" });
  triggerDownload(blob, safeFilename(title, "svg"));
  return true;
}

export function exportChartToPng(
  containerEl,
  title = "kortex-chart",
  backgroundColor = "#FFFFFF"
) {
  const res = cloneChartSvg(containerEl);
  if (!res) return false;
  const { cloned, width, height } = res;
  const serializer = new XMLSerializer();
  const svgStr = serializer.serializeToString(cloned);
  const svgBlob = new Blob([svgStr], { type: "image/svg+xml;charset=utf-8;" });
  const url = URL.createObjectURL(svgBlob);

  const img = new Image();
  img.onload = () => {
    const scale = 2;
    const canvas = document.createElement("canvas");
    canvas.width = width * scale;
    canvas.height = height * scale;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = backgroundColor;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.scale(scale, scale);
    ctx.drawImage(img, 0, 0, width, height);
    URL.revokeObjectURL(url);

    canvas.toBlob((pngBlob) => {
      if (pngBlob) {
        triggerDownload(pngBlob, safeFilename(title, "png"));
      }
    }, "image/png");
  };
  img.onerror = () => URL.revokeObjectURL(url);
  img.src = url;
  return true;
}
