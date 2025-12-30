import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import DashboardLayout from "@/components/DashboardLayout";
import { Button } from "@/components/ui/button";
import { 
  FileText, 
  Eye, 
  Trash2,
  Plus,
  Calendar
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";

interface Report {
  id: string;
  source_type: string;
  file_name: string | null;
  total_messages: number;
  analyzed: boolean;
  created_at: string;
  safeCount: number;
  suspiciousCount: number;
  creepyCount: number;
}

const Reports = () => {
  const [reports, setReports] = useState<Report[]>([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();
  const { toast } = useToast();

  useEffect(() => {
    fetchReports();
  }, []);

  const fetchReports = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data: uploads, error } = await supabase
        .from("chat_uploads")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });

      if (error) throw error;

      const reportsWithStats = await Promise.all(
        (uploads || []).map(async (upload) => {
          const { data: messages } = await supabase
            .from("analyzed_messages")
            .select("classification")
            .eq("upload_id", upload.id);

          return {
            ...upload,
            safeCount: messages?.filter(m => m.classification === "safe").length || 0,
            suspiciousCount: messages?.filter(m => m.classification === "suspicious").length || 0,
            creepyCount: messages?.filter(m => m.classification === "creepy").length || 0,
          };
        })
      );

      setReports(reportsWithStats);
    } catch (error) {
      console.error("Error fetching reports:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await supabase.from("chat_uploads").delete().eq("id", id);
      setReports(prev => prev.filter(r => r.id !== id));
      toast({
        title: "Report Deleted",
        description: "The report has been removed.",
      });
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Error",
        description: "Failed to delete report.",
      });
    }
  };

  return (
    <DashboardLayout>
      <div className="p-6 lg:p-8">
        <div className="flex items-center justify-between mb-8">
          <h1 className="text-2xl font-display font-bold text-foreground">My Reports</h1>
          <Button variant="cyber" onClick={() => navigate("/new-analysis")}>
            <Plus className="w-4 h-4" />
            New Report
          </Button>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {[1, 2, 3].map(i => (
              <div key={i} className="h-48 bg-secondary/50 rounded-lg animate-pulse" />
            ))}
          </div>
        ) : reports.length === 0 ? (
          <div className="cyber-card p-12 text-center">
            <FileText className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
            <h3 className="text-lg font-semibold text-foreground mb-2">No Reports Yet</h3>
            <p className="text-muted-foreground mb-4">
              Start analyzing your chat data to create security reports.
            </p>
            <Button variant="cyberOutline" onClick={() => navigate("/new-analysis")}>
              Create First Report
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {reports.map((report) => (
              <div key={report.id} className="cyber-card p-6 group">
                <div className="flex items-start justify-between mb-4">
                  <div className="p-2 rounded-lg bg-primary/10">
                    <FileText className="w-5 h-5 text-primary" />
                  </div>
                  <button
                    onClick={() => handleDelete(report.id)}
                    className="opacity-0 group-hover:opacity-100 transition-opacity text-muted-foreground hover:text-destructive"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                <h3 className="font-semibold text-foreground capitalize mb-1">
                  {report.source_type}
                </h3>
                <p className="text-sm text-muted-foreground mb-4">
                  {report.file_name || "Pasted text"}
                </p>

                <div className="flex items-center gap-2 text-xs text-muted-foreground mb-4">
                  <Calendar className="w-3 h-3" />
                  {new Date(report.created_at).toLocaleDateString()}
                </div>

                <div className="flex items-center gap-3 mb-4">
                  <span className="text-xs px-2 py-1 rounded bg-safe/20 text-safe">
                    {report.safeCount} safe
                  </span>
                  <span className="text-xs px-2 py-1 rounded bg-suspicious/20 text-suspicious">
                    {report.suspiciousCount} suspicious
                  </span>
                  <span className="text-xs px-2 py-1 rounded bg-creepy/20 text-creepy">
                    {report.creepyCount} creepy
                  </span>
                </div>

                <Button
                  variant="outline"
                  className="w-full"
                  onClick={() => navigate(`/reports/${report.id}`)}
                >
                  <Eye className="w-4 h-4" />
                  View Report
                </Button>
              </div>
            ))}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
};

export default Reports;
