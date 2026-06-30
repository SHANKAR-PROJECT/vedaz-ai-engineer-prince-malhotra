import { Router } from "express";
import path from "path";
import fs from "fs";
import { execFile } from "child_process";

const router = Router();

const workspaceRoot = process.cwd().endsWith(path.join("artifacts", "api-server"))
  ? path.resolve(process.cwd(), "../..")
  : process.cwd();

const vedazRoot = path.resolve(workspaceRoot, "vedaz-project");
const scriptPath = path.join(vedazRoot, "scripts", "chat_checker.py");

// On Vercel the filesystem is read-only except /tmp
const isVercel = !!process.env.VERCEL;
const outputsDir = isVercel ? "/tmp/vedaz-outputs" : path.join(vedazRoot, "outputs");

function ensureOutputsDir() {
  if (!fs.existsSync(outputsDir)) fs.mkdirSync(outputsDir, { recursive: true });
}

function readJsonl(filePath: string): object[] {
  if (!fs.existsSync(filePath)) return [];
  const lines = fs.readFileSync(filePath, "utf-8").split("\n").filter(Boolean);
  const results: object[] = [];
  for (const line of lines) {
    try { results.push(JSON.parse(line)); } catch { /* skip */ }
  }
  return results;
}

function parseCheckerStats(content: string) {
  const extract = (label: string) => {
    const m = content.match(new RegExp(`\\| ${label} \\| (\\d+) \\|`));
    return m ? parseInt(m[1]) : 0;
  };
  return {
    total: extract("Total Conversations"),
    valid: extract("Valid Conversations"),
    malformed: extract("Malformed Conversations"),
    duplicates: extract("Exact Duplicates"),
    nearDuplicates: extract("Near-Duplicate Pairs"),
    flagged: extract("Safety-Flagged"),
    trainSplit: extract("Train Split"),
    testSplit: extract("Test Split"),
  };
}

router.post("/checker/run", (req, res) => {
  ensureOutputsDir();
  const start = Date.now();
  const python = process.platform === "win32" ? "python" : "python3";
  const env = { ...process.env, VEDAZ_OUTPUT_DIR: outputsDir };

  execFile(python, [scriptPath], { cwd: vedazRoot, timeout: 60000, env }, (err, stdout, stderr) => {
    const durationMs = Date.now() - start;
    if (err) {
      req.log?.warn({ err }, "Checker script failed");
      res.json({
        success: false,
        message: "Checker script failed",
        output: stdout || "",
        error: stderr || err.message,
        durationMs,
      });
      return;
    }
    res.json({
      success: true,
      message: "Chat checker completed successfully",
      output: stdout,
      error: null,
      durationMs,
    });
  });
});

router.get("/checker/report", (_req, res) => {
  const reportPath = path.join(outputsDir, "chat_checker_report.md");
  if (!fs.existsSync(reportPath)) {
    res.json({
      content: "No report yet. Run the Chat Checker to generate one.",
      generatedAt: null,
      stats: { total: 0, valid: 0, malformed: 0, duplicates: 0, nearDuplicates: 0, flagged: 0, trainSplit: 0, testSplit: 0 },
    });
    return;
  }

  const content = fs.readFileSync(reportPath, "utf-8");
  const stats = parseCheckerStats(content);
  const mtime = fs.statSync(reportPath).mtime.toISOString();
  res.json({ content, generatedAt: mtime, stats });
});

router.get("/checker/conversations", (_req, res) => {
  const dataPath = path.join(vedazRoot, "data", "sample_conversations.jsonl");
  const raw = readJsonl(dataPath) as Array<{ messages?: Array<{ role: string; content: string }> }>;

  const conversations = raw.map((conv, i) => {
    const messages = conv.messages ?? [];
    const text = messages.map(m => m.content ?? "").join(" ");
    const wordCount = text.split(/\s+/).filter(Boolean).length;
    return {
      id: `conv-${i + 1}`,
      topic: null,
      wordCount,
      messageCount: messages.length,
      isValid: messages.length > 0 && messages[0]?.role === "system",
      isFlagged: false,
      flagReasons: [],
      messages,
    };
  });

  res.json(conversations);
});

export default router;
