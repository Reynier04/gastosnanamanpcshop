const express = require('express');
const fs = require('fs');
const path = require('path');
const { execFile } = require('child_process');

const app = express();
app.use(express.json());
app.use(express.static('public'));

const dataFile = path.join(__dirname, 'backend', 'products.json');
const ordersLogFile = path.join(__dirname, 'backend', 'orders.log');

const defaultProducts = [
    // CPU (Budget to High-End)
    { id: 1, category: 'CPU', name: 'Ryzen 5 5600', price: 6800, stock: 14 },
    { id: 2, category: 'CPU', name: 'Core i5-14400F', price: 11900, stock: 10 },
    { id: 3, category: 'CPU', name: 'Ryzen 7 7800X3D', price: 22500, stock: 8 },
    { id: 4, category: 'CPU', name: 'Ryzen 9 7950X3D', price: 34500, stock: 4 },

    // Motherboard (Budget to High-End)
    { id: 5, category: 'Motherboard', name: 'A520M-A Pro', price: 3650, stock: 15 },
    { id: 6, category: 'Motherboard', name: 'B650M WiFi', price: 9500, stock: 10 },
    { id: 7, category: 'Motherboard', name: 'Z790 Gaming WiFi', price: 14800, stock: 6 },
    { id: 8, category: 'Motherboard', name: 'X670E Carbon WiFi', price: 26500, stock: 3 },

    // RAM (Budget to High-End)
    { id: 9, category: 'RAM', name: '16GB DDR4 3200MHz Kit', price: 2150, stock: 20 },
    { id: 10, category: 'RAM', name: '32GB DDR4 3600MHz Kit', price: 3950, stock: 12 },
    { id: 11, category: 'RAM', name: '32GB DDR5 Kit', price: 6850, stock: 15 },
    { id: 12, category: 'RAM', name: '64GB DDR5 6000MHz Kit', price: 13200, stock: 5 },

    // SSD (Budget to High-End)
    { id: 13, category: 'SSD', name: '512GB NVMe Gen3 SSD', price: 2050, stock: 18 },
    { id: 14, category: 'SSD', name: '1TB NVMe SSD', price: 4200, stock: 20 },
    { id: 15, category: 'SSD', name: '2TB NVMe Gen4 SSD', price: 7600, stock: 9 },
    { id: 16, category: 'SSD', name: '4TB NVMe Gen4 SSD', price: 14900, stock: 4 },

    // Fan (Budget to High-End)
    { id: 17, category: 'Fan', name: '120mm Basic Case Fan', price: 350, stock: 30 },
    { id: 18, category: 'Fan', name: '120mm ARGB PWM Fan (3-Pack)', price: 1450, stock: 12 },
    { id: 19, category: 'Fan', name: 'Tower Air Cooler Dual Fan', price: 2350, stock: 10 },
    { id: 20, category: 'Fan', name: '360mm AIO Liquid Cooler', price: 6900, stock: 6 },

    // GPU & PSU (Budget to High-End)
    { id: 21, category: 'GPU', name: 'GTX 1660 Super', price: 10500, stock: 9 },
    { id: 22, category: 'GPU', name: 'RTX 4070 Super', price: 36900, stock: 5 },
    { id: 23, category: 'PSU', name: '550W Bronze PSU', price: 2650, stock: 16 },
    { id: 24, category: 'PSU', name: '750W Gold PSU', price: 5400, stock: 12 }
];

function loadProducts() {
    try {
        if (fs.existsSync(dataFile)) {
            const raw = fs.readFileSync(dataFile, 'utf8');
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed) && parsed.length > 0) {
                return parsed;
            }
        }
        fs.writeFileSync(dataFile, JSON.stringify(defaultProducts, null, 2));
    } catch (e) {
        console.error('Failed to load products.json, using default list:', e.message);
    }
    return defaultProducts.map(item => ({ ...item }));
}

function saveProducts(list) {
    try {
        fs.writeFileSync(dataFile, JSON.stringify(list, null, 2));
    } catch (e) {
        console.error('Failed to save products.json:', e.message);
    }
}

let products = loadProducts();

app.get('/api/products', (req, res) => {
    res.json(products);
});

app.post('/api/checkout', (req, res) => {
    const cart = req.body.cart;
    if (!cart || cart.length === 0) {
        return res.status(400).json({ error: 'Cart is empty.' });
    }

    let lines = [];
    for (let i = 0; i < cart.length; i++) {
        const item = cart[i];
        const prod = products.find(p => p.id === item.id);
        if (!prod) {
            return res.status(404).json({ error: 'Product not found.' });
        }

        const idText = String(prod.id).padStart(2, '0');
        const priceText = String(prod.price * 100).padStart(8, '0');
        const stockText = String(prod.stock).padStart(3, '0');
        const qtyText = String(item.qty).padStart(3, '0');

        lines.push(idText + ' ' + priceText + ' ' + stockText + ' ' + qtyText);
    }

    const inputFile = path.join(__dirname, 'backend', 'order_input.txt');
    const outputFile = path.join(__dirname, 'backend', 'order_output.txt');
    const cobolApp = path.join(__dirname, 'backend', 'pc_checkout');

    fs.writeFileSync(inputFile, lines.join('\n') + '\n');

    execFile(cobolApp, (err) => {
        if (err) {
            return res.status(500).json({ error: 'Failed to run COBOL backend.' });
        }

        const outText = fs.readFileSync(outputFile, 'utf8').trim();
        const outLines = outText.split('\n');
        let summary = null;

        for (let i = 0; i < outLines.length; i++) {
            const parts = outLines[i].trim().split('|');
            if (parts[0] === 'ERROR') {
                return res.status(400).json({ error: parts[1] });
            }
            if (parts[0] === 'ITEM') {
                const prodId = Number(parts[1].trim());
                const newStock = Number(parts[2].trim());
                const prod = products.find(p => p.id === prodId);
                if (prod && !isNaN(newStock)) {
                    prod.stock = newStock;
                }
            }
            if (parts[0] === 'SUMMARY') {
                const cleanNum = (val) => (val || '').replace(/[^\d.,-]/g, '').trim();
                summary = {
                    subtotal: cleanNum(parts[1]),
                    discount: cleanNum(parts[2]),
                    vat: cleanNum(parts[3]),
                    total: cleanNum(parts[4])
                };
            }
        }

        saveProducts(products);

        if (summary) {
            const logEntry = `[${new Date().toISOString()}] Subtotal: ${summary.subtotal} | Discount: ${summary.discount} | VAT: ${summary.vat} | Total: ${summary.total}\n`;
            try {
                fs.appendFileSync(ordersLogFile, logEntry);
            } catch (e) {
                console.error('Failed to append orders.log:', e.message);
            }
        }

        res.json({ summary: summary });
    });
});

app.listen(3000, () => {
    console.log('Server running on http://localhost:3000');
});