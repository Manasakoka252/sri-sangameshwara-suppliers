const API_URL = '/api';

// State
let items = [];
let cart = JSON.parse(localStorage.getItem('rental_cart_v2')) || {};

// --- UTILITIES ---
function saveCart() {
    localStorage.setItem('rental_cart_v2', JSON.stringify(cart));
    updateCartIcon();
}

function updateCartIcon() {
    const count = Object.values(cart).reduce((a, b) => a + b, 0);
    const countEl = document.getElementById('cart-count');
    if (countEl) countEl.innerText = count;
}

// --- ITEMS PAGE LOGIC ---
async function fetchItemsAndUpdateDOM() {
    try {
        const res = await fetch(`${API_URL}/items`);
        items = await res.json();

        // Check URL for category filter
        const urlParams = new URLSearchParams(window.location.search);
        const categoryParam = urlParams.get('category');

        const initialCategory = categoryParam ? categoryParam : 'all';
        renderItems(initialCategory);
        updateCartIcon();
        setupCategoryFilters(initialCategory);
    } catch (err) {
        console.error('Error fetching items', err);
        document.getElementById('items-container').innerHTML = `<p class="text-center text-danger">Failed to load items.</p>`;
    }
}

function renderItems(categoryOption) {
    const container = document.getElementById('items-container');
    if (!container) return;

    container.innerHTML = '';
    const filtered = categoryOption === 'all' ? items : items.filter(i => i.category === categoryOption);

    if (filtered.length === 0) {
        container.innerHTML = `<p class="text-center" style="grid-column: 1/-1;">No items found in this category.</p>`;
        return;
    }

    filtered.forEach(item => {
        const imgPath = item.image ? item.image : 'https://placehold.co/400x300?text=No+Image';
        
        // Variations Support
        let sizeHTML = '';
        let priceDisplay = `₹${item.price}`;
        let activeVariationId = null;
        
        if (item.has_variations && item.variations && item.variations.length > 0) {
            sizeHTML = `<div style="margin-bottom:0.8rem">
                <select id="size-${item.id}" style="width:100%; padding:0.4rem; border-radius:6px; border:1px solid #cbd5e1; font-family:inherit;" onchange="handleSizeChange(${item.id})">
                    ${item.variations.map(v => `<option value="${v.id}" data-price="${v.price}" data-label="${v.size_label}">${v.size_label}</option>`).join('')}
                </select>
            </div>`;
            priceDisplay = `₹${item.variations[0].price}`;
            activeVariationId = item.variations[0].id;
        }

        const cartKey = activeVariationId ? `${item.id}-v${activeVariationId}` : item.id;
        const currentQty = cart[cartKey] || 0;

        const card = document.createElement('div');
        card.className = 'item-card';
        card.innerHTML = `
            <div class="item-image">
                <img src="${imgPath}" alt="${item.name}">
                <span class="item-badge">${item.category}</span>
            </div>
            <div class="item-details">
                <h3 class="item-title">${item.name}</h3>
                ${sizeHTML}
                <div class="item-price" id="price-display-${item.id}">${priceDisplay} <span style="font-size:0.8rem;color:#64748b;font-weight:400">/ day</span></div>
                <div class="item-stock" id="stock-${item.id}">Available: ${item.quantity}</div>
                
                <div class="qty-controls" style="display:flex; justify-content:space-between; align-items:center;">
                    <button class="qty-btn" onclick="updateQty(${item.id}, -1)">-</button>
                    <input type="number" id="qty-input-${item.id}" value="${currentQty}" 
                        min="0" style="width:60px; text-align:center; font-weight:700; border:none; background:transparent;"
                        onchange="setQty(${item.id}, this.value)">
                    <button class="qty-btn" onclick="updateQty(${item.id}, 1)">+</button>
                </div>
            </div>
        `;
        container.appendChild(card);
    });

    toggleFloatingCheckout();
}

function getActiveCartKey(itemId) {
    const item = items.find(i => i.id === itemId);
    if (!item) return null;
    if (item.has_variations && item.variations && item.variations.length > 0) {
        const select = document.getElementById(`size-${itemId}`);
        const varId = select ? select.value : item.variations[0].id;
        return `${itemId}-v${varId}`;
    }
    return itemId.toString();
}

function handleSizeChange(itemId) {
    const item = items.find(i => i.id === itemId);
    const select = document.getElementById(`size-${itemId}`);
    const selectedOption = select.options[select.selectedIndex];
    const price = selectedOption.dataset.price;
    document.getElementById(`price-display-${itemId}`).innerHTML = `₹${price} <span style="font-size:0.8rem;color:#64748b;font-weight:400">/ day</span>`;
    
    const cartKey = `${itemId}-v${select.value}`;
    const qty = cart[cartKey] || 0;
    const input = document.getElementById(`qty-input-${itemId}`);
    if (input) input.value = qty;
}

function updateQty(itemId, change) {
    const item = items.find(i => i.id === itemId);
    if (!item) return;
    
    const cartKey = getActiveCartKey(itemId);
    let currentQty = cart[cartKey] || 0;
    applyNewQty(item, cartKey, currentQty + change);
}

function setQty(itemId, val) {
    const item = items.find(i => i.id === itemId);
    if (!item) return;
    
    const cartKey = getActiveCartKey(itemId);
    let newQty = parseInt(val) || 0;
    applyNewQty(item, cartKey, newQty);
}

function applyNewQty(item, cartKey, newQty) {
    if (newQty < 0) newQty = 0;
    if (newQty > item.quantity) {
        alert(`Only ${item.quantity} available in total stock.`);
        newQty = item.quantity;
    }

    if (newQty === 0) {
        delete cart[cartKey];
    } else {
        cart[cartKey] = newQty;
    }

    saveCart();
    const input = document.getElementById(`qty-input-${item.id}`);
    if (input) input.value = newQty;

    toggleFloatingCheckout();
}

function toggleFloatingCheckout() {
    const btn = document.getElementById('floating-btn');
    if (!btn) return;

    const count = Object.values(cart).reduce((a, b) => a + b, 0);
    if (count > 0) {
        btn.style.display = 'flex';
    } else {
        btn.style.display = 'none';
    }
}

function setupCategoryFilters(initialCategory = 'all') {
    const filters = document.querySelectorAll('.cat-btn');

    // Set initial active state based on URL param
    filters.forEach(f => {
        f.classList.remove('active');
        if (f.dataset.cat === initialCategory) {
            f.classList.add('active');
        }
    });

    filters.forEach(btn => {
        btn.addEventListener('click', (e) => {
            filters.forEach(f => f.classList.remove('active'));
            e.target.classList.add('active');

            // Optional: Update URL without reloading the page
            const newUrl = new URL(window.location);
            if (e.target.dataset.cat === 'all') {
                newUrl.searchParams.delete('category');
            } else {
                newUrl.searchParams.set('category', e.target.dataset.cat);
            }
            window.history.pushState({}, '', newUrl);

            renderItems(e.target.dataset.cat);
        });
    });
}

// --- CHECKOUT PAGE LOGIC ---
let checkoutTotalPerDay = 0;

async function renderCheckoutItems() {
    const listContainer = document.getElementById('checkout-items-list');
    if (!listContainer) return; // Not on checkout page

    if (Object.keys(cart).length === 0) {
        listContainer.innerHTML = '<p class="text-center">Your cart is empty.</p>';
        document.getElementById('daily-total').innerText = '₹0';
        return;
    }

    try {
        const res = await fetch(`${API_URL}/items`);
        items = await res.json();

        listContainer.innerHTML = '';
        checkoutTotalPerDay = 0;

        items.forEach(item => {
            // Find variations in cart for this item
            Object.keys(cart).forEach(cartKey => {
                const parts = cartKey.split('-v');
                const itemId = parseInt(parts[0]);
                if (itemId !== item.id) return;
                
                const varId = parts.length > 1 ? parseInt(parts[1]) : null;
                const qty = cart[cartKey];
                
                let finalPrice = item.price;
                let displayTitle = item.name;
                
                if (varId && item.variations) {
                    const variation = item.variations.find(v => v.id === varId);
                    if (variation) {
                        finalPrice = variation.price;
                        displayTitle = `${item.name} (${variation.size_label})`;
                    }
                }
                
                const lineTotal = finalPrice * qty;
                checkoutTotalPerDay += lineTotal;

                const row = document.createElement('div');
                row.className = 'checkout-item';
                row.innerHTML = `
                    <div class="ci-info">
                        <h4>${displayTitle}</h4>
                        <p>₹${finalPrice} x ${qty}</p>
                    </div>
                    <div class="ci-price" style="display:flex; align-items:center; gap:1rem;">
                        <span>₹${lineTotal}</span>
                        <button class="btn btn-sm outline" style="padding:0.2rem 0.5rem; border-color:#cbd5e1; color:var(--gray); background:transparent;" onclick="removeCartItem('${cartKey}')" title="Remove Item"><i class='bx bx-x' style="font-size:1.2rem;"></i></button>
                    </div>
                `;
                listContainer.appendChild(row);
            });
        });

        document.getElementById('daily-total').innerText = `₹${checkoutTotalPerDay}`;
        calculateGrandTotal();
    } catch (err) {
        console.error('Failed to load checkout items', err);
    }
}

function calculateGrandTotal() {
    const days = parseInt(document.getElementById('rentalDays')?.value || 1);
    const grandTotalElement = document.getElementById('grand-total');
    if (grandTotalElement) {
        const total = checkoutTotalPerDay * days;
        grandTotalElement.innerText = `₹${total}`;
    }
}

function clearCart() {
    if(confirm("Are you sure you want to clear your cart?")) {
        cart = {};
        saveCart();
        renderCheckoutItems();
    }
}

function removeCartItem(cartKey) {
    if(confirm("Remove this item from your booking request?")) {
        delete cart[cartKey];
        saveCart();
        renderCheckoutItems();
    }
}

async function submitOrder(openWhatsApp = false) {
    if (Object.keys(cart).length === 0) {
        alert("Your cart is empty!");
        return;
    }

    const payload = {
        customer_name: document.getElementById('custName').value,
        phone: document.getElementById('custPhone').value,
        address: document.getElementById('custAddress').value,
        event_location: document.getElementById('eventLocation').value,
        event_date: document.getElementById('eventDate').value,
        rental_days: parseInt(document.getElementById('rentalDays').value),
        total_amount: checkoutTotalPerDay * parseInt(document.getElementById('rentalDays').value),
        cartItems: Object.keys(cart).map(cartKey => {
            const parts = cartKey.split('-v');
            const itemId = parseInt(parts[0]);
            const varId = parts.length > 1 ? parseInt(parts[1]) : null;
            const item = items.find(i => i.id == itemId);
            let price = item?.price || 0;
            let sizeLabel = null;
            if (varId && item.variations) {
                const v = item.variations.find(v => v.id == varId);
                if (v) { price = v.price; sizeLabel = v.size_label; }
            }
            
            return {
                id: itemId,
                variation_id: varId,
                size_label: sizeLabel,
                cartQuantity: cart[cartKey],
                price: price,
                name: item.name
            }
        })
    };

    try {
        const res = await fetch(`${API_URL}/orders`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });

        const data = await res.json();

        if (data.status === 'success') {
            cart = {};
            saveCart();

            if (openWhatsApp) {
                const waNum = "919703897663"; 
                let msg = `*Order Request*\n\n`;
                
                payload.cartItems.forEach(item => {
                    msg += `Item: ${item.name}\n`;
                    if (item.size_label) msg += `Size: ${item.size_label}\n`;
                    msg += `Quantity: ${item.cartQuantity}\n\n`;
                });

                msg += `Rental Days: ${payload.rental_days}\n`;
                msg += `Event Date: ${payload.event_date}\n\n`;
                msg += `Customer: ${payload.customer_name}\n`;
                msg += `Phone: ${payload.phone}\n`;
                if(payload.address) {
                    msg += `Address: ${payload.address}\n`;
                }

                const waUrl = `https://wa.me/${waNum}?text=${encodeURIComponent(msg)}`;
                window.open(waUrl, '_blank');
            }

            document.getElementById('success-modal').style.display = 'flex';
        } else {
            alert('Failed to submit order: ' + data.error);
        }
    } catch (err) {
        console.error(err);
        alert('An error occurred while submitting.');
    }
}

// Global initialization
document.addEventListener('DOMContentLoaded', () => {
    updateCartIcon();
});
