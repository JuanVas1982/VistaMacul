from pydantic import BaseModel, Field
from typing import Optional
from datetime import datetime

# User Schemas
class UserBase(BaseModel):
    name: str = Field(..., min_length=2, max_length=50)
    email: str
    apartment: str = Field(..., min_length=2, max_length=20)
    contact: str = Field(..., min_length=5, max_length=50)

class UserCreate(UserBase):
    password: str = Field(..., min_length=4)

class UserLogin(BaseModel):
    email: str
    password: str

class UserOut(UserBase):
    id: int
    created_at: datetime

    class Config:
        from_attributes = True

# Listing Schemas
class ListingBase(BaseModel):
    title: str = Field(..., min_length=3, max_length=100)
    description: Optional[str] = Field(None, max_length=1000)
    category: str
    price: Optional[float] = None
    type: str # "producto" o "servicio"

class ListingCreate(ListingBase):
    pass

class ListingOut(ListingBase):
    id: int
    user_id: Optional[int] = None
    image_url: Optional[str] = None
    seller_name: str
    seller_apartment: str
    seller_contact: str
    created_at: datetime

    class Config:
        from_attributes = True

# Inquiry Schemas
class InquiryBase(BaseModel):
    listing_id: int
    buyer_name: str = Field(..., min_length=2, max_length=50)
    buyer_apartment: str = Field(..., min_length=2, max_length=20)
    buyer_message: str = Field(..., min_length=5, max_length=500)
    buyer_contact: str = Field(..., min_length=5, max_length=50)

class InquiryCreate(InquiryBase):
    pass

class InquiryOut(InquiryBase):
    id: int
    created_at: datetime

    class Config:
        from_attributes = True
