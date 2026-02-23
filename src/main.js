import './style.css'
import { registerUser, loginUser, logoutUser } from './auth.js';
import { initInventory, subscribeToInventory, addStock, updateStock, recordSale, subscribeToSales, getLastReading } from './db.js';

// DEBUG: Verify Script Load
console.log("Main JS Loaded");

// Service Worker Unregistration (CLEAR CACHE FIX)
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.getRegistrations().then(function (registrations) {
      for (let registration of registrations) {
        console.log('Force Unregistering SW:', registration);
        registration.unregister();
      }
    });
  });
}

window.addEventListener('beforeinstallprompt', (e) => {
  // Prevent the mini-infobar from appearing on mobile
  e.preventDefault();
  // Stash the event so it can be triggered later.
  deferredPrompt = e;
  // Update UI notify the user they can install the PWA
  console.log("'beforeinstallprompt' event was fired.");
  showInstallPromotion();
});

function showInstallPromotion() {
  const installBtn = document.getElementById('installBtn');
  if (installBtn) {
    installBtn.style.display = 'block';
    installBtn.addEventListener('click', async () => {
      if (deferredPrompt) {
        deferredPrompt.prompt();
        const { outcome } = await deferredPrompt.userChoice;
        console.log(`User response to the install prompt: ${outcome}`);
        deferredPrompt = null;
        installBtn.style.display = 'none';
      }
    });
  }
}


// Logic for Role Selection (Hide Register for Admin)
const roleSelect = document.getElementById('role');
const footerLinkDiv = document.querySelector('.footer-link'); // Select the whole container

function updateRegisterVisibility() {
  if (roleSelect && footerLinkDiv) {
    const selectedRole = roleSelect.value.toLowerCase();
    // Debugging
    console.log('Current Role:', selectedRole);

    if (selectedRole === 'admin') {
      footerLinkDiv.style.setProperty('display', 'none', 'important');
    } else {
      footerLinkDiv.style.display = 'block';
    }
  }
}

// Initial check and event listener
if (roleSelect) {
  roleSelect.addEventListener('change', updateRegisterVisibility);
  // Ensure it runs after a microtask to catch initial value state reliably
  setTimeout(updateRegisterVisibility, 0);
}

// Logic for Login Form

// Logic for Login Form
const loginForm = document.getElementById('loginForm');
if (loginForm) {
  console.log("Login Form Found, attaching listener");
  loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    console.log("Login Form Submitted");

    const email = document.getElementById('email').value;
    const password = document.getElementById('password').value;
    const role = document.getElementById('role').value;

    console.log("Attempting login for:", email);

    // SECURITY CHECK: Only one specific email is allowed to be Admin
    if (role === 'admin' && email !== 'johnandreiafable@gmail.com') {
      alert("ACCESS DENIED: Only the designated Administrator account can log in as Admin.");
      return;
    }

    const btn = loginForm.querySelector('button');
    const originalText = btn.innerText;
    btn.innerText = "Signing in...";
    btn.disabled = true;

    try {
      // Firebase Auth requires Email
      const result = await loginUser(email, password);
      console.log("Login Result:", result);

      if (result.success) {
        console.log("Login success! Result object:", result);
        // Use the role from the DATABASE/Auth Result, not the dropdown
        const confirmedRole = result.role || role;
        console.log("Setting Role to:", confirmedRole);
        localStorage.setItem('role', confirmedRole);

        // Redirect based on CONFIRMED role
        if (confirmedRole === 'operator') {
          window.location.href = "/reader.html";
        } else {
          window.location.href = "/dashboard.html";
        }
      } else {
        alert("Login Failed!\nError: " + result.message);
        btn.innerText = originalText;
        btn.disabled = false;
      }
    } catch (err) {
      console.error("Unexpected Error in Login Handler:", err);
      // Detailed error for debugging
      const errorMessage = err.message || JSON.stringify(err);
      alert("An unexpected error occurred: " + errorMessage + "\nCheck console for details.");
      btn.innerText = originalText;
      btn.disabled = false;
    }
  });
}

// Logic for Inventory Page
if (window.location.pathname.includes('inventory')) {
  // Initialize DB (creates docs if missing)
  initInventory();

  const premiumDisplay = document.getElementById('premium-stock');
  const unleadedDisplay = document.getElementById('unleaded-stock');

  // Subscribe to updates
  subscribeToInventory((type, data) => {
    if (!data) return;
    const liters = Number(data.liters) || 0;
    const price = Number(data.price) || 0;
    const text = `L: ${liters.toFixed(2)} / php: ${price.toFixed(2)}`;

    if (type === 'premium' && premiumDisplay) {
      premiumDisplay.innerText = text;
    } else if (type === 'unleaded' && unleadedDisplay) {
      unleadedDisplay.innerText = text;
    } else if (type === 'premium2') {
      const premium2Display = document.getElementById('premium2-stock');
      if (premium2Display) premium2Display.innerText = text;
    }
  });

  // Add Buttons Logic
  const btnPremium = document.getElementById('btn-add-premium');
  const btnUnleaded = document.getElementById('btn-add-unleaded');
  const btnEditPremium = document.getElementById('btn-edit-premium');
  const btnEditUnleaded = document.getElementById('btn-edit-unleaded');

  // NEW: Premium 2 Buttons
  const btnPremium2 = document.getElementById('btn-add-premium2');
  const btnEditPremium2 = document.getElementById('btn-edit-premium2');

  // Modal Elements
  const header = document.querySelector('#stockModal h3');
  const modal = document.getElementById('stockModal');
  const modalFuelType = document.getElementById('modalFuelType');
  const modalLiters = document.getElementById('modalLiters');
  const modalPrice = document.getElementById('modalPrice');
  const btnConfirm = document.getElementById('modalConfirm');
  const btnCancel = document.getElementById('modalCancel');

  let currentAddType = null; // Store which type we are adding to
  let currentMode = 'add'; // 'add' or 'edit'

  function openModal(type, mode) {
    if (!modal) return;
    currentAddType = type;
    currentMode = mode;

    modalFuelType.innerText = type.toUpperCase();
    modalFuelType.style.color = type.includes('premium') ? 'red' : 'green';

    if (mode === 'edit') {
      header.innerText = "Edit Stock";
      btnConfirm.innerText = "Update";
      modalLiters.placeholder = "Enter NEW Total Liters";
      modalPrice.placeholder = "Enter NEW Price";
    } else {
      header.innerText = "Add Stock";
      btnConfirm.innerText = "Add Stock";
      modalLiters.placeholder = "0";
      modalPrice.placeholder = "Leave blank to keep current";
    }

    modalLiters.value = '';
    modalPrice.value = '';
    modal.style.display = 'flex';
  }

  function closeModal() {
    if (modal) modal.style.display = 'none';
    currentAddType = null;
  }

  if (btnPremium) btnPremium.addEventListener('click', () => openModal('premium', 'add'));
  if (btnUnleaded) btnUnleaded.addEventListener('click', () => openModal('unleaded', 'add'));
  if (btnPremium2) btnPremium2.addEventListener('click', () => openModal('premium2', 'add')); // NEW

  if (btnEditPremium) btnEditPremium.addEventListener('click', () => openModal('premium', 'edit'));
  if (btnEditUnleaded) btnEditUnleaded.addEventListener('click', () => openModal('unleaded', 'edit'));
  if (btnEditPremium2) btnEditPremium2.addEventListener('click', () => openModal('premium2', 'edit')); // NEW

  if (btnCancel) btnCancel.addEventListener('click', closeModal);

  if (btnConfirm) {
    btnConfirm.addEventListener('click', () => {
      if (!currentAddType) return;

      const liters = modalLiters.value;
      const price = modalPrice.value;

      // Logic Split based on Mode
      if (currentMode === 'edit') {
        // EDIT MODE: Allow partial updates. 
        // If both are empty, warn user.
        if ((!liters || liters.trim() === "") && (!price || price.trim() === "")) {
          alert("Please enter at least one value to update.");
          return;
        }

        updateStock(currentAddType, liters, price).then(() => {
          alert("Stock Updated Successfully!");
          closeModal();
        }).catch(err => {
          alert("Error updating stock: " + err.message);
        });

      } else {
        // ADD MODE: Strict validation (Liters required)
        if (!liters || isNaN(liters)) {
          alert("Please enter a valid amount of liters.");
          return;
        }

        addStock(currentAddType, liters, price).then(() => {
          alert("Stock Added Successfully!");
          closeModal();
        }).catch(err => {
          alert("Error adding stock: " + err.message);
        });
      }
    });
  }
}

// Logic for Register Form
const registerForm = document.getElementById('registerForm');
if (registerForm) {
  console.log("Register Form Found, attaching listener");
  registerForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    console.log("Register Form Submitted");

    const fullname = document.getElementById('fullname').value;
    const email = document.getElementById('gmail').value;
    const password = document.getElementById('password').value;
    const confirmPassword = document.getElementById('confirm-password').value;

    console.log("Register Details:", { fullname, email, passwordLength: password.length });

    if (password !== confirmPassword) {
      alert("Passwords do not match!");
      return;
    }

    const btn = registerForm.querySelector('button');
    const originalText = btn.innerText;
    btn.innerText = "Signing up...";
    btn.disabled = true;

    try {
      const result = await registerUser(fullname, email, password);
      console.log("Register Result:", result);

      if (result.success) {
        alert("Registration Successful! You can now login.");
        window.location.href = "/index.html";
      } else {
        alert("Register Failed!\nError: " + result.message);
        btn.innerText = originalText;
        btn.disabled = false;
      }
    } catch (err) {
      console.error("Unexpected Register Error:", err);
      alert("Unexpected Error: " + err.message);
      btn.innerText = originalText;
      btn.disabled = false;
    }
  });
}

// Ensure basic navigation works without JS interference if using standard <a> tags, 
// but we can keep specific logic if needed. The HTML hrefs handle surface navigation now.

// Sidebar Logic


const menuBtn = document.querySelector('.menu-btn');
const sidebar = document.getElementById('sidebar');
const overlay = document.getElementById('overlay');
const logoutBtn = document.getElementById('logoutBtn');

function toggleSidebar() {
  if (sidebar && overlay) {
    sidebar.classList.toggle('active');
    overlay.classList.toggle('active');
  }
}

function closeSidebar() {
  if (sidebar && overlay) {
    sidebar.classList.remove('active');
    overlay.classList.remove('active');
  }
}

function initSidebar() {
  if (menuBtn) {
    console.log("Initializing Sidebar Menu Button");
    menuBtn.addEventListener('click', (e) => {
      e.stopPropagation(); // Prevent immediate closing
      toggleSidebar();
    });
  } else {
    console.warn("Sidebar Menu Button NOT found");
  }

  if (overlay) {
    overlay.addEventListener('click', closeSidebar);
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initSidebar);
} else {
  initSidebar();
}

// Logic for Logout
if (logoutBtn) {
  logoutBtn.addEventListener('click', async (e) => {
    e.preventDefault();
    if (confirm("Are you sure you want to logout?")) {
      await logoutUser();
    }
  });
}

// Check role and potentially hide menu or show logout
const currentRole = localStorage.getItem('role');
if (currentRole === 'operator') {
  // Operators only see Inventory and Reading — hide everything else
  const navDashboard = document.querySelector('#sidebar a[href="/dashboard.html"]');
  const navReports = document.querySelector('#sidebar a[href="/reports.html"]');
  const navAccounts = document.querySelector('#sidebar a[href="/accounts.html"]');
  const navSettings = document.querySelector('#sidebar a[href="/settings.html"]');
  if (navDashboard) navDashboard.style.display = 'none';
  if (navReports) navReports.style.display = 'none';
  if (navAccounts) navAccounts.style.display = 'none';
  if (navSettings) navSettings.style.display = 'none';
}

// Admin-Only Accounts Link Visibility
// Admin-Only Links Visibility
// Admin-Only Links Visibility
if (currentRole === 'admin') {
  console.log("Admin role detected. Showing hidden menu items...");
  const navAccounts = document.querySelectorAll('#nav-accounts');
  console.log("Found account links:", navAccounts.length);
  navAccounts.forEach(el => el.style.display = 'block');

  const navSettings = document.querySelectorAll('#nav-settings');
  console.log("Found settings links:", navSettings.length);
  navSettings.forEach(el => el.style.display = 'block');
} else {
  console.log("Current role is NOT admin:", currentRole);
}

// Protect Restricted Pages
if (window.location.pathname.includes('accounts.html') || window.location.pathname.includes('settings.html')) {
  if (currentRole !== 'admin') {
    console.warn("Restricted Page Access Denied. Current Role:", currentRole);
    alert("Access Denied: Admins Only. (Current Role: " + currentRole + ")");
    window.location.href = "/dashboard.html";
  }
}

// Reader Page Logic
const btnReadPremium = document.getElementById('btn-read-premium');
const btnReadUnleaded = document.getElementById('btn-read-unleaded');

// Initialize Inputs with Last Reading
// Initialize Inputs with Last Reading
async function initReaderInputs() {
  console.log("initReaderInputs: Starting...");

  // Premium
  const btnPremium = document.getElementById('btn-read-premium');
  if (btnPremium) { // Logic: If button exists, we are on the reader page with premium card
    console.log("initReaderInputs: Premium button found. Fetching data...");
    try {
      const lastPremium = await getLastReading('premium');
      console.log("initReaderInputs: Premium Data:", lastPremium);

      if (lastPremium) {
        const input = document.getElementById('premium-before');
        if (input) {
          input.value = lastPremium.afterReading;
          console.log("initReaderInputs: Premium Input set to", lastPremium.afterReading);
        } else {
          console.error("initReaderInputs: Premium Input element NOT found");
        }
      } else {
        console.log("initReaderInputs: No previous Premium reading found.");
      }
    } catch (e) {
      console.error("initReaderInputs: Error fetching Premium:", e);
    }
  }

  // Premium 2
  const btnPremium2 = document.getElementById('btn-read-premium2');
  if (btnPremium2) {
    console.log("initReaderInputs: Premium 2 button found.");
    try {
      const lastPremium2 = await getLastReading('premium2');
      if (lastPremium2) {
        const input = document.getElementById('premium2-before');
        if (input) input.value = lastPremium2.afterReading;
      }
    } catch (e) {
      console.error("Error fetching Premium 2:", e);
    }
  }

  // Unleaded
  const btnUnleaded = document.getElementById('btn-read-unleaded');
  if (btnUnleaded) {
    console.log("initReaderInputs: Unleaded button found. Fetching data...");
    try {
      const lastUnleaded = await getLastReading('unleaded');
      console.log("initReaderInputs: Unleaded Data:", lastUnleaded);

      if (lastUnleaded) {
        const input = document.getElementById('unleaded-before');
        if (input) {
          input.value = lastUnleaded.afterReading;
          console.log("initReaderInputs: Unleaded Input set to", lastUnleaded.afterReading);
        } else {
          console.error("initReaderInputs: Unleaded Input element NOT found");
        }
      } else {
        console.log("initReaderInputs: No previous Unleaded reading found.");
      }
    } catch (e) {
      console.error("initReaderInputs: Error fetching Unleaded:", e);
    }
  }
}

// Ensure it runs when DOM is ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initReaderInputs);
} else {
  initReaderInputs();
}

async function handleRead(type) {
  const beforeInput = document.getElementById(`${type}-before`);
  const afterInput = document.getElementById(`${type}-after`);
  const resultDisplay = document.getElementById(`${type}-result`);

  if (!beforeInput || !afterInput) return;

  const before = Number(beforeInput.value);
  const after = Number(afterInput.value);

  // Check validation: non-empty strings converted to numbers
  if (beforeInput.value.trim() === '' || afterInput.value.trim() === '') {
    alert("Please enter both Before and After readings.");
    return;
  }

  if (after <= before) {
    alert("'After' reading must be greater than 'Before' reading.");
    return;
  }

  try {
    const result = await recordSale(type, before, after);
    if (resultDisplay) {
      resultDisplay.innerText = `Sold: ${result.litersSold.toFixed(2)}L / Total: ${result.totalAmount.toFixed(2)} PHP`;
    }

    // Auto-fill next Before with current After
    beforeInput.value = after;
    afterInput.value = '';

    alert(`Recorded!\nSold: ${result.litersSold} Liters\nAmount: PHP ${result.totalAmount.toFixed(2)}`);

  } catch (error) {
    alert("Error recording reading: " + error.message);
  }
}

if (btnReadPremium) {
  btnReadPremium.addEventListener('click', () => handleRead('premium'));
}

const btnReadPremium2 = document.getElementById('btn-read-premium2');
if (btnReadPremium2) {
  btnReadPremium2.addEventListener('click', () => handleRead('premium2'));
}

if (btnReadUnleaded) {
  btnReadUnleaded.addEventListener('click', () => handleRead('unleaded'));
}

async function handleUndo(type) {
  if (!confirm(`Are you sure you want to UNDO the last ${type} reading?`)) return;

  try {
    const { deleteLastSale } = await import('./db.js');
    const result = await deleteLastSale(type);

    // Update input
    const beforeInput = document.getElementById(`${type}-before`);
    if (beforeInput) {
      beforeInput.value = result.previousReading;
    }

    // Clear After input
    const afterInput = document.getElementById(`${type}-after`);
    if (afterInput) afterInput.value = '';

    alert("Last reading undone successfully.");
  } catch (error) {
    alert("Error undoing reading: " + error.message);
  }
}

const btnUndoPremium = document.getElementById('btn-undo-premium');
if (btnUndoPremium) btnUndoPremium.addEventListener('click', (e) => { e.preventDefault(); handleUndo('premium'); });

const btnUndoPremium2 = document.getElementById('btn-undo-premium2');
if (btnUndoPremium2) btnUndoPremium2.addEventListener('click', (e) => { e.preventDefault(); handleUndo('premium2'); });

const btnUndoUnleaded = document.getElementById('btn-undo-unleaded');
if (btnUndoUnleaded) btnUndoUnleaded.addEventListener('click', (e) => { e.preventDefault(); handleUndo('unleaded'); });


// Dashboard Logic
const totalSalesEl = document.getElementById('dash-total-sales');
const premiumStatsEl = document.getElementById('dash-premium-stats');
const unleadedStatsEl = document.getElementById('dash-unleaded-stats');
const totalLitersEl = document.getElementById('dash-total-liters');

console.log("Checking for Dashboard Elements:",
  !!totalSalesEl, !!premiumStatsEl, !!unleadedStatsEl, !!totalLitersEl
);


// DEBUG: Populate Role Info
const debugRoleEl = document.getElementById('debug-role');
const debugLsEl = document.getElementById('debug-ls');
if (debugRoleEl) debugRoleEl.innerText = currentRole || 'NULL';
if (debugLsEl) debugLsEl.innerText = localStorage.getItem('role') || 'NULL';

// Reports Page Elements
const reportSalesTodayEl = document.getElementById('report-sales-today');
const reportTotalRevenueEl = document.getElementById('report-total-revenue');
const isReportsPage = !!reportSalesTodayEl; // Check if we are on reports page

// We run this subscription if we detect we are on the dashboard OR reports page
// Note: Dashboard relies on specific IDs, Reports relies on different IDs.
// We can share the subscription.

if (totalSalesEl || premiumStatsEl || isReportsPage) {
  console.log("Dashboard or Reports Elements found. Subscribing to Sales...");

  subscribeToSales((sales) => {
    console.log("Sales Update Received:", sales.length, "records");

    let totalSales = 0;
    let totalPremiumLiters = 0;
    let totalPremiumSales = 0;
    let totalPremium2Liters = 0; // NEW
    let totalPremium2Sales = 0; // NEW
    let totalUnleadedLiters = 0;
    let totalUnleadedSales = 0;

    // Report Logic Variables
    let salesToday = 0;
    let premiumSalesToday = 0;
    let premium2SalesToday = 0; // NEW
    let unleadedSalesToday = 0;
    const today = new Date().toDateString(); // "Fri Feb 06 2026"

    sales.forEach(sale => {
      const amount = Number(sale.totalAmount) || 0;
      const liters = Number(sale.litersSold) || 0;

      totalSales += amount;

      if (sale.type === 'premium') {
        totalPremiumLiters += liters;
        totalPremiumSales += amount;
      } else if (sale.type === 'premium2') {
        totalPremium2Liters += liters;
        totalPremium2Sales += amount;
      } else if (sale.type === 'unleaded') {
        totalUnleadedLiters += liters;
        totalUnleadedSales += amount;
      }

      // Calculate Sales Today
      if (sale.timestamp) {
        // Timestamp from Firestore might be a Seconds object or Date.
        // If it's Firestore Timestamp: sale.timestamp.toDate()
        // If it's already Date or serialized: new Date(sale.timestamp)
        let saleDate;
        if (sale.timestamp.toDate) {
          saleDate = sale.timestamp.toDate();
        } else {
          saleDate = new Date(sale.timestamp);
        }

        if (saleDate.toDateString() === today) {
          salesToday += amount;
          if (sale.type === 'premium') {
            premiumSalesToday += amount;
          } else if (sale.type === 'premium2') {
            premium2SalesToday += amount;
          } else if (sale.type === 'unleaded') {
            unleadedSalesToday += amount;
          }
        }
      }
    });

    console.log("Aggregated Stats:", { totalSales, totalPremiumLiters, totalUnleadedLiters, salesToday, premiumSalesToday, unleadedSalesToday });

    // Update Dashboard UI
    if (totalSalesEl) totalSalesEl.textContent = totalSales.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    if (totalLitersEl) totalLitersEl.textContent = (totalPremiumLiters + totalPremium2Liters + totalUnleadedLiters).toLocaleString();

    if (premiumStatsEl) {
      premiumStatsEl.textContent = `LITERS ${totalPremiumLiters.toLocaleString()} / PESOS ${totalPremiumSales.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    }
    // NEW: Premium 2 Stats
    const premium2StatsEl = document.getElementById('dash-premium2-stats');
    if (premium2StatsEl) {
      premium2StatsEl.textContent = `LITERS ${totalPremium2Liters.toLocaleString()} / PESOS ${totalPremium2Sales.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    }

    if (unleadedStatsEl) {
      unleadedStatsEl.textContent = `LITERS ${totalUnleadedLiters.toLocaleString()} / PESOS ${totalUnleadedSales.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    }

    // Update Reports UI
    if (reportSalesTodayEl) {
      reportSalesTodayEl.textContent = salesToday.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    }
    const reportPremiumSalesTodayEl = document.getElementById('report-premium-sales-today');
    if (reportPremiumSalesTodayEl) {
      reportPremiumSalesTodayEl.textContent = premiumSalesToday.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    }

    // NEW: Premium 2
    const reportPremium2SalesTodayEl = document.getElementById('report-premium2-sales-today');
    if (reportPremium2SalesTodayEl) {
      reportPremium2SalesTodayEl.textContent = premium2SalesToday.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    }

    const reportRegularSalesTodayEl = document.getElementById('report-regular-sales-today');
    if (reportRegularSalesTodayEl) {
      reportRegularSalesTodayEl.textContent = unleadedSalesToday.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    }
    if (reportTotalRevenueEl) {
      reportTotalRevenueEl.textContent = totalSales.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    }
    // Update Reports UI - Tables
    const tbodyAll = document.getElementById('tbody-all-sales');
    const tbodyPremium = document.getElementById('tbody-premium-sales');
    const tbodyRegular = document.getElementById('tbody-regular-sales');

    if (tbodyAll && tbodyPremium && tbodyRegular) {
      // Clear existing rows
      tbodyAll.innerHTML = '';
      tbodyPremium.innerHTML = '';
      if (tbodyPremium2) tbodyPremium2.innerHTML = ''; // NEW
      tbodyRegular.innerHTML = '';

      // Sort sales by time descending (newest first) - assuming 'sales' is already sorted by query
      // If not, we can sort here: sales.sort((a, b) => b.timestamp - a.timestamp);

      sales.forEach(sale => {
        // Timestamp Logic
        let saleDate;
        if (sale.timestamp && sale.timestamp.toDate) {
          saleDate = sale.timestamp.toDate();
        } else if (sale.timestamp) {
          saleDate = new Date(sale.timestamp);
        }

        if (!saleDate) return;

        // Filter for TODAY only
        if (saleDate.toDateString() !== today) return;

        const timeStr = saleDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        const amountStr = Number(sale.totalAmount).toLocaleString('en-US', { style: 'currency', currency: 'PHP' });
        const litersStr = Number(sale.litersSold).toFixed(2) + ' L';
        const typeStr = sale.type.charAt(0).toUpperCase() + sale.type.slice(1);

        // Row for All Sales
        const rowAll = document.createElement('tr');
        rowAll.innerHTML = `
                <td style="padding: 12px; border-bottom: 1px solid #eee;">${timeStr}</td>
                <td style="padding: 12px; border-bottom: 1px solid #eee; color: ${sale.type === 'premium' ? '#dc3545' : '#28a745'}; font-weight: bold;">${typeStr}</td>
                <td style="padding: 12px; border-bottom: 1px solid #eee;">${litersStr}</td>
                <td style="padding: 12px; border-bottom: 1px solid #eee;">${amountStr}</td>
            `;
        tbodyAll.appendChild(rowAll);

        // Row for Specific Tables
        const rowSpecific = document.createElement('tr');
        rowSpecific.innerHTML = `
                <td style="padding: 12px; border-bottom: 1px solid #eee;">${timeStr}</td>
                <td style="padding: 12px; border-bottom: 1px solid #eee;">${litersStr}</td>
                <td style="padding: 12px; border-bottom: 1px solid #eee;">${amountStr}</td>
            `;

        if (sale.type === 'premium') {
          tbodyPremium.appendChild(rowSpecific);
        } else if (sale.type === 'premium2' && tbodyPremium2) {
          tbodyPremium2.appendChild(rowSpecific);
        } else if (sale.type === 'unleaded') {
          tbodyRegular.appendChild(rowSpecific);
        }
      });
    }

  });
} else {
  console.log("Not on Dashboard or Reports page (or elements missing).");
}

// Accounts Page Logic
const tbodyOperators = document.getElementById('tbody-operators');
if (tbodyOperators) {
  import('./db.js').then(({ subscribeToOperators, updateUserStatus }) => {
    subscribeToOperators((operators) => {
      tbodyOperators.innerHTML = '';

      if (operators.length === 0) {
        tbodyOperators.innerHTML = '<tr><td colspan="5" style="text-align:center; padding: 20px;">No operators found.</td></tr>';
        return;
      }

      operators.forEach(op => {
        const joinedDate = op.createdAt ? new Date(op.createdAt.seconds * 1000).toLocaleDateString() : 'N/A';
        const status = op.status || 'pending'; // Default
        const isApproved = status === 'approved';

        // Status Color and Text
        let statusColor = isApproved ? '#28a745' : '#dc3545';
        let statusText = isApproved ? 'ACTIVE' : 'INACTIVE';

        // Toggle Switch HTML
        const toggleHtml = `
          <label class="switch">
            <input type="checkbox" class="status-toggle" data-id="${op.id}" ${isApproved ? 'checked' : ''}>
            <span class="slider"></span>
          </label>
        `;

        const row = document.createElement('tr');
        row.innerHTML = `
                    <td style="padding: 12px; border-bottom: 1px solid #eee;">${op.fullname || 'N/A'}</td>
                    <td style="padding: 12px; border-bottom: 1px solid #eee;">${op.email}</td>
                    <td style="padding: 12px; border-bottom: 1px solid #eee;"><span style="background: #e6f4ea; color: #1e7e34; padding: 4px 8px; border-radius: 4px; font-size: 0.9em;">${op.role.toUpperCase()}</span></td>
                    <td style="padding: 12px; border-bottom: 1px solid #eee;"><span style="color: ${statusColor}; font-weight: bold;">${statusText}</span></td>
                    <td style="padding: 12px; border-bottom: 1px solid #eee; text-align: center;">${toggleHtml}</td>
                `;
        tbodyOperators.appendChild(row);
      });

      // Attach listeners to toggles
      const toggles = document.querySelectorAll('.status-toggle');
      toggles.forEach(toggle => {
        toggle.addEventListener('change', async (e) => {
          const uid = e.target.getAttribute('data-id');
          const isChecked = e.target.checked;
          const newStatus = isChecked ? 'approved' : 'pending';

          try {
            await updateUserStatus(uid, newStatus);
            // Optional: User feedback not strictly needed as real-time listener will update UI
            console.log(`User ${uid} status updated to ${newStatus}`);
          } catch (err) {
            alert("Error updating status: " + err.message);
            // Revert toggle if failed
            e.target.checked = !isChecked;
          }
        });
      });
    });
  });
}

// Reset System Logic (Settings Page)
const btnResetSystem = document.getElementById('btn-reset-system');
if (btnResetSystem) {
  btnResetSystem.addEventListener('click', async () => {
    if (!confirm("WARNING: Are you sure you want to delete ALL sales history and reset inventory loops?")) return;

    const password = prompt("Please enter ADMIN PASSWORD to confirm:");
    if (!password) return; // Cancelled

    try {
      const { verifyAdminPassword } = await import('./auth.js');
      const isValid = await verifyAdminPassword(password);

      if (!isValid) {
        alert("Incorrect Password. Reset cancelled.");
        return;
      }

      const { resetSystemData } = await import('./db.js');
      await resetSystemData();
      alert("System has been fully reset.");
      window.location.href = "/dashboard.html";

    } catch (error) {
      alert("Error verifying/resetting: " + error.message);
    }
  });
}
