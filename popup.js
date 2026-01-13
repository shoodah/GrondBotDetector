// ============================================
// Grond Bot Detector - popup.js 
// ============================================

// DOM Elements
const elements = {
    scanned: document.getElementById('scanned'),
    flagged: document.getElementById('flagged'),
    detectionRate: document.getElementById('detectionRate'),
    riskLevel: document.getElementById('riskLevel'),
    meterFill: document.getElementById('meterFill'),
    botList: document.querySelector('.bot-list'),
    emptyState: document.querySelector('.empty-state'),
    alertBanner: document.getElementById('alertBanner'),
    refreshBtn: document.getElementById('refreshBtn')
};

// State
let isScanning = false;
let botAccounts = [];
let updateInterval = null;

// Format date to relative time
function formatRelativeTime(date) {
    if (!date) return 'Never';
    
    const now = new Date();
    const diffInSeconds = Math.floor((now - new Date(date)) / 1000);
    
    if (diffInSeconds < 10) return 'Just now';
    if (diffInSeconds < 60) return `${diffInSeconds}s ago`;
    
    const diffInMinutes = Math.floor(diffInSeconds / 60);
    if (diffInMinutes < 60) return `${diffInMinutes}m ago`;
    
    const diffInHours = Math.floor(diffInMinutes / 60);
    if (diffInHours < 24) return `${diffInHours}h ago`;
    
    return new Date(date).toLocaleDateString();
}

// Escape HTML to prevent XSS
function escapeHtml(unsafe) {
    if (!unsafe) return '';
    return unsafe
        .toString()
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
}

// Update stats display
function updateStatsDisplay(stats) {
    if (!stats) return;
    
    // Update numbers
    if (elements.scanned) {
        elements.scanned.textContent = stats.scanned || 0;
    }
    if (elements.flagged) {
        elements.flagged.textContent = stats.flagged || 0;
    }
    
    // Calculate detection rate
    const detectionRate = stats.scanned > 0 
        ? Math.round((stats.flagged / stats.scanned) * 100) 
        : 0;
    
    if (elements.detectionRate) {
        elements.detectionRate.textContent = `${detectionRate}%`;
    }
    
    // Update risk meter
    updateRiskMeter(detectionRate);
    
    // Update alert banner
    if (elements.alertBanner) {
        if (stats.flagged > 0) {
            elements.alertBanner.style.display = 'flex';
            const title = elements.alertBanner.querySelector('.alert-title');
            const message = elements.alertBanner.querySelector('.alert-message');
            if (title) title.textContent = `${stats.flagged} Potential Bot${stats.flagged > 1 ? 's' : ''} Detected`;
            if (message) message.textContent = `We've identified suspicious activity in your feed.`;
        } else {
            elements.alertBanner.style.display = 'none';
        }
    }
}

// Update risk meter
function updateRiskMeter(detectionRate) {
    if (!elements.riskLevel || !elements.meterFill) return;
    
    let level, width, color;
    
    if (detectionRate >= 50) {
        level = 'High';
        width = '100%';
        color = '#dc2626';
        elements.riskLevel.className = 'risk-level high';
    } else if (detectionRate >= 20) {
        level = 'Medium';
        width = '60%';
        color = '#d97706';
        elements.riskLevel.className = 'risk-level medium';
    } else {
        level = 'Low';
        width = '30%';
        color = '#059669';
        elements.riskLevel.className = 'risk-level low';
    }
    
    elements.riskLevel.textContent = level;
    elements.meterFill.style.width = width;
    elements.meterFill.style.background = color;
}

// Create bot list item
function createBotElement(bot) {
    if (!bot) return null;
    
    const botName = bot.name || 'Unknown User';
    const username = bot.username ? `@${bot.username.replace('@', '')}` : '@unknown';
    const confidence = Math.min(Math.max(bot.confidence || 0, 0), 100);
    const lastSeen = formatRelativeTime(bot.lastSeen || bot.timestamp);
    const riskLevel = bot.riskLevel || 'medium';
    
    const colors = {
        high: '#dc2626',
        medium: '#d97706',
        low: '#059669'
    };
    
    const riskColor = colors[riskLevel];
    const avatarUrl = `https://ui-avatars.com/api/?name=${encodeURIComponent(botName)}&background=${riskColor.replace('#', '')}&color=fff&size=40`;
    
    const div = document.createElement('div');
    div.className = 'bot-item';
    div.style.animation = 'fadeIn 0.3s ease-out';
    
    div.innerHTML = `
        <div class="bot-avatar">
            <img src="${avatarUrl}" alt="${escapeHtml(botName)}" 
                 onerror="this.src='https://ui-avatars.com/api/?name=?&background=6b7280&color=fff&size=40'">
        </div>
        <div class="bot-info">
            <div class="bot-name">${escapeHtml(botName)}</div>
            <div class="bot-meta">
                <i class="material-icons">person</i>
                <span>${escapeHtml(username)}</span>
                <span style="margin: 0 4px;">•</span>
                <span>${confidence}% confidence</span>
            </div>
            <div class="bot-meta" style="margin-top: 2px; font-size: 11px;">
                <i class="material-icons" style="font-size: 12px;">schedule</i>
                <span>${lastSeen}</span>
            </div>
        </div>
        <div class="bot-actions">
            <button class="bot-action-btn primary" title="View Details">
                <i class="material-icons">info</i>
            </button>
        </div>
    `;
    
    // Add click handler for details
    const detailsBtn = div.querySelector('.primary');
    if (detailsBtn) {
        detailsBtn.addEventListener('click', () => showBotDetails(bot));
    }
    
    return div;
}

// Show bot details
function showBotDetails(bot) {
    const reasons = (bot.reasons || []).join('\n• ');
    alert(`Bot Details:\n\nName: ${bot.name}\nConfidence: ${bot.confidence}%\nRisk Level: ${bot.riskLevel}\n\nReasons:\n• ${reasons}`);
}

// Update bot list
function updateBotList(bots) {
    if (!elements.botList) return;
    
    if (!Array.isArray(bots) || bots.length === 0) {
        elements.botList.style.display = 'none';
        if (elements.emptyState) {
            elements.emptyState.style.display = 'flex';
        }
        return;
    }
    
    elements.botList.style.display = 'block';
    if (elements.emptyState) {
        elements.emptyState.style.display = 'none';
    }
    
    // Sort by confidence
    const sortedBots = [...bots].sort((a, b) => (b.confidence || 0) - (a.confidence || 0));
    
    // Clear existing list
    elements.botList.innerHTML = '';
    
    // Add bots (limit to 20 for performance)
    sortedBots.slice(0, 20).forEach(bot => {
        try {
            const botElement = createBotElement(bot);
            if (botElement) {
                elements.botList.appendChild(botElement);
            }
        } catch (error) {
            console.error('Error creating bot element:', error);
        }
    });
}

// Fetch stats from content script
async function fetchStats() {
    try {
        const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
        
        if (!tab || !tab.id) {
            console.warn('No active tab found');
            return null;
        }
        
        // Check if we're on Facebook
        if (!tab.url || (!tab.url.includes('facebook.com') && !tab.url.includes('fb.com'))) {
            if (elements.alertBanner) {
                elements.alertBanner.style.display = 'flex';
                const title = elements.alertBanner.querySelector('.alert-title');
                const message = elements.alertBanner.querySelector('.alert-message');
                if (title) title.textContent = 'Not on Facebook';
                if (message) message.textContent = 'Please navigate to Facebook to use this extension.';
            }
            return null;
        }
        
        return new Promise((resolve) => {
            chrome.tabs.sendMessage(tab.id, { action: 'getStats' }, (response) => {
                if (chrome.runtime.lastError) {
                    console.error('Error fetching stats:', chrome.runtime.lastError);
                    resolve(null);
                    return;
                }
                resolve(response);
            });
        });
    } catch (error) {
        console.error('Error in fetchStats:', error);
        return null;
    }
}

// Rescan page
async function rescanPage() {
    if (isScanning) return;
    
    isScanning = true;
    setScanning(true);
    
    try {
        const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
        
        if (!tab || !tab.id) {
            throw new Error('No active tab');
        }
        
        await new Promise((resolve) => {
            chrome.tabs.sendMessage(tab.id, { action: 'rescan' }, (response) => {
                if (chrome.runtime.lastError) {
                    console.error('Rescan error:', chrome.runtime.lastError);
                }
                resolve(response);
            });
        });
        
        // Wait a moment for scan to complete
        await new Promise(r => setTimeout(r, 1000));
        
        // Fetch updated stats
        const stats = await fetchStats();
        if (stats) {
            updateUI(stats);
        }
    } catch (error) {
        console.error('Error rescanning:', error);
    } finally {
        isScanning = false;
        setScanning(false);
    }
}

// Set scanning state
function setScanning(scanning) {
    if (!elements.refreshBtn) return;
    
    const icon = elements.refreshBtn.querySelector('.material-icons');
    if (icon) {
        if (scanning) {
            icon.style.animation = 'spin 1s linear infinite';
            elements.refreshBtn.disabled = true;
        } else {
            icon.style.animation = '';
            elements.refreshBtn.disabled = false;
        }
    }
}

// Update UI with stats
function updateUI(stats) {
    if (!stats) return;
    
    updateStatsDisplay(stats);
    
    if (stats.recentBots) {
        botAccounts = stats.recentBots;
        updateBotList(botAccounts);
    }
}

// Start auto-refresh
function startAutoRefresh() {
    // Clear existing interval
    if (updateInterval) {
        clearInterval(updateInterval);
    }
    
    // Fetch stats every 3 seconds
    updateInterval = setInterval(async () => {
        if (!isScanning) {
            const stats = await fetchStats();
            if (stats) {
                updateUI(stats);
            }
        }
    }, 3000);
}

// Stop auto-refresh
function stopAutoRefresh() {
    if (updateInterval) {
        clearInterval(updateInterval);
        updateInterval = null;
    }
}

// Listen for messages from content script
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message.action === 'updateStats') {
        updateUI(message);
        sendResponse({ success: true });
    }
    return true;
});

// Initialize popup
async function initializePopup() {
    try {
        // Set up event listeners
        if (elements.refreshBtn) {
            elements.refreshBtn.addEventListener('click', rescanPage);
        }
        
        // Initial fetch
        const stats = await fetchStats();
        if (stats) {
            updateUI(stats);
        }
        
        // Start auto-refresh
        startAutoRefresh();
        
        console.log('✅ Popup initialized');
    } catch (error) {
        console.error('Error initializing popup:', error);
    }
}

// Clean up on unload
window.addEventListener('beforeunload', () => {
    stopAutoRefresh();
});

// Initialize when DOM is ready
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initializePopup);
} else {
    initializePopup();
}

// Add CSS animation
const style = document.createElement('style');
style.textContent = `
    @keyframes spin {
        from { transform: rotate(0deg); }
        to { transform: rotate(360deg); }
    }
    
    @keyframes fadeIn {
        from { opacity: 0; transform: translateY(8px); }
        to { opacity: 1; transform: translateY(0); }
    }
`;
document.head.appendChild(style);