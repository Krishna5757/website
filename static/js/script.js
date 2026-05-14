// JavaScript for Jethalal Gada Electronics
const API_BASE = '';
let products = [];

function showToast(msg, isError = false) {
    const toast = document.getElementById('toastMessage');
    toast.style.backgroundColor = isError ? '#dc2626' : '#1e293b';
    toast.innerHTML = `<i class="fas ${isError ? 'fa-exclamation-circle' : 'fa-check-circle'}"></i> ${msg}`;
    toast.style.opacity = '1';
    toast.style.visibility = 'visible';
    setTimeout(() => {
        toast.style.opacity = '0';
        setTimeout(() => {
            toast.style.visibility = 'hidden';
        }, 300);
    }, 2500);
}

async function apiCall(url, options = {}) {
    try {
        const res = await fetch(url, {
            headers: { 'Content-Type': 'application/json' },
            ...options
        });
        return await res.json();
    } catch (err) {
        showToast('Network error', true);
        return { success: false };
    }
}

async function loadProducts() {
    const res = await apiCall('/api/products');
    if (res.success) {
        products = res.products;
        renderProducts();
    }
}

function renderProducts() {
    const container = document.getElementById('productsGrid');
    if (!container) return;
    if (!products.length) {
        container.innerHTML = '<div class="loading">No products</div>';
        return;
    }
    container.innerHTML = products.map(p => `
        <div class="product-card">
            <div class="product-img">
                <i class="fas ${p.icon} fa-4x"></i>
            </div>
            <div class="product-info">
                <div class="product-title">${escapeHtml(p.name)}</div>
                <div class="product-desc">${escapeHtml(p.description)}</div>
                <div class="stock-badge"><i class="fas fa-box"></i> ${p.stock} left</div>
                <div class="price-row">
                    <span class="price">₹${p.price.toLocaleString()}</span>
                    <span class="old-price">₹${p.oldPrice.toLocaleString()}</span>
                </div>
                <button class="add-to-cart" data-id="${p.id}" ${p.stock === 0 ? 'disabled' : ''}>
                    <i class="fas fa-cart-plus"></i> ${p.stock === 0 ? 'Out of Stock' : 'Add to Cart'}
                </button>
            </div>
        </div>
    `).join('');
    
    document.querySelectorAll('.add-to-cart').forEach(btn => {
        btn.addEventListener('click', async (e) => {
            const id = parseInt(btn.dataset.id);
            const res = await apiCall('/api/cart/add', {
                method: 'POST',
                body: JSON.stringify({ product_id: id, quantity: 1 })
            });
            if (res.success) {
                showToast(res.message);
                updateCartUI();
                loadProducts();
            } else {
                showToast(res.error, true);
            }
        });
    });
}

async function updateCartUI() {
    const res = await apiCall('/api/cart');
    if (!res.success) return;
    
    const cart = res.cart;
    const totalQty = cart.reduce((s, i) => s + i.quantity, 0);
    document.getElementById('cartCountBadge').innerText = totalQty;
    
    const cartContainer = document.getElementById('cartItemsList');
    const totalSpan = document.getElementById('cartTotalAmount');
    
    if (!cart.length) {
        cartContainer.innerHTML = '<div class="empty-cart"><i class="fas fa-cart-shopping" style="font-size:2rem;"></i><p>No items yet!</p></div>';
        totalSpan.innerText = '₹0';
        return;
    }
    
    let total = 0;
    cartContainer.innerHTML = cart.map(item => {
        const itemTotal = item.price * item.quantity;
        total += itemTotal;
        return `
            <div class="cart-item">
                <div>
                    <h4>${escapeHtml(item.name)}</h4>
                    <div>₹${item.price.toLocaleString()}</div>
                </div>
                <div class="cart-item-actions">
                    <button class="qty-decr" data-id="${item.product_id}">-</button>
                    <span>${item.quantity}</span>
                    <button class="qty-incr" data-id="${item.product_id}">+</button>
                    <button class="remove-item" data-id="${item.product_id}">
                        <i class="fas fa-trash-alt"></i>
                    </button>
                </div>
            </div>
        `;
    }).join('');
    totalSpan.innerText = `₹${total.toLocaleString()}`;
    
    // Attach event listeners for cart actions
    document.querySelectorAll('.qty-decr').forEach(btn => {
        btn.addEventListener('click', async (e) => {
            const id = parseInt(btn.dataset.id);
            const item = cart.find(i => i.product_id === id);
            if (item && item.quantity > 1) {
                await apiCall('/api/cart/update', {
                    method: 'PUT',
                    body: JSON.stringify({ product_id: id, quantity: item.quantity - 1 })
                });
            } else {
                await apiCall('/api/cart/remove', {
                    method: 'DELETE',
                    body: JSON.stringify({ product_id: id })
                });
            }
            updateCartUI();
            loadProducts();
        });
    });
    
    document.querySelectorAll('.qty-incr').forEach(btn => {
        btn.addEventListener('click', async (e) => {
            const id = parseInt(btn.dataset.id);
            const item = cart.find(i => i.product_id === id);
            await apiCall('/api/cart/update', {
                method: 'PUT',
                body: JSON.stringify({ product_id: id, quantity: item.quantity + 1 })
            });
            updateCartUI();
            loadProducts();
        });
    });
    
    document.querySelectorAll('.remove-item').forEach(btn => {
        btn.addEventListener('click', async (e) => {
            const id = parseInt(btn.dataset.id);
            await apiCall('/api/cart/remove', {
                method: 'DELETE',
                body: JSON.stringify({ product_id: id })
            });
            updateCartUI();
            loadProducts();
        });
    });
}

async function loadOrders() {
    const res = await apiCall('/api/orders');
    const panel = document.getElementById('ordersPanel');
    if (!res.success || !res.orders.length) {
        panel.innerHTML = '<div class="empty-cart"><i class="fas fa-receipt"></i><p>No orders yet. Start shopping!</p></div>';
        return;
    }
    panel.innerHTML = '<h3 style="margin-bottom:1rem;"><i class="fas fa-history"></i> Your Order History</h3>' +
        res.orders.map(order => `
            <div class="order-card">
                <div>
                    <strong>Order #${order.id}</strong> - ${new Date(order.date).toLocaleString()}
                    <span style="float:right;color:#16a34a;">${order.status}</span>
                </div>
                <div>Total: <strong>₹${order.total.toLocaleString()}</strong></div>
                <div style="font-size:0.85rem;margin-top:8px;">
                    ${order.items.map(i => `${i.name} x${i.quantity}`).join(', ')}
                </div>
            </div>
        `).join('');
}

async function checkout() {
    const res = await apiCall('/api/checkout', { method: 'POST' });
    if (res.success) {
        showToast(res.message);
        updateCartUI();
        loadProducts();
        loadOrders();
        closeCartSidebar();
    } else {
        showToast(res.error, true);
    }
}

function openCartSidebar() {
    document.getElementById('cartSidebar').classList.add('open');
    updateCartUI();
}

function closeCartSidebar() {
    document.getElementById('cartSidebar').classList.remove('open');
}

function escapeHtml(str) {
    return str.replace(/[&<>]/g, function(m) {
        if (m === '&') return '&amp;';
        if (m === '<') return '&lt;';
        if (m === '>') return '&gt;';
        return m;
    });
}

// Event Listeners
document.getElementById('cartIconBtn').addEventListener('click', openCartSidebar);
document.getElementById('closeCartBtn').addEventListener('click', closeCartSidebar);
document.getElementById('checkoutBtn').addEventListener('click', checkout);

document.querySelectorAll('.nav-tab').forEach(btn => {
    btn.addEventListener('click', () => {
        document.querySelectorAll('.nav-tab').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        document.getElementById('shopTab').classList.toggle('active', btn.dataset.tab === 'shop');
        document.getElementById('ordersTab').classList.toggle('active', btn.dataset.tab === 'orders');
        if (btn.dataset.tab === 'orders') loadOrders();
    });
});

document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeCartSidebar();
});

// Initialize
loadProducts();
updateCartUI();