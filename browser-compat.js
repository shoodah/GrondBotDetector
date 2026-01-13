// ============================================
// BROWSER COMPATIBILITY LAYER
// ============================================
// This file provides cross-browser compatibility between Chrome and Safari
// Add this as the FIRST script in your content_scripts and background

(function() {
'use strict';

// ============================================
// 1. BROWSER API NAMESPACE COMPATIBILITY
// ============================================

// Safari uses 'browser' namespace, Chrome uses 'chrome'
// This creates a unified 'browser' namespace that works everywhere
if (typeof browser === 'undefined') {
    // Chrome/Chromium - create browser namespace pointing to chrome
    window.browser = window.chrome;
}

    // Also ensure chrome namespace exists for Safari
    if (typeof chrome === 'undefined' && typeof browser !== 'undefined') {
        window.chrome = window.browser;
    }

    // ============================================
    // 2. PROMISE-BASED API WRAPPER
    // ============================================

    // Chrome's APIs are callback-based, Safari's are promise-based
    // This wrapper ensures both work with Promises
    const promisifyChrome = (obj, method) => {
        return (...args) => {
            return new Promise((resolve, reject) => {
                obj[method](...args, (result) => {
                    if (chrome.runtime.lastError) {
                        reject(chrome.runtime.lastError);
                    } else {
                        resolve(result);
                    }
                });
            });
        };
    };

    // ============================================
    // 3. STORAGE API COMPATIBILITY
    // ============================================

    if (window.browser && window.browser.storage) {
        // Wrap storage APIs to ensure promise-based behavior
        const originalStorage = window.browser.storage.local;

        window.browserStorage = {
            get: (keys) => {
                if (originalStorage.get.length === 1) {
                    // Safari - already returns promise
                    return originalStorage.get(keys);
                } else {
                    // Chrome - needs promisification
                    return promisifyChrome(originalStorage, 'get')(keys);
                }
            },
            set: (items) => {
                if (originalStorage.set.length === 1) {
                    return originalStorage.set(items);
                } else {
                    return promisifyChrome(originalStorage, 'set')(items);
                }
            },
            remove: (keys) => {
                if (originalStorage.remove.length === 1) {
                    return originalStorage.remove(keys);
                } else {
                    return promisifyChrome(originalStorage, 'remove')(keys);
                }
            }
        };
    }

    // ============================================
    // 4. RUNTIME MESSAGING COMPATIBILITY
    // ============================================

    // Unified message sending
    window.sendMessage = (message) => {
        return new Promise((resolve, reject) => {
            try {
                if (browser.runtime.sendMessage.length === 1) {
                    // Safari - returns promise
                    browser.runtime.sendMessage(message)
                        .then(resolve)
                        .catch(reject);
                } else {
                    // Chrome - uses callback
                    browser.runtime.sendMessage(message, (response) => {
                        if (chrome.runtime.lastError) {
                            reject(chrome.runtime.lastError);
                        } else {
                            resolve(response);
                        }
                    });
                }
            } catch (error) {
                reject(error);
            }
        });
    };

    // ============================================
    // 5. TAB API COMPATIBILITY
    // ============================================

    window.browserTabs = {
        query: (queryInfo) => {
            if (browser.tabs.query.length === 1) {
                return browser.tabs.query(queryInfo);
            } else {
                return promisifyChrome(browser.tabs, 'query')(queryInfo);
            }
        },
        sendMessage: (tabId, message) => {
            if (browser.tabs.sendMessage.length === 2) {
                return browser.tabs.sendMessage(tabId, message);
            } else {
                return promisifyChrome(browser.tabs, 'sendMessage')(tabId, message);
            }
        }
    };

    // ============================================
    // 6. BROWSER DETECTION
    // ============================================

    window.browserInfo = {
        isChrome: typeof chrome !== 'undefined' && !!chrome.runtime && !!chrome.runtime.id,
        isSafari: typeof safari !== 'undefined' || 
                  (navigator.userAgent.indexOf('Safari') !== -1 && 
                   navigator.userAgent.indexOf('Chrome') === -1),
        isFirefox: typeof browser !== 'undefined' && 
                   browser.runtime && 
                   browser.runtime.getBrowserInfo !== undefined,
        isEdge: navigator.userAgent.indexOf('Edg') !== -1
    };

    // Log browser type for debugging
    console.log('🔍 Bot Detector - Browser detected:', 
        window.browserInfo.isSafari ? 'Safari' :
        window.browserInfo.isChrome ? 'Chrome' :
        window.browserInfo.isFirefox ? 'Firefox' :
        window.browserInfo.isEdge ? 'Edge' : 'Unknown'
    );

    // ============================================
    // 7. ACTION/BROWSER_ACTION COMPATIBILITY
    // ============================================

    // Chrome MV3 uses 'action', MV2 and Safari use 'browserAction'
    if (browser.action && !browser.browserAction) {
        browser.browserAction = browser.action;
    } else if (browser.browserAction && !browser.action) {
        browser.action = browser.browserAction;
    }

    // ============================================
    // 8. BADGE COMPATIBILITY
    // ============================================

    window.setBadge = (text, tabId) => {
        try {
            const actionAPI = browser.action || browser.browserAction;
            if (actionAPI && actionAPI.setBadgeText) {
                const options = { text: text.toString() };
                if (tabId) options.tabId = tabId;

                actionAPI.setBadgeText(options);

                // Set badge color if supported
                if (actionAPI.setBadgeBackgroundColor) {
                    const colorOptions = { color: '#c00' };
                    if (tabId) colorOptions.tabId = tabId;
                    actionAPI.setBadgeBackgroundColor(colorOptions);
                }
            }
        } catch (error) {
            console.warn('Badge setting not supported:', error);
        }
    };

    // ============================================
    // 9. NOTIFICATION COMPATIBILITY
    // ============================================

    window.showNotification = (title, message) => {
        return new Promise((resolve, reject) => {
            if (browser.notifications && browser.notifications.create) {
                const options = {
                    type: 'basic',
                    iconUrl: browser.runtime.getURL('icons/icon128.png'),
                    title: title,
                    message: message
                };

                if (browser.notifications.create.length === 2) {
                    // Safari/Promise-based
                    browser.notifications.create(options)
                        .then(resolve)
                        .catch(reject);
                } else {
                    // Chrome/Callback-based
                    browser.notifications.create(options, (notificationId) => {
                        if (chrome.runtime.lastError) {
                            reject(chrome.runtime.lastError);
                        } else {
                            resolve(notificationId);
                        }
                    });
                }
            } else {
                // Fallback: use browser notification if API not available
                if ('Notification' in window && Notification.permission === 'granted') {
                    new Notification(title, { body: message });
                    resolve();
                } else {
                    console.warn('Notifications not supported');
                    resolve();
                }
            }
        });
    };

    // ============================================
    // 10. CONTEXT MENU COMPATIBILITY
    // ============================================

    window.createContextMenu = (options) => {
        return new Promise((resolve, reject) => {
            if (browser.contextMenus && browser.contextMenus.create) {
                try {
                    if (browser.contextMenus.create.length === 1) {
                        // Safari - returns promise
                        browser.contextMenus.create(options)
                            .then(resolve)
                            .catch(reject);
                    } else {
                        // Chrome - callback based
                        const id = browser.contextMenus.create(options, () => {
                            if (chrome.runtime.lastError) {
                                reject(chrome.runtime.lastError);
                            } else {
                                resolve(id);
                            }
                        });
                    }
                } catch (error) {
                    reject(error);
                }
            } else {
                console.warn('Context menus not supported');
                resolve();
            }
        });
    };

    // ============================================
    // 11. WEB REQUEST COMPATIBILITY
    // ============================================

    // Safari has limited webRequest API support
    window.hasWebRequest = !!(browser.webRequest && browser.webRequest.onBeforeRequest);

    // ============================================
    // 12. DECLARATIVE NET REQUEST
    // ============================================

    // Safari doesn't support declarativeNetRequest
    window.hasDeclarativeNetRequest = !!(browser.declarativeNetRequest);

    // ============================================
    // 13. CONSOLE LOGGING HELPER
    // ============================================

    // Unified logging that works across browsers
    window.logInfo = (message, ...args) => {
        console.log(`🔍 Bot Detector [${window.browserInfo.isSafari ? 'Safari' : 'Chrome'}]:`, message, ...args);
    };

    window.logError = (message, ...args) => {
        console.error(`❌ Bot Detector [${window.browserInfo.isSafari ? 'Safari' : 'Chrome'}]:`, message, ...args);
    };

    // ============================================
    // 14. EXTENSION URL HELPER
    // ============================================

    window.getExtensionURL = (path) => {
        try {
            // Ensure path starts with a forward slash
            const normalizedPath = path.startsWith('/') ? path : `/${path}`;
            return browser.runtime.getURL(normalizedPath);
        } catch (error) {
            console.error('Error getting extension URL:', error);
            return `chrome-extension://extension-id${path.startsWith('/') ? path : `/${path}`}`;
        }
    };

    // ============================================
    // 15. SAFARI-SPECIFIC WORKAROUNDS
    // ============================================

    // ============================================
    // 20. INITIALIZATION COMPLETE
    // ============================================

    // Set flag to indicate compatibility layer is loaded
    window.browserCompatibilityLoaded = true;

    // For testing
    if (typeof module !== 'undefined' && module.exports) {
      module.exports = {
        browserCompatibilityLoaded: true,
        browser: window.browser,
        chrome: window.chrome
      };
    }

    // Log that compatibility layer is loaded
    console.log('Browser compatibility layer initialized');

    if (window.browserInfo.isSafari) {
        // Safari-specific fixes

        // Fix for storage.local in Safari
        if (!browser.storage.local) {
            console.warn('Safari storage.local not available, using fallback');

            window.browserStorage = {
                get: async (keys) => {
                    const result = {};
                    if (Array.isArray(keys)) {
                        keys.forEach(key => {
                            const value = localStorage.getItem(key);
                            if (value !== null) {
                                try {
                                    result[key] = JSON.parse(value);
                                } catch (e) {
                                    result[key] = value;
                                }
                            }
                        });
                    } else if (typeof keys === 'object') {
                        Object.keys(keys).forEach(key => {
                            const value = localStorage.getItem(key);
                            result[key] = value !== null ? JSON.parse(value) : keys[key];
                        });
                    }
                    return result;
                },
                set: async (items) => {
                    Object.keys(items).forEach(key => {
                        localStorage.setItem(key, JSON.stringify(items[key]));
                    });
                },
                remove: async (keys) => {
                    if (Array.isArray(keys)) {
                        keys.forEach(key => localStorage.removeItem(key));
                    } else {
                        localStorage.removeItem(keys);
                    }
                }
            };
        }
    }

    // ============================================
    // 16. READY SIGNAL
    // ============================================

    // Signal that compatibility layer is loaded
    window.browserCompatibilityLoaded = true;
    console.log('✅ Browser compatibility layer loaded successfully');
})(window);

// ============================================
// USAGE EXAMPLES:
// ============================================

/*
// Instead of:
chrome.storage.local.get([‘key’], (result) => {
console.log(result.key);
});

// Use:
browserStorage.get([‘key’]).then(result => {
console.log(result.key);
});

// Instead of:
chrome.runtime.sendMessage({action: ‘test’}, (response) => {
console.log(response);
});

// Use:
sendMessage({action: ‘test’}).then(response => {
console.log(response);
});

// Instead of:
chrome.action.setBadgeText({text: ‘5’});

// Use:
setBadge(‘5’);

// Check browser type:
if (browserInfo.isSafari) {
// Safari-specific code
}

// Logging:
logInfo(‘Extension loaded’);
logError(‘Something went wrong’, error);
*/