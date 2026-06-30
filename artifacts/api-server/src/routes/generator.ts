import { Router } from "express";
import path from "path";
import fs from "fs";
import { execFile } from "child_process";

const router = Router();

const workspaceRoot = process.cwd().endsWith(path.join("artifacts", "api-server"))
  ? path.resolve(process.cwd(), "../..")
  : process.cwd();

const vedazRoot = path.resolve(workspaceRoot, "vedaz-project");
const scriptPath = path.join(vedazRoot, "scripts", "chat_generator.py");

const isVercel = !!process.env.VERCEL;
const generatedDir = isVercel ? "/tmp/vedaz-generated" : path.join(vedazRoot, "generated");

function ensureGeneratedDir() {
  if (!fs.existsSync(generatedDir)) fs.mkdirSync(generatedDir, { recursive: true });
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

router.post("/generator/run", (req, res) => {
  ensureGeneratedDir();
  const topic: string = (req.body as { topic?: string; count?: number }).topic ?? "career";
  const start = Date.now();
  const python = process.platform === "win32" ? "python" : "python3";
  const env = { ...process.env, VEDAZ_GENERATED_DIR: generatedDir };

  execFile(python, [scriptPath, topic], { cwd: vedazRoot, timeout: 120000, env }, (err, stdout, stderr) => {
    const durationMs = Date.now() - start;
    if (err) {
      req.log?.warn({ err }, "Generator script failed");
      res.json({
        success: false,
        message: "Generator script failed",
        output: stdout || "",
        error: stderr || err.message,
        durationMs,
      });
      return;
    }
    res.json({
      success: true,
      message: `Generated conversations for topic: ${topic}`,
      output: stdout,
      error: null,
      durationMs,
    });
  });
});

router.get("/generator/conversations", (_req, res) => {
  const generatedPath = path.join(generatedDir, "generated_chats.jsonl");
  const raw = readJsonl(generatedPath) as Array<{
    messages?: Array<{ role: string; content: string }>;
    _topic?: string;
  }>;

  const conversations = raw.map((conv, i) => {
    const messages = conv.messages ?? [];
    const text = messages.map(m => m.content ?? "").join(" ");
    const wordCount = text.split(/\s+/).filter(Boolean).length;
    return {
      id: `gen-${i + 1}`,
      topic: (conv as Record<string, unknown>)._topic as string ?? null,
      wordCount,
      messageCount: messages.length,
      isValid: messages.length > 0 && messages[0]?.role === "system",
      isFlagged: false,
      flagReasons: [] as string[],
      messages,
    };
  });

  res.json(conversations);
});

export default router;
