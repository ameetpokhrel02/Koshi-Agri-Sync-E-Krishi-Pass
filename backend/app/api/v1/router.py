from fastapi import APIRouter

from app.api.v1 import (
    auth,
    governance,
    kyc_ocr,
    super_admin,
    sync,
    transit_pass,
    weighing,
    wholesale,
)

api_router = APIRouter()
api_router.include_router(auth.router)
api_router.include_router(kyc_ocr.router)
api_router.include_router(weighing.router)
api_router.include_router(transit_pass.router)
api_router.include_router(sync.router)
api_router.include_router(wholesale.router)
api_router.include_router(governance.router)
api_router.include_router(super_admin.router)
