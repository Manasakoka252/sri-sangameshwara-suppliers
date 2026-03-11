const API_URL = '/api';

// --- LOGIN LOGIC ---
const loginForm = document.getElementById('login-form');
if (loginForm) {
    loginForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const user = document.getElementById('username').value;
        const pass = document.getElementById('password').value;

        try {
            const res = await fetch(`${API_URL}/admin/login`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ username: user, password: pass })
            });

            if (res.ok) {
                const data = await res.json();
                localStorage.setItem('admin_token', data.token);
                window.location.href = 'dashboard.html';
            } else {
                document.getElementById('login-error').style.display = 'block';
            }
        } catch (err) {
            console.error('Login Failed', err);
        }
    });
}

// --- DASHBOARD UI ---
function switchTab(tabId, el) {
    // Nav
    document.querySelectorAll('.sidebar-menu li').forEach(li => li.classList.remove('active'));
    el.classList.add('active');

    // Content
    document.querySelectorAll('.tab-content').forEach(tab => tab.classList.remove('active'));
    document.getElementById(`${tabId}-tab`).classList.add('active');

    if (tabId === 'orders') fetchOrders();
    if (tabId === 'inventory') fetchInventory();
    if (tabId === 'gallery') fetchGallery();
}

function logout() {
    localStorage.removeItem('admin_token');
    window.location.href = 'login.html';
}

function closeModal(id) {
    document.getElementById(id).style.display = 'none';
}

// --- INVENTORY MANAGEMENT ---
let inventoryItems = [];

async function fetchInventory() {
    try {
        const res = await fetch(`${API_URL}/items`);
        inventoryItems = await res.json();
        const tbody = document.getElementById('inventory-tbody');
        if (!tbody) return;

        tbody.innerHTML = '';
        if (inventoryItems.length === 0) {
            tbody.innerHTML = '<tr><td colspan="6" class="text-center">No items found.</td></tr>';
            return;
        }

        inventoryItems.forEach(item => {
            const imgPath = item.image ? `../${item.image}` : 'https://placehold.co/50x50';
            let priceText = `₹${item.price}`;
            if (item.has_variations && item.variations && item.variations.length > 0) {
                const minPrice = Math.min(...item.variations.map(v => v.price));
                priceText = `From ₹${minPrice}<br><small class="text-gray">${item.variations.length} sizes</small>`;
            }
            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td><img src="${imgPath}" class="item-thumb" alt="Item"></td>
                <td><strong>${item.name}</strong></td>
                <td>${item.category}</td>
                <td>${priceText}</td>
                <td>${item.quantity}</td>
                <td>
                    <button class="action-btn" onclick="editItem(${item.id})" title="Edit"><i class='bx bx-edit'></i></button>
                    <button class="action-btn delete" onclick="deleteItem(${item.id})" title="Delete"><i class='bx bx-trash'></i></button>
                </td>
            `;
            tbody.appendChild(tr);
        });
    } catch (err) {
        console.error('Failed to fetch inventory', err);
    }
}

function showAddItemModal() {
    document.getElementById('modal-title').innerText = 'Add New Item';
    document.getElementById('item-form').reset();
    document.getElementById('edit-item-id').value = '';
    document.getElementById('edit-img-notice').style.display = 'none';
    
    document.getElementById('itemHasVariations').checked = false;
    document.getElementById('variations-list').innerHTML = '';
    toggleVariations();
    
    document.getElementById('item-modal').style.display = 'flex';
}

const itemForm = document.getElementById('item-form');
if (itemForm) {
    itemForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const id = document.getElementById('edit-item-id').value;
        const name = document.getElementById('itemName').value;
        const category = document.getElementById('itemCategory').value;
        let price = document.getElementById('itemPrice').value;
        const quantity = document.getElementById('itemStock').value;
        const imageFile = document.getElementById('itemImage').files[0];
        
        const has_variations = document.getElementById('itemHasVariations').checked;
        let variations = [];
        if (has_variations) {
            const rows = document.querySelectorAll('.variation-row');
            rows.forEach(r => {
                const sl = r.querySelector('.var-size').value;
                const sp = r.querySelector('.var-price').value;
                if (sl && sp) variations.push({ sizeLabel: sl, price: parseFloat(sp) });
            });
            if (variations.length > 0) price = variations[0].price; // fallback main price
        } else if (!price) {
            price = 0;
        }

        try {
            if (id) {
                // Update existing item 
                await fetch(`${API_URL}/items/${id}`, {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ name, category, price, quantity, has_variations, variations })
                });
            } else {
                // Add new item with image
                const formData = new FormData();
                formData.append('name', name);
                formData.append('category', category);
                formData.append('price', price);
                formData.append('quantity', quantity);
                formData.append('has_variations', has_variations);
                formData.append('variations', JSON.stringify(variations));
                if (imageFile) formData.append('image', imageFile);

                await fetch(`${API_URL}/items`, {
                    method: 'POST',
                    body: formData
                });
            }

            closeModal('item-modal');
            fetchInventory();
        } catch (err) {
            console.error('Failed to save item', err);
            alert('Failed to save item.');
        }
    });
}

function editItem(id) {
    const item = inventoryItems.find(i => i.id === id);
    if (!item) return;

    document.getElementById('modal-title').innerText = 'Edit Item';
    document.getElementById('edit-item-id').value = item.id;
    document.getElementById('itemName').value = item.name;
    document.getElementById('itemCategory').value = item.category;
    document.getElementById('itemPrice').value = item.price;
    document.getElementById('itemStock').value = item.quantity;

    const list = document.getElementById('variations-list');
    list.innerHTML = '';
    if (item.has_variations) {
        document.getElementById('itemHasVariations').checked = true;
        if (item.variations) {
            item.variations.forEach(v => addVariationRow(v.size_label, v.price));
        }
    } else {
        document.getElementById('itemHasVariations').checked = false;
    }
    toggleVariations();

    document.getElementById('edit-img-notice').style.display = 'block';
    document.getElementById('item-modal').style.display = 'flex';
}

async function deleteItem(id) {
    if (!confirm("Are you sure you want to delete this item?")) return;

    try {
        await fetch(`${API_URL}/items/${id}`, { method: 'DELETE' });
        fetchInventory();
    } catch (err) {
        console.error('Failed to delete item', err);
    }
}


// --- ORDERS MANAGEMENT ---
let ordersList = [];
let currentOrderView = null;

async function fetchOrders() {
    try {
        const res = await fetch(`${API_URL}/orders`);
        ordersList = await res.json();
        const tbody = document.getElementById('orders-tbody');
        if (!tbody) return;

        tbody.innerHTML = '';
        if (ordersList.length === 0) {
            tbody.innerHTML = '<tr><td colspan="6" class="text-center">No orders found.</td></tr>';
            return;
        }

        ordersList.forEach(order => {
            const tr = document.createElement('tr');

            let statusClass = 'status-pending';
            if (order.status === 'confirmed') statusClass = 'status-confirmed';
            if (order.status === 'rejected') statusClass = 'status-rejected';

            tr.innerHTML = `
                <td>#${order.id}</td>
                <td><strong>${order.customer_name}</strong><br><small class="text-gray">${order.phone}</small></td>
                <td>${order.event_date}<br><small class="text-gray">${order.rental_days} Days</small></td>
                <td>₹${order.total_amount}</td>
                <td><span class="status-badge ${statusClass}">${order.status.toUpperCase()}</span></td>
                <td>
                    <button class="btn btn-secondary btn-sm" onclick="viewOrderDetails(${order.id})">View</button>
                </td>
            `;
            tbody.appendChild(tr);
        });
    } catch (err) {
        console.error('Failed to fetch orders', err);
    }
}

function viewOrderDetails(id) {
    const order = ordersList.find(o => o.id === id);
    if (!order) return;

    currentOrderView = id;
    document.getElementById('od-id').innerText = id;

    const content = `
        <div style="display:grid; grid-template-columns:1fr 1fr; gap:1rem; margin-bottom:1rem;">
            <div>
                <strong>Customer:</strong> ${order.customer_name}<br>
                <strong>Phone:</strong> ${order.phone}<br>
                <strong>Address:</strong> ${order.address}
            </div>
            <div>
                <strong>Event Loc:</strong> ${order.event_location}<br>
                <strong>Event Date:</strong> ${order.event_date}<br>
                <strong>Rental Days:</strong> ${order.rental_days}
            </div>
        </div>
        <div style="background:var(--light); padding:1rem; border-radius:8px;">
            <strong>Total Amount:</strong> <span class="price-large" style="font-size:1.5rem;">₹${order.total_amount}</span><br>
            <strong>Current Status:</strong> ${order.status.toUpperCase()}<br>
            <strong>Placed On:</strong> ${new Date(order.created_at).toLocaleString()}
        </div>
        <p class="text-gray" style="margin-top:1rem; font-size:0.9rem;">(Note: Item-level details are sent via WhatsApp. A fully integrated system would show ordered items here.)</p>
    `;

    document.getElementById('od-content').innerHTML = content;
    document.getElementById('order-details-modal').style.display = 'flex';
}

async function updateOrderStatus(status) {
    if (!currentOrderView) return;

    if (status === 'confirmed') {
        if (!confirm("Confirming this order will decrease inventory stock. Proceed?")) return;
    }

    try {
        await fetch(`${API_URL}/orders/${currentOrderView}/status`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ status })
        });

        closeModal('order-details-modal');
        fetchOrders(); // Refresh table
    } catch (err) {
        console.error('Failed to update status', err);
        alert('Action failed.');
    }
}

// --- VARIATIONS HELPER ---
function toggleVariations() {
    const isChecked = document.getElementById('itemHasVariations').checked;
    const priceInput = document.getElementById('itemPrice');
    const singlePriceGroup = document.getElementById('single-price-group');
    const varContainer = document.getElementById('variations-container');

    if (isChecked) {
        singlePriceGroup.style.display = 'none';
        priceInput.removeAttribute('required');
        varContainer.style.display = 'block';
        if(document.querySelectorAll('.variation-row').length === 0) addVariationRow();
    } else {
        singlePriceGroup.style.display = 'block';
        priceInput.setAttribute('required', 'true');
        varContainer.style.display = 'none';
    }
}

function addVariationRow(sizeLabel = '', price = '') {
    const list = document.getElementById('variations-list');
    const row = document.createElement('div');
    row.className = 'input-group-row variation-row mb-1';
    row.style.marginBottom = '0.5rem';
    row.style.alignItems = 'flex-end';
    row.innerHTML = `
        <div class="input-group half" style="margin-bottom:0">
            <label>Size Label</label>
            <input type="text" class="var-size" value="${sizeLabel}" placeholder="e.g. 20L" required>
        </div>
        <div class="input-group half" style="margin-bottom:0">
            <label>Price</label>
            <input type="number" class="var-price" value="${price}" placeholder="e.g. 200" required min="0">
        </div>
        <button type="button" class="btn outline" style="padding:0.6rem 1rem; border-color:#cbd5e1; background:var(--white)" onclick="this.parentElement.remove()"><i class='bx bx-trash text-gray'></i></button>
    `;
    list.appendChild(row);
}

// ============================================
// GALLERY LOGIC (PAST EVENTS)
// ============================================

function showAddGalleryModal() {
    document.getElementById('gallery-form').reset();
    document.getElementById('gallery-modal').style.display = 'flex';
}

async function fetchGallery() {
    try {
        const res = await fetch(`${API_URL}/gallery`);
        const galleryItems = await res.json();
        const grid = document.getElementById('gallery-grid');
        if (!grid) return;

        grid.innerHTML = '';
        if (galleryItems.length === 0) {
            grid.innerHTML = '<p class="text-center" style="grid-column: 1/-1;">No photos uploaded yet. Click Upload Photo above.</p>';
            return;
        }

        galleryItems.forEach(item => {
            const card = document.createElement('div');
            card.style.border = '1px solid #cbd5e1';
            card.style.borderRadius = '8px';
            card.style.padding = '0.5rem';
            card.style.position = 'relative';
            card.innerHTML = `
                <img src="..${item.image_path}" style="width:100%; height:160px; object-fit:cover; border-radius:6px; margin-bottom:0.5rem;" alt="${item.event_name}">
                <p style="font-weight:600; font-size:0.9rem; text-align:center; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${item.event_name}</p>
                <button class="btn btn-sm" style="position:absolute; top:0.8rem; right:0.8rem; background:var(--danger); color:white; padding:0.2rem 0.5rem;" onclick="deleteGalleryItem(${item.id})">
                    <i class='bx bx-trash'></i>
                </button>
            `;
            grid.appendChild(card);
        });
    } catch (err) {
        console.error('Failed to fetch gallery', err);
    }
}

const galleryForm = document.getElementById('gallery-form');
if (galleryForm) {
    galleryForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const eventName = document.getElementById('galleryEventName').value;
        const imageFile = document.getElementById('galleryImage').files[0];

        const formData = new FormData();
        formData.append('event_name', eventName);
        if (imageFile) formData.append('image', imageFile);

        try {
            await fetch(`${API_URL}/gallery`, {
                method: 'POST',
                body: formData
            });

            closeModal('gallery-modal');
            fetchGallery();
        } catch (err) {
            console.error('Failed to upload photo', err);
            alert('Failed to upload photo.');
        }
    });
}

async function deleteGalleryItem(id) {
    if (!confirm('Are you sure you want to delete this photo forever?')) return;
    try {
        await fetch(`${API_URL}/gallery/${id}`, { method: 'DELETE' });
        fetchGallery();
    } catch (err) {
        console.error('Failed to delete photo', err);
    }
}
