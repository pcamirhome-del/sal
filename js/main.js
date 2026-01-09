// Initialize Application
document.addEventListener('DOMContentLoaded', () => {
    // Load state and mock data if empty
    if (State.getProducts().length === 0) {
        // Seed some data
        State.addProduct({ code: 'TSH-001', name: 'تي شيرت قطن', price: 250, sizes: 'M, L, XL', colors: 'red, black', stock: 50 });
        State.addProduct({ code: 'JNS-002', name: 'جينز رجالي', price: 450, sizes: '30, 32, 34', colors: 'blue', stock: 20 });
    }

    // Apply custom user code
    try {
        const customCode = localStorage.getItem(State.KEYS.CUSTOM_CODE);
        if (customCode) {
            // Function constructor is safer than direct eval in strict mode, but still powerful
            new Function(customCode)();
            console.log("Custom code executed.");
        }
    } catch (e) {
        console.error("Custom Code Error:", e);
    }

    UI.init();
});

// Global Event Handlers (Exposed to Window for HTML onclick attributes)

window.router = (view) => UI.router(view);

window.saveSettings = () => {
    const s = {
        appName: document.getElementById('setting-app-name').value,
        whatsapp: document.getElementById('setting-whatsapp').value,
        apiKey: document.getElementById('setting-apikey').value,
        theme: 'dark'
    };
    State.saveSettings(s);
    UI.showToast('تم حفظ الإعدادات بنجاح', 'success');
    UI.populateSettings(); // refresh view
};

window.renderProductForm = () => {
    // Simple prompt flow for manual add (could be a modal, but confirm/prompt is easiest for pure JS)
    const name = prompt("اسم المنتج:");
    if (!name) return;
    const price = prompt("السعر:");
    const code = prompt("كود المنتج:");

    State.addProduct({
        code: code || 'N/A',
        name,
        price: Number(price) || 0,
        sizes: 'All',
        colors: '',
        stock: 10
    });
    UI.renderProductsTable();
    UI.showToast('تم إضافة المنتج', 'success');
};

window.handleChatSubmit = async (e) => {
    e.preventDefault();
    const input = document.getElementById('chat-input');
    const msg = input.value.trim();
    if (!msg) return;

    // Render User Msg
    const container = document.getElementById('chat-messages');
    container.innerHTML += `
        <div class="msg-user max-w-[80%] ml-auto animate-fade-in-up">
            <div class="bg-primary text-white p-3 rounded-2xl rounded-tr-none shadow-md">
                <p class="text-sm">${msg}</p>
            </div>
            <span class="text-[10px] text-gray-500 mt-1 block text-right">العميل</span>
        </div>
    `;
    input.value = '';
    container.scrollTop = container.scrollHeight;

    // Show Typing
    const typingId = 'typing-' + Date.now();
    container.innerHTML += `
        <div id="${typingId}" class="msg-bot max-w-[80%] mr-auto flex items-center gap-1 bg-gray-800 p-3 rounded-xl border border-white/5">
            <span class="w-2 h-2 bg-gray-500 rounded-full animate-bounce"></span>
            <span class="w-2 h-2 bg-gray-500 rounded-full animate-bounce delay-75"></span>
            <span class="w-2 h-2 bg-gray-500 rounded-full animate-bounce delay-150"></span>
        </div>
    `;
    container.scrollTop = container.scrollHeight;

    // Call AI
    const response = await AI.sendMessage(msg);

    // Remove typing
    document.getElementById(typingId).remove();

    // Render Bot Msg
    // Parse Markdown to HTML
    const htmlContent = marked.parse(response);
    container.innerHTML += `
        <div class="msg-bot max-w-[80%] mr-auto animate-fade-in-up">
            <div class="bg-gray-800 p-3 rounded-2xl rounded-tl-none border border-white/5 shadow-md prose prose-invert prose-sm">
                ${htmlContent}
            </div>
            <span class="text-[10px] text-gray-500 mt-1 block">AI Assistant</span>
        </div>
    `;
    container.scrollTop = container.scrollHeight;
};

// Developer
window.checkDevAuth = () => {
    const pw = document.getElementById('dev-password').value;
    if (pw === 'admin') {
        document.getElementById('dev-login').classList.add('hidden');
        document.getElementById('dev-panel').classList.remove('hidden');
        UI.showToast('تم تسجيل الدخول كمسؤول', 'success');
    } else {
        UI.showToast('كلمة المرور غير صحيحة', 'error');
    }
};

window.logoutDev = () => {
    document.getElementById('dev-login').classList.remove('hidden');
    document.getElementById('dev-panel').classList.add('hidden');
    document.getElementById('dev-password').value = '';
};

window.runCode = () => {
    const code = document.getElementById('code-editor').value;
    // Save
    localStorage.setItem(State.KEYS.CUSTOM_CODE, code);

    // Run
    try {
        new Function(code)();
        UI.showToast('تم تنفيذ الكود وحفظه بنجاح', 'success');
    } catch (e) {
        alert(e);
    }
};

// Helpers
window.togglePasswordVisibility = (id) => {
    const el = document.getElementById(id);
    el.type = el.type === 'password' ? 'text' : 'password';
};

window.addGovPrice = () => UI.addGovPrice();
window.ai = AI; // expose for reset

// Filter Buttons Logic
document.querySelectorAll('.filter-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
        document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
        e.target.classList.add('active');
        UI.renderOrders(e.target.dataset.filter);
    });
});
