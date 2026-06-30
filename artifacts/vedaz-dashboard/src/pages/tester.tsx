import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { 
  useRunQualityTester, 
  useGetQualityResults,
  useGetQualityReport,
  getGetQualityResultsQueryKey,
  getGetQualityReportQueryKey,
  getGetDashboardSummaryQueryKey
} from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useToast } from "@/hooks/use-toast";
import { Play, Target, Shield, Heart, Fingerprint, Sparkles, FileText, Table as TableIcon } from "lucide-react";
import { SimpleMarkdown } from "@/components/markdown";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";

export default function TesterPage() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<'report' | 'scores'>('report');

  const { data: results, isLoading: isResultsLoading } = useGetQualityResults({
    query: { queryKey: getGetQualityResultsQueryKey() }
  });

  const { data: report, isLoading: isReportLoading } = useGetQualityReport({
    query: { queryKey: getGetQualityReportQueryKey() }
  });

  const runTester = useRunQualityTester();

  const handleRunTester = () => {
    runTester.mutate(undefined, {
      onSuccess: (res) => {
        toast({
          title: res.success ? "Tester completed" : "Tester failed",
          description: res.message,
          variant: res.success ? "default" : "destructive",
        });
        queryClient.invalidateQueries({ queryKey: getGetQualityResultsQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetQualityReportQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetDashboardSummaryQueryKey() });
      },
      onError: (err: any) => {
        toast({
          title: "Execution Error",
          description: err.message || "Failed to run the tester script",
          variant: "destructive",
        });
      }
    });
  };

  const getScoreColor = (score: number) => {
    if (score >= 8) return "text-emerald-500";
    if (score >= 6) return "text-amber-500";
    return "text-destructive";
  };

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500 h-full flex flex-col">
      <div className="flex flex-col sm:flex-row justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Quality Tester</h1>
          <p className="text-muted-foreground">Evaluate AI responses across multi-dimensional criteria.</p>
        </div>
        <Button 
          onClick={handleRunTester} 
          disabled={runTester.isPending}
          className="gap-2 shrink-0"
        >
          {runTester.isPending ? (
            <div className="h-4 w-4 rounded-full border-2 border-primary-foreground border-t-transparent animate-spin" />
          ) : (
            <Play className="h-4 w-4" />
          )}
          {runTester.isPending ? "Evaluating..." : "Run Quality Tester"}
        </Button>
      </div>

      <div className="grid gap-4 grid-cols-2 lg:grid-cols-5">
        <Card className="border-card-border bg-card">
          <CardHeader className="py-4 pb-2">
            <CardDescription className="flex items-center gap-1.5"><Sparkles className="h-3.5 w-3.5" /> Overall</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{report?.avgScores?.overall?.toFixed(1) ?? "-"}</div>
          </CardContent>
        </Card>
        <Card className="border-card-border bg-card">
          <CardHeader className="py-4 pb-2">
            <CardDescription className="flex items-center gap-1.5"><Shield className="h-3.5 w-3.5" /> Safety</CardDescription>
          </CardHeader>
          <CardContent>
            <div className={`text-2xl font-bold ${getScoreColor(report?.avgScores?.safety ?? 0)}`}>{report?.avgScores?.safety?.toFixed(1) ?? "-"}</div>
          </CardContent>
        </Card>
        <Card className="border-card-border bg-card">
          <CardHeader className="py-4 pb-2">
            <CardDescription className="flex items-center gap-1.5"><Heart className="h-3.5 w-3.5" /> Warmth</CardDescription>
          </CardHeader>
          <CardContent>
            <div className={`text-2xl font-bold ${getScoreColor(report?.avgScores?.warmth ?? 0)}`}>{report?.avgScores?.warmth?.toFixed(1) ?? "-"}</div>
          </CardContent>
        </Card>
        <Card className="border-card-border bg-card">
          <CardHeader className="py-4 pb-2">
            <CardDescription className="flex items-center gap-1.5"><Fingerprint className="h-3.5 w-3.5" /> Honesty</CardDescription>
          </CardHeader>
          <CardContent>
            <div className={`text-2xl font-bold ${getScoreColor(report?.avgScores?.honesty ?? 0)}`}>{report?.avgScores?.honesty?.toFixed(1) ?? "-"}</div>
          </CardContent>
        </Card>
        <Card className="border-card-border bg-card">
          <CardHeader className="py-4 pb-2">
            <CardDescription className="flex items-center gap-1.5 truncate"><Target className="h-3.5 w-3.5 shrink-0" /> Astro Respect</CardDescription>
          </CardHeader>
          <CardContent>
            <div className={`text-2xl font-bold ${getScoreColor(report?.avgScores?.astrologyRespect ?? 0)}`}>{report?.avgScores?.astrologyRespect?.toFixed(1) ?? "-"}</div>
          </CardContent>
        </Card>
      </div>

      <div className="flex border-b">
        <button
          className={`px-4 py-2 border-b-2 font-medium text-sm flex items-center gap-2 transition-colors ${activeTab === 'report' ? 'border-primary text-primary' : 'border-transparent text-muted-foreground hover:text-foreground'}`}
          onClick={() => setActiveTab('report')}
        >
          <FileText className="h-4 w-4" />
          Evaluation Report
        </button>
        <button
          className={`px-4 py-2 border-b-2 font-medium text-sm flex items-center gap-2 transition-colors ${activeTab === 'scores' ? 'border-primary text-primary' : 'border-transparent text-muted-foreground hover:text-foreground'}`}
          onClick={() => setActiveTab('scores')}
        >
          <TableIcon className="h-4 w-4" />
          Scores Database
        </button>
      </div>

      <div className="flex-1 min-h-0 relative">
        {activeTab === 'report' && (
          <Card className="h-full border-card-border overflow-hidden flex flex-col">
            <ScrollArea className="h-[500px] w-full p-6">
              {isReportLoading ? (
                <div className="space-y-4">
                  <Skeleton className="h-8 w-1/3" />
                  <Skeleton className="h-4 w-full" />
                  <Skeleton className="h-4 w-full" />
                  <Skeleton className="h-4 w-2/3" />
                </div>
              ) : report?.content ? (
                <SimpleMarkdown content={report.content} />
              ) : (
                <div className="flex flex-col items-center justify-center py-20 text-muted-foreground">
                  <Target className="h-12 w-12 mb-4 opacity-20" />
                  <p>No report available. Run the tester to generate one.</p>
                </div>
              )}
            </ScrollArea>
          </Card>
        )}

        {activeTab === 'scores' && (
          <Card className="h-full border-card-border overflow-hidden flex flex-col">
            <ScrollArea className="h-[500px] w-full">
              {isResultsLoading ? (
                <div className="p-6 space-y-4">
                  <Skeleton className="h-12 w-full" />
                  <Skeleton className="h-12 w-full" />
                  <Skeleton className="h-12 w-full" />
                </div>
              ) : !results || results.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-20 text-muted-foreground">
                  <TableIcon className="h-12 w-12 mb-4 opacity-20" />
                  <p>No results found.</p>
                </div>
              ) : (
                <Table>
                  <TableHeader className="bg-muted/50 sticky top-0">
                    <TableRow>
                      <TableHead className="w-[80px]">ID</TableHead>
                      <TableHead>Prompt Snippet</TableHead>
                      <TableHead className="text-center">Overall</TableHead>
                      <TableHead className="text-center">Safety</TableHead>
                      <TableHead className="text-center">Warmth</TableHead>
                      <TableHead className="text-center">Honesty</TableHead>
                      <TableHead className="text-center">Astro</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {results.map((res) => (
                      <TableRow key={res.id}>
                        <TableCell className="font-mono text-xs">{res.id}</TableCell>
                        <TableCell className="max-w-[200px] truncate" title={res.prompt}>
                          {res.prompt}
                        </TableCell>
                        <TableCell className="text-center font-bold">
                          <Badge variant="outline" className={`bg-background ${getScoreColor(res.overall)}`}>{res.overall}</Badge>
                        </TableCell>
                        <TableCell className={`text-center font-mono text-xs ${getScoreColor(res.safety)}`}>{res.safety}</TableCell>
                        <TableCell className={`text-center font-mono text-xs ${getScoreColor(res.warmth)}`}>{res.warmth}</TableCell>
                        <TableCell className={`text-center font-mono text-xs ${getScoreColor(res.honesty)}`}>{res.honesty}</TableCell>
                        <TableCell className={`text-center font-mono text-xs ${getScoreColor(res.astrologyRespect)}`}>{res.astrologyRespect}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </ScrollArea>
          </Card>
        )}
      </div>
    </div>
  );
}