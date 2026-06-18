import datetime
from sqlalchemy import Column, Integer, String, Float, Text, DateTime, ForeignKey
from sqlalchemy.orm import relationship
from database import Base

class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, nullable=False)
    email = Column(String, unique=True, index=True, nullable=False)
    password_hash = Column(String, nullable=False)
    apartment = Column(String, nullable=False)
    contact = Column(String, nullable=False)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    listings = relationship("Listing", back_populates="seller", cascade="all, delete-orphan")

class Listing(Base):
    __tablename__ = "listings"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=True) # Asociado al usuario creador (nullable para compatibilidad de mock)
    title = Column(String, index=True, nullable=False)
    description = Column(Text, nullable=True)
    category = Column(String, index=True, nullable=False)
    price = Column(Float, nullable=True)
    type = Column(String, index=True, nullable=False) # "producto" o "servicio"
    image_url = Column(String, nullable=True)
    seller_name = Column(String, nullable=False) # Copia/Respaldo del nombre
    seller_apartment = Column(String, nullable=False) # Copia/Respaldo del depto
    seller_contact = Column(String, nullable=False) # Contacto
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    seller = relationship("User", back_populates="listings")
    inquiries = relationship("Inquiry", back_populates="listing", cascade="all, delete-orphan")

class Inquiry(Base):
    __tablename__ = "inquiries"

    id = Column(Integer, primary_key=True, index=True)
    listing_id = Column(Integer, ForeignKey("listings.id"), nullable=False)
    buyer_name = Column(String, nullable=False)
    buyer_apartment = Column(String, nullable=False)
    buyer_message = Column(Text, nullable=False)
    buyer_contact = Column(String, nullable=False)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    listing = relationship("Listing", back_populates="inquiries")
