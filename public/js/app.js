const API_URL = '/api';

// State
let items = [];
let cart = JSON.parse(localStorage.getItem('rental_cart')) || {};

// --- UTILITIES ---
function saveCart() {
    localStorage.setItem('rental_cart', JSON.stringify(cart));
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
        const qty = cart[item.id] || 0;
        const imgPath = item.image ? item.image : 'https://placehold.co/400x300?text=No+Image';

        const card = document.createElement('div');
        card.className = 'item-card';
        card.innerHTML = `
            <div class="item-image">
                <img src="${imgPath}" alt="${item.name}">
                <span class="item-badge">${item.category}</span>
            </div>
            <div class="item-details">
                <h3 class="item-title">${item.name}</h3>
                <div class="item-price">₹${item.price} <span style="font-size:0.8rem;color:#64748b;font-weight:400">/ day</span></div>
                <div class="item-stock" id="stock-${item.id}">Available: ${item.quantity}</div>
                
                <div class="qty-controls">
                    <button class="qty-btn" onclick="updateQty(${item.id}, -1)">-</button>
                    <span class="qty-display" id="qty-${item.id}">${qty}</span>
                    <button class="qty-btn" onclick="updateQty(${item.id}, 1)">+</button>
                </div>
            </div>
        `;
        container.appendChild(card);
    });

    toggleFloatingCheckout();
}

function updateQty(itemId, change) {
    const item = items.find(i => i.id === itemId);
    if (!item) return;

    let currentQty = cart[itemId] || 0;
    let newQty = currentQty + change;

    if (newQty < 0) newQty = 0;
    if (newQty > item.quantity) {
        alert(`Only ${item.quantity} available in stock.`);
        return;
    }

    if (newQty === 0) {
        delete cart[itemId];
    } else {
        cart[itemId] = newQty;
    }

    saveCart();

    // Update UI instantly
    const qtyDisplay = document.getElementById(`qty-${itemId}`);
    if (qtyDisplay) qtyDisplay.innerText = newQty;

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
            if (cart[item.id]) {
                const qty = cart[item.id];
                const lineTotal = item.price * qty;
                checkoutTotalPerDay += lineTotal;

                const row = document.createElement('div');
                row.className = 'checkout-item';
                row.innerHTML = `
                    <div class="ci-info">
                        <h4>${item.name}</h4>
                        <p>₹${item.price} x ${qty}</p>
                    </div>
                    <div class="ci-price">₹${lineTotal}</div>
                `;
                listContainer.appendChild(row);
            }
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
        cartItems: Object.keys(cart).map(id => {
            return {
                id: id,
                cartQuantity: cart[id],
                price: items.find(i => i.id == id)?.price || 0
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
                // Generate WhatsApp Link
                const waNum = "919703897663"; // Shop owner number
                let msg = `*New Booking Request! (ID: #${data.orderId})*\n\n`;
                msg += `*Name:* ${payload.customer_name}\n`;
                msg += `*Phone:* ${payload.phone}\n`;
                msg += `*Event Date:* ${payload.event_date}\n`;
                msg += `*Days:* ${payload.rental_days}\n`;
                msg += `*Total Amount:* ₹${payload.total_amount}\n\n`;
                msg += `*Please confirm this order!*`;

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
