from typing import List, Literal, Optional
from pydantic import BaseModel, Field


class DepthAuditResult(BaseModel):
    depth_score: int = Field(ge=1, le=10, description="Score 1-10 on technical specificity and depth")
    is_shallow: bool = Field(description="True if candidate used buzzwords without explaining how it works")
    missing_aspects: List[str] = Field(default_factory=list, description="Concrete architectural details missed")
    drill_down_probe: Optional[str] = Field(default=None, description="Targeted follow-up attacking weakest point")
    audit_reasoning: str = Field(description="Concise reasoning for the audit score")


class TechnicalAssertion(BaseModel):
    claim: str = Field(description="Specific technical claim stated by the candidate")
    is_correct: bool = Field(description="True if factually correct; False if misconception or false claim")
    correction: str = Field(description="Exact technical correction if false")


class FactCheckReport(BaseModel):
    assertions_audited: List[TechnicalAssertion] = Field(default_factory=list)
    has_false_claims: bool = Field(description="True if candidate stated any factually incorrect mechanism")
    risk_level: Literal["None", "Low", "Critical"] = Field(description="Severity of technical falsehoods")


class CalibratedScorecard(BaseModel):
    technical_accuracy: int = Field(ge=1, le=10, description="1-10 technical correctness and soundness")
    communication_clarity: int = Field(ge=1, le=10, description="1-10 structure, brevity, and clarity")
    red_flags: List[str] = Field(default_factory=list)
    strengths: List[str] = Field(default_factory=list)
    final_verdict: Literal["Strong Hire", "Hire", "Lean Hire", "No Hire"]
    summary: str
