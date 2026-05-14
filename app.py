# app.py - Main Flask Application
import json
import os
from datetime import datetime
from flask import Flask, jsonify, request, render_template
from flask_cors import CORS

app = Flask(__name__)
CORS(app)

# Database file paths
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
PRODUCTS_FILE = os.path.join(BASE_DIR, 'database', 'products.json')
CART_FILE = os.path.join(BASE_DIR, 'database', 'cart.json')
ORDERS_FILE = os.path.join(BASE_DIR, 'database', 'orders.json')

# Default products data
DEFAULT_PRODUCTS = [
    {"id": 1, "name": "Gada Smart LED TV 43\"", "description": "4K Ultra HD, Dolby Audio, Voice Remote", "price": 28999, "oldPrice": 35999, "icon": "fa-tv", "stock": 10},
    {"id": 2, "name": "Bhide's Choice Mixer Grinder", "description": "750W, 3 jars, 2 year warranty", "price": 3499, "oldPrice": 4999, "icon": "fa-blender", "stock": 25},
    {"id": 3, "name": "Sundar Air Purifier", "description": "HEPA filter, removes 99% pollutants", "price": 12499, "oldPrice": 18999, "icon": "fa-wind", "stock": 8},
    {"id": 4, "name": "Tapu Sena Gaming Headset", "description": "7.1 Surround, RGB Lights, Noise Isolating", "price": 2599, "oldPrice": 3999, "icon": "fa-headphones", "stock": 40},
    {"id": 5, "name": "Jetha Power Bank 20000mAh", "description": "Fast charging, dual output, LED indicator", "price": 1899, "oldPrice": 2999, "icon": "fa-battery-full", "stock": 50},
    {"id": 6, "name": "Gada Home Bluetooth Speaker", "description": "20W bass, IPX7 waterproof, TWS", "price": 3999, "oldPrice": 5999, "icon": "fa-music", "stock": 30}
]

def load_data(file_path, default_data):
    """Load data from JSON file, create with defaults if not exists"""
    if not os.path.exists(file_path):
        with open(file_path, 'w') as f:
            json.dump(default_data, f, indent=2)
        return default_data
    with open(file_path, 'r') as f:
        return json.load(f)

def save_data(file_path, data):
    """Save data to JSON file"""
    with open(file_path, 'w') as f:
        json.dump(data, f, indent=2)

# API Routes
@app.route('/api/products', methods=['GET'])
def get_products():
    """Get all products"""
    products = load_data(PRODUCTS_FILE, DEFAULT_PRODUCTS)
    return jsonify({"success": True, "products": products})

@app.route('/api/cart', methods=['GET'])
def get_cart():
    """Get current cart"""
    cart = load_data(CART_FILE, [])
    return jsonify({"success": True, "cart": cart})

@app.route('/api/cart/add', methods=['POST'])
def add_to_cart():
    """Add item to cart"""
    data = request.json
    product_id = data.get('product_id')
    quantity = data.get('quantity', 1)
    
    products = load_data(PRODUCTS_FILE, DEFAULT_PRODUCTS)
    product = next((p for p in products if p['id'] == product_id), None)
    
    if not product:
        return jsonify({"success": False, "error": "Product not found"}), 404
    
    if product['stock'] < quantity:
        return jsonify({"success": False, "error": f"Only {product['stock']} items in stock"}), 400
    
    cart = load_data(CART_FILE, [])
    existing = next((item for item in cart if item['product_id'] == product_id), None)
    
    if existing:
        if product['stock'] < existing['quantity'] + quantity:
            return jsonify({"success": False, "error": "Not enough stock"}), 400
        existing['quantity'] += quantity
    else:
        cart.append({
            'product_id': product_id,
            'name': product['name'],
            'price': product['price'],
            'quantity': quantity,
            'icon': product['icon']
        })
    
    save_data(CART_FILE, cart)
    return jsonify({"success": True, "message": f"{product['name']} added to cart", "cart": cart})

@app.route('/api/cart/update', methods=['PUT'])
def update_cart_item():
    """Update cart item quantity"""
    data = request.json
    product_id = data.get('product_id')
    quantity = data.get('quantity')
    
    products = load_data(PRODUCTS_FILE, DEFAULT_PRODUCTS)
    product = next((p for p in products if p['id'] == product_id), None)
    
    if product and quantity > product['stock']:
        return jsonify({"success": False, "error": f"Only {product['stock']} items available"}), 400
    
    cart = load_data(CART_FILE, [])
    for item in cart:
        if item['product_id'] == product_id:
            if quantity <= 0:
                cart.remove(item)
            else:
                item['quantity'] = quantity
            break
    
    save_data(CART_FILE, cart)
    return jsonify({"success": True, "cart": cart})

@app.route('/api/cart/remove', methods=['DELETE'])
def remove_from_cart():
    """Remove item from cart"""
    data = request.json
    product_id = data.get('product_id')
    
    cart = load_data(CART_FILE, [])
    cart = [item for item in cart if item['product_id'] != product_id]
    save_data(CART_FILE, cart)
    
    return jsonify({"success": True, "message": "Item removed", "cart": cart})

@app.route('/api/cart/clear', methods=['DELETE'])
def clear_cart():
    """Clear entire cart"""
    save_data(CART_FILE, [])
    return jsonify({"success": True, "message": "Cart cleared"})

@app.route('/api/checkout', methods=['POST'])
def checkout():
    """Place order and clear cart"""
    cart = load_data(CART_FILE, [])
    
    if not cart:
        return jsonify({"success": False, "error": "Cart is empty"}), 400
    
    # Update product stock
    products = load_data(PRODUCTS_FILE, DEFAULT_PRODUCTS)
    for item in cart:
        product = next((p for p in products if p['id'] == item['product_id']), None)
        if product:
            product['stock'] -= item['quantity']
    
    # Save order
    orders = load_data(ORDERS_FILE, [])
    order = {
        'id': len(orders) + 1,
        'date': datetime.now().isoformat(),
        'items': cart.copy(),
        'total': sum(item['price'] * item['quantity'] for item in cart),
        'status': 'confirmed'
    }
    orders.append(order)
    save_data(ORDERS_FILE, orders)
    save_data(PRODUCTS_FILE, products)
    
    # Clear cart
    save_data(CART_FILE, [])
    
    return jsonify({"success": True, "message": "Order placed successfully!", "order": order})

@app.route('/api/orders', methods=['GET'])
def get_orders():
    """Get all orders"""
    orders = load_data(ORDERS_FILE, [])
    return jsonify({"success": True, "orders": orders})

@app.route('/')
def index():
    """Serve the main page"""
    return render_template('index.html')

if __name__ == '__main__':
    print("=" * 50)
    print("🛒 JETHALAL GADA ELECTRONICS - BACKEND STARTED")
    print("=" * 50)
    print(f"📍 Server running at: http://localhost:5000")
    print(f"📁 Data files: database/products.json, database/cart.json, database/orders.json")
    print("=" * 50)
    app.run(host='0.0.0.0', port=5000, debug=True)