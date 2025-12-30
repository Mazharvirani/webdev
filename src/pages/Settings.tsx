import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import DashboardLayout from "@/components/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Slider } from "@/components/ui/slider";
import { useToast } from "@/hooks/use-toast";
import { 
  Settings as SettingsIcon, 
  Bell, 
  Shield, 
  Sparkles,
  Save
} from "lucide-react";

interface UserSettings {
  display_name: string | null;
  ai_sensitivity: number;
  auto_block_enabled: boolean;
  alert_notifications: boolean;
}

const Settings = () => {
  const [settings, setSettings] = useState<UserSettings>({
    display_name: "",
    ai_sensitivity: 50,
    auto_block_enabled: false,
    alert_notifications: true,
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    fetchSettings();
  }, []);

  const fetchSettings = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data: profile, error } = await supabase
        .from("profiles")
        .select("*")
        .eq("user_id", user.id)
        .single();

      if (error && error.code !== "PGRST116") throw error;

      if (profile) {
        setSettings({
          display_name: profile.display_name || "",
          ai_sensitivity: profile.ai_sensitivity || 50,
          auto_block_enabled: profile.auto_block_enabled || false,
          alert_notifications: profile.alert_notifications ?? true,
        });
      }
    } catch (error) {
      console.error("Error fetching settings:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");

      const { error } = await supabase
        .from("profiles")
        .upsert({
          user_id: user.id,
          display_name: settings.display_name,
          ai_sensitivity: settings.ai_sensitivity,
          auto_block_enabled: settings.auto_block_enabled,
          alert_notifications: settings.alert_notifications,
        }, {
          onConflict: "user_id"
        });

      if (error) throw error;

      toast({
        title: "Settings Saved",
        description: "Your preferences have been updated.",
      });
    } catch (error: any) {
      toast({
        variant: "destructive",
        title: "Error",
        description: error.message || "Failed to save settings.",
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <DashboardLayout>
      <div className="p-6 lg:p-8 max-w-2xl">
        <h1 className="text-2xl font-display font-bold text-foreground mb-8">
          Settings
        </h1>

        {loading ? (
          <div className="space-y-6">
            {[1, 2, 3, 4].map(i => (
              <div key={i} className="h-20 bg-secondary/50 rounded-lg animate-pulse" />
            ))}
          </div>
        ) : (
          <div className="space-y-8">
            {/* Profile Settings */}
            <div className="cyber-card p-6">
              <div className="flex items-center gap-3 mb-6">
                <SettingsIcon className="w-5 h-5 text-primary" />
                <h2 className="font-display font-semibold text-foreground">
                  Profile Settings
                </h2>
              </div>

              <div className="space-y-4">
                <div>
                  <Label htmlFor="displayName">Display Name</Label>
                  <Input
                    id="displayName"
                    value={settings.display_name || ""}
                    onChange={(e) => setSettings(prev => ({ ...prev, display_name: e.target.value }))}
                    placeholder="Your display name"
                    className="mt-2 bg-secondary/50"
                  />
                </div>
              </div>
            </div>

            {/* AI Settings */}
            <div className="cyber-card p-6">
              <div className="flex items-center gap-3 mb-6">
                <Sparkles className="w-5 h-5 text-primary" />
                <h2 className="font-display font-semibold text-foreground">
                  AI Detection Settings
                </h2>
              </div>

              <div className="space-y-6">
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <Label>Detection Sensitivity</Label>
                    <span className="text-sm font-medium text-primary">
                      {settings.ai_sensitivity}%
                    </span>
                  </div>
                  <Slider
                    value={[settings.ai_sensitivity]}
                    onValueChange={(value) => setSettings(prev => ({ ...prev, ai_sensitivity: value[0] }))}
                    max={100}
                    min={0}
                    step={5}
                    className="w-full"
                  />
                  <div className="flex justify-between text-xs text-muted-foreground mt-2">
                    <span>Less Sensitive</span>
                    <span>More Sensitive</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Safety Settings */}
            <div className="cyber-card p-6">
              <div className="flex items-center gap-3 mb-6">
                <Shield className="w-5 h-5 text-primary" />
                <h2 className="font-display font-semibold text-foreground">
                  Safety Settings
                </h2>
              </div>

              <div className="space-y-6">
                <div className="flex items-center justify-between">
                  <div>
                    <Label>Auto-Block Suggestions</Label>
                    <p className="text-sm text-muted-foreground mt-1">
                      Automatically suggest blocking high-risk senders
                    </p>
                  </div>
                  <Switch
                    checked={settings.auto_block_enabled}
                    onCheckedChange={(checked) => setSettings(prev => ({ ...prev, auto_block_enabled: checked }))}
                  />
                </div>
              </div>
            </div>

            {/* Notification Settings */}
            <div className="cyber-card p-6">
              <div className="flex items-center gap-3 mb-6">
                <Bell className="w-5 h-5 text-primary" />
                <h2 className="font-display font-semibold text-foreground">
                  Notifications
                </h2>
              </div>

              <div className="space-y-6">
                <div className="flex items-center justify-between">
                  <div>
                    <Label>Threat Alerts</Label>
                    <p className="text-sm text-muted-foreground mt-1">
                      Receive alerts when high-risk messages are detected
                    </p>
                  </div>
                  <Switch
                    checked={settings.alert_notifications}
                    onCheckedChange={(checked) => setSettings(prev => ({ ...prev, alert_notifications: checked }))}
                  />
                </div>
              </div>
            </div>

            {/* Save Button */}
            <Button
              variant="cyber"
              size="lg"
              onClick={handleSave}
              disabled={saving}
              className="w-full"
            >
              {saving ? (
                <>
                  <div className="w-4 h-4 border-2 border-primary-foreground/30 border-t-primary-foreground rounded-full animate-spin" />
                  Saving...
                </>
              ) : (
                <>
                  <Save className="w-4 h-4" />
                  [ SAVE SETTINGS ]
                </>
              )}
            </Button>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
};

export default Settings;
