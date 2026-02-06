import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { SMTPClient } from "https://deno.land/x/denomailer@1.6.0/mod.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

interface PowerAlertRequest {
  recipientEmail: string;
  currentPower: number;
  threshold: number;
  timestamp: string;
}

const handler = async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const gmailUser = Deno.env.get("GMAIL_USER");
    const gmailAppPassword = Deno.env.get("GMAIL_APP_PASSWORD");
    
    if (!gmailUser || !gmailAppPassword) {
      throw new Error("Gmail credentials not configured. Set GMAIL_USER and GMAIL_APP_PASSWORD.");
    }

    const { recipientEmail, currentPower, threshold, timestamp }: PowerAlertRequest = await req.json();

    if (!recipientEmail || currentPower === undefined || threshold === undefined) {
      throw new Error("Missing required fields: recipientEmail, currentPower, threshold");
    }

    const formattedTime = new Date(timestamp).toLocaleString('en-US', {
      weekday: 'short',
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });

    const client = new SMTPClient({
      connection: {
        hostname: "smtp.gmail.com",
        port: 465,
        tls: true,
        auth: {
          username: gmailUser,
          password: gmailAppPassword,
        },
      },
    });

    await client.send({
      from: gmailUser,
      to: recipientEmail,
      subject: `⚡ Power Alert: ${currentPower.toFixed(1)}W exceeds ${threshold}W threshold`,
      html: `
        <!DOCTYPE html>
        <html>
        <head>
          <style>
            body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; margin: 0; padding: 0; background: #f5f5f5; }
            .container { max-width: 600px; margin: 0 auto; background: white; border-radius: 12px; overflow: hidden; }
            .header { background: linear-gradient(135deg, #dc2626, #f87171); padding: 24px; text-align: center; }
            .header h1 { color: white; margin: 0; font-size: 24px; }
            .content { padding: 24px; }
            .alert-box { background: #fef2f2; border: 1px solid #fecaca; border-radius: 8px; padding: 16px; margin-bottom: 16px; }
            .stat { display: inline-block; margin-right: 24px; }
            .stat-value { font-size: 28px; font-weight: bold; color: #dc2626; }
            .stat-label { font-size: 12px; color: #666; text-transform: uppercase; }
            .footer { padding: 16px 24px; background: #f9fafb; text-align: center; font-size: 12px; color: #666; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <h1>⚡ High Power Alert!</h1>
            </div>
            <div class="content">
              <div class="alert-box">
                <p style="margin: 0 0 12px 0; font-weight: 600;">Power consumption has exceeded your threshold.</p>
                <div class="stat">
                  <div class="stat-value">${currentPower.toFixed(1)}W</div>
                  <div class="stat-label">Current Power</div>
                </div>
                <div class="stat">
                  <div class="stat-value">${threshold}W</div>
                  <div class="stat-label">Threshold</div>
                </div>
              </div>
              <p><strong>Detected at:</strong> ${formattedTime}</p>
              <p style="color: #666; font-size: 14px;">
                This is an automated alert from your ESP32 Smart Energy Meter. 
                Please check your devices to reduce power consumption.
              </p>
            </div>
            <div class="footer">
              ESP32 Smart Energy Meter Dashboard
            </div>
          </div>
        </body>
        </html>
      `,
    });

    await client.close();

    console.log("Power alert email sent successfully via Gmail");

    return new Response(JSON.stringify({ success: true }), {
      status: 200,
      headers: { "Content-Type": "application/json", ...corsHeaders },
    });
  } catch (error: unknown) {
    console.error("Error in send-power-alert function:", error);
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    return new Response(
      JSON.stringify({ success: false, error: errorMessage }),
      { status: 500, headers: { "Content-Type": "application/json", ...corsHeaders } }
    );
  }
};

serve(handler);
