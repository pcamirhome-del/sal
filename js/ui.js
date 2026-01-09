const UI = {
    init() {
        this.renderProductsTable();
        this.renderOrders();
        this.populateSettings();
        this.updateBadges();
        this.setupExcelListener();
        this.initConnection();
        this.loadCustomCode(); // Display current custom code
    },

    // Navigation
    router(viewId) {
        document.querySelectorAll('.view').forEach(el => el.classList.add('hidden'));
        document.querySelectorAll('.view').forEach(el => el.classList.remove('active'));
        document.getElementById(`view-${viewId}`).classList.remove('hidden');
        // Trigger reflow for animation
        void document.getElementById(`view-${viewId}`).offsetWidth;
        document.getElementById(`view-${viewId}`).classList.add('active');

        document.querySelectorAll('.nav-item').forEach(el => el.classList.remove('active'));
        // Find button that calls this router
        const btn = Array.from(document.querySelectorAll('.nav-item')).find(b => b.getAttribute('onclick').includes(viewId));
        if (btn) btn.classList.add('active');

        const titles = {
            'dashboard': 'لوحة التحكم',
            'orders': 'إدارة الطلبات',
            'products': 'المنتجات والمخزون',
            'chat-sim': 'AI Chat Simulator',
            'settings': 'الإعدادات العامة',
            'delivery': 'أسعار الشحن',
            'developer': 'Developer Console'
        };
        document.getElementById('page-title').innerText = titles[viewId] || 'AutoSales AI';
    },

    showToast(msg, type = 'info') {
        const container = document.getElementById('toast-container');
        const el = document.createElement('div');
        const colors = {
            'info': 'bg-blue-600',
            'success': 'bg-green-600',
            'error': 'bg-red-600'
        };
        el.className = `${colors[type]} text-white px-6 py-4 rounded-xl shadow-2xl flex items-center gap-3 transform translate-y-10 opacity-0 transition-all duration-300`;
        el.innerHTML = `
            <i data-lucide="${type === 'success' ? 'check-circle' : 'info'}" class="w-5 h-5"></i>
            <span>${msg}</span>
        `;
        container.appendChild(el);
        lucide.createIcons();

        // Animate in
        requestAnimationFrame(() => {
            el.classList.remove('translate-y-10', 'opacity-0');
        });

        setTimeout(() => {
            el.classList.add('translate-y-10', 'opacity-0');
            setTimeout(() => el.remove(), 300);
        }, 3000);
    },

    // Products
    renderProductsTable() {
        const list = State.getProducts();
        const tbody = document.getElementById('products-list-body');
        tbody.innerHTML = list.map(p => `
            <tr class="hover:bg-white/5 transition-colors">
                <td class="p-4 font-mono text-sm text-gray-400">${p.code || '-'}</td>
                <td class="p-4 font-bold">${p.name}</td>
                <td class="p-4 text-green-400">${p.price} ج.م</td>
                <td class="p-4 text-sm bg-white/5 rounded m-1 inline-block">${p.sizes}</td>
                <td class="p-4">
                    <div class="flex gap-1">
                        ${(p.colors || '').split(',').map(c => `<span class="w-4 h-4 rounded-full border border-white/20" style="background:${c.trim()}"></span>`).join('')}
                    </div>
                </td>
                <td class="p-4">
                    <span class="px-2 py-1 rounded-lg text-xs ${p.stock > 0 ? 'bg-green-500/20 text-green-400' : 'bg-red-500/20 text-red-400'}">
                        ${p.stock > 0 ? 'متوفر' : 'نفذ'}
                    </span>
                </td>
                <td class="p-4 flex gap-2">
                    <button onclick="UI.deleteProduct('${p.id}')" class="text-red-400 hover:bg-red-500/10 p-2 rounded-lg transition"><i data-lucide="trash-2" class="w-4 h-4"></i></button>
                    <button onclick="UI.editProduct('${p.id}')" class="text-blue-400 hover:bg-blue-500/10 p-2 rounded-lg transition"><i data-lucide="edit-3" class="w-4 h-4"></i></button>
                </td>
            </tr>
        `).join('');

        document.getElementById('dashboard-products-count').innerText = list.length;
        lucide.createIcons();
    },

    deleteProduct(id) {
        if (confirm('حذف المنتج؟')) {
            State.deleteProduct(id);
            this.renderProductsTable();
            this.showToast('تم حذف المنتج', 'success');
        }
    },

    // Excel Handler
    setupExcelListener() {
        document.getElementById('excel-upload').addEventListener('change', (e) => {
            const file = e.target.files[0];
            if (!file) return;

            const reader = new FileReader();
            reader.onload = (evt) => {
                const data = new Uint8Array(evt.target.result);
                const workbook = XLSX.read(data, { type: 'array' });
                const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
                const jsonData = XLSX.utils.sheet_to_json(firstSheet);

                // Map fields loosely
                let addedCount = 0;
                jsonData.forEach(row => {
                    State.addProduct({
                        code: row['Code'] || row['كود'] || 'GEN-' + Math.floor(Math.random() * 1000),
                        name: row['Name'] || row['اسم الصنف'] || row['الاسم'] || 'Unknown',
                        price: row['Price'] || row['السعر'] || 0,
                        sizes: row['Sizes'] || row['المقاسات'] || 'One Size',
                        colors: row['Colors'] || row['الالوان'] || '',
                        deliveryCost: row['Shipping'] || 0,
                        stock: 10 // Default
                    });
                    addedCount++;
                });

                this.renderProductsTable();
                this.showToast(`تم استيراد ${addedCount} منتج بنجاح`, 'success');
            };
            reader.readAsArrayBuffer(file);
        });
    },

    // Orders
    renderOrders(filter = 'all') {
        let orders = State.getOrders();
        if (filter !== 'all') {
            orders = orders.filter(o => o.status === filter);
        }

        const container = document.getElementById('orders-grid');
        container.innerHTML = orders.map(o => `
            <div class="card p-5 relative group hover:border-primary/50 transition-all">
                <div class="flex justify-between items-start mb-4">
                    <div>
                        <h4 class="font-bold text-lg">${o.customer}</h4>
                        <p class="text-xs text-gray-400">${new Date(o.date).toLocaleDateString()}</p>
                    </div>
                    <span class="px-2 py-1 rounded text-xs font-bold uppercase
                        ${o.status === 'new' ? 'bg-blue-500/20 text-blue-400' :
                o.status === 'approved' ? 'bg-green-500/20 text-green-400' :
                    o.status === 'delivered' ? 'bg-gray-500/20 text-gray-400' : 'bg-red-500/20 text-red-500'}">
                        ${o.status.toUpperCase()}
                    </span>
                </div>
                
                <div class="space-y-2 text-sm text-gray-300 mb-4">
                    <p class="flex items-center gap-2"><i data-lucide="phone" class="w-3 h-3"></i> ${o.phone || '---'}</p>
                    <p class="flex items-center gap-2"><i data-lucide="map-pin" class="w-3 h-3"></i> ${o.address || '---'}</p>
                    <p class="flex items-center gap-2"><i data-lucide="package" class="w-3 h-3"></i> ${o.details || '---'}</p>
                </div>

                <div class="flex justify-between items-center border-t border-white/10 pt-4">
                    <span class="font-bold text-lg text-white">${State.formatCurrency(o.total || 0)}</span>
                    <div class="flex gap-2">
                        <button onclick="UI.updateOrder('${o.id}', 'approved')" class="p-2 bg-green-500/10 text-green-400 rounded hover:bg-green-500/20" title="Approve"><i data-lucide="check" class="w-4 h-4"></i></button>
                        <button onclick="UI.updateOrder('${o.id}', 'delivered')" class="p-2 bg-gray-500/10 text-gray-400 rounded hover:bg-gray-500/20" title="Mark Delivered"><i data-lucide="archive" class="w-4 h-4"></i></button>
                        <button onclick="UI.deleteOrder('${o.id}')" class="p-2 bg-red-500/10 text-red-400 rounded hover:bg-red-500/20" title="Delete"><i data-lucide="trash" class="w-4 h-4"></i></button>
                    </div>
                </div>
            </div>
        `).join('');
        lucide.createIcons();
    },

    updateOrder(id, status) {
        State.updateOrder(id, status);
        this.renderOrders(); // Re-render current view
        this.updateBadges();
        this.showToast(`تم تغيير حالة الطلب إلى ${status}`, 'success');
    },

    deleteOrder(id) {
        if (confirm('هل أنت متأكد؟')) {
            State.deleteOrder(id);
            this.renderOrders();
            this.updateBadges();
        }
    },

    updateBadges() {
        const newCount = State.getOrders().filter(o => o.status === 'new').length;
        document.getElementById('order-badge').innerText = newCount;
        document.getElementById('dashboard-total-orders').innerText = State.getOrders().length;

        const sales = State.getOrders()
            .filter(o => o.status === 'approved' || o.status === 'delivered')
            .reduce((sum, o) => sum + (Number(o.total) || 0), 0);
        document.getElementById('dashboard-sales-val').innerText = State.formatCurrency(sales);
    },

    // Settings
    populateSettings() {
        const s = State.getSettings();
        document.getElementById('setting-app-name').value = s.appName;
        document.getElementById('setting-whatsapp').value = s.whatsapp;
        document.getElementById('setting-apikey').value = s.apiKey;
        document.getElementById('program-name').innerText = s.appName;

        // Delivery
        this.renderDeliveryTable();
    },

    renderDeliveryTable() {
        const list = State.getDelivery();
        const tbody = document.getElementById('delivery-list');
        tbody.innerHTML = list.map(d => `
            <tr>
                <td class="p-3">${d.name}</td>
                <td class="p-3 font-bold text-green-400">${d.price} ج.م</td>
                <td class="p-3 text-right">
                    <button onclick="UI.removeGov(${d.id})" class="text-red-400 hover:text-red-300"><i data-lucide="x"></i></button>
                </td>
            </tr>
        `).join('');

        // Populate select
        const govs = ["الاسكندرية", "الاسماعيلية", "اسوان", "اسيوط", "الاقصر", "البحر الاحمر", "البحيرة", "بني سويف", "بورسعيد", "جنوب سيناء", "الجيزة", "الدقهلية", "دمياط", "سوهاج", "السويس", "الشرقية", "شمال سيناء", "الغربية", "الفيوم", "القاهرة", "القليوبية", "قنا", "كفر الشيخ", "مطروح", "المنوفية", "المنيا", "الوادي الجديد"];
        const select = document.getElementById('gov-select');
        select.innerHTML = '<option value="" disabled selected>اختر محافظة</option>' + govs.map(g => `<option value="${g}">${g}</option>`).join('');
        lucide.createIcons();
    },

    addGovPrice() {
        const name = document.getElementById('gov-select').value;
        const price = document.getElementById('gov-price').value;
        if (name && price) {
            let list = State.getDelivery();
            // Remove existing if any to avoid dupes
            list = list.filter(d => d.name !== name);
            list.push({ id: Date.now(), name, price });
            State.updateDelivery(list);
            this.renderDeliveryTable();
            document.getElementById('gov-price').value = '';
        }
    },

    removeGov(id) {
        let list = State.getDelivery();
        list = list.filter(d => d.id !== id);
        State.updateDelivery(list);
        this.renderDeliveryTable();
    },

    // WhatsApp Connection
    initConnection() {
        const isConnected = localStorage.getItem('whatsapp_connected') === 'true';
        this.updateConnectionUI(isConnected);
    },

    simulateConnection() {
        // Show scan effect
        const qrImg = document.getElementById('qr-code-img');
        const successOverlay = document.getElementById('qr-success');

        qrImg.style.opacity = '0.2';
        setTimeout(() => {
            successOverlay.classList.remove('opacity-0');

            setTimeout(() => {
                localStorage.setItem('whatsapp_connected', 'true');
                this.updateConnectionUI(true);
                this.showToast('تم ربط الجهاز بنجاح', 'success');
                // Reset view state for next time
                setTimeout(() => {
                    qrImg.style.opacity = '1';
                    successOverlay.classList.add('opacity-0');
                }, 1000);
            }, 1500);
        }, 500);
    },

    disconnectWhatsApp() {
        if (confirm('هل تريد قطع الاتصال؟')) {
            localStorage.setItem('whatsapp_connected', 'false');
            this.updateConnectionUI(false);
            this.showToast('تم قطع الاتصال', 'info');
        }
    },

    updateConnectionUI(connected) {
        // Sidebar indicator
        const indicator = document.getElementById('conn-indicator');
        if (indicator) {
            indicator.className = `w-2 h-2 rounded-full ml-auto ${connected ? 'bg-green-500 animate-pulse' : 'bg-gray-500'}`;
        }

        // Connection View State
        const qrContainer = document.querySelector('#view-connection .relative'); // Image container
        const steps = document.getElementById('connection-steps');
        const statusPanel = document.getElementById('connected-status');

        if (connected) {
            if (qrContainer) qrContainer.classList.add('hidden');
            if (steps) steps.classList.add('hidden');
            if (statusPanel) statusPanel.classList.remove('hidden');

            const number = State.getSettings().whatsapp || '+201xxxxxxxxx';
            document.getElementById('connected-number').innerText = number;
        } else {
            if (qrContainer) qrContainer.classList.remove('hidden');
            if (steps) steps.classList.remove('hidden');
            if (statusPanel) statusPanel.classList.add('hidden');
        }
    },

    // Developer
    loadCustomCode() {
        const code = localStorage.getItem(State.KEYS.CUSTOM_CODE) || '';
        document.getElementById('code-editor').value = code;
    }
};

window.UI = UI; // Expose global
