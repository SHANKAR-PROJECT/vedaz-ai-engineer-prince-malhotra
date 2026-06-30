import { Router } from "express";
import path from "path";
import fs from "fs";

const router = Router();

const workspaceRoot = process.cwd().endsWith(path.join("artifacts", "api-server"))
  ? path.resolve(process.cwd(), "../..")
  : process.cwd();

const vedazRoot = path.resolve(workspaceRoot, "vedaz-project");

const isVercel = !!process.env.VERCEL;
const outputsDir = isVercel ? "/tmp/vedaz-outputs" : path.join(vedazRoot, "outputs");
const generatedDir = isVercel ? "/tmp/vedaz-generated" : path.join(vedazRoot, "generated");

function readJsonl(filePath: string): object[] {
  if (!fs.existsSync(filePath)) return [];
  const lines = fs.readFileSync(filePath, "utf-8").split("\n").filter(Boolean);
  const results: object[] = [];
  for (const line of lines) {
    try { results.push(JSON.parse(line)); } catch { /* skip */ }
  }
  return results;
}

function parseCheckerStats() {
  const report = path.join(outputsDir, "chat_checker_report.md");
  if (!fs.existsSync(report)) return null;
  const content = fs.readFileSync(report, "utf-8");
  const extract = (label: string) => {
    const m = content.match(new RegExp(`\\| ${label} \\| (\\d+) \\|`));
    return m ? parseInt(m[1]) : 0;
  };
  return {
    total: extract("Total Conversations"),
    valid: extract("Valid Conversations"),
    malformed: extract("Malformed Conversations"),
    flagged: extract("Safety-Flagged"),
  };
}

function parseQualityAvg() {
  const csv = path.join(outputsDir, "results.csv");
  if (!fs.existsSync(csv)) return null;
  const lines = fs.readFileSync(csv, "utf-8").split("\n").filter(Boolean);
  if (lines.length < 2) return null;
  const header = lines[0].split(",");
  const overallIdx = header.indexOf("overall");
  if (overallIdx === -1) return null;
  let sum = 0, count = 0;
  for (const line of lines.slice(1)) {
    const val = parseFloat(line.split(",")[overallIdx]);
    if (!isNaN(val)) { sum += val; count++; }
  }
  return count > 0 ? Math.round((sum / count) * 100) / 100 : 0;
}

function getFileModTime(filePath: string): string | null {
  if (!fs.existsSync(filePath)) return null;
  return fs.statSync(filePath).mtime.toISOString();
}

router.get("/dashboard/summary", (_req, res) => {
  const stats = parseCheckerStats();
  const avgQuality = parseQualityAvg() ?? 0;
  const generated = readJsonl(path.join(generatedDir, "generated_chats.jsonl"));

  res.json({
    totalConversations: stats?.total ?? 0,
    validConversations: stats?.valid ?? 0,
    flaggedConversations: stats?.flagged ?? 0,
    generatedConversations: generated.length,
    avgQualityScore: avgQuality,
    checkerLastRun: getFileModTime(path.join(outputsDir, "chat_checker_report.md")),
    generatorLastRun: getFileModTime(path.join(generatedDir, "generated_chats.jsonl")),
    testerLastRun: getFileModTime(path.join(outputsDir, "results.csv")),
  });
});

export default router;
