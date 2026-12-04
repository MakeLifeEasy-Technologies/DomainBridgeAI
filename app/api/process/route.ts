import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { SESSION_COOKIE, verifySessionToken } from "@/app/lib/auth";
import { runCloudflareWorkflow } from "@/app/lib/cloudflare-workflow";

const backendUrl =
  process.env.PYTHON_BACKEND_URL ||
  process.env.NEXT_PUBLIC_PYTHON_BACKEND_URL ||
  "http://127.0.0.1:8000/api/process";

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? value as Record<string, unknown>
    : null;
}

export async function POST(request: Request) {
  const cookieStore = await cookies();
  const session = await verifySessionToken(
    cookieStore.get(SESSION_COOKIE)?.value,
    process.env.AUTH_SECRET,
  );

  if (!session) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  let payload: Record<string, unknown>;

  try {
    const body: unknown = await request.json();
    const parsedPayload = asRecord(body);

    if (!parsedPayload) {
      return NextResponse.json({ error: "A workflow request must be a JSON object." }, { status: 400 });
    }

    payload = parsedPayload;
  } catch {
    return NextResponse.json({ error: "A valid workflow request is required." }, { status: 400 });
  }

  if (session.role === "user") {
    const requestedDomain = payload.domain_model;
    const supportedDomains = new Set(["automobile", "fintech", "healthtech", "edtech", "hrtech"]);
    payload = {
      ...payload,
      domain_model: typeof requestedDomain === "string" && supportedDomains.has(requestedDomain)
        ? requestedDomain
        : "automobile",
      agent: {
        name: "Supplier Follow-up Assistant",
        role: "Purchase-order coordination agent",
        company: "DomainBridge AI",
        region: "India",
        workflowMode: "multi-agent",
        instructions: "Prepare concise, professional supplier messages for human review. Never claim a message has been sent.",
      },
      llm: { provider: "DomainBridge AI", model: "Domain model (deployment in progress)", apiKey: "", baseUrl: "" },
      follow_up_policy: {
        firstReminderAfterHours: 24,
        secondReminderAfterHours: 24,
        maximumReminders: 3,
        escalateDeliveryDelay: true,
        requireHumanApprovalForChanges: true,
      },
      subagents: [],
    };
  }

  try {
    if (process.env.CLOUDFLARE_WORKER === "true") {
      return NextResponse.json(await runCloudflareWorkflow(payload));
    }

    const requestInit: RequestInit = {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    };
    const response = await fetch(backendUrl, requestInit);

    const data = await response.json();

    return NextResponse.json(data, {
      status: response.ok ? 200 : response.status,
    });
  } catch (error) {
    console.error("The workflow could not be completed.", error);
    return NextResponse.json(
      { status: "error", error: "The workflow could not be completed. No supplier message was generated or sent." },
      { status: 503 },
    );
  }
}
