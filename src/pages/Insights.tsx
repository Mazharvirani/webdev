import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import DashboardLayout from "@/components/DashboardLayout";
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  LineChart,
  Line
} from "recharts";
import { 
  TrendingUp, 
  AlertTriangle, 
  MessageCircle,
  Calendar
} from "lucide-react";

interface InsightData {
  classificationData: { name: string; value: number; color: string }[];
  riskTrend: { date: string; score: number }[];
  commonPhrases: { phrase: string; count: number }[];
  totalAnalyzed: number;
  averageRisk: number;
}

const Insights = () => {
  const [data, setData] = useState<InsightData>({
    classificationData: [],
    riskTrend: [],
    commonPhrases: [],
    totalAnalyzed: 0,
    averageRisk: 0,
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchInsights();
  }, []);

  const fetchInsights = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data: messages } = await supabase
        .from("analyzed_messages")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: true });

      if (!messages || messages.length === 0) {
        setLoading(false);
        return;
      }

      // Classification distribution
      const safeCount = messages.filter(m => m.classification === "safe").length;
      const suspiciousCount = messages.filter(m => m.classification === "suspicious").length;
      const creepyCount = messages.filter(m => m.classification === "creepy").length;

      const classificationData = [
        { name: "Safe", value: safeCount, color: "hsl(145, 80%, 45%)" },
        { name: "Suspicious", value: suspiciousCount, color: "hsl(35, 95%, 55%)" },
        { name: "Creepy", value: creepyCount, color: "hsl(0, 85%, 55%)" },
      ];

      // Risk trend over time (group by day)
      const trendMap = new Map<string, number[]>();
      messages.forEach(m => {
        const date = new Date(m.created_at).toLocaleDateString();
        if (!trendMap.has(date)) {
          trendMap.set(date, []);
        }
        trendMap.get(date)!.push(m.creep_score);
      });

      const riskTrend = Array.from(trendMap.entries()).map(([date, scores]) => ({
        date,
        score: Math.round(scores.reduce((a, b) => a + b, 0) / scores.length),
      }));

      // Common risky words
      const phraseCount = new Map<string, number>();
      messages.forEach(m => {
        if (m.risky_words) {
          m.risky_words.forEach((word: string) => {
            phraseCount.set(word, (phraseCount.get(word) || 0) + 1);
          });
        }
      });

      const commonPhrases = Array.from(phraseCount.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 10)
        .map(([phrase, count]) => ({ phrase, count }));

      // Stats
      const totalAnalyzed = messages.length;
      const averageRisk = Math.round(
        messages.reduce((sum, m) => sum + m.creep_score, 0) / messages.length
      );

      setData({
        classificationData,
        riskTrend,
        commonPhrases,
        totalAnalyzed,
        averageRisk,
      });
    } catch (error) {
      console.error("Error fetching insights:", error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <DashboardLayout>
      <div className="p-6 lg:p-8">
        <h1 className="text-2xl font-display font-bold text-foreground mb-8">
          Insights & Analytics
        </h1>

        {loading ? (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {[1, 2, 3, 4].map(i => (
              <div key={i} className="h-80 bg-secondary/50 rounded-lg animate-pulse" />
            ))}
          </div>
        ) : data.totalAnalyzed === 0 ? (
          <div className="cyber-card p-12 text-center">
            <TrendingUp className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
            <h3 className="text-lg font-semibold text-foreground mb-2">No Data Yet</h3>
            <p className="text-muted-foreground">
              Analyze some messages to see insights and trends.
            </p>
          </div>
        ) : (
          <>
            {/* Stats Overview */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
              <div className="stat-card">
                <MessageCircle className="w-8 h-8 text-primary mb-3" />
                <p className="text-2xl font-display font-bold text-foreground">
                  {data.totalAnalyzed.toLocaleString()}
                </p>
                <p className="text-sm text-muted-foreground">Messages Analyzed</p>
              </div>
              <div className="stat-card">
                <AlertTriangle className="w-8 h-8 text-suspicious mb-3" />
                <p className="text-2xl font-display font-bold text-foreground">
                  {data.averageRisk}%
                </p>
                <p className="text-sm text-muted-foreground">Average Risk Score</p>
              </div>
              <div className="stat-card">
                <Calendar className="w-8 h-8 text-safe mb-3" />
                <p className="text-2xl font-display font-bold text-foreground">
                  {data.riskTrend.length}
                </p>
                <p className="text-sm text-muted-foreground">Days of Data</p>
              </div>
            </div>

            {/* Charts */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Classification Pie Chart */}
              <div className="cyber-card p-6">
                <h3 className="font-display font-semibold text-foreground mb-4">
                  Message Classification
                </h3>
                <ResponsiveContainer width="100%" height={300}>
                  <PieChart>
                    <Pie
                      data={data.classificationData}
                      cx="50%"
                      cy="50%"
                      innerRadius={60}
                      outerRadius={100}
                      paddingAngle={5}
                      dataKey="value"
                    >
                      {data.classificationData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip 
                      contentStyle={{ 
                        backgroundColor: 'hsl(220, 40%, 10%)', 
                        border: '1px solid hsl(220, 30%, 20%)',
                        borderRadius: '8px'
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
                <div className="flex justify-center gap-6 mt-4">
                  {data.classificationData.map((item) => (
                    <div key={item.name} className="flex items-center gap-2">
                      <div 
                        className="w-3 h-3 rounded-full" 
                        style={{ backgroundColor: item.color }}
                      />
                      <span className="text-sm text-muted-foreground">
                        {item.name}: {item.value}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Risk Trend Line Chart */}
              <div className="cyber-card p-6">
                <h3 className="font-display font-semibold text-foreground mb-4">
                  Risk Score Over Time
                </h3>
                <ResponsiveContainer width="100%" height={300}>
                  <LineChart data={data.riskTrend}>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(220, 30%, 20%)" />
                    <XAxis 
                      dataKey="date" 
                      stroke="hsl(200, 10%, 55%)"
                      fontSize={12}
                    />
                    <YAxis 
                      stroke="hsl(200, 10%, 55%)"
                      fontSize={12}
                      domain={[0, 100]}
                    />
                    <Tooltip 
                      contentStyle={{ 
                        backgroundColor: 'hsl(220, 40%, 10%)', 
                        border: '1px solid hsl(220, 30%, 20%)',
                        borderRadius: '8px'
                      }}
                    />
                    <Line 
                      type="monotone" 
                      dataKey="score" 
                      stroke="hsl(185, 100%, 50%)" 
                      strokeWidth={2}
                      dot={{ fill: 'hsl(185, 100%, 50%)' }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>

              {/* Common Risky Phrases */}
              <div className="cyber-card p-6 lg:col-span-2">
                <h3 className="font-display font-semibold text-foreground mb-4">
                  Common Risky Phrases Detected
                </h3>
                {data.commonPhrases.length === 0 ? (
                  <p className="text-muted-foreground text-center py-8">
                    No risky phrases detected yet.
                  </p>
                ) : (
                  <ResponsiveContainer width="100%" height={300}>
                    <BarChart data={data.commonPhrases} layout="vertical">
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(220, 30%, 20%)" />
                      <XAxis type="number" stroke="hsl(200, 10%, 55%)" fontSize={12} />
                      <YAxis 
                        type="category" 
                        dataKey="phrase" 
                        stroke="hsl(200, 10%, 55%)"
                        fontSize={12}
                        width={100}
                      />
                      <Tooltip 
                        contentStyle={{ 
                          backgroundColor: 'hsl(220, 40%, 10%)', 
                          border: '1px solid hsl(220, 30%, 20%)',
                          borderRadius: '8px'
                        }}
                      />
                      <Bar 
                        dataKey="count" 
                        fill="hsl(0, 85%, 55%)" 
                        radius={[0, 4, 4, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </div>
            </div>
          </>
        )}
      </div>
    </DashboardLayout>
  );
};

export default Insights;
