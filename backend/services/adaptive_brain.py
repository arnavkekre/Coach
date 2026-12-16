import operator
from typing import Annotated, Dict, List, Literal, Optional, TypedDict
from langgraph.graph import StateGraph, START, END

from services.llm import llm
from schemas.brain import (
    DepthAuditResult,
    FactCheckReport,
    CalibratedScorecard,
)


class TurnState(TypedDict):
    resume_context: str
    messages: Annotated[List[Dict[str, str]], operator.add]
    current_question: str
    candidate_answer: str
    drill_down_count: int
    max_drill_downs: int
    audit: Optional[DepthAuditResult]
    fact_check: Optional[FactCheckReport]
    scorecard: Optional[CalibratedScorecard]
    next_question: str
    action: Literal["drill_down", "advance_topic"]


class AdaptiveBrain:
    def __init__(self):
        self.auditor_llm = llm.with_structured_output(DepthAuditResult)
        self.fact_checker_llm = llm.with_structured_output(FactCheckReport)
        self.evaluator_llm = llm.with_structured_output(CalibratedScorecard)
        self.graph = self._build_graph()

    def _audit_depth_node(self, state: TurnState) -> dict:
        prompt = f"""You are a Principal Systems Architect auditing a candidate's interview answer.
Question: {state['current_question']}
Candidate Answer: {state['candidate_answer']}

Evaluate if the candidate gave real engineering depth or just threw buzzwords.
If they named technologies without explaining how they work, edge cases, or trade-offs, set is_shallow=True and write a sharp drill_down_probe targeting that exact gap."""
        return {"audit": self.auditor_llm.invoke(prompt)}

    def _fact_check_node(self, state: TurnState) -> dict:
        prompt = f"""You are a Technical Verifier fact-checking a candidate's answer.
Extract and verify any concrete CS, systems, database, networking, or AI/ML claims made.
Candidate Answer: {state['candidate_answer']}"""
        return {"fact_check": self.fact_checker_llm.invoke(prompt)}

    def _route_after_checks(self, state: TurnState) -> Literal["drill_down", "advance_topic"]:
        audit = state["audit"]
        fact_check = state["fact_check"]
        needs_probe = audit.is_shallow or (fact_check and fact_check.has_false_claims)
        if needs_probe and state["drill_down_count"] < state["max_drill_downs"]:
            return "drill_down"
        return "advance_topic"

    def _drill_down_node(self, state: TurnState) -> dict:
        audit = state["audit"]
        fact_check = state["fact_check"]
        probe = audit.drill_down_probe
        if fact_check and fact_check.has_false_claims:
            bad = next((a for a in fact_check.assertions_audited if not a.is_correct), None)
            if bad and not probe:
                probe = f"You mentioned '{bad.claim}'. Can you clarify how that works under the hood?"
        probe = probe or "Can you walk through the concrete failure modes and trade-offs of that approach?"
        return {
            "next_question": probe,
            "drill_down_count": state["drill_down_count"] + 1,
            "action": "drill_down",
            "messages": [{"role": "interviewer", "content": probe}],
        }

    def _advance_topic_node(self, state: TurnState) -> dict:
        transcript = "\n".join(f"{m['role'].upper()}: {m['content']}" for m in state["messages"][-6:])
        scorecard = self.evaluator_llm.invoke(
            f"You are a Hiring Committee Evaluator. Grade this technical exchange strictly.\nTranscript:\n{transcript}"
        )
        next_q = llm.invoke(
            f"""You are an expert technical interviewer.
Resume Context:
{state['resume_context']}

Recent Exchange:
{transcript}

Ask ONE strong new technical question on a different skill/project from the candidate's resume, stepping up difficulty.
Return ONLY the question text."""
        ).content.strip()
        return {
            "scorecard": scorecard,
            "next_question": next_q,
            "drill_down_count": 0,
            "action": "advance_topic",
            "messages": [{"role": "interviewer", "content": next_q}],
        }

    def _build_graph(self):
        builder = StateGraph(TurnState)
        builder.add_node("audit_depth", self._audit_depth_node)
        builder.add_node("fact_check", self._fact_check_node)
        builder.add_node("drill_down", self._drill_down_node)
        builder.add_node("advance_topic", self._advance_topic_node)

        builder.add_edge(START, "audit_depth")
        builder.add_edge("audit_depth", "fact_check")
        builder.add_conditional_edges(
            "fact_check",
            self._route_after_checks,
            {"drill_down": "drill_down", "advance_topic": "advance_topic"},
        )
        builder.add_edge("drill_down", END)
        builder.add_edge("advance_topic", END)
        return builder.compile()

    def format_feedback(self, state_out: dict) -> str:
        audit: DepthAuditResult = state_out["audit"]
        fc: Optional[FactCheckReport] = state_out.get("fact_check")
        sc: Optional[CalibratedScorecard] = state_out.get("scorecard")

        lines = [f"Score: {audit.depth_score}/10"]
        if sc and sc.strengths:
            lines.append("\nStrengths:")
            lines.extend(f"- {s}" for s in sc.strengths[:3])
        else:
            lines.append(f"\nAudit:\n- {audit.audit_reasoning}")

        weaknesses = list(audit.missing_aspects[:3])
        if fc and fc.has_false_claims:
            for a in fc.assertions_audited:
                if not a.is_correct:
                    weaknesses.append(f"[Fact-Check] {a.claim} -> {a.correction}")

        if weaknesses:
            lines.append("\nWeaknesses:")
            lines.extend(f"- {w}" for w in weaknesses)

        if sc:
            lines.append(
                f"\nCalibration ({sc.final_verdict}): Tech {sc.technical_accuracy}/10 | Clarity {sc.communication_clarity}/10"
            )
            lines.append(f"Improvement:\n- {sc.summary}")
        elif audit.drill_down_probe:
            lines.append(f"\nImprovement:\n- {audit.drill_down_probe}")

        return "\n".join(lines)

    def process_turn(
        self,
        resume_context: str,
        messages: List[Dict[str, str]],
        current_question: str,
        candidate_answer: str,
        drill_down_count: int,
        max_drill_downs: int = 2,
    ) -> dict:
        initial_state: TurnState = {
            "resume_context": resume_context,
            "messages": messages + [{"role": "candidate", "content": candidate_answer}],
            "current_question": current_question,
            "candidate_answer": candidate_answer,
            "drill_down_count": drill_down_count,
            "max_drill_downs": max_drill_downs,
            "audit": None,
            "fact_check": None,
            "scorecard": None,
            "next_question": "",
            "action": "advance_topic",
        }
        out = self.graph.invoke(initial_state)
        return {
            "feedback": self.format_feedback(out),
            "next_question": out["next_question"],
            "drill_down_count": out["drill_down_count"],
            "action": out["action"],
            "messages": out["messages"],
        }


adaptive_brain = AdaptiveBrain()
