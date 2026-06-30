import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { 
  useRunChatChecker, 
  useGetCheckerReport, 
  useListCheckerConversations,
  getGetCheckerReportQueryKey,
  getListCheckerConversationsQueryKey,
  getGetDashboardSummaryQueryKey
} from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useToast } from "@/hooks/use-toast";
import { Play, FileText, List, AlertTriangle, ShieldCheck, PieChart } from "lucide-react";
import { SimpleMarkdown } from "@/components/markdown";
import { Skeleton } from "@/components/ui/skeleton";

export default function CheckerPage() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<'report' | 'data'>('report');

  const { data: report, isLoading: isReportLoading } = useGetCheckerReport({
    query: { queryKey: getGetCheckerReportQueryKey() }
  });

  const { data: conversations, isLoading: isConversationsLoading } = useListCheckerConversations({
    query: { queryKey: getListCheckerConversationsQueryKey() }
  });

  const runChecker = useRunChatChecker();

  const handleRunChecker = () => {
    runChecker.mutate(undefined, {
      onSuccess: (res) => {
        toast({
          title: res.success ? "Checker completed" : "Checker failed",
          description: res.message,
          variant: res.success ? "default" : "destructive",
        });
        queryClient.invalidateQueries({ queryKey: getGetCheckerReportQueryKey() });
        queryClient.invalidateQueries({ queryKey: getListCheckerConversationsQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetDashboardSummaryQueryKey() });
      },
      onError: (err: any) => {
        toast({
          title: "Execution Error",
          description: err.message || "Failed to run the checker script",
          variant: "destructive",
        });
      }
    });
  };

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500 h-full flex flex-col">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Chat Checker</h1>
          <p className="text-muted-foreground">Validate, filter, and analyze conversational datasets.</p>
        </div>
        <Button 
          onClick={handleRunChecker} 
          disabled={runChecker.isPending}
          className="gap-2 shrink-0"
        >
          {runChecker.isPending ? (
            <div className="h-4 w-4 rounded-full border-2 border-primary-foreground border-t-transparent animate-spin" />
          ) : (
            <Play className="h-4 w-4" />
          )}
          {runChecker.isPending ? "Running..." : "Run Checker Script"}
        </Button>
      </div>

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="py-4">
            <CardDescription>Total Valid</CardDescription>
            <CardTitle className="text-2xl">{report?.stats?.valid ?? 0}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="py-4">
            <CardDescription>Flagged</CardDescription>
            <CardTitle className="text-2xl text-destructive">{report?.stats?.flagged ?? 0}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="py-4">
            <CardDescription>Train Split</CardDescription>
            <CardTitle className="text-2xl">{report?.stats?.trainSplit ?? 0}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="py-4">
            <CardDescription>Test Split</CardDescription>
            <CardTitle className="text-2xl">{report?.stats?.testSplit ?? 0}</CardTitle>
          </CardHeader>
        </Card>
      </div>

      <div className="flex border-b">
        <button
          className={`px-4 py-2 border-b-2 font-medium text-sm flex items-center gap-2 transition-colors ${activeTab === 'report' ? 'border-primary text-primary' : 'border-transparent text-muted-foreground hover:text-foreground'}`}
          onClick={() => setActiveTab('report')}
        >
          <FileText className="h-4 w-4" />
          Validation Report
        </button>
        <button
          className={`px-4 py-2 border-b-2 font-medium text-sm flex items-center gap-2 transition-colors ${activeTab === 'data' ? 'border-primary text-primary' : 'border-transparent text-muted-foreground hover:text-foreground'}`}
          onClick={() => setActiveTab('data')}
        >
          <List className="h-4 w-4" />
          Dataset Browser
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
                  <PieChart className="h-12 w-12 mb-4 opacity-20" />
                  <p>No report available. Run the checker to generate one.</p>
                </div>
              )}
            </ScrollArea>
          </Card>
        )}

        {activeTab === 'data' && (
          <Card className="h-full border-card-border overflow-hidden flex flex-col">
            <ScrollArea className="h-[500px] w-full">
              {isConversationsLoading ? (
                <div className="p-6 space-y-4">
                  <Skeleton className="h-24 w-full" />
                  <Skeleton className="h-24 w-full" />
                  <Skeleton className="h-24 w-full" />
                </div>
              ) : !conversations || conversations.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-20 text-muted-foreground">
                  <Database className="h-12 w-12 mb-4 opacity-20" />
                  <p>No conversations found.</p>
                </div>
              ) : (
                <div className="divide-y">
                  {conversations.map((conv) => (
                    <div key={conv.id} className="p-4 hover:bg-muted/30 transition-colors">
                      <div className="flex items-start justify-between mb-2">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs text-muted-foreground">{conv.id}</span>
                          {conv.isFlagged ? (
                            <Badge variant="destructive" className="flex items-center gap-1 text-[10px]">
                              <AlertTriangle className="h-3 w-3" /> Flagged
                            </Badge>
                          ) : conv.isValid ? (
                            <Badge variant="secondary" className="flex items-center gap-1 text-[10px] bg-emerald-500/10 text-emerald-500 hover:bg-emerald-500/20">
                              <ShieldCheck className="h-3 w-3" /> Valid
                            </Badge>
                          ) : (
                            <Badge variant="outline" className="text-[10px]">Invalid</Badge>
                          )}
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {conv.messageCount} msgs • {conv.wordCount} words
                        </div>
                      </div>
                      
                      {conv.topic && (
                        <div className="text-sm font-medium mb-2">{conv.topic}</div>
                      )}
                      
                      {conv.flagReasons && conv.flagReasons.length > 0 && (
                        <div className="flex flex-wrap gap-1 mt-2">
                          {conv.flagReasons.map((reason, i) => (
                            <Badge key={i} variant="outline" className="text-[10px] border-destructive/30 text-destructive/80">
                              {reason}
                            </Badge>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </ScrollArea>
          </Card>
        )}
      </div>
    </div>
  );
}

function Database(props: any) {
  return (
    <svg
      {...props}
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <ellipse cx="12" cy="5" rx="9" ry="3" />
      <path d="M3 5V19A9 3 0 0 0 21 19V5" />
      <path d="M3 12A9 3 0 0 0 21 12" />
    </svg>
  );
}