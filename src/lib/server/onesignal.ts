interface SendOneSignalPushParams {
  targetUserIds?: string[];
  targetRole?: string;
  headings: string;
  contents: string;
  url?: string;
}

export function isOneSignalConfigured(): boolean {
  const appId = process.env.NEXT_PUBLIC_ONESIGNAL_APP_ID;
  const restKey = process.env.ONESIGNAL_REST_API_KEY;
  return Boolean(
    appId &&
      restKey &&
      !appId.startsWith("your_") &&
      !restKey.startsWith("your_")
  );
}

export async function sendOneSignalPush({
  targetUserIds,
  targetRole,
  headings,
  contents,
  url,
}: SendOneSignalPushParams): Promise<{ sent: boolean; id?: string; error?: string }> {
  if (!isOneSignalConfigured()) {
    return { sent: false, error: "OneSignal is awaiting configuration." };
  }

  const appId = process.env.NEXT_PUBLIC_ONESIGNAL_APP_ID!;
  const restKey = process.env.ONESIGNAL_REST_API_KEY!;

  const body: Record<string, unknown> = {
    app_id: appId,
    headings: { en: headings },
    contents: { en: contents },
    target_channel: "push",
  };

  if (targetUserIds && targetUserIds.length > 0) {
    body.include_aliases = { external_id: targetUserIds };
  } else if (targetRole && targetRole !== "all") {
    body.filters = [{ field: "tag", key: "role", relation: "=", value: targetRole }];
  } else {
    body.included_segments = ["Subscribed Users"];
  }

  if (url) {
    body.url = url;
  }

  const res = await fetch("https://api.onesignal.com/notifications", {
    method: "POST",
    headers: {
      Authorization: `Key ${restKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });

  const data = (await res.json()) as { id?: string; errors?: unknown };
  if (!res.ok) {
    return { sent: false, error: JSON.stringify(data.errors || "OneSignal request failed") };
  }

  return { sent: true, id: data.id };
}

