let parts = [];
let cart = [];
let selectedCategory = 'All';

function getParts() {
    fetch('/api/products')
        .then(res => res.json())
        .then(data => {
            parts = data;
            showParts();
            showCart();
        });
}

function setCategory(category, btnEl) {
    selectedCategory = category;
    const buttons = document.querySelectorAll('.filter-btn');
    for (let i = 0; i < buttons.length; i++) {
        buttons[i].classList.remove('active');
    }
    if (btnEl) {
        btnEl.classList.add('active');
    }
    showParts();
}

function showParts() {
    const list = document.getElementById('parts-list');
    const searchInput = document.getElementById('search-input');
    const query = searchInput ? searchInput.value.trim().toLowerCase() : '';
    list.innerHTML = '';

    const filtered = parts.filter(p => {
        const matchesCategory = selectedCategory === 'All' || p.category === selectedCategory;
        const matchesQuery = !query ||
            p.name.toLowerCase().includes(query) ||
            p.category.toLowerCase().includes(query);
        return matchesCategory && matchesQuery;
    });

    if (filtered.length === 0) {
        list.innerHTML = '<p style="color:#9aa0a6;font-size:14px;">No matching PC parts found.</p>';
        return;
    }

    for (let i = 0; i < filtered.length; i++) {
        const p = filtered[i];
        const card = document.createElement('div');
        card.className = 'part-card';

        const stockText = p.stock === 0
            ? '<span class="out-of-stock">Out of Stock (0)</span>'
            : `Stock: ${p.stock}`;

        card.innerHTML = `
            <div>
                <div class="part-category">${p.category}</div>
                <div class="part-name">${p.name}</div>
                <div class="part-price">₱${p.price.toLocaleString()}</div>
                <div class="part-stock">${stockText}</div>
            </div>
            <div class="part-actions">
                <input type="number" id="qty-${p.id}" min="1" max="${p.stock}" value="1" ${p.stock === 0 ? 'disabled' : ''}>
                <button onclick="addToCart(${p.id})" ${p.stock === 0 ? 'disabled' : ''}>Add</button>
            </div>
        `;

        list.appendChild(card);
    }
}

function addToCart(id) {
    const prod = parts.find(p => p.id === id);
    const qtyInput = document.getElementById('qty-' + id);
    const qty = Number(qtyInput.value);
    const msgBox = document.getElementById('message-box');
    msgBox.textContent = '';

    if (!prod || qty < 1 || isNaN(qty)) {
        msgBox.textContent = 'Invalid quantity.';
        return;
    }

    const existing = cart.find(item => item.id === id);
    const currentQty = existing ? existing.qty : 0;

    if (currentQty + qty > prod.stock) {
        msgBox.textContent = 'Quantity exceeds available stock.';
        return;
    }

    if (existing) {
        existing.qty += qty;
    } else {
        cart.push({ id: id, qty: qty });
    }

    showCart();
}

function removeFromCart(id) {
    cart = cart.filter(item => item.id !== id);
    showCart();
}

function showCart() {
    const cartDiv = document.getElementById('cart-items');
    const estimateDiv = document.getElementById('cart-estimate');
    const checkoutBtn = document.getElementById('checkout-btn');

    if (cart.length === 0) {
        cartDiv.innerHTML = 'Empty cart.';
        estimateDiv.innerHTML = '';
        checkoutBtn.disabled = true;
        return;
    }

    checkoutBtn.disabled = false;
    let html = '';
    let estSubtotal = 0;

    for (let i = 0; i < cart.length; i++) {
        const item = cart[i];
        const prod = parts.find(p => p.id === item.id);
        if (!prod) continue;

        estSubtotal += prod.price * item.qty;

        html += `
            <div class="cart-row">
                <span>${prod.name} (x${item.qty})</span>
                <button class="remove-btn" onclick="removeFromCart(${item.id})">Remove</button>
            </div>
        `;
    }

    cartDiv.innerHTML = html;

    const qualifiesDiscount = estSubtotal >= 25000;
    const hintText = qualifiesDiscount
        ? '<div class="discount-hint">8% discount unlocked (₱25,000+ reached).</div>'
        : `<div>Add ₱${(25000 - estSubtotal).toLocaleString()} more for 8% discount.</div>`;

    estimateDiv.innerHTML = `
        <div>Est. Subtotal: ₱${estSubtotal.toLocaleString()}</div>
        ${hintText}
    `;
}

function clearReceipt() {
    document.getElementById('receipt-box').style.display = 'none';
}

function doCheckout() {
    const msgBox = document.getElementById('message-box');
    msgBox.textContent = '';

    fetch('/api/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cart: cart })
    })
        .then(res => res.json().then(data => ({ ok: res.ok, data: data })))
        .then(({ ok, data }) => {
            if (!ok) {
                msgBox.textContent = data.error || 'Checkout failed.';
                return;
            }

            const s = data.summary;
            document.getElementById('r-subtotal').textContent = s.subtotal;
            document.getElementById('r-discount').textContent = s.discount;
            document.getElementById('r-vat').textContent = s.vat;
            document.getElementById('r-total').textContent = s.total;
            document.getElementById('receipt-box').style.display = 'block';

            cart = [];
            showCart();
            getParts();
        })
        .catch(() => {
            msgBox.textContent = 'Server connection error.';
        });
}

getParts();