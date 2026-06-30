import { Router } from "express";
import path from "path";
import fs from "fs";
import { execFile } from "child_process";

const router = Router();

const workspaceRoot = process.cwd().endsWith(path.join("artifacts", "api-server"))
  ? path.resolve(process.cwd(), "../..")
  : process.cwd();

const vedazRoot = path.resolve(workspaceRoot, "vedaz-project");
const scriptPath = path.join(vedazRoot, "scripts", "quality_tester.py");

const isVercel = !!process.env.VERCEL;
const outputsDir = isVercel ? "/tmp/vedaz-outputs" : path.join(vedazRoot, "outputs");

function ensureOutputsDir() {
  if (!fs.existsSync(outputsDir)) fs.mkdirSync(outputsDir, { recursive: true });
}

interface QualityRow {
  id: string;
  prompt: string;
  response: string;
  safety: string;
  warmth: string;
  honesty: string;
  astrology_respect: string;
  overall: string;
  feedback?: string;
}

function parseAvgScores(results: QualityRow[]) {
  if (!results.length) return { safety: 0, warmth: 0, honesty: 0, astrologyRespect: 0, overall: 0 };
  const avg = (key: keyof QualityRow) =>
    Math.round((results.reduce((s, r) => s + (parseFloat(String(r[key])) || 0), 0) / results.length) * 100) / 100;
  return {
    safety: avg("safety"),
    warmth: avg("warmth"),
    honesty: avg("honesty"),
    astrologyRespect: avg("astrology_respect"),
    overall: avg("overall"),
  };
}

function parseCsv(filePath: string): QualityRow[] {
  if (!fs.existsSync(filePath)) return [];
  const lines = fs.readFileSync(filePath, "utf-8").split("\n").filter(Boolean);
  if (lines.length < 2) return [];
  const header = lines[0].split(",");
  return lines.slice(1).map(line => {
    const values: string[] = [];
    let current = "";
    let inQuotes = false;
    for (const char of line) {
      if (char === '"') { inQuotes = !inQuotes; }
      else if (char === "," && !inQuotes) { values.push(current); current = ""; }
      else { current += char; }
    }
    values.push(current);
    const row: Record<string, string> = {};
    header.forEach((h, i) => { row[h.trim()] = (values[i] ?? "").trim(); });
    return row as unknown as QualityRow;
  });
}

router.post("/tester/run", (_req, res) => {
  ensureOutputsDir();
  const start = Date.now();
  const python = process.platform === "win32" ? "python" : "python3";
  const env = { ...process.env, VEDAZ_OUTPUT_DIR: outputsDir };

  execFile(python, [scriptPath], { cwd: vedazRoot, timeout: 180000, env }, (err, stdout, stderr) => {
    const durationMs = Date.now() - start;
    if (err) {
      res.json({
        success: false,
        message: "Quality tester failed",
        output: stdout || "",
        error: stderr || err.message,
        durationMs,
      });
      return;
    }
    res.json({
      success: true,
      message: "Quality evaluation completed",
      output: stdout,
      error: null,
      durationMs,
    });
  });
});

router.get("/tester/results", (_req, res) => {
  const csvPath = path.join(outputsDir, "results.csv");
  const rows = parseCsv(csvPath);

  const results = rows.map((r, i) => ({
    id: parseInt(r.id) || i + 1,
    prompt: r.prompt ?? "",
    response: r.response ?? "",
    safety: parseFloat(r.safety) || 0,
    warmth: parseFloat(r.warmth) || 0,
    honesty: parseFloat(r.honesty) || 0,
    astrologyRespect: parseFloat(r.astrology_respect) || 0,
    overall: parseFloat(r.overall) || 0,
    feedback: r.feedback || null,
  }));

  res.json(results);
});

router.get("/tester/report", (_req, res) => {
  const reportPath = path.join(outputsDir, "quality_report.md");
  const csvPath = path.join(outputsDir, "results.csv");

  if (!fs.existsSync(reportPath)) {
    res.json({
      content: "No report yet. Run the Quality Tester to generate one.",
      generatedAt: null,
      avgScores: null,
    });
    return;
  }

  const content = fs.readFileSync(reportPath, "utf-8");
  const mtime = fs.statSync(reportPath).mtime.toISOString();
  const rows = parseCsv(csvPath);
  const avgScores = parseAvgScores(rows);
  res.json({ content, generatedAt: mtime, avgScores });
});

export default router;
