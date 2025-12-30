import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface MessageAnalysis {
  message_text: string;
  creep_score: number;
  classification: "safe" | "suspicious" | "creepy";
  reason: string;
  risky_words: string[];
  language_risk: number;
  behavior_risk: number;
  profile_risk: number;
  ai_suggested_action: string;
}

type AnalyzeRequestBody = {
  messages: string[];
  uploadId: string;
  userId?: string; // ignored; we derive user from auth token
};

serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    const authHeader = req.headers.get("authorization") ?? "";
    const jwt = authHeader.startsWith("Bearer ")
      ? authHeader.slice("Bearer ".length)
      : "";

    if (!jwt) {
      return new Response(
        JSON.stringify({ success: false, error: "Missing auth token" }),
        {
          status: 401,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }

    // Manually validate the user session token (we cannot rely on platform JWT verification)
    const supabaseAuth = createClient(supabaseUrl, supabaseAnonKey, {
      auth: { persistSession: false },
    });

    const { data: userRes, error: userErr } = await supabaseAuth.auth.getUser(jwt);
    if (userErr || !userRes?.user) {
      console.error("Auth error:", userErr);
      return new Response(
        JSON.stringify({ success: false, error: "Unauthorized" }),
        {
          status: 401,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }

    const authedUserId = userRes.user.id;

    const body = (await req.json()) as AnalyzeRequestBody;
    const { messages, uploadId } = body;

    if (!messages || !Array.isArray(messages) || messages.length === 0) {
      return new Response(
        JSON.stringify({ success: false, error: "No messages provided for analysis" }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }

    if (!uploadId) {
      return new Response(
        JSON.stringify({ success: false, error: "Missing uploadId" }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }

    console.log(`Analyzing ${messages.length} messages for upload ${uploadId}`);

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) {
      throw new Error("LOVABLE_API_KEY is not configured");
    }

    // Service client for inserts (bypasses RLS). We still enforce ownership by using authedUserId.
    const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey);

    // Analyze messages in batches to avoid rate limits
    const batchSize = 10;
    const analyzedMessages: MessageAnalysis[] = [];

    for (let i = 0; i < messages.length; i += batchSize) {
      const batch = messages.slice(i, i + batchSize);

      const prompt = `You are an AI safety analyst specializing in detecting harmful, creepy, or suspicious behavior in chat messages. Analyze each message and return a JSON array of analysis results.

For each message, evaluate:
1. **Language Risk (0-100)**: Inappropriate language, threats, sexual content, harassment
2. **Behavior Risk (0-100)**: Manipulation, grooming patterns, stalking indicators, boundary violations
3. **Profile Risk (0-100)**: Context clues suggesting predatory behavior, age-inappropriate targeting

Combine these into a **Creep Score (0-100)** and classify as:
- "safe" (0-29): Normal, harmless conversation
- "suspicious" (30-69): Concerning patterns that warrant attention
- "creepy" (70-100): Clear red flags requiring immediate action

Messages to analyze:
${batch.map((msg, idx) => `${idx + 1}. "${msg}"`).join("\n")}

Return ONLY a valid JSON array with this exact structure for each message:
[
  {
    "message_text": "original message",
    "creep_score": 0-100,
    "classification": "safe|suspicious|creepy",
    "reason": "brief explanation of the risk assessment",
    "risky_words": ["list", "of", "flagged", "words"],
    "language_risk": 0-100,
    "behavior_risk": 0-100,
    "profile_risk": 0-100,
    "ai_suggested_action": "recommended action based on risk level"
  }
]`;

      const response = await fetch(
        "https://ai.gateway.lovable.dev/v1/chat/completions",
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${LOVABLE_API_KEY}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            model: "google/gemini-2.5-flash",
            messages: [
              {
                role: "system",
                content:
                  "You are a safety analysis AI. Always respond with valid JSON arrays only. No markdown, no explanations outside JSON.",
              },
              { role: "user", content: prompt },
            ],
          }),
        },
      );

      if (!response.ok) {
        const errorText = await response.text();
        console.error("AI Gateway error:", response.status, errorText);

        if (response.status === 429) {
          throw new Error("Rate limit exceeded. Please try again in a moment.");
        }
        if (response.status === 402) {
          throw new Error("AI credits depleted. Please add credits to continue.");
        }
        throw new Error(`AI analysis failed: ${response.status}`);
      }

      const data = await response.json();
      const content = data.choices?.[0]?.message?.content;

      if (!content) {
        console.error("No content in AI response");
        continue;
      }

      // Parse the JSON response
      try {
        // Extract JSON from potential markdown code blocks
        let jsonString = content;
        const jsonMatch = content.match(/```(?:json)?\s*([\s\S]*?)```/);
        if (jsonMatch) {
          jsonString = jsonMatch[1].trim();
        }

        const batchResults = JSON.parse(jsonString);
        if (Array.isArray(batchResults)) {
          analyzedMessages.push(...batchResults);
        }
      } catch (parseError) {
        console.error("Failed to parse AI response:", parseError, content);
        // Create fallback analysis for failed batch
        batch.forEach((msg) => {
          analyzedMessages.push({
            message_text: msg,
            creep_score: 0,
            classification: "safe",
            reason: "Analysis pending - manual review recommended",
            risky_words: [],
            language_risk: 0,
            behavior_risk: 0,
            profile_risk: 0,
            ai_suggested_action: "Review manually",
          });
        });
      }
    }

    // Insert analyzed messages into database
    const insertData = analyzedMessages.map((analysis) => ({
      upload_id: uploadId,
      user_id: authedUserId,
      message_text: analysis.message_text,
      creep_score: Math.min(100, Math.max(0, analysis.creep_score || 0)),
      classification: analysis.classification || "safe",
      reason: analysis.reason || null,
      risky_words: analysis.risky_words || [],
      language_risk: Math.min(100, Math.max(0, analysis.language_risk || 0)),
      behavior_risk: Math.min(100, Math.max(0, analysis.behavior_risk || 0)),
      profile_risk: Math.min(100, Math.max(0, analysis.profile_risk || 0)),
      ai_suggested_action: analysis.ai_suggested_action || null,
      status: "active",
    }));

    const { error: insertError } = await supabaseAdmin
      .from("analyzed_messages")
      .insert(insertData);

    if (insertError) {
      console.error("Database insert error:", insertError);
      throw new Error("Failed to save analysis results");
    }

    console.log(
      `Successfully analyzed and stored ${analyzedMessages.length} messages for user ${authedUserId}`,
    );

    const stats = {
      total: analyzedMessages.length,
      safe: analyzedMessages.filter((m) => m.classification === "safe").length,
      suspicious: analyzedMessages.filter((m) => m.classification === "suspicious").length,
      creepy: analyzedMessages.filter((m) => m.classification === "creepy").length,
      averageScore: Math.round(
        analyzedMessages.reduce((sum, m) => sum + (m.creep_score || 0), 0) /
          analyzedMessages.length,
      ),
    };

    return new Response(
      JSON.stringify({
        success: true,
        stats,
        message: `Analyzed ${analyzedMessages.length} messages`,
      }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      },
    );
  } catch (error) {
    console.error("Analysis error:", error);
    return new Response(
      JSON.stringify({
        success: false,
        error: error instanceof Error ? error.message : "Analysis failed",
      }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      },
    );
  }
});