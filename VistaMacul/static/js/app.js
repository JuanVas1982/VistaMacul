// Global auth state
let currentUser = null;
let currentCategory = "";
let searchQuery = "";
let currentStep = 1;

document.addEventListener("DOMContentLoaded", () => {
    // Initial Auth Check
    checkAuthSession().then(() => {
        // Fetch listings after checking auth so delete buttons render correctly
        fetchListings();
    });
    
    // Setup listeners
    setupFiltersAndSearch();
    setupModals();
    setupPublishWizard();
    setupAuthModal();
});

// Check current user session status
async function checkAuthSession() {
    try {
        const response = await fetch("/api/current_user");
        const user = await response.json();
        currentUser = user;
        updateUIForAuthState();
    } catch (e) {
        console.error("Error checking session:", e);
        currentUser = null;
        updateUIForAuthState();
    }
}

// Update UI based on authentication status
function updateUIForAuthState() {
    const userSection = document.getElementById("header-user-section");
    if (!userSection) return;
    
    if (currentUser) {
        // User logged in: Show welcome and logout
        userSection.innerHTML = `
            <div class="flex items-center gap-2 bg-slate-50 border border-outline-variant/30 px-3 py-1.5 rounded-xl">
                <div class="w-6 h-6 rounded-full bg-primary/10 text-primary flex items-center justify-center font-bold text-xs">
                    ${currentUser.name.charAt(0).toUpperCase()}
                </div>
                <div class="flex flex-col text-left">
                    <span class="text-xs font-bold text-primary max-w-[120px] truncate leading-none">${currentUser.name}</span>
                    <span class="text-[9px] text-slate-400 font-semibold mt-0.5 leading-none">Depto ${currentUser.apartment}</span>
                </div>
                <button onclick="logout()" class="text-slate-400 hover:text-error transition-colors p-1 rounded-lg hover:bg-slate-200/50 flex items-center ml-1" title="Cerrar Sesión">
                    <span class="material-symbols-outlined text-[16px]">logout</span>
                </button>
            </div>
        `;
    } else {
        // User NOT logged in: Show sign in button
        userSection.innerHTML = `
            <button class="bg-primary-container text-primary hover:bg-slate-200/60 px-4 py-2.5 rounded-xl text-xs font-bold transition-all active:scale-95 flex items-center gap-1 border border-primary/10" onclick="openModal('auth-modal')">
                <span class="material-symbols-outlined text-[16px]">login</span>
                Entrar
            </button>
        `;
    }
}

// Handle action to open publish page / check authentication
window.handlePublishClick = function() {
    if (!currentUser) {
        // Redirect to register/login
        openModal("auth-modal");
    } else {
        openModal("publish-modal");
        goToStep(1);
    }
};

// Fetch listings from FastAPI API
async function fetchListings() {
    const grid = document.getElementById("listings-grid");
    grid.innerHTML = getShimmerPlaceholder();
    
    try {
        let url = `/api/listings?`;
        if (currentCategory) url += `category=${encodeURIComponent(currentCategory)}&`;
        if (searchQuery) url += `search=${encodeURIComponent(searchQuery)}&`;
        
        const response = await fetch(url);
        const listings = await response.json();
        
        renderListings(listings);
    } catch (error) {
        console.error("Error fetching listings:", error);
        grid.innerHTML = `<div class="col-span-full py-12 text-center text-on-surface-variant font-body-lg">
            Hubo un error al cargar los productos. Por favor intenta de nuevo.
        </div>`;
    }
}

// Render listings into the grid
function renderListings(listings) {
    const grid = document.getElementById("listings-grid");
    if (listings.length === 0) {
        grid.innerHTML = `<div class="col-span-full py-16 text-center space-y-4">
            <span class="material-symbols-outlined text-outline text-5xl">search_off</span>
            <p class="text-on-surface-variant font-headline-sm">No encontramos productos o servicios</p>
            <p class="text-on-surface-variant text-body-md">Sé el primero en ofrecer algo en esta categoría.</p>
        </div>`;
        return;
    }
    
    grid.innerHTML = listings.map(listing => {
        const typeBadge = listing.type === "servicio" 
            ? `<span class="px-2 py-0.5 text-[10px] font-bold rounded bg-slate-700 text-white">Servicio</span>`
            : `<span class="px-2 py-0.5 text-[10px] font-bold rounded bg-primary-container text-on-primary-container">Producto</span>`;
            
        const priceDisplay = listing.price 
            ? `$${listing.price.toLocaleString("es-CL")}` 
            : "A convenir";
            
        const image = listing.image_url || "/static/img/default-product.svg";
        
        // Show delete button on the card if current user is owner
        let deleteBtnHtml = "";
        if (currentUser && listing.user_id === currentUser.id) {
            deleteBtnHtml = `
                <button class="absolute top-2 right-2 bg-red-600 text-white hover:bg-red-700 p-1.5 rounded-full shadow-md z-20 transition-all duration-150 active:scale-90" onclick="event.stopPropagation(); deleteListing(${listing.id})">
                    <span class="material-symbols-outlined text-[15px] font-bold">delete</span>
                </button>
            `;
        }
        
        return `
        <div class="bg-surface product-card-shadow rounded-2xl overflow-hidden group flex flex-col cursor-pointer relative" onclick="openDetailsModal(${JSON.stringify(listing).replace(/"/g, '&quot;')})">
            <div class="relative h-40 md:h-48 overflow-hidden bg-surface-container-low">
                <img class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" src="${image}" alt="${listing.title}">
                <div class="absolute top-2 left-2 flex gap-1 z-10">
                    ${typeBadge}
                </div>
                ${deleteBtnHtml}
            </div>
            <div class="p-md flex-1 flex flex-col justify-between space-y-sm">
                <div>
                    <div class="flex items-center gap-xs mb-1">
                        <span class="material-symbols-outlined text-primary text-[14px]">person</span>
                        <span class="font-label-md text-[11px] text-on-surface-variant line-clamp-1">${listing.seller_name} • Depto ${listing.seller_apartment}</span>
                    </div>
                    <h4 class="font-headline-sm text-body-lg text-primary font-semibold line-clamp-2 hover:text-secondary transition-colors">${listing.title}</h4>
                    <p class="text-xs text-on-surface-variant line-clamp-2 mt-1">${listing.description || ''}</p>
                </div>
                <div class="flex items-center justify-between pt-sm border-t border-outline-variant/20">
                    <span class="font-headline-sm text-headline-sm text-primary font-bold">${priceDisplay}</span>
                    <button class="w-8 h-8 flex items-center justify-center bg-secondary-container text-white rounded-lg active:scale-90 hover:brightness-110 transition-all" onclick="event.stopPropagation(); openInquiryModal(${JSON.stringify(listing).replace(/"/g, '&quot;')})">
                        <span class="material-symbols-outlined text-[18px]">chat</span>
                    </button>
                </div>
            </div>
        </div>
        `;
    }).join("");
}

// Shimmer loading placeholders
function getShimmerPlaceholder() {
    return Array(4).fill(0).map(() => `
        <div class="bg-surface rounded-2xl overflow-hidden border border-outline-variant/10 flex flex-col animate-pulse">
            <div class="h-40 md:h-48 shimmer"></div>
            <div class="p-md space-y-3 flex-1 flex flex-col justify-between">
                <div class="space-y-2">
                    <div class="h-3 w-1/2 shimmer rounded"></div>
                    <div class="h-4 w-5/6 shimmer rounded"></div>
                    <div class="h-3 w-full shimmer rounded"></div>
                </div>
                <div class="flex justify-between items-center pt-2">
                    <div class="h-6 w-1/3 shimmer rounded"></div>
                    <div class="h-8 w-8 shimmer rounded-lg"></div>
                </div>
            </div>
        </div>
    `).join("");
}

// Category filter & search handling
function setupFiltersAndSearch() {
    const categoryButtons = document.querySelectorAll(".category-pill");
    categoryButtons.forEach(btn => {
        btn.addEventListener("click", () => {
            categoryButtons.forEach(b => {
                b.classList.remove("bg-primary-container", "text-on-primary-container");
                b.classList.add("bg-surface-container-lowest", "text-on-surface");
            });
            
            btn.classList.remove("bg-surface-container-lowest", "text-on-surface");
            btn.classList.add("bg-primary-container", "text-on-primary-container");
            
            currentCategory = btn.dataset.category || "";
            fetchListings();
        });
    });
    
    // Search input handler with basic debounce
    let debounceTimer;
    const searchInputs = document.querySelectorAll(".search-input");
    searchInputs.forEach(input => {
        input.addEventListener("input", (e) => {
            clearTimeout(debounceTimer);
            searchQuery = e.target.value;
            
            searchInputs.forEach(si => {
                if (si !== input) si.value = searchQuery;
            });
            
            debounceTimer = setTimeout(() => {
                fetchListings();
            }, 300);
        });
    });
}

// Modal open/close actions
function setupModals() {
    const closeButtons = document.querySelectorAll("[data-close-modal]");
    closeButtons.forEach(btn => {
        btn.addEventListener("click", () => {
            const modal = btn.closest(".modal-overlay");
            if (modal) {
                closeModal(modal.id);
            }
        });
    });
    
    const modals = document.querySelectorAll(".modal-overlay");
    modals.forEach(modal => {
        modal.addEventListener("click", (e) => {
            if (e.target === modal) {
                closeModal(modal.id);
            }
        });
    });
}

function openModal(id) {
    removeInputErrors();
    const modal = document.getElementById(id);
    if (modal) {
        modal.classList.remove("hidden");
        modal.classList.add("flex");
        const panel = modal.querySelector(".modal-panel");
        if (panel) {
            panel.classList.add("animate-slide-up");
        }
    }
}

function closeModal(id) {
    const modal = document.getElementById(id);
    if (modal) {
        const panel = modal.querySelector(".modal-panel");
        if (panel) {
            panel.classList.remove("animate-slide-up");
        }
        modal.classList.add("hidden");
        modal.classList.remove("flex");
    }
}

// Publish Wizard (Step by step Form)
function setupPublishWizard() {
    const nextBtn = document.getElementById("wizard-next");
    const prevBtn = document.getElementById("wizard-prev");
    const submitBtn = document.getElementById("wizard-submit");

    if (nextBtn) {
        nextBtn.addEventListener("click", () => {
            if (validateStep1()) {
                goToStep(2);
            }
        });
    }
    
    if (prevBtn) {
        prevBtn.addEventListener("click", () => {
            goToStep(1);
        });
    }
    
    const form = document.getElementById("publish-form");
    if (form) {
        form.addEventListener("submit", async (e) => {
            e.preventDefault();
            
            // Set loading state
            submitBtn.disabled = true;
            submitBtn.innerHTML = `<span class="material-symbols-outlined animate-spin text-[16px]">sync</span> Publicando...`;
            
            const formData = new FormData();
            formData.append("title", document.getElementById("product-name").value);
            formData.append("description", document.getElementById("description").value);
            formData.append("category", document.getElementById("category").value);
            formData.append("price", document.getElementById("price").value || 0);
            formData.append("type", document.querySelector('input[name="listing-type"]:checked').value);
            
            const fileInput = document.getElementById("photo-upload");
            if (fileInput && fileInput.files[0]) {
                formData.append("image_file", fileInput.files[0]);
            }
            
            try {
                const response = await fetch("/api/listings", {
                    method: "POST",
                    body: formData
                });
                
                if (response.ok) {
                    showSuccessOverlay("publish-success-overlay", "publish-modal");
                    form.reset();
                    removeUploadedPhoto();
                    goToStep(1);
                    fetchListings();
                } else {
                    const err = await response.json();
                    alert("Error: " + (err.detail || "No se pudo publicar la oferta."));
                }
            } catch (error) {
                console.error("Error creating listing:", error);
                alert("Error al conectar con el servidor.");
            } finally {
                submitBtn.disabled = false;
                submitBtn.innerHTML = `Confirmar y Publicar <span class="material-symbols-outlined text-[16px]">rocket_launch</span>`;
            }
        });
    }
}

function goToStep(step) {
    currentStep = step;
    const step1El = document.getElementById("step-1-content");
    const step2El = document.getElementById("step-2-content");
    const step1Indicator = document.getElementById("step-1-indicator");
    const step2Indicator = document.getElementById("step-2-indicator");
    const prevBtn = document.getElementById("wizard-prev");
    const nextBtn = document.getElementById("wizard-next");
    const submitBtn = document.getElementById("wizard-submit");
    
    if (step === 1) {
        step1El.classList.remove("hidden");
        step2El.classList.add("hidden");
        prevBtn.classList.add("hidden");
        nextBtn.classList.remove("hidden");
        submitBtn.classList.add("hidden");
        
        step1Indicator.className = "w-7 h-7 rounded-full bg-primary text-white flex items-center justify-center text-xs font-bold";
        step2Indicator.className = "w-7 h-7 rounded-full bg-surface-container text-on-surface-variant flex items-center justify-center text-xs font-bold";
    } else {
        step1El.classList.add("hidden");
        step2El.classList.remove("hidden");
        prevBtn.classList.remove("hidden");
        nextBtn.classList.add("hidden");
        submitBtn.classList.remove("hidden");
        
        step2Indicator.className = "w-7 h-7 rounded-full bg-primary text-white flex items-center justify-center text-xs font-bold";
        step1Indicator.className = "w-7 h-7 rounded-full bg-surface-container text-on-surface-variant flex items-center justify-center text-xs font-bold";
        
        // Populate profile confirm info
        if (currentUser) {
            document.getElementById("confirm-seller-name").textContent = currentUser.name;
            document.getElementById("confirm-seller-apt").textContent = `Depto ${currentUser.apartment}`;
            document.getElementById("confirm-seller-contact").textContent = currentUser.contact;
        }
    }
}

function validateStep1() {
    const title = document.getElementById("product-name").value;
    const category = document.getElementById("category").value;
    
    let isValid = true;
    
    if (!title || title.trim().length < 3) {
        showInputError("product-name", "El título debe tener al menos 3 caracteres.");
        isValid = false;
    } else {
        hideInputError("product-name");
    }
    
    if (!category) {
        showInputError("category", "Debes seleccionar una categoría.");
        isValid = false;
    } else {
        hideInputError("category");
    }
    
    return isValid;
}

function showInputError(id, msg) {
    const input = document.getElementById(id);
    let errDiv = input.parentElement.querySelector(".input-error-msg");
    if (!errDiv) {
        errDiv = document.createElement("p");
        errDiv.className = "input-error-msg text-error text-xs mt-1 font-semibold";
        input.parentElement.appendChild(errDiv);
    }
    errDiv.textContent = msg;
    input.classList.add("ring-2", "ring-error");
}

function removeInputErrors() {
    document.querySelectorAll(".input-error-msg").forEach(e => e.remove());
    document.querySelectorAll(".ring-error").forEach(el => el.classList.remove("ring-2", "ring-error"));
}

function hideInputError(id) {
    const input = document.getElementById(id);
    const errDiv = input.parentElement.querySelector(".input-error-msg");
    if (errDiv) errDiv.remove();
    input.classList.remove("ring-2", "ring-error");
}

function showSuccessOverlay(overlayId, modalId) {
    const overlay = document.getElementById(overlayId);
    if (overlay) {
        overlay.classList.remove("hidden");
        overlay.classList.add("flex", "animate-fade-in");
        
        setTimeout(() => {
            overlay.classList.add("hidden");
            overlay.classList.remove("flex", "animate-fade-in");
            closeModal(modalId);
        }, 2000);
    }
}

// Product Details Drawer
let activeListing = null;
window.openDetailsModal = function(listing) {
    activeListing = listing;
    const priceDisplay = listing.price 
        ? `$${listing.price.toLocaleString("es-CL")}` 
        : "A convenir";
    
    document.getElementById("detail-image").src = listing.image_url || "/static/img/default-product.svg";
    document.getElementById("detail-title").textContent = listing.title;
    document.getElementById("detail-price").textContent = priceDisplay;
    document.getElementById("detail-desc").textContent = listing.description || "Sin descripción disponible.";
    document.getElementById("detail-seller-name").textContent = listing.seller_name;
    document.getElementById("detail-seller-apt").textContent = `Depto ${listing.seller_apartment}`;
    
    const typeText = listing.type === "servicio" ? "Servicio de Vecino" : "Producto de Vecino";
    const typeBadgeClass = listing.type === "servicio" ? "bg-slate-700 text-white" : "bg-primary-container text-on-primary-container";
    
    const typeBadge = document.getElementById("detail-type-badge");
    typeBadge.textContent = typeText;
    typeBadge.className = `px-3 py-1 text-xs font-semibold rounded-full ${typeBadgeClass}`;
    
    // Check if current user is owner to show Delete button
    const deleteBtn = document.getElementById("detail-delete-btn");
    if (currentUser && listing.user_id === currentUser.id) {
        deleteBtn.classList.remove("hidden");
        deleteBtn.classList.add("flex");
        deleteBtn.onclick = () => deleteListing(listing.id);
    } else {
        deleteBtn.classList.add("hidden");
        deleteBtn.classList.remove("flex");
    }
    
    openModal("details-modal");
};

// Inquiry Modal Setup
window.openInquiryModal = function(listing) {
    closeModal("details-modal");
    
    const targetListing = listing || activeListing;
    if (!targetListing) return;
    
    document.getElementById("inquiry-listing-id").value = targetListing.id;
    document.getElementById("inquiry-product-title").textContent = targetListing.title;
    document.getElementById("inquiry-seller-name").textContent = `${targetListing.seller_name} (${targetListing.seller_apartment})`;
    
    document.getElementById("buyer-msg").value = `¡Hola, ${targetListing.seller_name}! Me interesa tu ${targetListing.type === 'servicio' ? 'servicio' : 'producto'} "${targetListing.title}" publicado en VistaMacul. ¿Está disponible?`;
    
    // Auto-fill buyer details if logged in
    if (currentUser) {
        document.getElementById("buyer-name").value = currentUser.name;
        document.getElementById("buyer-apt").value = currentUser.apartment;
        document.getElementById("buyer-contact").value = currentUser.contact;
    }
    
    openModal("inquiry-modal");
};

window.contactSellerFromDetails = function() {
    if (activeListing) {
        openInquiryModal(activeListing);
    }
};

// Delete a listing (Dar de baja)
window.deleteListing = async function(id) {
    if (!confirm("¿Estás seguro de que quieres dar de baja esta publicación de la vitrina?")) return;
    
    try {
        const response = await fetch(`/api/listings/${id}`, {
            method: "DELETE"
        });
        
        if (response.ok) {
            closeModal("details-modal");
            fetchListings();
        } else {
            const err = await response.json();
            alert("Error: " + (err.detail || "No se pudo eliminar la publicación."));
        }
    } catch (error) {
        console.error("Error deleting listing:", error);
        alert("Error de red al conectar con el servidor.");
    }
};

// Inquiry form submit
const inquiryForm = document.getElementById("inquiry-form");
if (inquiryForm) {
    inquiryForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        
        const listingId = document.getElementById("inquiry-listing-id").value;
        const buyerName = document.getElementById("buyer-name").value;
        const buyerApt = document.getElementById("buyer-apt").value;
        const buyerMsg = document.getElementById("buyer-msg").value;
        const buyerContact = document.getElementById("buyer-contact").value;
        
        const submitBtn = inquiryForm.querySelector("button[type='submit']");
        submitBtn.disabled = true;
        submitBtn.innerHTML = `<span class="material-symbols-outlined animate-spin text-[16px]">sync</span> Enviando...`;
        
        try {
            const response = await fetch("/api/inquiries", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    listing_id: parseInt(listingId),
                    buyer_name: buyerName,
                    buyer_apartment: buyerApt,
                    buyer_message: buyerMsg,
                    buyer_contact: buyerContact
                })
            });
            
            if (response.ok) {
                showSuccessOverlay("inquiry-success-overlay", "inquiry-modal");
                inquiryForm.reset();
            } else {
                alert("Error al enviar la consulta. Por favor reintenta.");
            }
        } catch (error) {
            console.error("Error creating inquiry:", error);
            alert("Error de red al conectar con el servidor.");
        } finally {
            submitBtn.disabled = false;
            submitBtn.innerHTML = `Enviar Mensaje <span class="material-symbols-outlined text-[16px]">send</span>`;
        }
    });
}

// Auth modal setup (Tab switching and forms)
function setupAuthModal() {
    const tabLogin = document.getElementById("tab-login");
    const tabRegister = document.getElementById("tab-register");
    const loginForm = document.getElementById("login-form");
    const registerForm = document.getElementById("register-form");
    
    if (tabLogin && tabRegister) {
        tabLogin.addEventListener("click", () => {
            tabLogin.className = "py-4 border-b-2 border-primary text-primary transition-all cursor-pointer";
            tabRegister.className = "py-4 border-b-2 border-transparent text-slate-400 transition-all cursor-pointer";
            loginForm.classList.remove("hidden");
            registerForm.classList.add("hidden");
        });
        
        tabRegister.addEventListener("click", () => {
            tabRegister.className = "py-4 border-b-2 border-primary text-primary transition-all cursor-pointer";
            tabLogin.className = "py-4 border-b-2 border-transparent text-slate-400 transition-all cursor-pointer";
            registerForm.classList.remove("hidden");
            loginForm.classList.add("hidden");
        });
    }
    
    // Login form submit
    if (loginForm) {
        loginForm.addEventListener("submit", async (e) => {
            e.preventDefault();
            const email = document.getElementById("login-email").value;
            const password = document.getElementById("login-password").value;
            
            const submitBtn = loginForm.querySelector("button[type='submit']");
            submitBtn.disabled = true;
            submitBtn.innerHTML = `<span class="material-symbols-outlined animate-spin text-[16px]">sync</span> Ingresando...`;
            
            try {
                const response = await fetch("/api/login", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ email, password })
                });
                
                if (response.ok) {
                    const user = await response.json();
                    currentUser = user;
                    updateUIForAuthState();
                    
                    document.getElementById("auth-success-title").textContent = "¡Sesión Iniciada!";
                    document.getElementById("auth-success-desc").textContent = `Bienvenido(a) vecino(a) ${user.name}. Ya puedes publicar y gestionar ofertas.`;
                    showSuccessOverlay("auth-success-overlay", "auth-modal");
                    loginForm.reset();
                    fetchListings(); // Refresh listings to render delete buttons
                } else {
                    const err = await response.json();
                    alert("Error: " + (err.detail || "Correo o contraseña inválidos."));
                }
            } catch (error) {
                console.error("Login error:", error);
                alert("Error de red.");
            } finally {
                submitBtn.disabled = false;
                submitBtn.innerHTML = `Iniciar Sesión <span class="material-symbols-outlined text-[18px]">login</span>`;
            }
        });
    }
    
    // Register form submit
    if (registerForm) {
        registerForm.addEventListener("submit", async (e) => {
            e.preventDefault();
            const name = document.getElementById("reg-name").value;
            const email = document.getElementById("reg-email").value;
            const password = document.getElementById("reg-password").value;
            const apartment = document.getElementById("reg-apt").value;
            const contact = document.getElementById("reg-contact").value;
            
            const submitBtn = registerForm.querySelector("button[type='submit']");
            submitBtn.disabled = true;
            submitBtn.innerHTML = `<span class="material-symbols-outlined animate-spin text-[16px]">sync</span> Registrando...`;
            
            try {
                const response = await fetch("/api/register", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ name, email, password, apartment, contact })
                });
                
                if (response.ok) {
                    const user = await response.json();
                    currentUser = user;
                    updateUIForAuthState();
                    
                    document.getElementById("auth-success-title").textContent = "¡Registro Exitoso!";
                    document.getElementById("auth-success-desc").textContent = `Cuenta creada. Bienvenido(a) vecino(a) ${user.name}.`;
                    showSuccessOverlay("auth-success-overlay", "auth-modal");
                    registerForm.reset();
                    fetchListings();
                } else {
                    const err = await response.json();
                    alert("Error: " + (err.detail || "No se pudo realizar el registro."));
                }
            } catch (error) {
                console.error("Registration error:", error);
                alert("Error de red.");
            } finally {
                submitBtn.disabled = false;
                submitBtn.innerHTML = `Registrarme <span class="material-symbols-outlined text-[18px]">person_add</span>`;
            }
        });
    }
}

// Logout action
window.logout = async function() {
    if (!confirm("¿Seguro que quieres cerrar sesión?")) return;
    
    try {
        const response = await fetch("/api/logout", { method: "POST" });
        if (response.ok) {
            currentUser = null;
            updateUIForAuthState();
            fetchListings(); // Refresh to hide delete buttons
        }
    } catch (e) {
        console.error("Error logging out:", e);
    }
};

// Photo upload preview handler
const fileUpload = document.getElementById("photo-upload");
if (fileUpload) {
    fileUpload.addEventListener("change", function() {
        const file = this.files[0];
        const previewContainer = document.getElementById("photo-preview-container");
        const uploadSlot = document.getElementById("photo-upload-slot");
        
        if (file) {
            const reader = new FileReader();
            reader.onload = function(e) {
                previewContainer.innerHTML = `
                    <div class="relative aspect-[4/2] w-full rounded-2xl overflow-hidden shadow-md group">
                        <img class="w-full h-full object-cover" src="${e.target.result}">
                        <button class="absolute top-2 right-2 bg-black/60 hover:bg-black text-white p-1.5 rounded-full active:scale-90 transition-transform" type="button" onclick="removeUploadedPhoto()">
                            <span class="material-symbols-outlined text-[16px]">close</span>
                        </button>
                    </div>
                `;
                previewContainer.classList.remove("hidden");
                uploadSlot.classList.add("hidden");
            }
            reader.readAsDataURL(file);
        }
    });
}

window.removeUploadedPhoto = function() {
    const fileUpload = document.getElementById("photo-upload");
    if (fileUpload) fileUpload.value = "";
    
    document.getElementById("photo-preview-container").innerHTML = "";
    document.getElementById("photo-preview-container").classList.add("hidden");
    document.getElementById("photo-upload-slot").classList.remove("hidden");
};
