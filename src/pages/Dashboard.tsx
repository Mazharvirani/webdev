import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import DashboardLayout from "@/components/DashboardLayout";
import { Button } from "@/components/ui/button";
import { 
  MessageCircle, 
  Shield, 
  AlertTriangle, 
  CheckCircle,
  Plus,
  Activity,
  Eye
} from "lucide-react";

interface Stats {
  totalMessages: number;
  safeMessages: number;
  suspiciousMessages: number;
  creepyMessages: number;
}

interface RecentAudit {
  id: string;
  source_type: string;
  file_name: string | null;
  created_at: string;
  total_messages: number;
  analyzed: boolean;
  highRisk: boolean;
}

const Dashboard = () => {
  const [stats, setStats] = useState<Stats>({
    totalMessages: 0,
    safeMessages: 0,
    suspiciousMessages: 0,
    creepyMessages: 0,
  });
  const [recentAudits, setRecentAudits] = useState<RecentAudit[]>([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const fetchDashboardData = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      // Fetch message stats
      const { data: messages } = await supabase
        .from("analyzed_messages")
        .select("classification")
        .eq("user_id", user.id);

      if (messages) {
        const safeCount = messages.filter(m => m.classification === "safe").length;
        const suspiciousCount = messages.filter(m => m.classification === "suspicious").length;
        const creepyCount = messages.filter(m => m.classification === "creepy").length;

        setStats({
          totalMessages: messages.length,
          safeMessages: safeCount,
          suspiciousMessages: suspiciousCount,
          creepyMessages: creepyCount,
        });
      }

      // Fetch recent uploads
      const { data: uploads } = await supabase
        .from("chat_uploads")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(5);

      if (uploads) {
        const auditsWithRisk = await Promise.all(
          uploads.map(async (upload) => {
            const { data: creepyMsgs } = await supabase
              .from("analyzed_messages")
              .select("id")
              .eq("upload_id", upload.id)
              .eq("classification", "creepy")
              .limit(1);

            return {
              ...upload,
              highRisk: (creepyMsgs?.length || 0) > 0,
            };
          })
        );
        setRecentAudits(auditsWithRisk);
      }
    } catch (error) {
      console.error("Error fetching dashboard data:", error);
    } finally {
      setLoading(false);
    }
  };

  const protectionScore = stats.totalMessages > 0
    ? Math.round((stats.safeMessages / stats.totalMessages) * 100)
    : 100;

  return (
    <DashboardLayout>
      <div className="p-6 lg:p-8">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-8">
          <h1 className="text-2xl lg:text-3xl font-display font-bold text-foreground">
            Dashboard
          </h1>
          <Button
            variant="cyber"
            onClick={() => navigate("/new-analysis")}
            className="animate-glow-pulse"
          >
            <Plus className="w-4 h-4" />
            [ + NEW SECURITY AUDIT ]
          </Button>
        </div>

        {/* System Status Banner */}
        <div className="cyber-card p-6 lg:p-8 mb-8 relative overflow-hidden">
          <div className="absolute top-0 right-0 w-64 h-64 bg-primary/5 rounded-full blur-3xl" />
          <div className="relative">
            <div className="flex items-center gap-3 mb-2">
              <Activity className="w-6 h-6 text-primary animate-pulse" />
              <span className="text-sm font-medium text-primary uppercase tracking-wider">
                System Status
              </span>
            </div>
            <h2 className="text-3xl lg:text-4xl font-display font-bold text-foreground mb-2">
              System Active.
            </h2>
            <p className="text-muted-foreground text-lg">
              Your digital footprint is monitored.
            </p>
          </div>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 lg:gap-6 mb-8">
          {/* Total Chats */}
          <div className="stat-card group">
            <div className="flex items-center gap-4">
              <div className="p-3 rounded-xl bg-primary/10 border border-primary/30 group-hover:cyber-glow transition-shadow">
                <MessageCircle className="w-6 h-6 text-primary" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground mb-1">Total Chats Audited</p>
                <p className="text-2xl lg:text-3xl font-display font-bold text-foreground">
                  {loading ? "—" : `${stats.totalMessages.toLocaleString()} messages`}
                </p>
              </div>
            </div>
          </div>

          {/* Threats Detected */}
          <div className="stat-card group">
            <div className="flex items-center gap-4">
              <div className="p-3 rounded-xl bg-creepy/10 border border-creepy/30 group-hover:cyber-glow-red transition-shadow">
                <AlertTriangle className="w-6 h-6 text-creepy" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground mb-1">Threats Neutralized</p>
                <p className="text-2xl lg:text-3xl font-display font-bold text-creepy">
                  {loading ? "—" : `${stats.creepyMessages + stats.suspiciousMessages} detected`}
                </p>
              </div>
            </div>
          </div>

          {/* Protection Score */}
          <div className="stat-card group">
            <div className="flex items-center gap-4">
              <div className="p-3 rounded-xl bg-safe/10 border border-safe/30 group-hover:cyber-glow-green transition-shadow">
                <CheckCircle className="w-6 h-6 text-safe" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground mb-1">Protection Score</p>
                <p className="text-2xl lg:text-3xl font-display font-bold text-safe">
                  {loading ? "—" : `${protectionScore}% Safe`}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Recent Audits */}
        <div className="cyber-card p-6">
          <h3 className="text-lg font-display font-semibold text-foreground mb-4">
            Recent Audits
          </h3>
          
          {loading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-16 bg-secondary/50 rounded-lg animate-pulse" />
              ))}
            </div>
          ) : recentAudits.length === 0 ? (
            <div className="text-center py-12">
              <Shield className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
              <p className="text-muted-foreground mb-4">No security audits yet</p>
              <Button variant="cyberOutline" onClick={() => navigate("/new-analysis")}>
                Start Your First Audit
              </Button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-border">
                    <th className="text-left py-3 px-4 text-sm font-medium text-muted-foreground">
                      Source
                    </th>
                    <th className="text-left py-3 px-4 text-sm font-medium text-muted-foreground">
                      File
                    </th>
                    <th className="text-left py-3 px-4 text-sm font-medium text-muted-foreground">
                      Status
                    </th>
                    <th className="text-right py-3 px-4 text-sm font-medium text-muted-foreground">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {recentAudits.map((audit) => (
                    <tr key={audit.id} className="border-b border-border/50 hover:bg-secondary/30 transition-colors">
                      <td className="py-4 px-4">
                        <span className="capitalize font-medium">{audit.source_type}</span>
                      </td>
                      <td className="py-4 px-4 text-muted-foreground">
                        {audit.file_name || "Pasted text"}
                      </td>
                      <td className="py-4 px-4">
                        {audit.analyzed ? (
                          audit.highRisk ? (
                            <span className="threat-badge-creepy threat-badge">
                              High Risk Found
                            </span>
                          ) : (
                            <span className="threat-badge-safe threat-badge">
                              Completed - Safe
                            </span>
                          )
                        ) : (
                          <span className="threat-badge text-suspicious border border-suspicious/30 bg-suspicious/10">
                            Pending
                          </span>
                        )}
                      </td>
                      <td className="py-4 px-4 text-right">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => navigate(`/reports/${audit.id}`)}
                        >
                          <Eye className="w-4 h-4" />
                          View
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
};

export default Dashboard;
