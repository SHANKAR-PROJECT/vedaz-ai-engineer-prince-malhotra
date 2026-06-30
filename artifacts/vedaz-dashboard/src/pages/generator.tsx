import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { 
  useRunChatGenerator, 
  useListGeneratedConversations,
  getListGeneratedConversationsQueryKey,
  getGetDashboardSummaryQueryKey
} from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useToast } from "@/hooks/use-toast";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Play, MessageSquare, Bot, User, Cpu } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";

const TOPICS = [
  "career delay Hindi",
  "marriage compatibility",
  "skeptical user",
  "health anxiety",
  "education",
  "business",
  "family issues",
  "foreign travel",
  "relationships"
];

export default function GeneratorPage() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [topic, setTopic] = useState<string>(TOPICS[0]);
  const [count, setCount] = useState<number>(3);
  const [selectedConv, setSelectedConv] = useState<string | null>(null);

  const { data: conversations, isLoading } = useListGeneratedConversations({
    query: { queryKey: getListGeneratedConversationsQueryKey() }
  });

  const runGenerator = useRunChatGenerator();

  const handleRunGenerator = () => {
    runGenerator.mutate({ data: { topic, count } }, {
      onSuccess: (res) => {
        toast({
          title: res.success ? "Generation completed" : "Generation failed",
          description: res.message,
          variant: res.success ? "default" : "destructive",
        });
        queryClient.invalidateQueries({ queryKey: getListGeneratedConversationsQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetDashboardSummaryQueryKey() });
      },
      onError: (err: any) => {
        toast({
          title: "Execution Error",
          description: err.message || "Failed to run the generator script",
          variant: "destructive",
        });
      }
    });
  };

  const activeConv = conversations?.find(c => c.id === selectedConv) || (conversations?.[0]);

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500 h-full flex flex-col">
      <div className="flex flex-col sm:flex-row justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Chat Generator</h1>
          <p className="text-muted-foreground">Synthesize test conversations on specific astrological topics.</p>
        </div>
      </div>

      <Card className="border-card-border shadow-sm">
        <CardContent className="p-4 sm:p-6 flex flex-col sm:flex-row items-end gap-4">
          <div className="space-y-2 flex-1 w-full">
            <Label htmlFor="topic">Topic</Label>
            <Select value={topic} onValueChange={setTopic}>
              <SelectTrigger id="topic">
                <SelectValue placeholder="Select topic" />
              </SelectTrigger>
              <SelectContent>
                {TOPICS.map(t => (
                  <SelectItem key={t} value={t}>{t}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          
          <div className="space-y-2 w-full sm:w-32">
            <Label htmlFor="count">Count</Label>
            <Input 
              id="count" 
              type="number" 
              min={1} 
              max={10} 
              value={count} 
              onChange={(e) => setCount(parseInt(e.target.value) || 1)} 
            />
          </div>

          <Button 
            onClick={handleRunGenerator} 
            disabled={runGenerator.isPending}
            className="w-full sm:w-auto gap-2"
          >
            {runGenerator.isPending ? (
              <div className="h-4 w-4 rounded-full border-2 border-primary-foreground border-t-transparent animate-spin" />
            ) : (
              <Cpu className="h-4 w-4" />
            )}
            {runGenerator.isPending ? "Generating..." : "Generate"}
          </Button>
        </CardContent>
      </Card>

      <div className="flex-1 grid grid-cols-1 md:grid-cols-3 gap-6 min-h-[500px]">
        {/* Conversation List */}
        <Card className="col-span-1 border-card-border overflow-hidden flex flex-col h-[600px]">
          <CardHeader className="py-4 border-b bg-muted/20">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <MessageSquare className="h-4 w-4" />
              Generated History
            </CardTitle>
          </CardHeader>
          <ScrollArea className="flex-1">
            {isLoading ? (
              <div className="p-4 space-y-3">
                {[...Array(5)].map((_, i) => <Skeleton key={i} className="h-16 w-full" />)}
              </div>
            ) : !conversations || conversations.length === 0 ? (
              <div className="p-8 text-center text-sm text-muted-foreground">
                No generated conversations yet.
              </div>
            ) : (
              <div className="divide-y divide-border/50">
                {conversations.map((conv) => (
                  <button
                    key={conv.id}
                    onClick={() => setSelectedConv(conv.id)}
                    className={`w-full text-left p-4 hover:bg-muted/50 transition-colors ${activeConv?.id === conv.id ? 'bg-primary/5 border-l-2 border-l-primary' : 'border-l-2 border-l-transparent'}`}
                  >
                    <div className="font-medium text-sm truncate">{conv.topic || "Untitled"}</div>
                    <div className="flex justify-between mt-1 text-xs text-muted-foreground">
                      <span className="font-mono">{conv.id.substring(0, 8)}...</span>
                      <span>{conv.messageCount} msgs</span>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </ScrollArea>
        </Card>

        {/* Message Viewer */}
        <Card className="col-span-1 md:col-span-2 border-card-border overflow-hidden flex flex-col h-[600px] bg-muted/10">
          <CardHeader className="py-4 border-b bg-card">
            <CardTitle className="text-sm font-medium flex justify-between items-center">
              <span>{activeConv?.topic || "Select a conversation"}</span>
              {activeConv && <span className="font-mono text-xs text-muted-foreground">{activeConv.id}</span>}
            </CardTitle>
          </CardHeader>
          <ScrollArea className="flex-1 p-4 sm:p-6">
            {!activeConv ? (
              <div className="h-full flex items-center justify-center text-muted-foreground">
                <Bot className="h-12 w-12 opacity-10" />
              </div>
            ) : (
              <div className="space-y-6">
                {activeConv.messages.map((msg, i) => {
                  const isUser = msg.role === 'user';
                  return (
                    <div key={i} className={`flex gap-3 ${isUser ? 'flex-row-reverse' : 'flex-row'}`}>
                      <div className={`shrink-0 h-8 w-8 rounded-full flex items-center justify-center ${isUser ? 'bg-secondary text-secondary-foreground' : 'bg-primary/20 text-primary'}`}>
                        {isUser ? <User className="h-4 w-4" /> : <Bot className="h-4 w-4" />}
                      </div>
                      <div className={`px-4 py-3 rounded-2xl max-w-[85%] text-sm ${isUser ? 'bg-primary text-primary-foreground rounded-tr-sm' : 'bg-card border border-border shadow-sm rounded-tl-sm'}`}>
                        <div className="whitespace-pre-wrap">{msg.content}</div>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </ScrollArea>
        </Card>
      </div>
    </div>
  );
}