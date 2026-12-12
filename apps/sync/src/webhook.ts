export interface WebhookReport {
  title: string;
  description: string;
  color: number;
  fields?: Array<{ name: string; value: string; inline?: boolean }>;
}

export async function sendDiscordWebhook(report: WebhookReport): Promise<void> {
  const url = process.env.DISCORD_WEBHOOK_URL;
  if (!url) return;

  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        embeds: [
          {
            title: report.title,
            description: report.description,
            color: report.color,
            fields: report.fields ?? [],
            timestamp: new Date().toISOString(),
          },
        ],
      }),
    });

    if (!response.ok) {
      console.warn(`[webhook] 發送失敗: HTTP ${response.status}`);
    }
  } catch (error) {
    console.warn("[webhook] 發送例外:", error);
  }
}
