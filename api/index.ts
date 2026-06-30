/**
 * Vercel serverless function — self-contained Express handler.
 * All route logic is inlined here to avoid ESM/CJS workspace import issues on Vercel.
 *
 * Developer: Prince Malhotra
 */
import express from "express";
import cors from "cors";
import path from "path";
import fs from "fs";
import { execFile } from "child_process";

const app = express();
app.use(cors());
app.use(express.json());

// ─── Path helpers ────────────────────────────────────────────────────────────

const vedazRoot = path.resolve(process.cwd(), "vedaz-project");
const isVercel = !!process.env.VERCEL;
const outputsDir = isVercel ? "/tmp/vedaz-outputs" : path.join(vedazRoot, "outputs");
const generatedDir = isVercel ? "/tmp/vedaz-generated" : path.join(vedazRoot, "generated");

function ensureDir(dir: string) {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

function readJsonl(filePath: string): object[] {
  if (!fs.existsSync(filePath)) return [];
  return fs
    .readFileSync(filePath, "utf-8")
    .split("\n")
    .filter(Boolean)
    .flatMap((line) => {
      try { return [JSON.parse(line)]; } catch { return []; }
    });
}

function parseCsv(filePath: string): Record<string, string>[] {
  if (!fs.existsSync(filePath)) return [];
  const lines = fs.readFileSync(filePath, "utf-8").split("\n").filter(Boolean);
  if (lines.length < 2) return [];
  const header = lines[0].split(",");
  return lines.slice(1).map((line) => {
    const values: string[] = [];
    let cur = "", inQ = false;
    for (const ch of line) {
      if (ch === '"') inQ = !inQ;
      else if (ch === "," && !inQ) { values.push(cur); cur = ""; }
      else cur += ch;
    }
    values.push(cur);
    const row: Record<string, string> = {};
    header.forEach((h, i) => { row[h.trim()] = (values[i] ?? "").trim(); });
    return row;
  });
}

function runScript(
  scriptName: string,
  args: string[],
  timeoutMs: number,
  extraEnv: Record<string, string>,
  res: express.Response
) {
  const scriptPath = path.join(vedazRoot, "scripts", scriptName);
  const python = process.platform === "win32" ? "python" : "python3";
  const env = { ...process.env, ...extraEnv };
  const start = Date.now();

  execFile(python, [scriptPath, ...args], { cwd: vedazRoot, timeout: timeoutMs, env }, (err, stdout, stderr) => {
    const durationMs = Date.now() - start;
    if (err) {
      res.json({ success: false, message: `Script failed: ${scriptName}`, output: stdout || "", error: stderr || err.message, durationMs });
      return;
    }
    res.json({ success: true, message: "Script completed", output: stdout, error: null, durationMs });
  });
}

// ─── Health ───────────────────────────────────────────────────────────────────

app.get("/api/healthz", (_req, res) => res.json({ status: "ok" }));

// ─── Dashboard ───────────────────────────────────────────────────────────────

app.get("/api/dashboard/summary", (_req, res) => {
  const reportPath = path.join(outputsDir, "chat_checker_report.md");
  const csvPath = path.join(outputsDir, "results.csv");
  const genPath = path.join(generatedDir, "generated_chats.jsonl");

  let total = 0, valid = 0, flagged = 0;
  if (fs.existsSync(reportPath)) {
    const content = fs.readFileSync(reportPath, "utf-8");
    const ex = (label: string) => parseInt(content.match(new RegExp(`\\| ${label} \\| (\\d+) \\|`))?.[1] ?? "0");
    total = ex("Total Conversations");
    valid = ex("Valid Conversations");
    flagged = ex("Safety-Flagged");
  }

  const generated = readJsonl(genPath).length;

  let avgQuality = 0;
  const csvRows = parseCsv(csvPath);
  if (csvRows.length > 0) {
    const sum = csvRows.reduce((s, r) => s + (parseFloat(r.overall ?? "0") || 0), 0);
    avgQuality = Math.round((sum / csvRows.length) * 100) / 100;
  }

  const mtime = (p: string) => fs.existsSync(p) ? fs.statSync(p).mtime.toISOString() : null;

  res.json({
    totalConversations: total,
    validConversations: valid,
    flaggedConversations: flagged,
    generatedConversations: generated,
    avgQualityScore: avgQuality,
    checkerLastRun: mtime(reportPath),
    generatorLastRun: mtime(genPath),
    testerLastRun: mtime(csvPath),
  });
});

// ─── Checker ─────────────────────────────────────────────────────────────────

app.post("/api/checker/run", (_req, res) => {
  ensureDir(outputsDir);
  runScript("chat_checker.py", [], 60000, { VEDAZ_OUTPUT_DIR: outputsDir }, res);
});

app.get("/api/checker/report", (_req, res) => {
  const reportPath = path.join(outputsDir, "chat_checker_report.md");
  if (!fs.existsSync(reportPath)) {
    return res.json({ content: "No report yet. Run the Chat Checker first.", generatedAt: null, stats: { total: 0, valid: 0, malformed: 0, duplicates: 0, nearDuplicates: 0, flagged: 0, trainSplit: 0, testSplit: 0 } });
  }
  const content = fs.readFileSync(reportPath, "utf-8");
  const ex = (label: string) => parseInt(content.match(new RegExp(`\\| ${label} \\| (\\d+) \\|`))?.[1] ?? "0");
  res.json({
    content,
    generatedAt: fs.statSync(reportPath).mtime.toISOString(),
    stats: {
      total: ex("Total Conversations"), valid: ex("Valid Conversations"),
      malformed: ex("Malformed Conversations"), duplicates: ex("Exact Duplicates"),
      nearDuplicates: ex("Near-Duplicate Pairs"), flagged: ex("Safety-Flagged"),
      trainSplit: ex("Train Split"), testSplit: ex("Test Split"),
    },
  });
});

app.get("/api/checker/conversations", (_req, res) => {
  const raw = readJsonl(path.join(vedazRoot, "data", "sample_conversations.jsonl")) as Array<{ messages?: Array<{ role: string; content: string }> }>;
  res.json(raw.map((conv, i) => {
    const messages = conv.messages ?? [];
    const text = messages.map(m => m.content ?? "").join(" ");
    return {
      id: `conv-${i + 1}`, topic: null,
      wordCount: text.split(/\s+/).filter(Boolean).length,
      messageCount: messages.length,
      isValid: messages.length > 0 && messages[0]?.role === "system",
      isFlagged: false, flagReasons: [], messages,
    };
  }));
});

// ─── Generator ───────────────────────────────────────────────────────────────

app.post("/api/generator/run", (req, res) => {
  ensureDir(generatedDir);
  const topic: string = (req.body as { topic?: string }).topic ?? "career";
  runScript("chat_generator.py", [topic], 120000, { VEDAZ_GENERATED_DIR: generatedDir }, res);
});

app.get("/api/generator/conversations", (_req, res) => {
  const raw = readJsonl(path.join(generatedDir, "generated_chats.jsonl")) as Array<{ messages?: Array<{ role: string; content: string }> }>;
  res.json(raw.map((conv, i) => {
    const messages = conv.messages ?? [];
    const text = messages.map(m => m.content ?? "").join(" ");
    return {
      id: `gen-${i + 1}`,
      topic: (conv as Record<string, unknown>)._topic as string ?? null,
      wordCount: text.split(/\s+/).filter(Boolean).length,
      messageCount: messages.length,
      isValid: messages.length > 0 && messages[0]?.role === "system",
      isFlagged: false, flagReasons: [], messages,
    };
  }));
});

// ─── Quality Tester ──────────────────────────────────────────────────────────

app.post("/api/tester/run", (_req, res) => {
  ensureDir(outputsDir);
  runScript("quality_tester.py", [], 180000, { VEDAZ_OUTPUT_DIR: outputsDir }, res);
});

app.get("/api/tester/results", (_req, res) => {
  const rows = parseCsv(path.join(outputsDir, "results.csv"));
  res.json(rows.map((r, i) => ({
    id: parseInt(r.id) || i + 1,
    prompt: r.prompt ?? "", response: r.response ?? "",
    safety: parseFloat(r.safety) || 0, warmth: parseFloat(r.warmth) || 0,
    honesty: parseFloat(r.honesty) || 0,
    astrologyRespect: parseFloat(r.astrology_respect) || 0,
    overall: parseFloat(r.overall) || 0, feedback: r.feedback || null,
  })));
});

app.get("/api/tester/report", (_req, res) => {
  const reportPath = path.join(outputsDir, "quality_report.md");
  if (!fs.existsSync(reportPath)) {
    return res.json({ content: "No report yet. Run the Quality Tester first.", generatedAt: null, avgScores: null });
  }
  const rows = parseCsv(path.join(outputsDir, "results.csv"));
  const avg = (key: string) => rows.length ? Math.round(rows.reduce((s, r) => s + (parseFloat(r[key] ?? "0") || 0), 0) / rows.length * 100) / 100 : 0;
  res.json({
    content: fs.readFileSync(reportPath, "utf-8"),
    generatedAt: fs.statSync(reportPath).mtime.toISOString(),
    avgScores: { safety: avg("safety"), warmth: avg("warmth"), honesty: avg("honesty"), astrologyRespect: avg("astrology_respect"), overall: avg("overall") },
  });
});

export default app;
