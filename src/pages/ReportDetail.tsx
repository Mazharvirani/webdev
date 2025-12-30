import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import DashboardLayout from "@/components/DashboardLayout";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { 
  ArrowLeft, 
  AlertTriangle, 
  Shield, 
  Eye,
  Ban,
  Flag,
  Trash2,
  Archive,
  ChevronDown,
  ChevronUp
} from "lucide-react";
import { cn } from "@/lib/utils";

interface AnalyzedMessage {
  id: string;
  sender_name: string | null;
  message_text: string;
  creep_score: number;
  classification: string;
  reason: string | null;
  risky_words: string[] | null;
  language_risk: number;
  behavior_risk: number;
  profile_risk: number;
  status: string;
  ai_suggested_action: string | null;
  created_at: string;
}

interface Upload {
  id: string;
  source_type: string;
  file_name: string | null;
  total_messages: number;
  created_at: string;
}

const ReportDetail = () => {
  const { id } = useParams<{ id: string }>();
  const [upload, setUpload] = useState<Upload | null>(null);
  const [messages, setMessages] = useState<AnalyzedMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedMessage, setExpandedMessage] = useState<string | null>(null);
  const navigate = useNavigate();
  const { toast } = useToast();

  useEffect(() => {
    if (id) fetchReportData();
  }, [id]);

  const fetchReportData = async () => {
    try {
      const { data: uploadData, error: uploadError } = await supabase
        .from("chat_uploads")
        .select("*")
        .eq("id", id)
        .single();

      if (uploadError) throw uploadError;
      setUpload(uploadData);

      const { data: messagesData, error: messagesError } = await supabase
        .from("analyzed_messages")
        .select("*")
        .eq("upload_id", id)
        .order("creep_score", { ascending: false });

      if (messagesError) throw messagesError;
      setMessages(messagesData || []);
    } catch (error) {
      console.error("Error fetching report:", error);
      toast({
        variant: "destructive",
        title: "Error",
        description: "Failed to load report data.",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleAction = async (messageId: string, action: string) => {
    try {
      const newStatus = action === "quarantine" ? "quarantined" : 
                        action === "block" ? "blocked" :
                        action === "delete" ? "deleted" : "active";

      await supabase
        .from("analyzed_messages")
        .update({ status: newStatus })
        .eq("id", messageId);

      setMessages(prev => 
        prev.map(m => m.id === messageId ? { ...m, status: newStatus } : m)
      );

      toast({
        title: "Action Completed",
        description: `Message has been ${newStatus}.`,
      });
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Error",
        description: "Failed to perform action.",
      });
    }
  };

  const highlightRiskyWords = (text: string, riskyWords: string[] | null) => {
    if (!riskyWords || riskyWords.length === 0) return text;
    
    let result = text;
    riskyWords.forEach(word => {
      const regex = new RegExp(`(${word})`, 'gi');
      result = result.replace(regex, '<mark class="bg-creepy/30 text-creepy px-1 rounded">$1</mark>');
    });
    return result;
  };

  const getScoreColor = (score: number) => {
    if (score < 30) return "text-safe";
    if (score < 70) return "text-suspicious";
    return "text-creepy";
  };

  const getScoreGlow = (score: number) => {
    if (score < 30) return "cyber-glow-green";
    if (score < 70) return "cyber-glow-amber";
    return "cyber-glow-red";
  };

  const stats = {
    safe: messages.filter(m => m.classification === "safe").length,
    suspicious: messages.filter(m => m.classification === "suspicious").length,
    creepy: messages.filter(m => m.classification === "creepy").length,
  };

  const maxScore = messages.length > 0 ? Math.max(...messages.map(m => m.creep_score)) : 0;

  return (
    <DashboardLayout>
      <div className="p-6 lg:p-8">
        {/* Header */}
        <div className="flex items-center gap-4 mb-6">
          <Button variant="ghost" size="icon" onClick={() => navigate("/dashboard")}>
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <div>
            <h1 className="text-2xl font-display font-bold text-foreground">
              Report: {upload?.source_type || "Analysis"}
            </h1>
            <p className="text-sm text-muted-foreground">
              {upload?.file_name || "Pasted data"} • {new Date(upload?.created_at || "").toLocaleDateString()}
            </p>
          </div>
        </div>

        {loading ? (
          <div className="space-y-4">
            {[1, 2, 3].map(i => (
              <div key={i} className="h-24 bg-secondary/50 rounded-lg animate-pulse" />
            ))}
          </div>
        ) : (
          <>
            {/* Threat Overview */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
              {/* Threat Gauge */}
              <div className="lg:col-span-1 cyber-card p-6">
                <h3 className="text-sm font-medium text-muted-foreground mb-4 uppercase tracking-wider">
                  Threat Level
                </h3>
                <div className="text-center">
                  <div className={cn(
                    "inline-flex items-center justify-center w-32 h-32 rounded-full border-4",
                    maxScore < 30 ? "border-safe" : maxScore < 70 ? "border-suspicious" : "border-creepy",
                    getScoreGlow(maxScore)
                  )}>
                    <div>
                      <span className={cn("text-4xl font-display font-bold", getScoreColor(maxScore))}>
                        {maxScore}
                      </span>
                      <span className="text-muted-foreground">/100</span>
                    </div>
                  </div>
                  <p className={cn("mt-4 font-display font-semibold text-lg", getScoreColor(maxScore))}>
                    {maxScore < 30 ? "LOW RISK" : maxScore < 70 ? "MODERATE RISK" : "HIGH RISK"}
                  </p>
                </div>
              </div>

              {/* Stats */}
              <div className="lg:col-span-2 cyber-card p-6">
                <h3 className="text-sm font-medium text-muted-foreground mb-4 uppercase tracking-wider">
                  Analysis Summary
                </h3>
                <div className="grid grid-cols-3 gap-4">
                  <div className="text-center p-4 rounded-lg bg-safe/10 border border-safe/20">
                    <Shield className="w-8 h-8 text-safe mx-auto mb-2" />
                    <p className="text-2xl font-display font-bold text-safe">{stats.safe}</p>
                    <p className="text-sm text-muted-foreground">Safe</p>
                  </div>
                  <div className="text-center p-4 rounded-lg bg-suspicious/10 border border-suspicious/20">
                    <Eye className="w-8 h-8 text-suspicious mx-auto mb-2" />
                    <p className="text-2xl font-display font-bold text-suspicious">{stats.suspicious}</p>
                    <p className="text-sm text-muted-foreground">Suspicious</p>
                  </div>
                  <div className="text-center p-4 rounded-lg bg-creepy/10 border border-creepy/20">
                    <AlertTriangle className="w-8 h-8 text-creepy mx-auto mb-2" />
                    <p className="text-2xl font-display font-bold text-creepy">{stats.creepy}</p>
                    <p className="text-sm text-muted-foreground">Creepy</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Messages Table */}
            <div className="cyber-card overflow-hidden">
              <div className="p-4 border-b border-border">
                <h3 className="font-display font-semibold text-foreground">
                  Flagged Message Transcript
                </h3>
              </div>
              
              <div className="divide-y divide-border">
                {messages.map((message) => (
                  <div
                    key={message.id}
                    className={cn(
                      "p-4 transition-colors",
                      message.classification === "creepy" && "bg-creepy/5",
                      message.classification === "suspicious" && "bg-suspicious/5",
                      message.status !== "active" && "opacity-50"
                    )}
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex-1">
                        <div className="flex items-center gap-3 mb-2">
                          <span className={cn(
                            "threat-badge",
                            message.classification === "safe" && "threat-badge-safe",
                            message.classification === "suspicious" && "threat-badge-suspicious",
                            message.classification === "creepy" && "threat-badge-creepy"
                          )}>
                            {message.classification.toUpperCase()}
                          </span>
                          <span className={cn(
                            "text-sm font-display font-medium",
                            getScoreColor(message.creep_score)
                          )}>
                            Risk Score: {message.creep_score}
                          </span>
                          {message.status !== "active" && (
                            <span className="text-xs text-muted-foreground uppercase">
                              [{message.status}]
                            </span>
                          )}
                        </div>
                        
                        <p 
                          className="text-foreground mb-2"
                          dangerouslySetInnerHTML={{
                            __html: highlightRiskyWords(message.message_text, message.risky_words)
                          }}
                        />

                        {message.reason && (
                          <p className="text-sm text-muted-foreground italic">
                            AI Analysis: {message.reason}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center gap-2">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => setExpandedMessage(
                            expandedMessage === message.id ? null : message.id
                          )}
                        >
                          {expandedMessage === message.id ? (
                            <ChevronUp className="w-4 h-4" />
                          ) : (
                            <ChevronDown className="w-4 h-4" />
                          )}
                        </Button>
                      </div>
                    </div>

                    {/* Expanded Details */}
                    {expandedMessage === message.id && (
                      <div className="mt-4 pt-4 border-t border-border animate-fade-in">
                        <div className="grid grid-cols-3 gap-4 mb-4">
                          <div className="p-3 rounded-lg bg-secondary/50">
                            <p className="text-xs text-muted-foreground mb-1">Language Risk</p>
                            <div className="flex items-center gap-2">
                              <div className="flex-1 h-2 bg-secondary rounded-full overflow-hidden">
                                <div 
                                  className="h-full bg-primary" 
                                  style={{ width: `${message.language_risk}%` }}
                                />
                              </div>
                              <span className="text-sm font-medium">{message.language_risk}%</span>
                            </div>
                          </div>
                          <div className="p-3 rounded-lg bg-secondary/50">
                            <p className="text-xs text-muted-foreground mb-1">Behavior Risk</p>
                            <div className="flex items-center gap-2">
                              <div className="flex-1 h-2 bg-secondary rounded-full overflow-hidden">
                                <div 
                                  className="h-full bg-suspicious" 
                                  style={{ width: `${message.behavior_risk}%` }}
                                />
                              </div>
                              <span className="text-sm font-medium">{message.behavior_risk}%</span>
                            </div>
                          </div>
                          <div className="p-3 rounded-lg bg-secondary/50">
                            <p className="text-xs text-muted-foreground mb-1">Profile Risk</p>
                            <div className="flex items-center gap-2">
                              <div className="flex-1 h-2 bg-secondary rounded-full overflow-hidden">
                                <div 
                                  className="h-full bg-creepy" 
                                  style={{ width: `${message.profile_risk}%` }}
                                />
                              </div>
                              <span className="text-sm font-medium">{message.profile_risk}%</span>
                            </div>
                          </div>
                        </div>

                        {message.ai_suggested_action && (
                          <div className="p-3 rounded-lg bg-primary/10 border border-primary/20 mb-4">
                            <p className="text-sm text-primary">
                              <span className="font-medium">AI Suggestion:</span> {message.ai_suggested_action}
                            </p>
                          </div>
                        )}

                        {message.status === "active" && (
                          <div className="flex items-center gap-2">
                            <Button
                              variant="warning"
                              size="sm"
                              onClick={() => handleAction(message.id, "quarantine")}
                            >
                              <Archive className="w-4 h-4" />
                              Quarantine
                            </Button>
                            <Button
                              variant="danger"
                              size="sm"
                              onClick={() => handleAction(message.id, "block")}
                            >
                              <Ban className="w-4 h-4" />
                              Block Sender
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => handleAction(message.id, "report")}
                            >
                              <Flag className="w-4 h-4" />
                              Report
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleAction(message.id, "delete")}
                            >
                              <Trash2 className="w-4 h-4" />
                              Delete
                            </Button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </>
        )}
      </div>
    </DashboardLayout>
  );
};

export default ReportDetail;
