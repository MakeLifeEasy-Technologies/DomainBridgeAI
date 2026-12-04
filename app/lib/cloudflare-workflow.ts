import { Annotation, END, START, StateGraph } from "@langchain/langgraph";
import { ChatOpenAI } from "@langchain/openai";
import { z } from "zod";

type WorkflowPayload = Record<string, unknown>;
type Validation = { valid: boolean; missing: string[] };
type Decision = {
  call_happened: boolean;
  decision: "triggered" | "not_triggered";
  reasons: string[];
  supplier_message: string;
};
type SpecialistNote = { name: string; analysis: string };
type Generation = {
  mode: "rules" | "langgraph+openai" | "template-fallback";
  model: string | null;
};
type TraceStep = {
  id: string;
  title: string;
  detail: string;
  status: "completed" | "skipped" | "fallback";
};
type WorkflowResponse =
  | {
    status: "error";
    message: string;
    missing_inputs: string[];
    workflow_engine: "LangGraph";
    graph_trace: TraceStep[];
  }
  | {
    status: "success";
    workflow_engine: "LangGraph";
    agent_name: string;
    mode: "multi-agent" | "single-agent";
    model: string;
    po_number: string;
    supplier: string;
    decision: Decision;
    follow_up_plan: {
      first_reminder_after_hours: number;
      second_reminder_after_hours: number;
      maximum_reminders: number;
      escalate_delivery_delay: boolean;
      require_human_approval_for_changes: boolean;
    };
    ai_generation: Generation & { enabled: boolean };
    graph_trace: TraceStep[];
    note: string;
  };

const WorkflowState = Annotation.Root({
  payload: Annotation<WorkflowPayload>(),
  validation: Annotation<Validation>({
    reducer: (_current, update) => update,
    default: () => ({ valid: false, missing: [] }),
  }),
  decision: Annotation<Decision>({
    reducer: (_current, update) => update,
    default: () => ({
      call_happened: false,
      decision: "not_triggered",
      reasons: [],
      supplier_message: "",
    }),
  }),
  specialistNotes: Annotation<SpecialistNote[]>({
    reducer: (_current, update) => update,
    default: () => [],
  }),
  generation: Annotation<Generation>({
    reducer: (_current, update) => update,
    default: () => ({ mode: "rules", model: null }),
  }),
  trace: Annotation<TraceStep[]>({
    reducer: (current, update) => [...current, ...update],
    default: () => [],
  }),
});

const FollowUpDecisionSchema = z.object({
  call_happened: z.boolean().describe("Whether a supplier follow-up is warranted"),
  decision: z.enum(["triggered", "not_triggered"]),
  reasons: z.array(z.string()),
  supplier_message: z.string().describe("A concise draft for a human to review; never claim it was sent"),
});

function asRecord(value: unknown): WorkflowPayload {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? value as WorkflowPayload
    : {};
}

function text(value: unknown, fallback = ""): string {
  const normalized = typeof value === "string" || typeof value === "number"
    ? String(value).trim()
    : "";
  return normalized || fallback;
}

function recordStep(id: string, title: string, detail: string, status: TraceStep["status"] = "completed"): TraceStep {
  return { id, title, detail, status };
}

function createModel(payload: WorkflowPayload): { model: ChatOpenAI; name: string } | null {
  const llm = asRecord(payload.llm);
  const apiKey = text(llm.apiKey) || process.env.OPENAI_API_KEY?.trim() || "";
  if (!apiKey) return null;

  const name = text(llm.model) || process.env.OPENAI_MODEL?.trim() || "gpt-4o-mini";
  const baseURL = text(llm.baseUrl);
  return {
    name,
    model: new ChatOpenAI({
      model: name,
      apiKey,
      temperature: 0.2,
      timeout: 30_000,
      maxRetries: 1,
      ...(baseURL ? { configuration: { baseURL } } : {}),
    }),
  };
}

function validateOrder(payload: WorkflowPayload): { validation: Validation; trace: TraceStep[] } {
  const order = asRecord(payload.purchase_order);
  const required = [
    ["PO number", "poNumber"],
    ["supplier", "supplier"],
    ["item", "item"],
    ["required delivery date", "requiredDeliveryDate"],
  ] as const;
  const missing = required
    .filter(([, key]) => !text(order[key]))
    .map(([label]) => label);
  const detail = missing.length
    ? `Missing: ${missing.join(", ")}`
    : "Required purchase-order details are present.";

  return {
    validation: { valid: missing.length === 0, missing },
    trace: [recordStep("validate", "Check purchase-order details", detail)],
  };
}

function assessRisk(payload: WorkflowPayload): { decision: Decision; trace: TraceStep[] } {
  const order = asRecord(payload.purchase_order);
  const policy = asRecord(payload.follow_up_policy);
  const status = text(order.status).toLowerCase();
  const priority = text(order.priority).toLowerCase();
  const impact = text(order.productionImpact).toLowerCase();
  const reasons: string[] = [];

  if (["awaiting acknowledgement", "pending", "not acknowledged", "awaiting"].some((term) => status.includes(term))) {
    reasons.push("The purchase order is awaiting supplier acknowledgement.");
  }
  if (status.includes("delay") || status.includes("late")) {
    reasons.push("The order status indicates a delivery delay.");
  }
  if (priority === "critical" || priority === "high") {
    reasons.push(`The order priority is ${priority}.`);
  }
  if (impact === "high" || impact === "critical") {
    reasons.push(`The production impact is ${impact}.`);
  }
  if (["no", "false", "none", ""].includes(text(order.alternativeSupplier, "No").toLowerCase())) {
    reasons.push("No alternative supplier is configured.");
  }
  if (policy.escalateDeliveryDelay && (status.includes("delay") || status.includes("late"))) {
    reasons.push("The follow-up policy enables escalation for delivery delays.");
  }

  const decision: Decision = {
    call_happened: reasons.length > 0,
    decision: reasons.length > 0 ? "triggered" : "not_triggered",
    reasons: reasons.length > 0 ? reasons : ["No acknowledgement gap or delivery-risk trigger was found."],
    supplier_message: "",
  };

  return {
    decision,
    trace: [recordStep(
      "risk",
      "Assess urgency and delivery risk",
      reasons.length > 0
        ? `Follow-up recommended for ${reasons.length} risk signal(s).`
        : "No follow-up trigger found.",
    )],
  };
}

async function runSpecialistAgents(state: typeof WorkflowState.State) {
  const configuredAgents = Array.isArray(state.payload.subagents)
    ? state.payload.subagents.map(asRecord)
    : [];
  const model = createModel(state.payload);
  const notes: SpecialistNote[] = [];
  const trace: TraceStep[] = [];

  for (const [index, agent] of configuredAgents.entries()) {
    const name = text(agent.name, `Specialist ${index + 1}`);
    let status: TraceStep["status"] = "completed";
    let analysis: string;

    if (!model) {
      analysis = "Waiting for a model API key; deterministic risk checks will be used.";
      status = "skipped";
    } else {
      try {
        const response = await model.model.invoke([
          {
            role: "system",
            content: `You are ${name}. ${text(agent.description)} Return a short factual analysis for a procurement follow-up workflow. Do not contact suppliers or invent missing facts.`,
          },
          {
            role: "user",
            content: `Purchase order: ${JSON.stringify(asRecord(state.payload.purchase_order))}\nCurrent risk findings: ${JSON.stringify(state.decision.reasons)}`,
          },
        ]);
        analysis = typeof response.content === "string"
          ? response.content.trim()
          : JSON.stringify(response.content) ?? "";
      } catch {
        analysis = "This specialist could not reach the model; continue using the deterministic risk checks.";
        status = "fallback";
      }
    }

    notes.push({ name, analysis });
    trace.push(recordStep(
      `specialist-${index + 1}`,
      name,
      analysis.length < 240 ? analysis : `${analysis.slice(0, 237)}...`,
      status,
    ));
  }

  return { specialistNotes: notes, trace };
}

function createTemplateMessage(
  supplier: WorkflowPayload,
  order: WorkflowPayload,
  decision: Decision,
): string {
  const poNumber = text(order.poNumber, "the purchase order");
  if (!decision.call_happened) {
    return `No supplier follow-up is needed for ${poNumber} based on the information provided.`;
  }

  const contact = text(supplier.contactPerson, "there");
  const supplierName = text(order.supplier, "your team");
  const item = text(order.item, "the ordered items");
  const deliveryDate = text(order.requiredDeliveryDate, "the agreed date");
  return (
    `Hello ${contact}, we are following up on ${poNumber} for ${item}. `
    + `Could ${supplierName} please confirm acknowledgement, quantity, and the delivery date of ${deliveryDate}? `
    + "Please share dispatch details or any delay and revised date. Thank you."
  );
}

async function draftFollowUp(state: typeof WorkflowState.State) {
  const order = asRecord(state.payload.purchase_order);
  const supplier = asRecord(state.payload.supplier);
  const decision = { ...state.decision };
  const model = createModel(state.payload);
  let mode: Generation["mode"] = "rules";
  let detail: string;

  if (model) {
    try {
      const structuredModel = model.model.withStructuredOutput(FollowUpDecisionSchema);
      const instructions = text(
        asRecord(state.payload.agent).instructions,
        "Prepare concise, professional supplier messages for human review. Never claim a message has been sent.",
      );
      const context = {
        purchase_order: order,
        supplier_contact: supplier,
        follow_up_policy: asRecord(state.payload.follow_up_policy),
        risk_assessment: {
          triggered: decision.call_happened,
          reasons: decision.reasons,
        },
        specialist_agent_findings: state.specialistNotes,
      };
      const generated = await structuredModel.invoke([
        {
          role: "system",
          content: `${instructions} Return a concise supplier message for human review. Do not send messages or claim that one has been sent.`,
        },
        {
          role: "user",
          content: `Prepare a supplier follow-up draft using this verified context:\n${JSON.stringify(context)}`,
        },
      ]);
      decision.supplier_message = text(generated.supplier_message)
        || createTemplateMessage(supplier, order, decision);
      mode = "langgraph+openai";
      detail = "Draft created by the configured language model.";
    } catch {
      decision.supplier_message = createTemplateMessage(supplier, order, decision);
      mode = "template-fallback";
      detail = "The model was unavailable, so a template draft was prepared instead.";
    }
  } else {
    decision.supplier_message = createTemplateMessage(supplier, order, decision);
    detail = "Draft prepared from the workflow template. Add an OpenAI key for model-written drafts.";
  }

  return {
    decision,
    generation: { mode, model: mode === "rules" ? null : model?.name ?? null },
    trace: [recordStep("draft", "Prepare a review-ready supplier draft", detail)],
  };
}

const workflow = new StateGraph(WorkflowState)
  .addNode("validate_order", (state) => validateOrder(state.payload))
  .addNode("needs_input", (state) => ({
    trace: [recordStep(
      "needs-input",
      "Pause for missing information",
      `Add the required details: ${state.validation.missing.join(", ")}`,
    )],
  }))
  .addNode("assess_risk", (state) => assessRisk(state.payload))
  .addNode("specialist_agents", runSpecialistAgents)
  .addNode("draft_follow_up", draftFollowUp)
  .addEdge(START, "validate_order")
  .addConditionalEdges(
    "validate_order",
    (state) => state.validation.valid ? "assess_risk" : "needs_input",
    { assess_risk: "assess_risk", needs_input: "needs_input" },
  )
  .addEdge("needs_input", END)
  .addEdge("assess_risk", "specialist_agents")
  .addEdge("specialist_agents", "draft_follow_up")
  .addEdge("draft_follow_up", END)
  .compile();

function integerOrDefault(value: unknown, fallback: number): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? Math.trunc(parsed) || fallback : fallback;
}

export async function runCloudflareWorkflow(payload: WorkflowPayload): Promise<WorkflowResponse> {
  const result = await workflow.invoke({ payload });
  if (!result.validation.valid) {
    return {
      status: "error",
      message: "Add the required purchase-order details before running the agent.",
      missing_inputs: result.validation.missing,
      workflow_engine: "LangGraph",
      graph_trace: result.trace,
    };
  }

  const order = asRecord(payload.purchase_order);
  const policy = asRecord(payload.follow_up_policy);
  const generation = result.generation;

  return {
    status: "success",
    workflow_engine: "LangGraph",
    agent_name: text(asRecord(payload.agent).name, "Procurement Follow-up Agent"),
    mode: Array.isArray(payload.subagents) && payload.subagents.length > 0 ? "multi-agent" : "single-agent",
    model: generation.model || "Rules-based draft",
    po_number: text(order.poNumber),
    supplier: text(order.supplier),
    decision: result.decision,
    follow_up_plan: {
      first_reminder_after_hours: integerOrDefault(policy.firstReminderAfterHours, 24),
      second_reminder_after_hours: integerOrDefault(policy.secondReminderAfterHours, 24),
      maximum_reminders: integerOrDefault(policy.maximumReminders, 3),
      escalate_delivery_delay: Boolean(policy.escalateDeliveryDelay),
      require_human_approval_for_changes: policy.requireHumanApprovalForChanges !== false,
    },
    ai_generation: { enabled: generation.mode === "langgraph+openai", ...generation },
    graph_trace: result.trace,
    note: "Draft only. Review the message before contacting the supplier; no message is sent by this workflow.",
  };
}
