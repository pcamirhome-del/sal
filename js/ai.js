const AI = {
    // Current chat history for the simulator
    history: [],

    // System Prompt Generator
    getSystemPrompt() {
        const products = State.getProducts();
        const productText = products.map(p =>
            `- Code: ${p.code}, Name: ${p.name}, Price: ${p.price} EGP, Sizes: ${p.sizes}, Colors: ${p.colors}, Available: ${p.stock > 0}`
        ).join('\n');

        const delivery = State.getDelivery();
        const deliveryText = delivery.map(d => `${d.name}: ${d.price} EGP`).join(', ');

        return `
            You are a professional, friendly, and intelligent AI Sales Assistant for "${State.getSettings().appName}".
            Your goal is to help customers place orders on WhatsApp.
            
            Key Information:
            - Products Available:
            ${productText}
            
            - Delivery Costs:
            ${deliveryText}
            
            Follow this conversation flow STRICTLY:
            1. First, politely ask the customer for their **Full Address** to calculate shipping.
            2. Once they provide the address, identify the Governorate/Area and quote the specific shipping cost from the list above. If unknown, ask for clarification or invite them to continue.
            3. Then, ask for their **WhatsApp Number** for contact.
            4. Ask for the **Product Details**: Code/Name, Size, and Color.
            5. Check if the product is available in the list. 
               - If yes, calculate Total = Product Price + Shipping.
               - If no, politely say it's unavailable or suggest alternatives.
            6. Summarize the order (Item, Price, Shipping, Total, Address, Phone) and ask for final confirmation.
            7. If they confirm (e.g., "Yes", "OK"), say "Order Confirmed!" and mention they will be contacted.
            
            Style:
            - Speak Arabic naturally and professionally (Egyptian dialect preferred if the user speaks it).
            - Be concise but warm.
            - Use emojis sparingly.
        `;
    },

    async sendMessage(userMessage) {
        const apiKey = State.getSettings().apiKey;
        if (!apiKey) return "Please configure API Key in settings.";

        // Add user message to history
        this.history.push({ role: "user", parts: [{ text: userMessage }] });

        try {
            // Prepare payload
            const systemInstruction = { role: "model", parts: [{ text: this.getSystemPrompt() }] };
            // Gemini doesn't support system prompt in v1beta/models/gemini-pro directly in 'messages' for all endpoints, 
            // but we can prepend it or use the specific system_instruction field if using the latest API.
            // For safety, I'll prepend it as the first context turn if history is empty, or just prepend to the whole flow.
            // Actually, the best way for a single-turn stateless-looking API usage (or simple chat) is to just send the whole history.

            // Let's construct a pure prompt for safety with standard gemini-pro
            let contents = [
                { role: "user", parts: [{ text: this.getSystemPrompt() + "\n\nIMPORTANT: The conversation has started now." }] },
                { role: "model", parts: [{ text: "Understood. I am ready to act as the sales representative. Please introduce the first customer." }] },
                ...this.history
            ];

            const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${apiKey}`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    contents: contents,
                    generationConfig: {
                        temperature: 0.7,
                        maxOutputTokens: 500,
                    }
                })
            });

            const data = await response.json();

            if (data.error) {
                console.error("AI Error:", data.error);
                return "Error: " + data.error.message;
            }

            const botText = data.candidates[0].content.parts[0].text;
            this.history.push({ role: "model", parts: [{ text: botText }] });

            // Check for order completion logic (Simulation of "The AI extracts data")
            // In a real app, we might run a parallel "Analyzer" call.
            // Here, we'll check if the bot said "Order Confirmed" or similar keywords.
            if (botText.includes("تم تأكيد") || botText.includes("confirmed") || botText.includes("Order Confirmed")) {
                this.extractOrderDetails();
            }

            return botText;

        } catch (e) {
            console.error(e);
            return "حدث خطأ في الاتصال بالذكاء الاصطناعي. تأكد من الانترنت ومن المفتاح.";
        }
    },

    async extractOrderDetails() {
        // Run a "Shadow" call to extract JSON
        const apiKey = State.getSettings().apiKey;
        const prompt = `
            Analyze the following conversation history and EXTRACT the final order details into a JSON object.
            Format: { "customerName": "...", "phone": "...", "address": "...", "product": "...", "size": "...", "color": "...", "price": 0, "shipping": 0, "total": 0 }
            If specific info is missing, leave empty string or 0.
            
            Conversation:
            ${JSON.stringify(this.history)}
        `;

        try {
            const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${apiKey}`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    contents: [{ role: "user", parts: [{ text: prompt }] }]
                })
            });
            const data = await response.json();
            const text = data.candidates[0].content.parts[0].text;
            // Clean markdown js code block if present
            const jsonStr = text.replace(/```json/g, '').replace(/```/g, '').trim();
            const orderData = JSON.parse(jsonStr);

            if (orderData.product) { // Basic validation
                State.addOrder({
                    customer: orderData.customerName || "عميل واتساب",
                    phone: orderData.phone,
                    address: orderData.address,
                    details: `${orderData.product} (${orderData.size}, ${orderData.color})`,
                    total: orderData.total,
                    status: 'new'
                });

                // Notify UI
                UI.showToast("تم استخراج طلب جديد تلقائياً!", "success");
                UI.updateBadges();
            }

        } catch (e) {
            console.error("Failed to extract order JSON", e);
        }
    },

    resetSession() {
        this.history = [];
        return this.sendMessage("مرحباً"); // Start fresh
    }
};
