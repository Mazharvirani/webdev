import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import DashboardLayout from "@/components/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { 
  Instagram, 
  MessageCircle, 
  Heart,
  Upload,
  FileJson,
  ArrowLeft,
  Loader2,
  Sparkles
} from "lucide-react";
import { cn } from "@/lib/utils";

type DataSource = "instagram" | "whatsapp" | "messenger" | "dating" | null;

const dataSources = [
  {
    id: "instagram" as DataSource,
    name: "Instagram",
    description: "Direct Messages (.json export)",
    icon: Instagram,
    colorClass: "data-source-instagram",
    iconColor: "text-pink-500",
  },
  {
    id: "whatsapp" as DataSource,
    name: "WhatsApp",
    description: "Chat Export (.txt)",
    icon: MessageCircle,
    colorClass: "data-source-whatsapp",
    iconColor: "text-green-500",
  },
  {
    id: "messenger" as DataSource,
    name: "Messenger",
    description: "Facebook Messages (.json)",
    icon: MessageCircle,
    colorClass: "data-source-messenger",
    iconColor: "text-blue-500",
  },
  {
    id: "dating" as DataSource,
    name: "Dating Apps",
    description: "Generic Chat History",
    icon: Heart,
    colorClass: "data-source-dating",
    iconColor: "text-rose-500",
  },
];

const NewAnalysis = () => {
  const [selectedSource, setSelectedSource] = useState<DataSource>(null);
  const [inputMethod, setInputMethod] = useState<"file" | "paste" | null>(null);
  const [pastedText, setPastedText] = useState("");
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const [fileContent, setFileContent] = useState("");
  const [loading, setLoading] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const navigate = useNavigate();
  const { toast } = useToast();

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadedFile(file);
    const text = await file.text();
    setFileContent(text);
  };

  const parseMessages = (content: string): string[] => {
    try {
      // Try parsing as JSON first
      const json = JSON.parse(content);
      if (Array.isArray(json)) {
        return json.map(item => 
          typeof item === "string" ? item : 
          item.message || item.text || item.content || JSON.stringify(item)
        ).filter(Boolean);
      }
      if (json.messages && Array.isArray(json.messages)) {
        return json.messages.map((m: any) => m.content || m.text || m.message).filter(Boolean);
      }
    } catch {
      // If not JSON, split by newlines
      return content.split("\n").filter(line => line.trim().length > 0);
    }
    return [content];
  };

  const handleAnalyze = async () => {
    const content = inputMethod === "file" ? fileContent : pastedText;
    if (!content.trim()) {
      toast({
        variant: "destructive",
        title: "No Content",
        description: "Please provide chat data to analyze.",
      });
      return;
    }

    setLoading(true);
    setAnalyzing(true);

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");

      const messages = parseMessages(content);
      
      // Create upload record
      const { data: upload, error: uploadError } = await supabase
        .from("chat_uploads")
        .insert({
          user_id: user.id,
          source_type: selectedSource || "generic",
          file_name: uploadedFile?.name || null,
          raw_data: content,
          total_messages: messages.length,
          analyzed: false,
        })
        .select()
        .single();

      if (uploadError) throw uploadError;

      // Call AI analysis edge function
      const { data: analysisResult, error: analysisError } = await supabase.functions.invoke(
        "analyze-messages",
        {
          body: { 
            messages, 
            uploadId: upload.id,
            userId: user.id
          },
        }
      );

      if (analysisError) throw analysisError;

      // Mark upload as analyzed
      await supabase
        .from("chat_uploads")
        .update({ analyzed: true })
        .eq("id", upload.id);

      toast({
        title: "Analysis Complete!",
        description: `Analyzed ${messages.length} messages successfully.`,
      });

      navigate(`/reports/${upload.id}`);
    } catch (error: any) {
      console.error("Analysis error:", error);
      toast({
        variant: "destructive",
        title: "Analysis Failed",
        description: error.message || "Failed to analyze messages. Please try again.",
      });
    } finally {
      setLoading(false);
      setAnalyzing(false);
    }
  };

  const handleBack = () => {
    if (inputMethod) {
      setInputMethod(null);
      setPastedText("");
      setUploadedFile(null);
      setFileContent("");
    } else if (selectedSource) {
      setSelectedSource(null);
    } else {
      navigate("/dashboard");
    }
  };

  return (
    <DashboardLayout>
      <div className="p-6 lg:p-8 max-w-4xl mx-auto">
        {/* Header */}
        <div className="flex items-center gap-4 mb-8">
          <Button variant="ghost" size="icon" onClick={handleBack}>
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <h1 className="text-2xl font-display font-bold text-foreground">
            {!selectedSource && "Select Data Source for Analysis"}
            {selectedSource && !inputMethod && "Choose Input Method"}
            {selectedSource && inputMethod && "Prepare Your Data"}
          </h1>
        </div>

        {/* Step 1: Select Data Source */}
        {!selectedSource && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 animate-fade-in">
            {dataSources.map((source) => (
              <button
                key={source.id}
                onClick={() => setSelectedSource(source.id)}
                className={cn("data-source-card text-center group", source.colorClass)}
              >
                <source.icon className={cn("w-12 h-12 mx-auto mb-4", source.iconColor)} />
                <h3 className="text-xl font-display font-semibold text-foreground mb-2">
                  {source.name}
                </h3>
                <p className="text-sm text-muted-foreground">
                  {source.description}
                </p>
              </button>
            ))}
          </div>
        )}

        {/* Step 2: Choose Input Method */}
        {selectedSource && !inputMethod && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 animate-fade-in">
            <button
              onClick={() => setInputMethod("file")}
              className="cyber-card p-8 text-center hover:border-primary/50 transition-colors group"
            >
              <Upload className="w-12 h-12 text-primary mx-auto mb-4 group-hover:scale-110 transition-transform" />
              <h3 className="text-xl font-display font-semibold text-foreground mb-2">
                Upload File
              </h3>
              <p className="text-sm text-muted-foreground">
                Upload a JSON or TXT file
              </p>
            </button>

            <button
              onClick={() => setInputMethod("paste")}
              className="cyber-card p-8 text-center hover:border-primary/50 transition-colors group"
            >
              <FileJson className="w-12 h-12 text-primary mx-auto mb-4 group-hover:scale-110 transition-transform" />
              <h3 className="text-xl font-display font-semibold text-foreground mb-2">
                Paste Text
              </h3>
              <p className="text-sm text-muted-foreground">
                Paste chat data directly
              </p>
            </button>
          </div>
        )}

        {/* Step 3: Input Data */}
        {selectedSource && inputMethod && (
          <div className="space-y-6 animate-fade-in">
            {inputMethod === "file" ? (
              <div className="cyber-card p-8">
                <label className="block">
                  <div className="border-2 border-dashed border-border rounded-xl p-12 text-center hover:border-primary/50 transition-colors cursor-pointer">
                    <input
                      type="file"
                      accept=".json,.txt"
                      onChange={handleFileUpload}
                      className="hidden"
                    />
                    {uploadedFile ? (
                      <div>
                        <FileJson className="w-12 h-12 text-primary mx-auto mb-4" />
                        <p className="text-foreground font-medium">{uploadedFile.name}</p>
                        <p className="text-sm text-muted-foreground mt-1">
                          {(uploadedFile.size / 1024).toFixed(1)} KB
                        </p>
                      </div>
                    ) : (
                      <div>
                        <Upload className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
                        <p className="text-muted-foreground">
                          Click to upload or drag and drop
                        </p>
                        <p className="text-sm text-muted-foreground mt-1">
                          JSON or TXT files up to 10MB
                        </p>
                      </div>
                    )}
                  </div>
                </label>
              </div>
            ) : (
              <div className="cyber-card p-6">
                <label className="block">
                  <span className="text-sm font-medium text-foreground/80 mb-2 block">
                    Paste your chat data
                  </span>
                  <Textarea
                    placeholder="Paste your chat messages here... Each message on a new line, or paste JSON data."
                    value={pastedText}
                    onChange={(e) => setPastedText(e.target.value)}
                    className="min-h-[300px] bg-secondary/50 border-border font-mono text-sm"
                  />
                </label>
              </div>
            )}

            {/* Preview & Analyze */}
            <div className="flex items-center justify-between">
              <p className="text-sm text-muted-foreground">
                {inputMethod === "file" && fileContent && (
                  <>Found {parseMessages(fileContent).length} messages to analyze</>
                )}
                {inputMethod === "paste" && pastedText && (
                  <>Found {parseMessages(pastedText).length} messages to analyze</>
                )}
              </p>
              
              <Button
                variant="cyber"
                size="lg"
                onClick={handleAnalyze}
                disabled={loading || (inputMethod === "file" ? !fileContent : !pastedText)}
              >
                {analyzing ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Analyzing...
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    [ ANALYZE WITH AI ]
                  </>
                )}
              </Button>
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
};

export default NewAnalysis;
