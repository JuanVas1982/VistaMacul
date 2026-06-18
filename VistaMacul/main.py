import os
import shutil
import uuid
import hashlib
from typing import Optional
from fastapi import FastAPI, Depends, Request, Form, File, UploadFile, HTTPException, Cookie, Response
from fastapi.responses import HTMLResponse
from fastapi.staticfiles import StaticFiles
from fastapi.templating import Jinja2Templates
from sqlalchemy.orm import Session

import models
from database import engine, Base, get_db
import schemas

# Create uploads directory if not exists
os.makedirs("static/uploads", exist_ok=True)

# Initialize database tables
Base.metadata.create_all(bind=engine)

app = FastAPI(title="VistaMacul Community Marketplace")

# Setup templates and static files mount
app.mount("/static", StaticFiles(directory="static"), name="static")
templates = Jinja2Templates(directory="templates")

# Helper for current user session
def get_current_user(session_user_id: Optional[str] = Cookie(None), db: Session = Depends(get_db)):
    if not session_user_id:
        return None
    try:
        user_id = int(session_user_id)
        user = db.query(models.User).filter(models.User.id == user_id).first()
        return user
    except ValueError:
        return None

# Seed data helper
def seed_database(db: Session):
    # Check if we already have the seed user
    seed_user = db.query(models.User).filter(models.User.email == "fundador@vistamacul.com").first()
    if not seed_user:
        seed_user = models.User(
            name="Vecino Fundador",
            email="fundador@vistamacul.com",
            password_hash=hashlib.sha256("admin".encode()).hexdigest(),
            apartment="100",
            contact="+56999999999"
        )
        db.add(seed_user)
        db.commit()
        db.refresh(seed_user)
        
    # Check if we already have listings
    if db.query(models.Listing).count() > 0:
        return
        
    mock_listings = [
        models.Listing(
            user_id=seed_user.id,
            title="Audífonos Premium Wireless",
            description="Audífonos inalámbricos de alta gama en color carbón. Cancelación de ruido activa (ANC), batería de 30 horas y sonido premium. Perfecto para teletrabajo o trayectos.",
            category="Tecnología",
            price=299000,
            type="producto",
            image_url="https://lh3.googleusercontent.com/aida-public/AB6AXuD8005ipjOhJkjQ4GhhdkQ6kyO6DkUFlvIm1O82jnNUxIaUBXnv9AEEI9xNmHjRmTrRHBrMwu1RFPlpZw5wvvXMsO_AygfVv2YXlzia3sObumbpBzvax4jBIE--sBN6rRKpy1rNxQJLDsuCI16YidD2SDqewb50l_cnYYtmh1k6wvaTdxbZdmp_BtRXVMQQ8hrDaiE2T7hvPxe0Gx_dU0Ruy7J-tpkESULsDRYEwiFzUQ78usZS0uQYEuwk6JFJqwe68BHxw2yd-RU",
            seller_name="Marcos P.",
            seller_apartment="102B",
            seller_contact="+56912345678"
        ),
        models.Listing(
            user_id=seed_user.id,
            title="Reloj de Acero Cronógrafo",
            description="Reloj analógico de lujo con correa de acero inoxidable y esfera azul profundo. Resistente al agua hasta 50m, movimiento de cuarzo y visualización de fecha.",
            category="Tecnología",
            price=150000,
            type="producto",
            image_url="https://lh3.googleusercontent.com/aida-public/AB6AXuDq8jYHD8RsyNaQefeHv2PJ9tis5zvbtwwOAAeKUnpxmaQXdDJppPsHo7MJGKKg-zQIHKTB4YGutnpNSl2JjjYYXM1oD5DIl6s5GGJpHVxKa95PScUWDZyQOb-tNs-AYMwEJ9X7BcImnfx0vwez6G73b5MOvLYggA97bgEbGBxChclLZXGx87iJW5nqo6yqopIDa4VUtakGoEB9vF85VtDPwiWTtGkHt_3LlbL7V1l8Wazo7ogea14-uwcZYDAsu6EhS_qJW-Ne7D8",
            seller_name="Elena R.",
            seller_apartment="704",
            seller_contact="+56987654321"
        ),
        models.Listing(
            user_id=seed_user.id,
            title="Reloj de Pared Nórdico",
            description="Reloj de pared minimalista con marco de madera natural y fondo blanco limpio. Silencioso, ideal para salas de estar o dormitorios modernos.",
            category="Hogar",
            price=45500,
            type="producto",
            image_url="https://lh3.googleusercontent.com/aida-public/AB6AXuABbJMBcDQsW8B3wdRUc_MgrhBYwa7IW7Csy43a93xRX99ajUwF4N0p46Yy1ZjjeKHMi0fyFjbOpSZKjpxizuQX1raziJw5SrAEUPS4x8WamnH7n3Oy5Uog94JZXdOv6bjhdSIfM-ImyKrqbyREH5Ni9xYbmS4lEcqZWbXwMD4kgKG5oZnqKSaQ7MofR8Jn5Na_aI1RApD6hL4PQizBkGByzRv9LMv4EaBatIxHYEWoDZZd7pTnlAGE-qq-7ZRmO_5oqEJ1ZUzHyjU",
            seller_name="Casa Deco",
            seller_apartment="301",
            seller_contact="+56955554444"
        ),
        models.Listing(
            user_id=seed_user.id,
            title="Smartphone Pro Max 5G",
            description="Última tecnología 5G, color azul metálico con triple cámara profesional. Pantalla de 6.7 pulgadas y 256GB de almacenamiento. Prácticamente nuevo.",
            category="Tecnología",
            price=999000,
            type="producto",
            image_url="https://lh3.googleusercontent.com/aida-public/AB6AXuAz6B8Z3bUcz5XpDN3rafsfrY4LLTSnvZS5bdLPUiLKmU7lFjUUeHPgfOvzm8JkgE4RN2sR4FjVPuxQq8HY_O8f5SlvIjRziif7nSiFq-TJCP0SNlm-sDBllSsN5xFcMuyHz5kuQjAA4tY8e4rMTZfbkkZAn-gCh4vRhqx3cfZzkAQFiEvXVqCvhDsREcQwWz6HSy9f-jIJE_ALUZWDEe_AaMovdPAWxVRlI-MzDtg_a4mzAg5ge5h1kLaB_RMherfX8bQXAGBw-sE",
            seller_name="Tech Hub",
            seller_apartment="505",
            seller_contact="+56999887766"
        ),
        models.Listing(
            user_id=seed_user.id,
            title="Paseo de Perros y Cuidado de Mascotas",
            description="Paseo personalizado de perros en el parque del condominio y alrededores. Sesiones de 1 hora. Responsable y cariñosa con todas las razas. Cupos disponibles en tardes.",
            category="Servicios",
            price=5000,
            type="servicio",
            image_url="https://images.unsplash.com/photo-1543466835-00a7907e9de1?auto=format&fit=crop&w=600&q=80",
            seller_name="Sofía G.",
            seller_apartment="1203",
            seller_contact="+56977665544"
        ),
        models.Listing(
            user_id=seed_user.id,
            title="Torta de Chocolate Fudge Casera",
            description="Torta casera húmeda de tres capas de fudge de chocolate belga, rellena de manjar blanco. Elaborada a pedido con ingredientes orgánicos. Entrega a domicilio en el edificio.",
            category="Comida",
            price=18000,
            type="producto",
            image_url="https://images.unsplash.com/photo-1578985545062-69928b1d9587?auto=format&fit=crop&w=600&q=80",
            seller_name="María K.",
            seller_apartment="408",
            seller_contact="+56911223344"
        ),
        models.Listing(
            user_id=seed_user.id,
            title="Clases Particulares de Matemáticas",
            description="Apoyo en Álgebra, Cálculo y Física para estudiantes de enseñanza media y universitarios. Clases presenciales en tu departamento o el mío. 10 años de experiencia.",
            category="Servicios",
            price=15000,
            type="servicio",
            image_url="https://images.unsplash.com/photo-1434030216411-0b793f4b4173?auto=format&fit=crop&w=600&q=80",
            seller_name="Andrés P.",
            seller_apartment="902",
            seller_contact="+56933445566"
        )
    ]
    
    db.add_all(mock_listings)
    db.commit()

# Seed database on startup
@app.on_event("startup")
def startup_event():
    db = next(get_db())
    seed_database(db)

# Routes
@app.get("/", response_class=HTMLResponse)
def index(request: Request):
    return templates.TemplateResponse(request=request, name="index.html")

# API: GET listings with optional search & category
@app.get("/api/listings")
def get_listings(category: Optional[str] = None, search: Optional[str] = None, db: Session = Depends(get_db)):
    query = db.query(models.Listing)
    
    if category and category != "Todos":
        query = query.filter(models.Listing.category == category)
        
    if search:
        search_filter = f"%{search}%"
        query = query.filter(
            (models.Listing.title.like(search_filter)) | 
            (models.Listing.description.like(search_filter)) |
            (models.Listing.seller_name.like(search_filter))
        )
        
    listings = query.order_by(models.Listing.created_at.desc()).all()
    return listings

# API: POST publish listing (Requires Auth)
@app.post("/api/listings")
def create_listing(
    title: str = Form(...),
    description: Optional[str] = Form(None),
    category: str = Form(...),
    price: float = Form(0.0),
    type: str = Form(...),
    image_file: Optional[UploadFile] = File(None),
    current_user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    if not current_user:
        raise HTTPException(status_code=401, detail="Debes iniciar sesión para publicar un producto o servicio.")
        
    image_url = None
    
    if image_file and image_file.filename:
        # Generate unique filename to avoid conflict
        file_ext = os.path.splitext(image_file.filename)[1]
        unique_filename = f"{uuid.uuid4()}{file_ext}"
        filepath = os.path.join("static/uploads", unique_filename)
        
        with open(filepath, "wb") as buffer:
            shutil.copyfileobj(image_file.file, buffer)
            
        image_url = f"/static/uploads/{unique_filename}"
        
    new_listing = models.Listing(
        user_id=current_user.id,
        title=title,
        description=description,
        category=category,
        price=price if price > 0 else None,
        type=type,
        image_url=image_url,
        seller_name=current_user.name,
        seller_apartment=current_user.apartment,
        seller_contact=current_user.contact
    )
    
    db.add(new_listing)
    db.commit()
    db.refresh(new_listing)
    return new_listing

# API: DELETE a listing (Requires Auth, listing must belong to current user)
@app.delete("/api/listings/{listing_id}")
def delete_listing(listing_id: int, current_user: models.User = Depends(get_current_user), db: Session = Depends(get_db)):
    if not current_user:
        raise HTTPException(status_code=401, detail="Debes iniciar sesión para realizar esta acción.")
        
    listing = db.query(models.Listing).filter(models.Listing.id == listing_id).first()
    if not listing:
        raise HTTPException(status_code=404, detail="El producto o servicio seleccionado no existe.")
        
    if listing.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="No tienes permisos para dar de baja esta publicación.")
        
    db.delete(listing)
    db.commit()
    return {"status": "success", "message": "Publicación eliminada correctamente."}

# API: POST inquiry (interest)
@app.post("/api/inquiries")
def create_inquiry(inquiry: schemas.InquiryCreate, db: Session = Depends(get_db)):
    # Validate listing exists
    listing = db.query(models.Listing).filter(models.Listing.id == inquiry.listing_id).first()
    if not listing:
        raise HTTPException(status_code=404, detail="El producto o servicio seleccionado ya no existe.")
        
    new_inquiry = models.Inquiry(
        listing_id=inquiry.listing_id,
        buyer_name=inquiry.buyer_name,
        buyer_apartment=inquiry.buyer_apartment,
        buyer_message=inquiry.buyer_message,
        buyer_contact=inquiry.buyer_contact
    )
    
    db.add(new_inquiry)
    db.commit()
    db.refresh(new_inquiry)
    return {"status": "success", "inquiry_id": new_inquiry.id}

# API Auth: POST register
@app.post("/api/register")
def register_user(user: schemas.UserCreate, response: Response, db: Session = Depends(get_db)):
    # Check if email exists
    existing = db.query(models.User).filter(models.User.email == user.email).first()
    if existing:
        raise HTTPException(status_code=400, detail="El correo electrónico ingresado ya está registrado.")
        
    new_user = models.User(
        name=user.name,
        email=user.email,
        password_hash=hashlib.sha256(user.password.encode()).hexdigest(),
        apartment=user.apartment,
        contact=user.contact
    )
    
    db.add(new_user)
    db.commit()
    db.refresh(new_user)
    
    # Set session cookie
    response.set_cookie(key="session_user_id", value=str(new_user.id), httponly=True, max_age=86400 * 30, samesite="lax")
    return new_user

# API Auth: POST login
@app.post("/api/login")
def login_user(credentials: schemas.UserLogin, response: Response, db: Session = Depends(get_db)):
    # Find user
    user = db.query(models.User).filter(models.User.email == credentials.email).first()
    if not user:
        raise HTTPException(status_code=400, detail="El correo electrónico o la contraseña son incorrectos.")
        
    # Check password
    pw_hash = hashlib.sha256(credentials.password.encode()).hexdigest()
    if user.password_hash != pw_hash:
        raise HTTPException(status_code=400, detail="El correo electrónico o la contraseña son incorrectos.")
        
    # Set session cookie
    response.set_cookie(key="session_user_id", value=str(user.id), httponly=True, max_age=86400 * 30, samesite="lax")
    return user

# API Auth: POST logout
@app.post("/api/logout")
def logout_user(response: Response):
    response.delete_cookie(key="session_user_id")
    return {"status": "success", "message": "Sesión cerrada correctamente."}

# API Auth: GET current user
@app.get("/api/current_user")
def current_user_details(current_user: Optional[models.User] = Depends(get_current_user)):
    if not current_user:
        return None
    return {
        "id": current_user.id,
        "name": current_user.name,
        "email": current_user.email,
        "apartment": current_user.apartment,
        "contact": current_user.contact
    }
