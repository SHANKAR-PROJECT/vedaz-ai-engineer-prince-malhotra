import { useGetDashboardSummary, getGetDashboardSummaryQueryKey } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Link } from "wouter";
import { Activity, Beaker, CheckCircle2, MessageSquare, AlertTriangle, Database, Hash, BarChart3, Clock } from "lucide-react";
import { format } from "date-fns";

export default function DashboardPage() {
  const { data: summary, isLoading, isError } = useGetDashboardSummary({
    query: { queryKey: getGetDashboardSummaryQueryKey() }
  });

  const StatCard = ({ title, value, icon: Icon, description }: any) => (
    <Card className="bg-card border-card-border overflow-hidden group">
      <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
        <CardTitle className="text-sm font-medium text-muted-foreground">{title}</CardTitle>
        <div className="p-2 bg-primary/10 rounded-md group-hover:bg-primary/20 transition-colors">
          <Icon className="h-4 w-4 text-primary" />
        </div>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <Skeleton className="h-8 w-24 mb-1" />
        ) : (
          <div className="text-3xl font-bold tracking-tight">{value}</div>
        )}
        <p className="text-xs text-muted-foreground mt-1">{description}</p>
      </CardContent>
    </Card>
  );

  const TimeDisplay = ({ time, label }: { time: string | null | undefined, label: string }) => (
    <div className="flex items-center gap-2 text-sm">
      <Clock className="h-4 w-4 text-muted-foreground" />
      <span className="text-muted-foreground">{label}:</span>
      <span className="font-medium">{time ? format(new Date(time), "PP pp") : "Never"}</span>
    </div>
  );

  if (isError) {
    return (
      <div className="flex flex-col items-center justify-center h-[50vh] text-center">
        <AlertTriangle className="h-10 w-10 text-destructive mb-4" />
        <h2 className="text-xl font-bold">Failed to load dashboard</h2>
        <p className="text-muted-foreground">Please check if the API server is running.</p>
      </div>
    );
  }

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-bold tracking-tight">System Overview</h1>
        <p className="text-muted-foreground">High-level metrics for Vedaz conversational safety evaluation.</p>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <StatCard 
          title="Total Conversations" 
          value={summary?.totalConversations ?? 0} 
          icon={Database} 
          description="In current dataset" 
        />
        <StatCard 
          title="Valid Data" 
          value={summary?.validConversations ?? 0} 
          icon={CheckCircle2} 
          description="Passed structural checks" 
        />
        <StatCard 
          title="Flagged" 
          value={summary?.flaggedConversations ?? 0} 
          icon={AlertTriangle} 
          description="Contains safety issues" 
        />
        <StatCard 
          title="Generated" 
          value={summary?.generatedConversations ?? 0} 
          icon={MessageSquare} 
          description="By Chat Generator" 
        />
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card className="col-span-1 border-card-border">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BarChart3 className="h-5 w-5 text-primary" />
              Quality Score Average
            </CardTitle>
          </CardHeader>
          <CardContent className="flex items-center justify-center py-8">
            {isLoading ? (
              <Skeleton className="h-24 w-24 rounded-full" />
            ) : (
              <div className="relative flex items-center justify-center">
                <svg className="w-32 h-32 transform -rotate-90">
                  <circle cx="64" cy="64" r="60" stroke="currentColor" strokeWidth="8" fill="transparent" className="text-muted" />
                  <circle 
                    cx="64" cy="64" r="60" stroke="currentColor" strokeWidth="8" fill="transparent" 
                    strokeDasharray={377} 
                    strokeDashoffset={377 - (377 * (summary?.avgQualityScore ?? 0)) / 10}
                    className="text-primary transition-all duration-1000 ease-out" 
                  />
                </svg>
                <div className="absolute flex flex-col items-center justify-center text-center">
                  <span className="text-4xl font-bold">{summary?.avgQualityScore?.toFixed(1) ?? "0.0"}</span>
                  <span className="text-xs text-muted-foreground uppercase tracking-widest font-mono">/ 10</span>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="col-span-1 border-card-border">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Activity className="h-5 w-5 text-primary" />
              Script Execution Status
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            {isLoading ? (
              <div className="space-y-4">
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-full" />
              </div>
            ) : (
              <>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 border rounded-lg bg-muted/20">
                  <div className="space-y-1">
                    <h4 className="font-semibold text-sm">Chat Checker</h4>
                    <TimeDisplay time={summary?.checkerLastRun} label="Last Run" />
                  </div>
                  <Link href="/checker" className="shrink-0">
                    <Button variant="outline" size="sm" className="w-full sm:w-auto">View Report</Button>
                  </Link>
                </div>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 border rounded-lg bg-muted/20">
                  <div className="space-y-1">
                    <h4 className="font-semibold text-sm">Chat Generator</h4>
                    <TimeDisplay time={summary?.generatorLastRun} label="Last Run" />
                  </div>
                  <Link href="/generator" className="shrink-0">
                    <Button variant="outline" size="sm" className="w-full sm:w-auto">Generate</Button>
                  </Link>
                </div>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 border rounded-lg bg-muted/20">
                  <div className="space-y-1">
                    <h4 className="font-semibold text-sm">Quality Tester</h4>
                    <TimeDisplay time={summary?.testerLastRun} label="Last Run" />
                  </div>
                  <Link href="/tester" className="shrink-0">
                    <Button variant="outline" size="sm" className="w-full sm:w-auto">Evaluate</Button>
                  </Link>
                </div>
              </>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
