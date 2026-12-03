from __future__ import annotations

import os
from typing import Any, Literal, TypedDict

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from langchain_openai import ChatOpenAI
from langgraph.graph import END, START, StateGraph
from pydantic import BaseModel, Field

app = FastAPI(title="DomainBridge AI Workflow API", version="2.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://localhost:3001", "http://127.0.0.1:3000"],
    allow_credentials=True,
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type", "Authorization"],
)


class FollowUpDecision(BaseModel):
    call_happened: bool = Field(description="Whether a supplier follow-up is warranted")
    decision: Literal["triggered", "not_triggered"]
    reasons: list[str]
    supplier_message: str = Field(description="A concise draft for a human to review; never claim it was sent")


class WorkflowState(TypedDict, total=False):
    payload: dict[str, Any]
    validation: dict[str, Any]
    decision: dict[str, Any]
    specialist_notes: list[dict[str, str]]
    generation: dict[str, Any]
    trace: list[dict[str, str]]


def record_step(state: WorkflowState, name: str, title: str, detail: str) -> list[dict[str, str]]:
    return [*state.get("trace", []), {"id": name, "title": title, "detail": detail, "status": "completed"}]


def validate_order(state: WorkflowState) -> dict[str, Any]:
    payload = state.get("payload", {})
    po = payload.get("purchase_order") or {}
    required = {"PO number": "poNumber", "supplier": "supplier", "item": "item", "required delivery date": "requiredDeliveryDate"}
    missing = [label for label, key in required.items() if not str(po.get(key, "")).strip()]
    validation = {"valid": not missing, "missing": missing}
    detail = "Required purchase-order details are present." if not missing else "Missing: " + ", ".join(missing)
    return {"validation": validation, "trace": record_step(state, "validate", "Check purchase-order details", detail)}


def stop_for_missing_inputs(state: WorkflowState) -> dict[str, Any]:
    missing = (state.get("validation") or {}).get("missing", [])
    detail = "Add the required details: " + ", ".join(missing)
    return {"trace": record_step(state, "needs-input", "Pause for missing information", detail)}


def route_after_validation(state: WorkflowState) -> str:
    return "assess_risk" if (state.get("validation") or {}).get("valid") else "needs_input"


def assess_risk(state: WorkflowState) -> dict[str, Any]:
    payload = state.get("payload", {})
    po = payload.get("purchase_order") or {}
    policy = payload.get("follow_up_policy") or {}
    status = str(po.get("status", "")).strip().lower()
    priority = str(po.get("priority", "")).strip().lower()
    impact = str(po.get("productionImpact", "")).strip().lower()
    reasons: list[str] = []
    if any(term in status for term in ("awaiting acknowledgement", "pending", "not acknowledged", "awaiting")):
        reasons.append("The purchase order is awaiting supplier acknowledgement.")
    if "delay" in status or "late" in status:
        reasons.append("The order status indicates a delivery delay.")
    if priority in {"critical", "high"}:
        reasons.append(f"The order priority is {priority}.")
    if impact in {"high", "critical"}:
        reasons.append(f"The production impact is {impact}.")
    if str(po.get("alternativeSupplier", "No")).strip().lower() in {"no", "false", "none", ""}:
        reasons.append("No alternative supplier is configured.")
    if policy.get("escalateDeliveryDelay") and ("delay" in status or "late" in status):
        reasons.append("The follow-up policy enables escalation for delivery delays.")

    result = {
        "call_happened": bool(reasons),
        "decision": "triggered" if reasons else "not_triggered",
        "reasons": reasons or ["No acknowledgement gap or delivery-risk trigger was found."],
        "supplier_message": "",
    }
    detail = f"Follow-up recommended for {len(reasons)} risk signal(s)." if reasons else "No follow-up trigger found."
    return {"decision": result, "trace": record_step(state, "risk", "Assess urgency and delivery risk", detail)}


def make_model(payload: dict[str, Any]) -> ChatOpenAI | None:
    llm = payload.get("llm") or {}
    api_key = str(llm.get("apiKey") or os.getenv("OPENAI_API_KEY") or "").strip()
    if not api_key:
        return None
    model = str(llm.get("model") or os.getenv("OPENAI_MODEL") or "gpt-4o-mini").strip()
    base_url = str(llm.get("baseUrl") or "").strip()
    options: dict[str, Any] = {"model": model, "api_key": api_key, "temperature": 0.2, "timeout": 30, "max_retries": 1}
    if base_url:
        options["base_url"] = base_url
    return ChatOpenAI(**options)


async def run_specialist_agents(state: WorkflowState) -> dict[str, Any]:
    payload = state.get("payload", {})
    configured_agents = payload.get("subagents") or []
    model = make_model(payload)
    notes: list[dict[str, str]] = []
    trace = list(state.get("trace", []))

    for index, agent in enumerate(configured_agents, start=1):
        name = str(agent.get("name") or f"Specialist {index}")
        step_status = "completed"
        if model is None:
            summary = "Waiting for a model API key; deterministic risk checks will be used."
            step_status = "skipped"
        else:
            po = (payload.get("purchase_order") or {})
            decision = state.get("decision") or {}
            try:
                response = await model.ainvoke([
                    ("system", f"You are {name}. {agent.get('description', '')} Return a short factual analysis for a procurement follow-up workflow. Do not contact suppliers or invent missing facts."),
                    ("human", f"Purchase order: {po}\nCurrent risk findings: {decision.get('reasons', [])}"),
                ])
                summary = str(response.content).strip()
            except Exception:
                summary = "This specialist could not reach the model; continue using the deterministic risk checks."
                step_status = "fallback"
        notes.append({"name": name, "analysis": summary})
        trace = [*trace, {
            "id": f"specialist-{index}",
            "title": name,
            "detail": summary if len(summary) < 240 else summary[:237] + "...",
            "status": step_status,
        }]

    return {"specialist_notes": notes, "trace": trace}


async def draft_follow_up(state: WorkflowState) -> dict[str, Any]:
    payload = state.get("payload", {})
    po = payload.get("purchase_order") or {}
    supplier = payload.get("supplier") or {}
    policy = payload.get("follow_up_policy") or {}
    decision = dict(state.get("decision", {}))
    model = make_model(payload)
    mode = "rules"

    def template_message() -> str:
        name = str(supplier.get("contactPerson") or "there").strip()
        supplier_name = str(po.get("supplier") or "your team").strip()
        po_number = str(po.get("poNumber") or "the purchase order").strip()
        if decision.get("call_happened"):
            return (
                f"Hello {name}, we are following up on {po_number} for {po.get('item', 'the ordered items')}. "
                f"Could {supplier_name} please confirm acknowledgement, quantity, and the delivery date of "
                f"{po.get('requiredDeliveryDate', 'the agreed date')}? Please share dispatch details or any delay and revised date. Thank you."
            )
        return f"No supplier follow-up is needed for {po_number} based on the information provided."

    if model is not None:
        try:
            structured_model = model.with_structured_output(FollowUpDecision)
            instructions = str((payload.get("agent") or {}).get("instructions") or "Prepare concise, professional supplier messages for human review. Never claim a message has been sent.")
            context = {
                "purchase_order": po,
                "supplier_contact": supplier,
                "follow_up_policy": policy,
                "risk_assessment": {"triggered": decision.get("call_happened"), "reasons": decision.get("reasons", [])},
                "specialist_agent_findings": state.get("specialist_notes", []),
            }
            result = await structured_model.ainvoke([
                ("system", instructions + " Return a concise supplier message for human review. Do not send messages or claim that one has been sent."),
                ("human", f"Prepare a supplier follow-up draft using this verified context:\n{context}"),
            ])
            generated = result.model_dump() if isinstance(result, BaseModel) else dict(result)
            decision["supplier_message"] = str(generated.get("supplier_message", "")).strip() or template_message()
            mode = "langgraph+openai"
            detail = "Draft created by the configured language model."
        except Exception:
            decision["supplier_message"] = template_message()
            mode = "template-fallback"
            detail = "The model was unavailable, so a template draft was prepared instead."
    else:
        decision["supplier_message"] = template_message()
        detail = "Draft prepared from the workflow template. Add an OpenAI key for model-written drafts."

    generation = {"mode": mode, "model": str((payload.get("llm") or {}).get("model") or os.getenv("OPENAI_MODEL") or "gpt-4o-mini") if mode != "rules" else None}
    return {
        "decision": decision,
        "generation": generation,
        "trace": record_step(state, "draft", "Prepare a review-ready supplier draft", detail),
    }


def build_graph():
    builder = StateGraph(WorkflowState)
    builder.add_node("validate_order", validate_order)
    builder.add_node("needs_input", stop_for_missing_inputs)
    builder.add_node("assess_risk", assess_risk)
    builder.add_node("specialist_agents", run_specialist_agents)
    builder.add_node("draft_follow_up", draft_follow_up)
    builder.add_edge(START, "validate_order")
    builder.add_conditional_edges("validate_order", route_after_validation, {"assess_risk": "assess_risk", "needs_input": "needs_input"})
    builder.add_edge("needs_input", END)
    builder.add_edge("assess_risk", "specialist_agents")
    builder.add_edge("specialist_agents", "draft_follow_up")
    builder.add_edge("draft_follow_up", END)
    return builder.compile()


workflow = build_graph()


@app.get("/health")
async def health() -> dict[str, Any]:
    return {"status": "ok", "app": "DomainBridge AI", "workflow_engine": "LangGraph", "model_configured": bool(os.getenv("OPENAI_API_KEY"))}


@app.post("/api/process")
async def process(payload: dict[str, Any]) -> dict[str, Any]:
    result = await workflow.ainvoke({"payload": payload, "trace": []})
    validation = result.get("validation", {"valid": True, "missing": []})
    if not validation["valid"]:
        return {
            "status": "error",
            "message": "Add the required purchase-order details before running the agent.",
            "missing_inputs": validation["missing"],
            "workflow_engine": "LangGraph",
            "graph_trace": result.get("trace", []),
        }

    po = payload.get("purchase_order") or {}
    policy = payload.get("follow_up_policy") or {}
    decision = result.get("decision", {})
    generation = result.get("generation", {"mode": "rules", "model": None})
    model_name = generation.get("model") or "Rules-based draft"
    return {
        "status": "success",
        "workflow_engine": "LangGraph",
        "agent_name": (payload.get("agent") or {}).get("name", "Procurement Follow-up Agent"),
        "mode": "multi-agent" if (payload.get("subagents") or []) else "single-agent",
        "model": model_name,
        "po_number": po.get("poNumber", ""),
        "supplier": po.get("supplier", ""),
        "decision": decision,
        "follow_up_plan": {
            "first_reminder_after_hours": int(policy.get("firstReminderAfterHours", 24) or 24),
            "second_reminder_after_hours": int(policy.get("secondReminderAfterHours", 24) or 24),
            "maximum_reminders": int(policy.get("maximumReminders", 3) or 3),
            "escalate_delivery_delay": bool(policy.get("escalateDeliveryDelay", False)),
            "require_human_approval_for_changes": bool(policy.get("requireHumanApprovalForChanges", True)),
        },
        "ai_generation": {"enabled": generation.get("mode") == "langgraph+openai", **generation},
        "graph_trace": result.get("trace", []),
        "note": "Draft only. Review the message before contacting the supplier; no message is sent by this workflow.",
    }
