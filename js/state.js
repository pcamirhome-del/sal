const State = {
    // Keys
    KEYS: {
        PRODUCTS: 'autosales_products',
        ORDERS: 'autosales_orders',
        SETTINGS: 'autosales_settings',
        DELIVERY: 'autosales_delivery',
        CUSTOM_CODE: 'autosales_custom_code'
    },

    // Defaults
    defaults: {
        settings: {
            appName: 'AutoSales AI',
            whatsapp: '',
            apiKey: 'AIzaSyDmk833NyNbDoU_rT_qzV7ZcBEgv8XMzzY', // Pre-filled as requested (safely stored in client for this demo logic)
            theme: 'dark'
        },
        delivery: [
            { id: 1, name: 'القاهرة', price: 50 },
            { id: 2, name: 'الجيزة', price: 50 },
            { id: 3, name: 'الاسكندرية', price: 75 },
            { id: 4, name: 'الصعيد', price: 100 }
        ]
    },

    // Getters / Setters
    get(key, defaultVal) {
        const val = localStorage.getItem(key);
        return val ? JSON.parse(val) : defaultVal;
    },

    set(key, val) {
        localStorage.setItem(key, JSON.stringify(val));
        // Dispatch event for reactivity
        window.dispatchEvent(new CustomEvent('state-change', { detail: { key, val } }));
    },

    // Specific Domain Logic
    getProducts() { return this.get(this.KEYS.PRODUCTS, []); },
    addProduct(product) { 
        const list = this.getProducts();
        product.id = Date.now().toString(36) + Math.random().toString(36).substr(2);
        list.push(product);
        this.set(this.KEYS.PRODUCTS, list);
        return product;
    },
    updateProduct(id, updates) {
        let list = this.getProducts();
        list = list.map(p => p.id === id ? { ...p, ...updates } : p);
        this.set(this.KEYS.PRODUCTS, list);
    },
    deleteProduct(id) {
        let list = this.getProducts();
        list = list.filter(p => p.id !== id);
        this.set(this.KEYS.PRODUCTS, list);
    },

    getOrders() { return this.get(this.KEYS.ORDERS, []); },
    addOrder(order) {
        const list = this.getOrders();
        order.id = 'ORD-' + Date.now().toString().slice(-6);
        order.date = new Date().toISOString();
        order.status = order.status || 'new'; // new, approved, delivered, suspended
        list.unshift(order);
        this.set(this.KEYS.ORDERS, list);
        return order;
    },
    updateOrder(id, status) {
        const list = this.getOrders();
        const order = list.find(o => o.id === id);
        if (order) {
            order.status = status;
            this.set(this.KEYS.ORDERS, list);
        }
    },
    deleteOrder(id) {
        const list = this.getOrders().filter(o => o.id !== id);
        this.set(this.KEYS.ORDERS, list);
    },

    getSettings() { return this.get(this.KEYS.SETTINGS, this.defaults.settings); },
    saveSettings(settings) { this.set(this.KEYS.SETTINGS, settings); },

    getDelivery() { return this.get(this.KEYS.DELIVERY, this.defaults.delivery); },
    updateDelivery(list) { this.set(this.KEYS.DELIVERY, list); },

    // Helpers
    formatCurrency(amount) {
        return new Intl.NumberFormat('ar-EG', { style: 'currency', currency: 'EGP' }).format(amount);
    }
};

// Initialize if empty
if (!localStorage.getItem(State.KEYS.SETTINGS)) {
    State.saveSettings(State.defaults.settings);
}
if (!localStorage.getItem(State.KEYS.DELIVERY)) {
    State.updateDelivery(State.defaults.delivery);
}
