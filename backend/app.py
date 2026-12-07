import sys
# Fix for Azure App Service Linux: strip ALL /agents telemetry paths that shadow virtualenv packages
sys.path = [p for p in sys.path if 'agents' not in p]

# Purge any pre-loaded Azure telemetry modules so clean versions load from antenv
for mod in list(sys.modules.keys()):
    if any(pkg in mod for pkg in ['opentelemetry', 'typing_extensions']):
        del sys.modules[mod]

from fastapi import FastAPI, APIRouter, UploadFile, File, Form, Depends, HTTPException, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
import jwt
from jwt import PyJWKClient
from fastapi.middleware.cors import CORSMiddleware
import uuid
import os
from datetime import datetime
from groq import Groq

from services.supabase_client import supabase
from services.resume_processor import process_resume
from services.rag_service import rag_service
from services.history_service import history_service
from services.interview_service import interview_service
from services.app_feedback_service import app_feedback_service
from services.sqs_service import sqs_service

from schemas.chat import ChatRequest, ChatResponse
from schemas.feedback import FeedbackRequest
from schemas.interview import (
    StartInterviewRequest,
    StartInterviewResponse,
    AnswerRequest,
    AnswerResponse,
    EndInterviewRequest
)

security = HTTPBearer(auto_error=False)

# ----------------- AWS Cognito Configuration -----------------
COGNITO_REGION = "ap-south-1"
USER_POOL_ID = "ap-south-1_osgqy6Zz7"
COGNITO_ISSUER = f"https://cognito-idp.{COGNITO_REGION}.amazonaws.com/{USER_POOL_ID}"
COGNITO_JWKS_URL = f"{COGNITO_ISSUER}/.well-known/jwks.json"
cognito_jwks_client = PyJWKClient(COGNITO_JWKS_URL)

# ------------- Microsoft Entra ID Configuration -------------
ENTRA_TENANT_ID = "1c538645-93ad-4d75-bba5-186bdd68efcf"
ENTRA_CLIENT_ID = "ca7d26bf-d8b8-4176-8ab4-979743b7c6f2"
ENTRA_ISSUER = f"https://login.microsoftonline.com/{ENTRA_TENANT_ID}/v2.0"
ENTRA_JWKS_URL = f"https://login.microsoftonline.com/{ENTRA_TENANT_ID}/discovery/v2.0/keys"
entra_jwks_client = PyJWKClient(ENTRA_JWKS_URL)

import boto3

_EMAIL_CANONICAL_CACHE = {}

def resolve_user_id(current_user: dict, fallback_id: str) -> str:
    email = current_user.get("email")
    if not email or current_user.get("sub") == "anonymous-user":
        return fallback_id
    if email not in _EMAIL_CANONICAL_CACHE:
        try:
            cognito_idp = boto3.client("cognito-idp", region_name=COGNITO_REGION)
            users = cognito_idp.list_users(
                UserPoolId=USER_POOL_ID, Filter=f'email = "{email}"'
            ).get("Users", [])
            if users:
                oldest = min(users, key=lambda u: u["UserCreateDate"])
                _EMAIL_CANONICAL_CACHE[email] = next(
                    a["Value"] for a in oldest["Attributes"] if a["Name"] == "sub"
                )
        except Exception:
            return fallback_id
    return _EMAIL_CANONICAL_CACHE.get(email, fallback_id)

def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)):
    # Allow test suite / bypass when in testing mode or credentials not provided in dev
    if os.getenv("TESTING") == "1" or not credentials:
        return {"sub": "anonymous-user", "email": "test@example.com", "provider": "dev-bypass"}

    token = credentials.credentials
    try:
        # Inspect unverified claims to determine if token is from Cognito or Entra ID
        unverified_claims = jwt.decode(token, options={"verify_signature": False})
        issuer = unverified_claims.get("iss", "")

        if "login.microsoftonline.com" in issuer:
            # 🔵 Validate Microsoft Entra ID Token
            signing_key = entra_jwks_client.get_signing_key_from_jwt(token)
            payload = jwt.decode(
                token,
                signing_key.key,
                algorithms=["RS256"],
                issuer=ENTRA_ISSUER,
                options={"verify_aud": False}
            )
            return {
                "sub": payload.get("oid") or payload.get("sub"),
                "email": payload.get("preferred_username") or payload.get("email") or "azure-user@example.com",
                "provider": "azure-entra-id",
                "raw": payload
            }
        else:
            # 🟠 Validate AWS Cognito Token
            signing_key = cognito_jwks_client.get_signing_key_from_jwt(token)
            payload = jwt.decode(
                token,
                signing_key.key,
                algorithms=["RS256"],
                issuer=COGNITO_ISSUER,
                options={"verify_aud": False}
            )
            return {
                "sub": payload.get("sub"),
                "email": payload.get("email", "cognito-user@example.com"),
                "provider": "aws-cognito",
                "raw": payload
            }
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=f"Invalid or expired token: {str(e)}",
            headers={"WWW-Authenticate": "Bearer"},
        )

app = FastAPI(title="Coach Multi-Cloud AI Interview API")

# Multi-Cloud CORS (AWS CloudFront, Azure Static Web Apps, Localhost)
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "https://d36vtqnt7szogv.cloudfront.net",
        "https://blue-forest-08683d910.azurestaticapps.net",
        "https://main.dfef58a7porfq.amplifyapp.com",
        "https://arnavcoachstatic2026.z30.web.core.windows.net",
        "https://thankful-plant-0e7dba400.2.azurestaticapps.net",
        "https://coachstaticstudent.z58.web.core.windows.net",
        "http://localhost:5173",
        "http://localhost:5174",
        "http://127.0.0.1:5173",
    ],
    allow_origin_regex=r"https://.*(\.azurestaticapps\.net|\.amplifyapp\.com|\.web\.core\.windows\.net)",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

groq_client = Groq(api_key=os.getenv("GROQ_API_KEY"))

@app.get('/')
def health_check():
    return {
        'status': 'i am alive',
        'provider': 'multi-cloud-coach'
    }

# Core API Router
api_router = APIRouter(dependencies=[Depends(get_current_user)])

@api_router.post("/upload-resume")
async def upload_resume(
    resume: UploadFile = File(...),
    user_id: str = Form(...),
    current_user: dict = Depends(get_current_user)
):
    uid = resolve_user_id(current_user, user_id)
    file_bytes = await resume.read()
    folder = uid
    existing_files = supabase.storage.from_("resumes").list(folder)
    if existing_files:
        files_to_delete = [
            f"{folder}/{file['name']}"
            for file in existing_files
        ]
        supabase.storage.from_("resumes").remove(files_to_delete)

    extension = os.path.splitext(resume.filename)[1]
    filename = f"resume{extension}"
    file_path = f"{folder}/{filename}"
    supabase.storage.from_("resumes").upload(
        path=file_path,
        file=file_bytes,
        file_options={"content-type": resume.content_type}
    )
    result = process_resume(
        resume_bytes=file_bytes,
        user_id=uid
    )

    return {
        "message": "uploaded",
        "path": file_path,
        "chunks": result["chunks"]
    }

@api_router.post("/chat", response_model=ChatResponse)
async def chat(request: ChatRequest, current_user: dict = Depends(get_current_user)):
    uid = resolve_user_id(current_user, request.user_id)
    answer = rag_service.answer_question(
        user_id=uid,
        question=request.question
    )
    return ChatResponse(answer=answer)

@api_router.post("/interview/start", response_model=StartInterviewResponse)
async def start_interview(request: StartInterviewRequest, current_user: dict = Depends(get_current_user)):
    uid = resolve_user_id(current_user, request.user_id)
    result = interview_service.start_interview(
        user_id=uid
    )
    return StartInterviewResponse(
        interview_id=result["interview_id"],
        question=result["question"]
    )

@api_router.post("/interview/answer")
async def answer_interview(request: AnswerRequest):
    result = interview_service.submit_answer(
        interview_id=request.interview_id,
        answer=request.answer
    )
    # Asynchronously dispatch evaluation job to AWS SQS queue
    sqs_service.enqueue_evaluation(
        interview_id=request.interview_id,
        question=result.get("answered_question", "Technical Question"),
        answer=request.answer
    )
    return result

@api_router.post("/interview/end")
async def end_interview(request: EndInterviewRequest):
    try:
        return interview_service.end_interview(
            interview_id=request.interview_id,
            violation_count=request.violation_count,
            integrity_score=request.integrity_score,
        )
    except ValueError as e:
        raise HTTPException(
            status_code=400,
            detail=str(e)
        )

@api_router.post("/transcribe")
async def transcribe_audio(file: UploadFile = File(...)):
    audio_bytes = await file.read()
    transcription = groq_client.audio.transcriptions.create(
        file=(file.filename or "recording.webm", audio_bytes),
        model="whisper-large-v3",
        response_format="json"
    )
    return {
        "text": transcription.text
    }

@api_router.get("/history/{user_id}")
async def get_history(user_id: str, current_user: dict = Depends(get_current_user)):
    uid = resolve_user_id(current_user, user_id)
    return history_service.get_history(uid)

@api_router.get("/history/details/{interview_id}")
async def get_interview_details(interview_id: str):
    return history_service.get_interview_details(interview_id)

@api_router.post("/feedback")
async def submit_feedback(request: FeedbackRequest, current_user: dict = Depends(get_current_user)):
    uid = resolve_user_id(current_user, request.user_id)
    result = app_feedback_service.submit_feedback(
        uid,
        request.message
    )
    return {
        "message": "Feedback submitted successfully"
    }

# Dual-mount: Supports both /api/* (CloudFront/Prod) and /* (App Service/Tests)
app.include_router(api_router, prefix="/api")
app.include_router(api_router)
