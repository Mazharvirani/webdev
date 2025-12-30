import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Shield, Zap, Eye, Lock, ArrowRight } from "lucide-react";

const Index = () => {
  const navigate = useNavigate();

  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (session?.user) {
        navigate("/dashboard");
      }
    });

    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session?.user) {
        navigate("/dashboard");
      }
    });

    return () => subscription.unsubscribe();
  }, [navigate]);

  const features = [
    {
      icon: Eye,
      title: "AI-Powered Detection",
      description: "Advanced NLP algorithms analyze message patterns and behaviors.",
    },
    {
      icon: Zap,
      title: "Real-Time Analysis",
      description: "Instant threat assessment with detailed risk breakdowns.",
    },
    {
      icon: Lock,
      title: "Privacy First",
      description: "Your data stays secure. No third-party access.",
    },
  ];

  return (
    <div className="min-h-screen bg-background bg-grid-pattern overflow-hidden">
      {/* Gradient Overlays */}
      <div className="absolute inset-0 bg-gradient-to-b from-primary/5 via-transparent to-transparent pointer-events-none" />
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[800px] h-[600px] bg-primary/10 rounded-full blur-3xl pointer-events-none" />

      {/* Navigation */}
      <nav className="relative z-10 flex items-center justify-between p-6 lg:px-12">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-lg bg-primary/10 border border-primary/30 animate-glow-pulse">
            <Shield className="w-6 h-6 text-primary" />
          </div>
          <span className="font-display font-bold text-xl text-primary">CreepFilter</span>
        </div>
        <Button variant="cyberOutline" onClick={() => navigate("/auth")}>
          Login
        </Button>
      </nav>

      {/* Hero Section */}
      <main className="relative z-10 px-6 lg:px-12 pt-12 lg:pt-24">
        <div className="max-w-4xl mx-auto text-center">
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary/10 border border-primary/30 mb-8 animate-fade-in">
            <div className="w-2 h-2 rounded-full bg-primary animate-pulse" />
            <span className="text-sm text-primary font-medium">AI-Powered Protection</span>
          </div>

          <h1 className="text-4xl lg:text-6xl xl:text-7xl font-display font-bold text-foreground mb-6 leading-tight animate-fade-in">
            Protect Your
            <span className="text-gradient-primary block">Digital Conversations</span>
          </h1>

          <p className="text-lg lg:text-xl text-muted-foreground max-w-2xl mx-auto mb-10 animate-fade-in" style={{ animationDelay: "0.1s" }}>
            AI-powered analysis to detect suspicious behavior, harassment patterns, 
            and potential threats in your chat messages.
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 animate-fade-in" style={{ animationDelay: "0.2s" }}>
            <Button
              variant="cyber"
              size="xl"
              onClick={() => navigate("/auth")}
              className="group"
            >
              Get Started
              <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
            </Button>
            <Button
              variant="outline"
              size="xl"
              onClick={() => navigate("/auth")}
            >
              View Demo
            </Button>
          </div>
        </div>

        {/* Features */}
        <div className="max-w-5xl mx-auto mt-24 lg:mt-32">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {features.map((feature, index) => (
              <div
                key={feature.title}
                className="cyber-card p-8 text-center group hover:border-primary/30 transition-colors animate-fade-in"
                style={{ animationDelay: `${0.3 + index * 0.1}s` }}
              >
                <div className="inline-flex items-center justify-center w-14 h-14 rounded-xl bg-primary/10 border border-primary/30 mb-6 group-hover:cyber-glow transition-shadow">
                  <feature.icon className="w-7 h-7 text-primary" />
                </div>
                <h3 className="text-lg font-display font-semibold text-foreground mb-3">
                  {feature.title}
                </h3>
                <p className="text-muted-foreground">
                  {feature.description}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* System Status Indicator */}
        <div className="max-w-xl mx-auto mt-24 lg:mt-32 mb-12">
          <div className="cyber-card p-6 text-center">
            <div className="flex items-center justify-center gap-3 mb-2">
              <div className="w-3 h-3 rounded-full bg-safe animate-pulse" />
              <span className="text-safe font-medium">System Online</span>
            </div>
            <p className="text-sm text-muted-foreground">
              Protection algorithms running • 99.9% uptime
            </p>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="relative z-10 p-6 text-center text-sm text-muted-foreground">
        <p>© 2024 CreepFilter. AI-Powered Safety Monitoring.</p>
      </footer>
    </div>
  );
};

export default Index;
