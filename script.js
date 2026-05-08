let MOMS_RATE = 0.25;
let lastOperation = null;

function toggleCountryDropdown() {
    document.getElementById('vatCountrySelect').classList.toggle('open');
}

function selectCountry(option) {
    MOMS_RATE = parseFloat(option.getAttribute('data-value'));
    const flag = option.getAttribute('data-flag');
    const text = option.textContent.trim();
    const pct = Math.round(MOMS_RATE * 100);

    // Update trigger display
    document.getElementById('selectedFlag').src = `https://flagcdn.com/w40/${flag}.png`;
    document.getElementById('selectedCountryText').textContent = text;

    // Update selected state
    document.querySelectorAll('.custom-select-option').forEach(o => o.classList.remove('selected'));
    option.classList.add('selected');

    // Close dropdown
    document.getElementById('vatCountrySelect').classList.remove('open');

    // Update button labels
    document.getElementById('btnAdd').textContent = `Tilf\u00f8j moms (${pct}%)`;
    document.getElementById('btnRemove').textContent = `Fjern moms (${pct}%)`;

    // Update rate label
    document.getElementById('momsRateLabel').textContent = `Moms: ${pct}%`;

    // Update results label
    document.getElementById('momsAmountLabel').textContent = `Moms (${pct}%):`;

    // Recalculate if there's an amount
    updateCalculations();
}

// Close dropdown when clicking outside
document.addEventListener('click', function(e) {
    const select = document.getElementById('vatCountrySelect');
    if (select && !select.contains(e.target)) {
        select.classList.remove('open');
    }
});

// EmailJS Configuration
// To use this feature, you need to:
// 1. Sign up at https://www.emailjs.com/ (free)
// 2. Create an email service
// 3. Create an email template
// 4. Replace these values with your own:
const EMAILJS_PUBLIC_KEY = 'YOUR_PUBLIC_KEY'; // Get from EmailJS dashboard
const EMAILJS_SERVICE_ID = 'YOUR_SERVICE_ID'; // Your email service ID
const EMAILJS_TEMPLATE_ID = 'YOUR_TEMPLATE_ID'; // Your template ID

// PayPal Configuration
// To configure PayPal payments:
// 1. Go to https://www.paypal.com/buttons/
// 2. Create a "Buy Now" button or "Pay Now" button
// 3. Set price to 12 DKK
// 4. Configure return/cancel URLs
// 5. Copy your button ID/hosted_button_id
const PAYPAL_BUTTON_ID = 'H9N5KPE3Q324Q'; // Replace with your PayPal button ID

// Supabase Configuration
// 1. Go to your Supabase project → Settings → API
// 2. Copy your Project URL and anon/public key
const SUPABASE_URL = 'https://amahtrcroniqvslkajja.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImFtYWh0cmNyb25pcXZzbGthamphIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzUxNTM0NzYsImV4cCI6MjA5MDcyOTQ3Nn0.6W4vmnzXeBrROVUeI_y9mcW5osO0RlT3s0lHPliKoNc';

// Initialize EmailJS
if (typeof emailjs !== 'undefined' && EMAILJS_PUBLIC_KEY !== 'YOUR_PUBLIC_KEY') {
    emailjs.init(EMAILJS_PUBLIC_KEY);
}

// Initialize Supabase
let supabaseClient = null;
let currentUser = null;

try {
    if (typeof supabase !== 'undefined' && typeof supabase.createClient === 'function') {
        supabaseClient = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
    } else {
        console.warn('Supabase library not loaded – auth will not work');
    }
} catch (initError) {
    console.error('Failed to initialize Supabase:', initError);
}

// ── Auth UI helpers ──
let authMode = 'login'; // 'login' or 'signup'

function showAuthModal(mode) {
    authMode = mode || 'login';
    const modal = document.getElementById('authModal');
    const title = document.getElementById('authModalTitle');
    const btn = document.getElementById('authSubmitBtn');
    const toggleText = document.getElementById('authToggleText');
    const toggleLink = document.getElementById('authToggleLink');
    const errorEl = document.getElementById('authError');
    errorEl.style.display = 'none';

    if (authMode === 'signup') {
        title.textContent = 'Opret konto';
        btn.textContent = 'Opret konto';
        toggleText.textContent = 'Har du allerede en konto?';
        toggleLink.textContent = 'Log ind';
    } else {
        title.textContent = 'Log ind';
        btn.textContent = 'Log ind';
        toggleText.textContent = 'Har du ikke en konto?';
        toggleLink.textContent = 'Opret konto';
    }
    modal.classList.add('active');
}

function closeAuthModal() {
    document.getElementById('authModal').classList.remove('active');
}

function toggleAuthMode(e) {
    e.preventDefault();
    showAuthModal(authMode === 'login' ? 'signup' : 'login');
}

function showAuthError(msg) {
    const el = document.getElementById('authError');
    el.textContent = msg;
    el.style.display = 'block';
}

async function handleAuthSubmit() {
    if (!supabaseClient) {
        showAuthError('Supabase er ikke konfigureret.');
        return;
    }
    const email = document.getElementById('authEmail').value.trim();
    const password = document.getElementById('authPassword').value;

    if (!email || !password) {
        showAuthError('Udfyld venligst email og adgangskode.');
        return;
    }
    if (password.length < 6) {
        showAuthError('Adgangskoden skal være mindst 6 tegn.');
        return;
    }

    const btn = document.getElementById('authSubmitBtn');
    btn.disabled = true;
    btn.textContent = '⏳ Vent...';

    try {
        let result;
        if (authMode === 'signup') {
            result = await supabaseClient.auth.signUp({ email, password });
        } else {
            result = await supabaseClient.auth.signInWithPassword({ email, password });
        }

        if (result.error) throw result.error;

        if (authMode === 'signup' && !result.data.session) {
            // Email confirmation required
            showAuthError('Tjek din email for at bekræfte din konto.');
            btn.disabled = false;
            btn.textContent = authMode === 'signup' ? 'Opret konto' : 'Log ind';
            return;
        }

        closeAuthModal();
    } catch (err) {
        showAuthError(err.message || 'Noget gik galt.');
    } finally {
        btn.disabled = false;
        btn.textContent = authMode === 'signup' ? 'Opret konto' : 'Log ind';
    }
}

async function handleSignOut() {
    if (!supabaseClient) return;
    try {
        await supabaseClient.auth.signOut();
    } catch (err) {
        console.error('Sign-out error:', err);
    }
    // Clear Supabase session from localStorage manually (Edge workaround)
    try {
        var keys = Object.keys(localStorage);
        for (var i = 0; i < keys.length; i++) {
            if (keys[i].startsWith('sb-') && keys[i].endsWith('-auth-token')) {
                localStorage.removeItem(keys[i]);
            }
        }
    } catch (e) { /* localStorage not available */ }
    // Force UI update
    updateAuthUI(null);
    await updateInvoiceCounter();
}

function updateAuthUI(user) {
    currentUser = user;
    const authBar = document.getElementById('authBar');
    const loggedOut = document.getElementById('authLoggedOut');
    const loggedIn = document.getElementById('authLoggedIn');
    const emailSpan = document.getElementById('authUserEmail');
    const invoiceSection = document.getElementById('invoiceSection');

    if (user) {
        authBar.style.display = '';
        loggedOut.style.display = 'none';
        loggedIn.style.display = 'flex';
        emailSpan.textContent = user.email;
    } else {
        authBar.style.display = 'none';
        loggedOut.style.display = 'none';
        loggedIn.style.display = 'none';
        emailSpan.textContent = '';
    }
}

// Wait for Supabase auth to be ready (used by payment return flow)
let authReady = Promise.resolve();

// Listen for auth state changes
if (supabaseClient) {
    authReady = new Promise(function(resolve) {
        supabaseClient.auth.getSession().then(function(result) {
            var session = result && result.data ? result.data.session : null;
            var user = session ? session.user : null;
            updateAuthUI(user);
            resolve();
        }).catch(function(err) {
            console.error('Failed to restore session:', err);
            updateAuthUI(null);
            resolve();
        });
    });

    supabaseClient.auth.onAuthStateChange(function(_event, session) {
        var user = session ? session.user : null;
        updateAuthUI(user);
        updateInvoiceCounter();
        // Credit any pending payment after login
        if (user) {
            tryCreditPendingPayment();
        }
    });
}

function formatCurrency(amount) {
    return new Intl.NumberFormat('da-DK', {
        style: 'currency',
        currency: 'DKK'
    }).format(amount);
}

function updateCalculations() {
    const amount = parseFloat(document.getElementById('amount').value);
    
    if (isNaN(amount) || amount < 0 || amount === 0) {
        document.getElementById('results').style.display = 'none';
        return;
    }

    // Update moms calculation if there was a previous operation
    if (lastOperation === 'add') {
        addMoms();
    } else if (lastOperation === 'remove') {
        removeMoms();
    }
}

function addMoms() {
    const amount = parseFloat(document.getElementById('amount').value);
    
    if (isNaN(amount) || amount < 0) {
        alert('Indtast venligst et gyldigt beløb');
        return;
    }

    lastOperation = 'add';
    const withoutMoms = amount;
    const momsAmount = amount * MOMS_RATE;
    const withMoms = amount + momsAmount;

    displayResults(withoutMoms, momsAmount, withMoms);
}

function removeMoms() {
    const amount = parseFloat(document.getElementById('amount').value);
    
    if (isNaN(amount) || amount < 0) {
        alert('Indtast venligst et gyldigt beløb');
        return;
    }

    lastOperation = 'remove';
    const withMoms = amount;
    const withoutMoms = amount / (1 + MOMS_RATE);
    const momsAmount = amount - withoutMoms;

    displayResults(withoutMoms, momsAmount, withMoms);
}

function displayResults(
    document.getElementById('withoutMoms').textContent = formatCurrency(withoutMoms);
    document.getElementById('momsAmount').textContent = formatCurrency(momsAmount);
    document.getElementById('withMoms').textContent = formatCurrency(withMoms);
    document.getElementById('results').style.display = 'block';
    
    // Update invoice form with calculated amounts
    updateInvoiceAmounts(withoutMoms, withMoms);
    
    // Show VAT badge on invoice section when moms is added
    const vatBadge = document.getElementById('vatBadge');
    if (lastOperation === 'add') {
        vatBadge.textContent = `✓ Moms tilføjet (${Math.round(MOMS_RATE * 100)}%)`;
        vatBadge.style.display = 'inline-flex';
    } else {
        vatBadge.style.display = 'none';
    }
}

function updateInvoiceAmounts(baseAmount, totalAmount) {
    document.getElementById('invoiceBaseAmount').value = baseAmount.toFixed(2);
    document.getElementById('invoiceTotalAmount').value = totalAmount.toFixed(2);
}

// Allow Enter key to add moms
document.getElementById('amount').addEventListener('keypress', function(e) {
    if (e.key === 'Enter') {
        addMoms();
    }
});

// Set default invoice date to today
document.getElementById('invoiceDate').valueAsDate = new Date();

// Invoice counter and payment system
const DAILY_FREE_INVOICES = 2;
const PAID_INVOICES_PACK = 10; // Number of invoices in paid pack
const PACK_PRICE = 12; // kr for 10 invoices

function getTodayKey() {
    return new Date().toISOString().slice(0, 10);
}

function scheduleMidnightCounterRefresh() {
    const now = new Date();
    const nextMidnight = new Date(now);
    nextMidnight.setHours(24, 0, 0, 0);
    const msUntilMidnight = nextMidnight.getTime() - now.getTime();

    setTimeout(async () => {
        await updateInvoiceCounter();
        scheduleMidnightCounterRefresh();
    }, msUntilMidnight);
}

// ── Supabase-backed invoice data ──

async function ensureUserRow() {
    // Make sure a row exists for the current user; create one if not.
    if (!supabaseClient || !currentUser) return null;

    const { data, error } = await supabaseClient
        .from('user_invoices')
        .select('*')
        .eq('user_id', currentUser.id)
        .single();

    if (data) {
        // Reset daily count if it’s a new day
        if (data.daily_date !== getTodayKey()) {
            const { data: updated } = await supabaseClient
                .from('user_invoices')
                .update({ daily_date: getTodayKey(), daily_count: 0, updated_at: new Date().toISOString() })
                .eq('user_id', currentUser.id)
                .select()
                .single();
            return updated || data;
        }
        return data;
    }

    // Row doesn’t exist yet – insert
    const { data: newRow } = await supabaseClient
        .from('user_invoices')
        .insert({ user_id: currentUser.id, daily_date: getTodayKey(), daily_count: 0, paid_remaining: 0 })
        .select()
        .single();
    return newRow;
}

async function getInvoiceData() {
    if (!supabaseClient || !currentUser) {
        return { count: 0, paidPack: 0 };
    }

    const row = await ensureUserRow();
    if (!row) return { count: 0, paidPack: 0 };

    return {
        count: row.daily_count || 0,
        paidPack: row.paid_remaining || 0
    };
}

async function reserveInvoiceSlot() {
    if (!supabaseClient || !currentUser) return false;

    const row = await ensureUserRow();
    if (!row) return false;

    const freeRemaining = DAILY_FREE_INVOICES - (row.daily_count || 0);

    if (freeRemaining > 0) {
        const { error } = await supabaseClient
            .from('user_invoices')
            .update({ daily_count: (row.daily_count || 0) + 1, updated_at: new Date().toISOString() })
            .eq('user_id', currentUser.id);
        if (error) { console.error(error); return false; }
        await updateInvoiceCounter();
        return true;
    }

    if ((row.paid_remaining || 0) > 0) {
        const { error } = await supabaseClient
            .from('user_invoices')
            .update({ paid_remaining: row.paid_remaining - 1, updated_at: new Date().toISOString() })
            .eq('user_id', currentUser.id);
        if (error) { console.error(error); return false; }
        await updateInvoiceCounter();
        return true;
    }

    return false; // no slots left
}

async function addPaidPack(count) {
    if (!supabaseClient || !currentUser) return { paidPack: 0 };

    const row = await ensureUserRow();
    const newPaid = (row?.paid_remaining || 0) + count;

    const { error } = await supabaseClient
        .from('user_invoices')
        .update({ paid_remaining: newPaid, updated_at: new Date().toISOString() })
        .eq('user_id', currentUser.id);

    if (error) throw error;
    return { paidPack: newPaid };
}

async function updateInvoiceCounter() {
    const data = await getInvoiceData();
    const counter = document.getElementById('invoiceCounter');
    if (!counter) return;

    const remaining = DAILY_FREE_INVOICES - (data.count || 0);
    const paidRemaining = data.paidPack || 0;
    
    // Priority: Always show paid invoices if they exist so the user is never confused
    if (paidRemaining > 0) {
        // This shows both your paid balance and your daily free ones
        counter.innerHTML = `✅ Du har <strong>${paidRemaining}</strong> betalte + <strong>${Math.max(0, remaining)}</strong> gratis fakturaer`;
        counter.className = 'invoice-counter paid';
    } else if (remaining > 0) {
        // Standard view for free users
        counter.innerHTML = `🆓 Du har <strong>${remaining}</strong> af ${DAILY_FREE_INVOICES} gratis fakturaer tilbage i dag`;
        counter.className = 'invoice-counter';
    } else {
        // Prompt for payment when everything is used up
        counter.innerHTML = `💳 Gratis fakturaer brugt. Køb <strong>${PAID_INVOICES_PACK} fakturaer for ${PACK_PRICE} kr</strong>`;
        counter.className = 'invoice-counter paid';
    }
}

async function canGenerateInvoice() {
    const data = await getInvoiceData();
    const remaining = DAILY_FREE_INVOICES - (data.count || 0);
    const paidRemaining = data.paidPack || 0;
    return remaining > 0 || paidRemaining > 0;
}

function showPaymentModal() {
    document.getElementById('paymentModal').classList.add('active');
}

function closePaymentModal() {
    document.getElementById('paymentModal').classList.remove('active');
}

async function processPayment(method) {
    try {
        const token = `pay_${Date.now()}_${Math.random().toString(36).slice(2)}`;

        // Save pending payment to localStorage so it survives the PayPal redirect
        localStorage.setItem('pendingPayment', JSON.stringify({
            token,
            amount: PACK_PRICE,
            invoiceCount: PAID_INVOICES_PACK,
            timestamp: Date.now()
        }));

        const siteUrl = window.location.origin + window.location.pathname.replace(/index\.html$/, '');
        const returnUrl = `${siteUrl}?payment=success&token=${encodeURIComponent(token)}`;
        const cancelUrl = `${siteUrl}?payment=cancelled`;

        const paymentUrl = `https://www.paypal.com/ncp/payment/${PAYPAL_BUTTON_ID}`
            + `?return_url=${encodeURIComponent(returnUrl)}`
            + `&cancel_url=${encodeURIComponent(cancelUrl)}`;

        window.location.href = paymentUrl;
    } catch (error) {
        console.error('Payment error:', error);
        alert('Kunne ikke starte betalingen. Prøv igen senere.');
    }
}
async function checkPaymentResult() {
    const urlParams = new URLSearchParams(window.location.search);
    const paymentStatus = urlParams.get('payment');
    const token = urlParams.get('token');

    if (paymentStatus) {
        // Clean the URL immediately so a refresh doesn't re-trigger
        window.history.replaceState({}, document.title, window.location.pathname);

        if (paymentStatus === 'success') {
            // Mark that a payment needs to be credited
            localStorage.setItem('paymentNeedsCredit', 'true');
        } else if (paymentStatus === 'cancelled') {
            localStorage.removeItem('pendingPayment');
            localStorage.removeItem('paymentNeedsCredit');
            alert('Betaling annulleret.');
            closePaymentModal();
            return;
        }
    }

    // Try to credit any pending payment
    await tryCreditPendingPayment();
}

async function tryCreditPendingPayment() {
    const needsCredit = localStorage.getItem('paymentNeedsCredit');
    if (!needsCredit) return;

    // Reliability fix: Get session directly from Supabase in case global vars aren't ready
    const { data: { session } } = await supabaseClient.auth.getSession();
    const user = session ? session.user : null;

    if (!user) {
        console.log('Waiting for login to credit payment...');
        return;
    }

    const raw = localStorage.getItem('pendingPayment');
    const pending = raw ? JSON.parse(raw) : null;
    const paidInvoiceCount = pending ? pending.invoiceCount : PAID_INVOICES_PACK;

    try {
        const result = await addPaidPack(paidInvoiceCount);

        localStorage.removeItem('pendingPayment');
        localStorage.removeItem('paymentNeedsCredit');

        if (typeof closePaymentModal === 'function') closePaymentModal();
        await updateInvoiceCounter();
        alert(`✅ Betaling gennemført! Du har nu ${result.paidPack} betalte fakturaer tilgængelige.`);
    } catch (error) {
        console.error('Payment verification error:', error);
    }
}

// ── Site-wide invoice counter ──

async function fetchSiteTotal() {
    if (!supabaseClient) return 0;
    try {
        const { data } = await supabaseClient
            .from('site_stats')
            .select('total_invoices')
            .eq('id', 1)
            .single();
        return data ? data.total_invoices : 0;
    } catch (e) {
        console.warn('Could not fetch site stats:', e);
        return 0;
    }
}

async function incrementSiteTotal() {
    if (!supabaseClient || !currentUser) return;
    try {
        const current = await fetchSiteTotal();
        await supabaseClient
            .from('site_stats')
            .update({ total_invoices: current + 1 })
            .eq('id', 1);
    } catch (e) {
        console.warn('Could not increment site stats:', e);
    }
}

async function updateSiteCounter() {
    var total = await fetchSiteTotal();
    var el = document.getElementById('siteCounter');
    if (el) {
        el.innerHTML = '📊 <strong>' + total.toLocaleString('da-DK') + '</strong> fakturaer oprettet på siden';
    }
}

// Initialize counters on page load
updateInvoiceCounter();
updateSiteCounter();
scheduleMidnightCounterRefresh();

// Check for payment result on page load — wait for auth to be ready first
window.addEventListener('DOMContentLoaded', async function() {
    await authReady;
    await checkPaymentResult();
    await updateInvoiceCounter();

    // Retry mechanism for stuck pending payments.
    // After a PayPal redirect the Supabase session may not be restored
    // immediately, so we poll until the user is authenticated and the
    // credit has been applied.
    if (supabaseClient && localStorage.getItem('paymentNeedsCredit')) {
        var creditRetryInterval = setInterval(async function() {
            // If the flag was already cleared, stop polling
            if (!localStorage.getItem('paymentNeedsCredit')) {
                clearInterval(creditRetryInterval);
                return;
            }

            // If we still have no user, try refreshing the session
            if (!currentUser) {
                try {
                    var result = await supabaseClient.auth.getSession();
                    var session = result && result.data ? result.data.session : null;
                    if (session && session.user) {
                        updateAuthUI(session.user);
                    }
                } catch (e) {
                    console.warn('Session refresh failed during payment retry:', e);
                }
            }

            if (currentUser) {
                await tryCreditPendingPayment();
                if (!localStorage.getItem('paymentNeedsCredit')) {
                    clearInterval(creditRetryInterval);
                    await updateInvoiceCounter();
                }
            }
        }, 2000); // retry every 2 seconds

        // Stop polling after 30 seconds to avoid infinite loops
        setTimeout(function() { clearInterval(creditRetryInterval); }, 30000);
    }
});

// Invoice generation functions
async function generateInvoice() {
    // Require login
    if (!currentUser) {
        showAuthModal('login');
        return;
    }

    const canGenerate = await canGenerateInvoice();
    if (!canGenerate) {
        showPaymentModal();
        return;
    }

    const invoiceNumber = document.getElementById('invoiceNumber').value;
    const invoiceDate = document.getElementById('invoiceDate').value;
    const companyName = document.getElementById('companyName').value;
    const customerName = document.getElementById('customerName').value;
    const customerEmail = document.getElementById('customerEmail').value;
    const description = document.getElementById('invoiceDescription').value;
    const amount = parseFloat(document.getElementById('amount').value);

    if (!invoiceNumber || !invoiceDate || !companyName || !customerName || !customerEmail || !description) {
        alert('Udfyld venligst alle påkrævede felter (markeret med *)');
        return;
    }

    if (!isValidEmail(customerEmail)) {
        alert('Indtast venligst en gyldig email adresse');
        return;
    }

    if (isNaN(amount) || amount <= 0) {
        alert('Indtast venligst et gyldigt beløb først');
        return;
    }

    const reserved = await reserveInvoiceSlot();
    if (!reserved) {
        showPaymentModal();
        return;
    }

    await incrementSiteTotal();
    updateSiteCounter();
    actuallyGenerateInvoice();
}

function actuallyGenerateInvoice() {
    // Get form values
    const invoiceNumber = document.getElementById('invoiceNumber').value;
    const invoiceDate = document.getElementById('invoiceDate').value;
    const companyName = document.getElementById('companyName').value;
    const companyAddress = document.getElementById('companyAddress').value;
    const companyVAT = document.getElementById('companyVAT').value;
    const companyEmail = document.getElementById('companyEmail').value;
    const customerName = document.getElementById('customerName').value;
    const customerEmail = document.getElementById('customerEmail').value;
    const customerAddress = document.getElementById('customerAddress').value;
    const customerVAT = document.getElementById('customerVAT').value;
    const description = document.getElementById('invoiceDescription').value;
    const paymentDays = parseInt(document.getElementById('paymentDays').value) || 14;
    const accountNumber = document.getElementById('accountNumber').value.trim();

    // Validate required fields
    if (!invoiceNumber || !invoiceDate || !companyName || !customerName || !customerEmail || !description) {
        alert('Udfyld venligst alle påkrævede felter (markeret med *)');
        return;
    }

    // Validate email format
    if (!isValidEmail(customerEmail)) {
        alert('Indtast venligst en gyldig email adresse');
        return;
    }

    // Get amounts from calculation
    const amount = parseFloat(document.getElementById('amount').value);
    if (isNaN(amount) || amount <= 0) {
        alert('Indtast venligst et gyldigt beløb først');
        return;
    }

    // Calculate amounts based on last operation
    let withoutMoms, momsAmount, withMoms;
    if (lastOperation === 'add') {
        withoutMoms = amount;
        momsAmount = amount * MOMS_RATE;
        withMoms = amount + momsAmount;
    } else if (lastOperation === 'remove') {
        withMoms = amount;
        withoutMoms = amount / (1 + MOMS_RATE);
        momsAmount = amount - withoutMoms;
    } else {
        // Default to amount as base price
        withoutMoms = amount;
        momsAmount = amount * MOMS_RATE;
        withMoms = amount + momsAmount;
    }

    // Calculate due date
    const dueDateObj = new Date(invoiceDate);
    dueDateObj.setDate(dueDateObj.getDate() + paymentDays);
    const dueDate = dueDateObj.toLocaleDateString('da-DK');
    const formattedInvoiceDate = new Date(invoiceDate).toLocaleDateString('da-DK');

    // Generate invoice HTML
    const invoiceHTML = `
        <h2>FAKTURA</h2>
        
        <div class="invoice-meta">
            <div class="invoice-meta-item">
                <strong>Fakturanummer:</strong>
                <span>${invoiceNumber}</span>
            </div>
            <div class="invoice-meta-item">
                <strong>Dato:</strong>
                <span>${formattedInvoiceDate}</span>
            </div>
            <div class="invoice-meta-item">
                <strong>Betalingsfrist:</strong>
                <span>${paymentDays} dage</span>
            </div>
            <div class="invoice-meta-item">
                <strong>Forfaldsdato:</strong>
                <span>${dueDate}</span>
            </div>
        </div>

        <div class="invoice-header">
            <div class="invoice-header-section">
                <h4>Fra:</h4>
                <p><strong>${companyName}</strong></p>
                ${companyAddress ? '<p>' + companyAddress.replace(/\n/g, '<br>') + '</p>' : ''}
                ${companyVAT ? '<p>CVR: ' + companyVAT + '</p>' : ''}
                ${companyEmail ? '<p>Email: ' + companyEmail + '</p>' : ''}
            </div>
            <div class="invoice-header-section">
                <h4>Til:</h4>
                <p><strong>${customerName}</strong></p>
                ${customerAddress ? '<p>' + customerAddress.replace(/\n/g, '<br>') + '</p>' : ''}
                ${customerVAT ? '<p>CVR: ' + customerVAT + '</p>' : ''}
                <p>Email: ${customerEmail}</p>
            </div>
        </div>

        <div class="invoice-details">
            <table>
                <thead>
                    <tr>
                        <th>Beskrivelse</th>
                        <th style="text-align: right;">Beløb</th>
                    </tr>
                </thead>
                <tbody>
                    <tr>
                        <td>${description}</td>
                        <td style="text-align: right;">${formatCurrency(withoutMoms)}</td>
                    </tr>
                </tbody>
            </table>
        </div>

        <div class="invoice-total">
            <div class="invoice-total-row">
                <span>Subtotal:</span>
                <span>${formatCurrency(withoutMoms)}</span>
            </div>
            <div class="invoice-total-row">
                <span>Moms (${Math.round(MOMS_RATE * 100)}%):</span>
                <span>${formatCurrency(momsAmount)}</span>
            </div>
            <div class="invoice-total-row final">
                <span>I alt at betale:</span>
                <span>${formatCurrency(withMoms)}</span>
            </div>
        </div>

        ${accountNumber && accountNumber.length > 0 ? `
        <div class="invoice-footer">
            <p><strong>Betalingsoplysninger:</strong></p>
            <p>Kontonummer: ${accountNumber}</p>
            <p>Beløb: ${formatCurrency(withMoms)}</p>
        </div>
        ` : ''}
        
        <div class="invoice-footer">
            <p>Venligst betal inden forfaldsdatoen. Ved for sen betaling kan der tilkomme rykkergebyr.</p>
            <p>Tak for din forretning!</p>
        </div>
    `;

    // Display invoice
    document.getElementById('invoicePreview').innerHTML = invoiceHTML;
    document.getElementById('invoicePreview').style.display = 'block';
    document.getElementById('copyInvoiceBtn').style.display = 'block';
    document.getElementById('sendInvoiceBtn').style.display = 'block';

    // Scroll to invoice
    document.getElementById('invoicePreview').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

// Email validation helper
function isValidEmail(email) {
    const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return re.test(email);
}

async function copyInvoiceToEmail() {
    const customerEmail = document.getElementById('customerEmail').value;
    const invoiceNumber = document.getElementById('invoiceNumber').value;
    const companyName = document.getElementById('companyName').value;
    const customerName = document.getElementById('customerName').value;
    
    // Check if EmailJS is configured
    if (typeof emailjs === 'undefined' || EMAILJS_PUBLIC_KEY === 'YOUR_PUBLIC_KEY') {
        // Fallback to manual method
        sendEmailManually();
        return;
    }
    
    // Generate the PDF
    const doc = generatePDFDocument();
    
    if (!doc) {
        alert('Kunne ikke generere PDF. Prøv venligst igen.');
        return;
    }
    
    // Get the PDF as base64
    const pdfBase64 = doc.output('datauristring').split(',')[1];
    const filename = `Faktura_${invoiceNumber.replace(/[^a-zA-Z0-9]/g, '_')}.pdf`;
    
    // Get amounts for email
    const amount = parseFloat(document.getElementById('amount').value);
    let withoutMoms, momsAmount, withMoms;
    
    if (lastOperation === 'add') {
        withoutMoms = amount;
        momsAmount = amount * MOMS_RATE;
        withMoms = amount + momsAmount;
    } else if (lastOperation === 'remove') {
        withMoms = amount;
        withoutMoms = amount / (1 + MOMS_RATE);
        momsAmount = amount - withoutMoms;
    } else {
        withoutMoms = amount;
        momsAmount = amount * MOMS_RATE;
        withMoms = amount + momsAmount;
    }
    
    const invoiceDate = document.getElementById('invoiceDate').value;
    const formattedInvoiceDate = new Date(invoiceDate).toLocaleDateString('da-DK');
    const paymentDays = parseInt(document.getElementById('paymentDays').value) || 14;
    const dueDateObj = new Date(invoiceDate);
    dueDateObj.setDate(dueDateObj.getDate() + paymentDays);
    const dueDate = dueDateObj.toLocaleDateString('da-DK');

    // Prepare email parameters
    const templateParams = {
        to_email: customerEmail,
        to_name: customerName,
        from_name: companyName,
        subject: `Faktura ${invoiceNumber} fra ${companyName}`,
        invoice_number: invoiceNumber,
        invoice_date: formattedInvoiceDate,
        due_date: dueDate,
        total_amount: withMoms.toFixed(2),
        message: `Vedlagt finder du faktura ${invoiceNumber}.`,
        attachment: pdfBase64,
        filename: filename
    };

    try {
        // Show loading message
        const sendButton = document.getElementById('copyInvoiceBtn');
        const originalText = sendButton.textContent;
        sendButton.disabled = true;
        sendButton.textContent = '📤 Sender email...';
        
        // Send email with attachment
        await emailjs.send(EMAILJS_SERVICE_ID, EMAILJS_TEMPLATE_ID, templateParams);
        
        sendButton.disabled = false;
        sendButton.textContent = originalText;
        
        alert(`✅ Fakturaen er sendt til ${customerEmail}!\n\nPDF-filen blev automatisk vedhæftet til emailen.`);
    } catch (error) {
        console.error('Email send error:', error);
        sendButton.disabled = false;
        sendButton.textContent = originalText;
        
        // Fallback to manual method
        if (confirm('❌ Kunne ikke sende email automatisk.\n\nVil du åbne din email-klient i stedet?')) {
            sendEmailManually();
        }
    }
}

function sendEmailManually() {
    const customerEmail = document.getElementById('customerEmail').value;
    const invoiceNumber = document.getElementById('invoiceNumber').value;
    const companyName = document.getElementById('companyName').value;
    const customerName = document.getElementById('customerName').value;
    
    // Generate the PDF
    const doc = generatePDFDocument();
    
    if (!doc) {
        alert('Kunne ikke generere PDF. Prøv venligst igen.');
        return;
    }
    
    // Download the PDF
    const filename = `Faktura_${invoiceNumber.replace(/[^a-zA-Z0-9]/g, '_')}.pdf`;
    doc.save(filename);
    
    // Get amounts for email body
    const amount = parseFloat(document.getElementById('amount').value);
    let withoutMoms, momsAmount, withMoms;
    
    if (lastOperation === 'add') {
        withoutMoms = amount;
        momsAmount = amount * MOMS_RATE;
        withMoms = amount + momsAmount;
    } else if (lastOperation === 'remove') {
        withMoms = amount;
        withoutMoms = amount / (1 + MOMS_RATE);
        momsAmount = amount - withoutMoms;
    } else {
        withoutMoms = amount;
        momsAmount = amount * MOMS_RATE;
        withMoms = amount + momsAmount;
    }
    
    const invoiceDate = document.getElementById('invoiceDate').value;
    const formattedInvoiceDate = new Date(invoiceDate).toLocaleDateString('da-DK');
    const paymentDays = parseInt(document.getElementById('paymentDays').value) || 14;
    const dueDateObj = new Date(invoiceDate);
    dueDateObj.setDate(dueDateObj.getDate() + paymentDays);
    const dueDate = dueDateObj.toLocaleDateString('da-DK');

    // Create email body
    const subject = `Faktura ${invoiceNumber} fra ${companyName}`;
    const body = `Kære ${customerName},

Vedlagt finder du faktura ${invoiceNumber}.

Fakturanummer: ${invoiceNumber}
Dato: ${formattedInvoiceDate}
Forfaldsdato: ${dueDate}
Beløb i alt: ${withMoms.toFixed(2)} kr

Venligst vedlæg den downloadede PDF-fil (${filename}) til denne email.

Med venlig hilsen,
${companyName}`;

    // Open email client
    const mailtoLink = `mailto:${customerEmail}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    window.location.href = mailtoLink;
    
    alert(`PDF fakturaen "${filename}" er blevet downloadet.\n\n✉️ Din email-klient åbner nu.\n\n📎 Husk at vedlægge PDF-filen før du sender emailen!`);
}

function generatePDFDocument() {
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF();
    
    // Get form values
    const invoiceNumber = document.getElementById('invoiceNumber').value;
    const invoiceDate = document.getElementById('invoiceDate').value;
    const companyName = document.getElementById('companyName').value;
    const companyAddress = document.getElementById('companyAddress').value;
    const companyVAT = document.getElementById('companyVAT').value;
    const companyEmail = document.getElementById('companyEmail').value;
    const customerName = document.getElementById('customerName').value;
    const customerEmail = document.getElementById('customerEmail').value;
    const customerAddress = document.getElementById('customerAddress').value;
    const customerVAT = document.getElementById('customerVAT').value;
    const description = document.getElementById('invoiceDescription').value;
    const paymentDays = parseInt(document.getElementById('paymentDays').value) || 14;
    const accountNumber = document.getElementById('accountNumber').value.trim();
    
    // Get amounts
    const amount = parseFloat(document.getElementById('amount').value);
    let withoutMoms, momsAmount, withMoms;
    
    if (lastOperation === 'add') {
        withoutMoms = amount;
        momsAmount = amount * MOMS_RATE;
        withMoms = amount + momsAmount;
    } else if (lastOperation === 'remove') {
        withMoms = amount;
        withoutMoms = amount / (1 + MOMS_RATE);
        momsAmount = amount - withoutMoms;
    } else {
        withoutMoms = amount;
        momsAmount = amount * MOMS_RATE;
        withMoms = amount + momsAmount;
    }
    
    const formattedInvoiceDate = new Date(invoiceDate).toLocaleDateString('da-DK');
    const dueDateObj = new Date(invoiceDate);
    dueDateObj.setDate(dueDateObj.getDate() + paymentDays);
    const dueDate = dueDateObj.toLocaleDateString('da-DK');
    
    // Set up PDF styling
    let yPos = 20;
    
    // Title
    doc.setFontSize(24);
    doc.setFont(undefined, 'bold');
    doc.text('FAKTURA / INVOICE', 105, yPos, { align: 'center' });
    yPos += 15;
    
    // Invoice metadata box
    doc.setFillColor(248, 249, 250);
    doc.rect(15, yPos, 180, 25, 'F');
    doc.setFontSize(10);
    doc.setFont(undefined, 'normal');
    
    doc.text('Fakturanummer:', 20, yPos + 7);
    doc.text(invoiceNumber, 60, yPos + 7);
    
    doc.text('Dato:', 110, yPos + 7);
    doc.text(formattedInvoiceDate, 130, yPos + 7);
    
    doc.text('Betalingsfrist:', 20, yPos + 14);
    doc.text(`${paymentDays} dage`, 60, yPos + 14);
    
    doc.text('Forfaldsdato:', 110, yPos + 14);
    doc.text(dueDate, 130, yPos + 14);
    yPos += 35;
    
    // From section
    doc.setFontSize(11);
    doc.setFont(undefined, 'bold');
    doc.text('Fra:', 15, yPos);
    yPos += 5;
    
    doc.setFont(undefined, 'normal');
    doc.text(companyName, 15, yPos);
    yPos += 5;
    
    if (companyAddress) {
        const addressLines = companyAddress.split('\n');
        addressLines.forEach(line => {
            doc.text(line, 15, yPos);
            yPos += 5;
        });
    }
    
    if (companyVAT) {
        doc.text(`CVR: ${companyVAT}`, 15, yPos);
        yPos += 5;
    }
    
    if (companyEmail) {
        doc.text(`Email: ${companyEmail}`, 15, yPos);
        yPos += 5;
    }
    
    yPos += 5;
    
    // To section
    doc.setFont(undefined, 'bold');
    doc.text('Til:', 15, yPos);
    yPos += 5;
    
    doc.setFont(undefined, 'normal');
    doc.text(customerName, 15, yPos);
    yPos += 5;
    
    if (customerAddress) {
        const addressLines = customerAddress.split('\n');
        addressLines.forEach(line => {
            doc.text(line, 15, yPos);
            yPos += 5;
        });
    }
    
    if (customerVAT) {
        doc.text(`CVR: ${customerVAT}`, 15, yPos);
        yPos += 5;
    }
    doc.text(`Email: ${customerEmail}`, 15, yPos);
    yPos += 15;
    
    // Items table
    doc.setFillColor(248, 249, 250);
    doc.rect(15, yPos, 180, 8, 'F');
    doc.setFont(undefined, 'bold');
    doc.text('Beskrivelse', 20, yPos + 5);
    doc.text('Bel\u00f8b', 185, yPos + 5, { align: 'right' });
    yPos += 10;
    
    doc.setFont(undefined, 'normal');
    const descLines = doc.splitTextToSize(description, 130);
    doc.text(descLines, 20, yPos);
    doc.text(formatCurrency(withoutMoms), 185, yPos, { align: 'right' });
    yPos += (descLines.length * 5) + 10;
    
    // Totals
    doc.line(15, yPos, 195, yPos);
    yPos += 7;
    
    const totalLabelX = 118;
    const totalValueX = 190;

    doc.text('Subtotal:', totalLabelX, yPos);
    doc.text(formatCurrency(withoutMoms), totalValueX, yPos, { align: 'right' });
    yPos += 7;
    
    doc.text(`Moms (${Math.round(MOMS_RATE * 100)}%):`, totalLabelX, yPos);
    doc.text(formatCurrency(momsAmount), totalValueX, yPos, { align: 'right' });
    yPos += 7;
    
    doc.setLineWidth(0.5);
    doc.line(totalLabelX, yPos, 195, yPos);
    yPos += 7;
    
    doc.setFont(undefined, 'bold');
    doc.setFontSize(12);
    doc.text('I alt at betale:', totalLabelX, yPos);
    doc.text(formatCurrency(withMoms), totalValueX, yPos, { align: 'right' });
    yPos += 15;
    
    // Payment info
    if (accountNumber && accountNumber.length > 0) {
        doc.setFont(undefined, 'normal');
        doc.setFontSize(10);
        doc.text('Betalingsoplysninger:', 15, yPos);
        yPos += 5;
        doc.text(`Kontonummer: ${accountNumber}`, 15, yPos);
        yPos += 5;
        doc.text(`Beløb: ${formatCurrency(withMoms)}`, 15, yPos);
        yPos += 10;
    }
    
    // Footer
    doc.setFontSize(9);
    doc.setTextColor(100);
    doc.text('Venligst betal inden forfaldsdatoen. Ved for sen betaling kan der tilkomme rykkergebyr.', 105, yPos, { align: 'center' });
    yPos += 5;
    doc.text('Tak for din forretning!', 105, yPos, { align: 'center' });
    
    return doc;
}

function sendInvoicePDF() {
    const doc = generatePDFDocument();
    
    if (!doc) {
        alert('Kunne ikke generere PDF. Prøv venligst igen.');
        return;
    }
    
    const invoiceNumber = document.getElementById('invoiceNumber').value;
    const customerEmail = document.getElementById('customerEmail').value;
    
    // Generate filename
    const filename = `Faktura_${invoiceNumber.replace(/[^a-zA-Z0-9]/g, '_')}.pdf`;
    
    // Save the PDF
    doc.save(filename);
    
    // Show success message
    alert(`PDF fakturaen "${filename}" er blevet downloadet.\n\nDu kan nu vedhæfte den til en email og sende den til ${customerEmail}`);
}

// Make functions available to HTML onclick attributes
window.processPayment = processPayment;
window.closePaymentModal = closePaymentModal;
window.selectCountry = selectCountry;
window.toggleCountryDropdown = toggleCountryDropdown;
