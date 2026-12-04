import assert from "node:assert/strict";
import { after, test } from "node:test";
import { runCloudflareWorkflow } from "./cloudflare-workflow.ts";

const configuredApiKey = process.env.OPENAI_API_KEY;
delete process.env.OPENAI_API_KEY;
after(() => {
  if (configuredApiKey === undefined) {
    delete process.env.OPENAI_API_KEY;
  } else {
    process.env.OPENAI_API_KEY = configuredApiKey;
  }
});

test("stops when required purchase-order details are missing", async () => {
  const result = await runCloudflareWorkflow({
    purchase_order: { poNumber: "PO-1", supplier: "Supplier", item: "Part" },
  });

  assert.ok(result.status === "error");
  assert.equal(result.status, "error");
  assert.deepEqual(result.missing_inputs, ["required delivery date"]);
  assert.deepEqual(result.graph_trace.map((step: { id: string }) => step.id), ["validate", "needs-input"]);
});

test("assesses risk, records skipped specialists, and prepares a template draft", async () => {
  const result = await runCloudflareWorkflow({
    purchase_order: {
      poNumber: "PO-2",
      supplier: "Parts Co",
      item: "Bearings",
      requiredDeliveryDate: "2026-12-10",
      status: "Awaiting acknowledgement",
      priority: "High",
      productionImpact: "High",
      alternativeSupplier: "No",
    },
    supplier: { contactPerson: "Sam" },
    subagents: [{ name: "PO reviewer" }],
  });

  assert.ok(result.status === "success");
  assert.equal(result.status, "success");
  assert.equal(result.mode, "multi-agent");
  assert.equal(result.decision.call_happened, true);
  assert.match(result.decision.supplier_message, /Hello Sam/);
  assert.equal(result.ai_generation.enabled, false);
  const specialist = result.graph_trace.find((step) => step.id === "specialist-1");
  assert.ok(specialist);
  assert.equal(specialist.status, "skipped");
  assert.equal(result.graph_trace.at(-1)?.id, "draft");
});

test("does not trigger a follow-up when the order has no risk signals", async () => {
  const result = await runCloudflareWorkflow({
    purchase_order: {
      poNumber: "PO-3",
      supplier: "Parts Co",
      item: "Bearings",
      requiredDeliveryDate: "2026-12-10",
      status: "Confirmed",
      priority: "Normal",
      productionImpact: "Low",
      alternativeSupplier: "Yes",
    },
    follow_up_policy: { escalateDeliveryDelay: true },
  });

  assert.ok(result.status === "success");
  assert.equal(result.status, "success");
  assert.equal(result.decision.call_happened, false);
  assert.match(result.decision.supplier_message, /No supplier follow-up is needed/);
});
