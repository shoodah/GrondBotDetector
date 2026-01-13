// ============================================
// FILE: background.js
// ============================================

// Background service worker for the extension (cross-browser compatible)

// Use browser API (works in both Chrome and Safari via compatibility layer)
const browserAPI = typeof browser !== 'undefined' ? browser : chrome;

browserAPI.runtime.onInstalled.addListener(() => {
    console.log('🔍 Facebook Bot Detector installed');

    // Set initial badge
    if (browserAPI.action || browserAPI.browserAction) {
        const actionAPI = browserAPI.action || browserAPI.browserAction;
        if (actionAPI.setBadgeBackgroundColor) {
            actionAPI.setBadgeBackgroundColor({ color: '#c00' });
        }
    }
});

// Listen for messages from content script
browserAPI.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.action === 'updateBadge') {
        const actionAPI = browserAPI.action || browserAPI.browserAction;

        if (actionAPI && actionAPI.setBadgeText) {
            const badgeText = request.count > 0 ? request.count.toString() : '';

            actionAPI.setBadgeText({
                text: badgeText,
                tabId: sender.tab?.id
            });

            if (actionAPI.setBadgeBackgroundColor) {
                actionAPI.setBadgeBackgroundColor({
                    color: '#c00',
                    tabId: sender.tab?.id
                });
            }
        }
    }
    return true;
});