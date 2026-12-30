
// =====================================
// PIGMENTAL POLISH - COMPLETE E-COMMERCE
// Connected with Node.js + SQLite Backend
// =====================================

const API_BASE_URL = "http://localhost:5000/api";

// ---------- HELPERS ----------

function getStoredData(key) {
    try {
        const data = JSON.parse(localStorage.getItem(key) || "[]");
        return Array.isArray(data) ? data : [];
    } catch {
        return [];
    }
}

function saveData(key, data) {
    try {
        localStorage.setItem(key, JSON.stringify(data));
        return true;
    } catch (error) {
        console.error(error);
        return false;
    }
}

function formatPrice(amount) {
    return "Rs. " + Number(amount || 0).toLocaleString("en-PK");
}

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[char]);
}

async function apiRequest(endpoint, options = {}) {
    const response = await fetch(API_BASE_URL + endpoint, options);

    let data = {};
    try {
        data = await response.json();
    } catch {
        data = {};
    }

    if (!response.ok) {
        throw new Error(data.message || data.error || "Server request failed.");
    }

    return data;
}

// ---------- MOBILE MENU ----------

const menuToggle = document.getElementById("menuToggle");
const navLinks = document.getElementById("navLinks");

if (menuToggle && navLinks) {
    menuToggle.addEventListener("click", () => {
        const active = navLinks.classList.toggle("active");
        menuToggle.textContent = active ? "✕" : "☰";
        menuToggle.setAttribute("aria-expanded", String(active));
    });

    document.querySelectorAll("#navLinks a").forEach(link => {
        link.addEventListener("click", () => {
            navLinks.classList.remove("active");
            menuToggle.textContent = "☰";
            menuToggle.setAttribute("aria-expanded", "false");
        });
    });
}

// ---------- PRODUCT DATA ----------

const productDetails = {
    "Background Removal": {
        icon: "✂️",
        description: "Professional background removal for clean product images."
    },
    "Photo Enhancement": {
        icon: "✨",
        description: "Improve image brightness, colors and quality."
    },
    "Product Retouching": {
        icon: "🖼️",
        description: "Make product photos look polished and professional."
    },
    "Social Media Graphics": {
        icon: "🎨",
        description: "Creative graphics for social media and online stores."
    },
    "Product Photography Kit": {
        icon: "📸",
        description: "Photography kit for small online businesses."
    },
    "Mini LED Photo Light": {
        icon: "💡",
        description: "Portable lighting accessory for product photography."
    }
};

let products = [
    { id: 1, name: "Background Removal", category: "Service", price: 500 },
    { id: 2, name: "Photo Enhancement", category: "Service", price: 800 },
    { id: 3, name: "Product Photography Kit", category: "Product", price: 2500 }
];

products = products.map(product => ({
    ...product,
    icon: productDetails[product.name]?.icon || "✦",
    description: productDetails[product.name]?.description || "Quality product from Pigmental Polish."
}));

// ---------- CART AND ORDERS ----------

let cart = getStoredData("pp_cart");
let orders = getStoredData("pp_orders");

function saveCart() {
    saveData("pp_cart", cart);
}

function getCartTotal() {
    return cart.reduce(
        (sum, item) => sum + Number(item.price) * Number(item.quantity),
        0
    );
}

// ---------- SHOP ----------

const productGrid = document.getElementById("productGrid");
const shopSearch = document.getElementById("shopSearch");
const categoryFilter = document.getElementById("categoryFilter");

function renderProducts() {
    if (!productGrid) return;

    const search = shopSearch?.value.toLowerCase().trim() || "";
    const category = categoryFilter?.value || "All";

    const filtered = products.filter(product => {
        const matchesSearch =
            product.name.toLowerCase().includes(search) ||
            product.description.toLowerCase().includes(search);

        return matchesSearch &&
            (category === "All" || product.category === category);
    });

    if (!filtered.length) {
        productGrid.innerHTML = '<p class="empty-message">No matching items found.</p>';
        return;
    }

    productGrid.innerHTML = filtered.map(product => `
        <article class="product-card">
            <div class="product-art">${product.icon}</div>
            <span class="product-tag">${escapeHTML(product.category)}</span>
            <h3>${escapeHTML(product.name)}</h3>
            <p>${escapeHTML(product.description)}</p>
            <div class="product-meta">
                <span class="product-price">${formatPrice(product.price)}</span>
                <button type="button" data-add="${product.id}">Add to Cart</button>
            </div>
        </article>
    `).join("");
}

async function loadProducts() {
    try {
        const data = await apiRequest("/products");

        const serverProducts = Array.isArray(data)
            ? data
            : data.products || [];

        if (serverProducts.length) {
            products = serverProducts.map(product => ({
                ...product,
                id: Number(product.id),
                price: Number(product.price),
                icon: productDetails[product.name]?.icon || "✦",
                description: productDetails[product.name]?.description || "Quality product from Pigmental Polish."
            }));

            // Update saved cart prices using current database prices.
            cart = cart.map(item => {
                const current = products.find(p => p.id === Number(item.id));
                return current
                    ? { ...current, quantity: Number(item.quantity) || 1 }
                    : item;
            }).filter(item => products.some(p => p.id === Number(item.id)));

            saveCart();
        }

        renderProducts();
        renderCart();

    } catch (error) {
        console.error("Product loading error:", error);
        renderProducts();

        const message = document.getElementById("cartMessage");
        if (message) {
            message.textContent = "Could not connect to the server. Please check that the backend is running.";
        }
    }
}

shopSearch?.addEventListener("input", renderProducts);
categoryFilter?.addEventListener("change", renderProducts);

// ---------- ADD TO CART ----------

productGrid?.addEventListener("click", event => {
    const button = event.target.closest("[data-add]");
    if (!button) return;

    const product = products.find(p => p.id === Number(button.dataset.add));
    if (!product) return;

    const existing = cart.find(item => Number(item.id) === product.id);

    if (existing) {
        existing.quantity++;
    } else {
        cart.push({ ...product, quantity: 1 });
    }

    saveCart();
    renderCart();

    const message = document.getElementById("cartMessage");
    if (message) message.textContent = product.name + " added to your cart!";
});

// ---------- CART DISPLAY ----------

const cartItems = document.getElementById("cartItems");
const cartCount = document.getElementById("cartCount");
const cartTotal = document.getElementById("cartTotal");

function renderCart() {
    if (cartCount) {
        cartCount.textContent = cart.reduce(
            (sum, item) => sum + Number(item.quantity || 0), 0
        );
    }

    if (cartTotal) {
        cartTotal.textContent = formatPrice(getCartTotal());
    }

    if (cartItems) {
        if (!cart.length) {
            cartItems.innerHTML = '<p class="empty-message">Your cart is empty. Add something from our shop!</p>';
        } else {
            cartItems.innerHTML = cart.map(item => `
                <div class="cart-line">
                    <div>
                        <h4>${escapeHTML(item.name)}</h4>
                        <p>${formatPrice(item.price)} each</p>
                        <p>Subtotal: ${formatPrice(item.price * item.quantity)}</p>
                    </div>
                    <div class="quantity-controls">
                        <button type="button" data-minus="${item.id}">−</button>
                        <strong>${item.quantity}</strong>
                        <button type="button" data-plus="${item.id}">+</button>
                    </div>
                    <button type="button" class="remove-item" data-remove="${item.id}">Remove</button>
                </div>
            `).join("");
        }
    }

    renderCheckoutSummary();
}

// ---------- CART QUANTITY CONTROLS ----------

cartItems?.addEventListener("click", event => {
    const plus = event.target.closest("[data-plus]");
    const minus = event.target.closest("[data-minus]");
    const remove = event.target.closest("[data-remove]");

    if (plus) {
        const item = cart.find(p => p.id === Number(plus.dataset.plus));
        if (item) item.quantity++;
    }

    if (minus) {
        const item = cart.find(p => p.id === Number(minus.dataset.minus));

        if (item) {
            item.quantity--;
            if (item.quantity <= 0) {
                cart = cart.filter(p => p.id !== item.id);
            }
        }
    }

    if (remove) {
        cart = cart.filter(p => p.id !== Number(remove.dataset.remove));
    }

    saveCart();
    renderCart();
});

// ---------- CHECKOUT SUMMARY ----------

function renderCheckoutSummary() {
    const summary = document.getElementById("checkoutSummary");
    const total = document.getElementById("checkoutTotal");

    if (summary) {
        summary.innerHTML = cart.length
            ? cart.map(item => `
                <p>${escapeHTML(item.name)} × ${item.quantity} — ${formatPrice(item.price * item.quantity)}</p>
            `).join("")
            : "<p>No items selected yet.</p>";
    }

    if (total) {
        total.textContent = "Total: " + formatPrice(getCartTotal());
    }
}

// ---------- CHECKOUT BUTTON ----------

document.getElementById("checkoutButton")?.addEventListener("click", () => {
    const message = document.getElementById("cartMessage");

    if (!cart.length) {
        if (message) message.textContent = "Your cart is empty. Please add an item first.";
        return;
    }

    document.getElementById("contact")?.scrollIntoView({ behavior: "smooth" });

    if (message) message.textContent = "Please complete the checkout form below.";
});

// ---------- IMAGE PREVIEW ----------

const productImages = document.getElementById("productImages");
const imagePreview = document.getElementById("imagePreview");

if (productImages && imagePreview) {
    productImages.addEventListener("change", () => {
        imagePreview.innerHTML = "";

        Array.from(productImages.files || []).forEach(file => {
            if (!file.type.startsWith("image/")) return;

            const url = URL.createObjectURL(file);
            const image = document.createElement("img");

            image.src = url;
            image.alt = "Selected product image";

            imagePreview.appendChild(image);

            image.onload = () => URL.revokeObjectURL(url);
            image.onerror = () => URL.revokeObjectURL(url);
        });
    });
}

// ---------- PRICING PACKAGES ----------

document.querySelectorAll("[data-package]").forEach(button => {
    button.addEventListener("click", () => {
        const requirements = document.getElementById("requirements");

        if (requirements) {
            requirements.value = "Selected package: " + button.dataset.package;
        }

        document.getElementById("contact")?.scrollIntoView({ behavior: "smooth" });
    });
});

// ---------- ORDER HISTORY ----------

const orderHistoryList = document.getElementById("orderHistoryList");

function renderOrderHistory() {
    if (!orderHistoryList) return;

    if (!orders.length) {
        orderHistoryList.innerHTML = '<p class="empty-message">No orders have been placed yet.</p>';
        return;
    }

    orderHistoryList.innerHTML = orders.map(order => `
        <div class="history-card">
            <h3>Order #${escapeHTML(order.id)}</h3>
            <p><strong>Customer:</strong> ${escapeHTML(order.customerName)}</p>
            <p><strong>Items:</strong> ${(order.items || []).map(item =>
                escapeHTML(item.name || "Product") + " × " + Number(item.quantity || 1)
            ).join(", ")}</p>
            <p><strong>Total:</strong> ${formatPrice(order.total)}</p>
            <p><strong>Payment:</strong> ${escapeHTML(order.paymentMethod || "")}</p>
            <p><strong>Status:</strong> ${escapeHTML(order.status || "Pending")}</p>
            <p><strong>Date:</strong> ${escapeHTML(order.date || order.createdAt || "")}</p>
        </div>
    `).join("");
}

// ---------- PLACE ORDER: BACKEND DATABASE ----------

const orderForm = document.getElementById("orderForm");
const formMessage = document.getElementById("formMessage");

orderForm?.addEventListener("submit", async event => {
    event.preventDefault();

    const customerName = document.getElementById("customerName")?.value.trim() || "";
    const email = document.getElementById("customerEmail")?.value.trim() || "";
    const phone = document.getElementById("customerPhone")?.value.trim() || "";
    const paymentMethod = document.getElementById("paymentMethod")?.value || "";
    const address = document.getElementById("customerAddress")?.value.trim() || "";
    const requirements = document.getElementById("requirements")?.value.trim() || "";

    if (!cart.length) {
        if (formMessage) formMessage.textContent = "Your cart is empty. Please add an item first.";
        return;
    }

    if (!customerName || !email || !phone || !paymentMethod || !address) {
        if (formMessage) formMessage.textContent = "Please complete all required checkout fields.";
        return;
    }

    const submitButton = orderForm.querySelector('[type="submit"]');

    if (submitButton) {
        submitButton.disabled = true;
        submitButton.textContent = "Submitting Order...";
    }

    if (formMessage) formMessage.textContent = "Please wait. Saving your order...";

    try {
        const orderData = {
            customerName,
            email,
            phone,
            address,
            paymentMethod,
            requirements,
            items: cart.map(item => ({
                id: Number(item.id),
                quantity: Number(item.quantity)
            }))
        };

        const result = await apiRequest("/orders", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(orderData)
        });

        const savedOrder = result.order || result;

        const newOrder = {
            id: savedOrder.id || savedOrder.orderId || "PP-" + Date.now(),
            customerName,
            customerEmail: email,
            customerPhone: phone,
            customerAddress: address,
            paymentMethod,
            requirements,
            items: cart.map(item => ({ ...item })),
            total: Number(savedOrder.total ?? getCartTotal()),
            status: savedOrder.status || "Pending",
            date: savedOrder.createdAt || new Date().toLocaleString()
        };

        orders.unshift(newOrder);
        saveData("pp_orders", orders);

        cart = [];
        saveCart();
        orderForm.reset();

        if (imagePreview) imagePreview.innerHTML = "";

        renderCart();
        renderOrderHistory();

        if (formMessage) {
            formMessage.textContent =
                "Thank you, " + customerName +
                "! Your order #" + newOrder.id +
                " has been saved successfully in the database. Payment has not been processed online.";
        }

    } catch (error) {
        console.error("Order submission error:", error);

        if (formMessage) {
            formMessage.textContent = "Order could not be submitted: " + error.message +
                " Please check that the backend is running and try again.";
        }
    } finally {
        if (submitButton) {
            submitButton.disabled = false;
            submitButton.textContent = "Place Order →";
        }
    }
});

// =====================================
// CUSTOMER REVIEWS - BACKEND DATABASE
// =====================================

const reviewForm = document.getElementById("reviewForm");
const reviewsList = document.getElementById("reviewsList");
const reviewMessage = document.getElementById("reviewMessage");
const reviewRatingInput = document.getElementById("reviewRating");
const starRating = document.getElementById("starRating");

let reviews = getStoredData("pp_reviews");
let selectedRating = 0;

// ---------- STAR SELECTION ----------

function updateStars(rating) {
    if (!starRating) return;

    starRating.querySelectorAll("button").forEach(button => {
        const value = Number(button.dataset.rating);
        const active = value <= rating;

        button.classList.toggle("active", active);
        button.setAttribute("aria-pressed", String(active));
    });
}

if (starRating) {
    starRating.querySelectorAll("button").forEach(button => {
        const value = Number(button.dataset.rating);

        button.addEventListener("click", () => {
            selectedRating = value;
            if (reviewRatingInput) reviewRatingInput.value = String(value);
            updateStars(value);
        });

        button.addEventListener("mouseenter", () => updateStars(value));
        button.addEventListener("focus", () => updateStars(value));
    });

    starRating.addEventListener("mouseleave", () => updateStars(selectedRating));
}

// ---------- RATING SUMMARY ----------

function renderRatingSummary(list) {
    const total = list.length;

    const average = total
        ? list.reduce((sum, review) => sum + Number(review.rating), 0) / total
        : 0;

    const averageElement = document.getElementById("averageRating");
    const totalElement = document.getElementById("totalReviews");
    const averageStars = document.getElementById("averageStars");

    if (averageElement) averageElement.textContent = average.toFixed(1);

    if (totalElement) {
        totalElement.textContent = "Based on " + total +
            (total === 1 ? " customer review" : " customer reviews");
    }

    if (averageStars) {
        const rounded = Math.round(average);
        averageStars.textContent = "★".repeat(rounded) + "☆".repeat(5 - rounded);
    }

    for (let rating = 5; rating >= 1; rating--) {
        const count = list.filter(r => Number(r.rating) === rating).length;
        const percentage = total ? (count / total) * 100 : 0;

        const bar = document.getElementById("bar" + rating);
        const countElement = document.getElementById("count" + rating);

        if (bar) bar.style.width = percentage + "%";
        if (countElement) countElement.textContent = count;
    }
}

// ---------- DISPLAY REVIEWS ----------

function displayReviews() {
    if (!reviewsList) return;

    renderRatingSummary(reviews);

    if (!reviews.length) {
        reviewsList.innerHTML = `
            <div class="review-empty">
                <div style="font-size:35px;color:#F27C78;margin-bottom:10px;">♡</div>
                <strong>Be the first to share your experience!</strong>
                <p>We would love to hear your feedback.</p>
            </div>
        `;
        return;
    }

    reviewsList.innerHTML = reviews.map(review => {
        const rating = Math.min(5, Math.max(1, Number(review.rating)));
        const initial = escapeHTML((review.name.trim()[0] || "C").toUpperCase());
        const stars = "★".repeat(rating) + "☆".repeat(5 - rating);

        return `
            <article class="review-card">
                <div class="review-card-top">
                    <div class="review-avatar">${initial}</div>
                    <div class="review-customer-info">
                        <h4>${escapeHTML(review.name)}</h4>
                        <small>Customer feedback</small>
                    </div>
                    <span class="review-verified">✓ Review</span>
                </div>

                <div class="review-stars" aria-label="${rating} out of 5 stars">${stars}</div>
                <p>${escapeHTML(review.message)}</p>
                <small class="review-card-date">${escapeHTML(review.date || "")}</small>
            </article>
        `;
    }).join("");
}

// ---------- LOAD REVIEWS FROM DATABASE ----------

async function loadReviews() {
    try {
        const data = await apiRequest("/reviews");

        const serverReviews = Array.isArray(data)
            ? data
            : data.reviews || [];

        reviews = serverReviews.map(review => ({
            id: review.id,
            name: review.name || "",
            rating: Number(review.rating),
            message: review.message || "",
            date: review.date || review.createdAt || ""
        }));

        saveData("pp_reviews", reviews);

    } catch (error) {
        console.error("Review loading error:", error);
        // Keep previously saved browser reviews if server is unavailable.
    }

    displayReviews();
}

// ---------- SUBMIT REVIEW TO DATABASE ----------

reviewForm?.addEventListener("submit", async event => {
    event.preventDefault();

    const name = document.getElementById("reviewName")?.value.trim() || "";
    const message = document.getElementById("reviewText")?.value.trim() || "";
    const rating = Number(reviewRatingInput?.value || 0);

    if (!name || !message) {
        if (reviewMessage) reviewMessage.textContent = "Please enter your name and review.";
        return;
    }

    if (rating < 1 || rating > 5) {
        if (reviewMessage) reviewMessage.textContent = "Please select a star rating first.";
        return;
    }

    const submitButton = reviewForm.querySelector('[type="submit"]');

    if (submitButton) {
        submitButton.disabled = true;
        submitButton.textContent = "Submitting...";
    }

    try {
        const result = await apiRequest("/reviews", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ name, rating, message })
        });

        const savedReview = result.review || result;

        reviews.unshift({
            id: savedReview.id || Date.now(),
            name,
            rating,
            message,
            date: savedReview.createdAt || new Date().toLocaleDateString()
        });

        saveData("pp_reviews", reviews);

        reviewForm.reset();
        selectedRating = 0;

        if (reviewRatingInput) reviewRatingInput.value = "0";
        updateStars(0);

        displayReviews();

        if (reviewMessage) {
            reviewMessage.textContent = "Thank you! Your review has been saved successfully.";
        }

    } catch (error) {
        console.error("Review submission error:", error);

        if (reviewMessage) {
            reviewMessage.textContent = "Review could not be submitted: " + error.message;
        }
    } finally {
        if (submitButton) {
            submitButton.disabled = false;
            submitButton.innerHTML = 'Submit Your Review <span>→</span>';
        }
    }
});

// ---------- START APPLICATION ----------

renderProducts();
renderCart();
renderOrderHistory();
displayReviews();

loadProducts();
loadReviews();

console.log("Pigmental Polish application initialized.");
