// ============================================
// Grond Bot Detector - Enhanced content.js 
// ============================================

class AdvancedBotDetector {
    constructor() {
        // Initialize with safe defaults
        this.scannedCount = 0;
        this.flaggedCount = 0;
        this.botHistory = [];
        this.contentHashes = new Map();
        this.accountProfiles = new Map(); // Track account behavior over time
        this.knownBotIds = new Set();
        this.checkedElements = new WeakSet();
        this.isActive = true;
        this.lastScanTime = 0;
        this.scanInterval = 3000; // 3 seconds between scans
        
        // Enhanced detection patterns
        this.suspiciousPatterns = {
            // Enhanced username patterns
            usernames: [
                /^[a-z]+\.[a-z]+\.\d{4,}$/i,      // al.wright.888670
                /^[a-z]+[._-]?\d{6,}$/i,           // user123456, user-123456, user_123456
                /^[a-z]{2,4}\d{4,8}$/i,            // ab12345678
                /^\d{4,}[a-z]+\d*$/i,              // 1234john
                /^[a-z]+\d*[._-]\d+[a-z]*$/i,      // user-1234, user_1234
                /^[a-z]+[0-9._-]*[0-9]$/i,         // Ends with numbers
                /^[a-z]+[0-9._-]*[a-z][0-9._-]*$/i // Mixed with numbers and separators
            ],
            
            // Enhanced bio patterns
            bios: [
                /\b(dm for|dm me|whatsapp|telegram|wickr|contact me|message me|pm me|dm for details)\b/gi,
                /\b(investment|profit|earn money|make money|passive income|work from home|financial freedom)\b/gi,
                /\b(click link|link in bio|check bio|visit profile|check my profile|see more)\b/gi,
                /\b(crypto|bitcoin|forex|trading|stock market|binary options|forex trading|investment)\b/gi,
                /\b(free|bonus|discount|limited time|offer|promotion|deal|sale|bargain)\b/gi,
                /\b(join now|sign up|register|subscribe|follow for more|turn on notifications)\b/gi
            ],
            
            // Enhanced spam patterns
            spam: [
                'whatsapp', 'dm me', 'invest', 'crypto', 'profit', 
                'click here', 'buy now', 'limited time', 'make money',
                'earn cash', 'free gift', 'work from home', 'get rich',
                'bitcoin', 'forex', 'casino', 'lottery', 'viagra',
                'investment', 'passive income', 'financial freedom',
                'join now', 'sign up', 'register', 'subscribe',
                'follow for more', 'turn on notifications', 'check bio',
                'link in bio', 'contact me', 'message me', 'pm me'
            ],
            
            // Enhanced coordination patterns
            coordination: [
                /\b(share|retweet|rt|tag someone|spread the word|tell everyone)\b/gi,
                /\b(copy and paste|everyone needs to see|must read|important update)\b/gi,
                /\b(breaking news|urgent|alert|warning|attention|must watch)\b/gi
            ]
        };
        
        // Initialize
        this.initialize();
    }

    // Initialize the detector
    initialize() {
        if (!this.isFacebookPage()) {
            console.warn('Grond Bot Detector: Not a Facebook page');
            return;
        }

        console.log('🛡️ Grond Bot Detector: Initializing advanced detection...');
        
        // Set up message listener first
        this.setupMessageListener();
        
        // Start with a small delay to let the page load
        setTimeout(() => {
            this.scanPage();
            this.setupObservers();
        }, 2000);
    }

    // Check if we're on a Facebook page
    isFacebookPage() {
        try {
            return window.location.hostname.includes('facebook.com') || 
                   window.location.hostname.includes('fb.com');
        } catch (e) {
            return false;
        }
    }

    // Set up message listener for popup communication
    setupMessageListener() {
        chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
            if (!this.isActive) return false;

            try {
                if (request.action === 'getStats') {
                    sendResponse(this.getStats());
                } else if (request.action === 'rescan') {
                    this.safeRescan().then(() => {
                        sendResponse(this.getStats());
                    });
                    return true;
                } else if (request.action === 'ping') {
                    sendResponse('pong');
                }
            } catch (error) {
                console.error('Grond Bot Detector: Error handling message:', error);
                sendResponse({ error: error.message });
            }
            return true;
        });
    }

    // Get current stats
    getStats() {
        return {
            scanned: this.scannedCount,
            flagged: this.flaggedCount,
            recentBots: this.botHistory.slice(0, 10),
            lastUpdated: new Date().toISOString(),
            isActive: this.isActive
        };
    }

    // Safe rescan with rate limiting
    async safeRescan() {
        const now = Date.now();
        if (now - this.lastScanTime < this.scanInterval) {
            console.log('Grond Bot Detector: Rescan too soon, skipping');
            return;
        }
        
        this.lastScanTime = now;
        console.log('Grond Bot Detector: Starting scan...');
        
        try {
            await this.scanPage();
            console.log('Grond Bot Detector: Scan completed');
        } catch (error) {
            console.error('Grond Bot Detector: Error during scan:', error);
        }
    }

    // Get post elements from the page
    getPostElements() {
        // Try different selectors to find posts
        const selectors = [
            'div[role="article"]', // Main post container
            'div[data-pagelet*="FeedUnit"]', // Feed unit
            'div[data-ad-preview*="message"]', // Post with message
            'div[data-testid*="post_message"]' // Post message test ID
        ];
        
        for (const selector of selectors) {
            const posts = Array.from(document.querySelectorAll(selector));
            if (posts.length > 0) {
                return posts.filter(post => {
                    // Filter out posts we've already checked
                    return !this.checkedElements.has(post);
                });
            }
        }
        return [];
    }

    // Set up mutation observers
    setupObservers() {
        try {
            const feedObserver = new MutationObserver((mutations) => {
                if (!this.isActive) return;
                
                let shouldScan = false;
                for (const mutation of mutations) {
                    if (mutation.addedNodes.length > 0) {
                        shouldScan = true;
                        break;
                    }
                }
                
                if (shouldScan) {
                    this.safeRescan();
                }
            });
            
            // Start observing the feed container
            const feedContainer = document.getElementById('stream_pagelet') || 
                                document.getElementById('contentArea') || 
                                document.body;
            
            feedObserver.observe(feedContainer, {
                childList: true,
                subtree: true,
                attributes: false,
                characterData: false
            });
            
            // Store observer for cleanup
            this.observers = [feedObserver];
            
        } catch (error) {
            console.error('Grond Bot Detector: Error setting up observers:', error);
        }
                }
                
                if (shouldScan) this.scheduleScan();
            });

            const mainContent = document.querySelector('[role="main"]') || document.body;
            
            feedObserver.observe(mainContent, {
                childList: true,
                subtree: true
            });

            window.addEventListener('beforeunload', () => {
                feedObserver.disconnect();
                if (this.scanInterval) clearTimeout(this.scanInterval);
                this.isActive = false;
            });
        } catch (error) {
            console.error('Grond Bot Detector: Error setting up observers:', error);
        }
    }

    scheduleScan() {
        if (this.scanInterval) clearTimeout(this.scanInterval);
        this.scanInterval = setTimeout(() => {
            this.scanPage();
            this.scanInterval = null;
        }, 1500);
    }

    async scanPage() {
        if (!this.isActive) return;
        
        try {
            const posts = this.getPostElements();
            const newBots = [];
            
            for (const post of posts) {
                if (this.checkedElements.has(post)) continue;
                
                this.checkedElements.add(post);
                this.scannedCount++;
                
                const postData = await this.extractPostData(post);
                if (!postData) continue;
                
                const analysis = this.analyzePost(postData);
                
                // Lower threshold for better detection (35 instead of 40)
                if (analysis.score >= 35) {
                    this.flaggedCount++;
                    const botData = {
                        id: `bot-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
                        name: postData.username,
                        username: postData.username.toLowerCase().replace(/\s+/g, ''),
                        confidence: analysis.score,
                        reasons: analysis.reasons,
                        riskLevel: analysis.riskLevel,
                        accountAge: postData.accountAge,
                        friendCount: postData.friendCount,
                        lastSeen: new Date().toISOString(),
                        timestamp: new Date().toISOString()
                    };
                    
                    this.botHistory.unshift(botData);
                    if (this.botHistory.length > 50) {
                        this.botHistory = this.botHistory.slice(0, 50);
                    }
                    
                    newBots.push(botData);
                    this.flagPost(post, analysis);
                }
            }
            
            // Notify popup
            try {
                chrome.runtime.sendMessage({
                    action: 'updateStats',
                    scanned: this.scannedCount,
                    flagged: this.flaggedCount,
                    newBots: newBots
                }).catch(() => {});
            } catch (e) {}

        } catch (error) {
            console.error('Grond Bot Detector: Error during scan:', error);
        }
    }

    getPostElements() {
        const selectors = [
            'div[role="article"]',
            'div[data-pagelet^="FeedUnit_"]',
            'div[data-testid="fbfeedelement"]',
            'div[aria-posinset]'
        ];
        
        const posts = new Set();
        selectors.forEach(selector => {
            try {
                document.querySelectorAll(selector).forEach(el => posts.add(el));
            } catch (e) {}
        });
        
        return Array.from(posts);
    }

    async extractPostData(postElement) {
        try {
            // Extract author info
            const authorSelectors = [
                'h2 a[role="link"]',
                'h3 a[role="link"]',
                'strong a[role="link"]',
                'span[dir="auto"] a[role="link"]'
            ];
            
            let authorElement = null;
            for (const selector of authorSelectors) {
                authorElement = postElement.querySelector(selector);
                if (authorElement && authorElement.textContent.trim()) break;
            }
            
            if (!authorElement) return null;

            const username = authorElement.textContent.trim();
            const profileUrl = authorElement.href || '';
            
            // Extract post content
            const contentSelectors = [
                'div[data-ad-comet-preview="message"]',
                'div[data-testid="post_message"]',
                'div[dir="auto"]'
            ];
            
            let contentElement = null;
            for (const selector of contentSelectors) {
                contentElement = postElement.querySelector(selector);
                if (contentElement && contentElement.textContent.trim()) break;
            }
            
            const text = contentElement ? contentElement.textContent.trim() : '';
            
            // Extract account age and creation date
            const accountAge = this.extractAccountAge(postElement);
            const accountCreated = this.extractAccountCreated(postElement);
            
            // Extract friend count
            const friendCount = this.extractFriendCount(postElement);
            
            // Extract profile picture info
            const profilePicInfo = this.extractProfilePicture(postElement);
            
            // Extract posting frequency
            const postingFrequency = await this.analyzePostingFrequency(username, profileUrl);
            
            // Extract bio
            const bio = this.extractBio(postElement);
            
            return {
                username,
                text,
                profileUrl,
                accountAge,
                accountCreated,
                friendCount,
                hasProfilePicture: profilePicInfo.hasProfilePicture,
                isDefaultAvatar: profilePicInfo.isDefaultAvatar,
                isHumanFace: profilePicInfo.isHumanFace,
                isGraphic: profilePicInfo.isGraphic,
                pictureType: profilePicInfo.type,
                postingFrequency,
                bio,
                element: postElement
            };
        } catch (e) {
            return null;
        }
    }

    extractAccountAge(element) {
        // Try to find account creation date in various locations
        const textContent = element.textContent || '';
        
        // Look for "Joined" text
        const joinedMatch = textContent.match(/joined\s+(\w+)\s+(\d{4})/i);
        if (joinedMatch) {
            const month = joinedMatch[1];
            const year = parseInt(joinedMatch[2]);
            const monthMap = {
                'january': 0, 'february': 1, 'march': 2, 'april': 3, 'may': 4, 'june': 5,
                'july': 6, 'august': 7, 'september': 8, 'october': 9, 'november': 10, 'december': 11
            };
            const monthNum = monthMap[month.toLowerCase()] || 0;
            const joinDate = new Date(year, monthNum, 1);
            const ageInDays = Math.floor((Date.now() - joinDate.getTime()) / (1000 * 60 * 60 * 24));
            return ageInDays;
        }
        
        // Default: unknown
        return null;
    }

    extractAccountCreated(element) {
        const textContent = element.textContent || '';
        const joinedMatch = textContent.match(/joined\s+(\w+\s+\d{4})/i);
        return joinedMatch ? joinedMatch[1] : null;
    }

    extractFriendCount(element) {
        const textContent = element.textContent || '';
        
        // Look for friend count patterns
        const friendMatch = textContent.match(/(\d+(?:,\d+)?)\s+friends?/i);
        if (friendMatch) {
            return parseInt(friendMatch[1].replace(/,/g, ''));
        }
        
        // Look for follower count
        const followerMatch = textContent.match(/(\d+(?:,\d+)?)\s+followers?/i);
        if (followerMatch) {
            return parseInt(followerMatch[1].replace(/,/g, ''));
        }
        
        return null;
    }

    extractProfilePicture(element) {
        const imgElements = element.querySelectorAll('img');
        
        for (const img of imgElements) {
            const src = img.src || '';
            const alt = img.alt || '';
            
            // Check if it's a profile picture
            if (src.includes('profile') || alt.toLowerCase().includes('profile')) {
                // Check for default/stock avatars
                const isDefaultAvatar = src.includes('static') || 
                                       src.includes('silhouette') || 
                                       src.includes('blank') ||
                                       src.includes('default');
                
                // Analyze if it's a real human face or just a graphic
                const pictureAnalysis = this.analyzeProfilePictureType(img, src, alt);
                
                return {
                    hasProfilePicture: true,
                    isDefaultAvatar: isDefaultAvatar,
                    isHumanFace: pictureAnalysis.isHumanFace,
                    isGraphic: pictureAnalysis.isGraphic,
                    pictureType: pictureAnalysis.type
                };
            }
        }
        
        return { 
            hasProfilePicture: false, 
            isDefaultAvatar: true,
            isHumanFace: false,
            isGraphic: false,
            pictureType: 'none'
        };
    }

    analyzeProfilePictureType(imgElement, src, alt) {
        // Indicators that suggest it's NOT a human face
        const graphicIndicators = {
            // URL patterns that suggest graphics/logos
            urlPatterns: [
                /logo/i,
                /icon/i,
                /badge/i,
                /symbol/i,
                /graphic/i,
                /illustration/i,
                /cartoon/i,
                /anime/i,
                /drawing/i,
                /art/i,
                /design/i,
                /pattern/i,
                /abstract/i,
                /flag/i,
                /emoji/i
            ],
            
            // Alt text patterns
            altPatterns: [
                /logo/i,
                /icon/i,
                /graphic/i,
                /illustration/i,
                /cartoon/i,
                /anime/i,
                /drawing/i,
                /art/i,
                /symbol/i,
                /badge/i,
                /flag/i,
                /emoji/i,
                /character/i,
                /mascot/i
            ],
            
            // Common bot profile picture patterns
            botPatterns: [
                /stock[-_]?photo/i,
                /getty/i,
                /shutterstock/i,
                /unsplash/i,
                /pexels/i,
                /placeholder/i,
                /generated/i,
                /ai[-_]?generated/i,
                /thispersondoesnotexist/i,
                /synthetic/i
            ]
        };
        
        let isGraphic = false;
        let isBotGenerated = false;
        let type = 'unknown';
        
        // Check URL patterns
        for (const pattern of graphicIndicators.urlPatterns) {
            if (pattern.test(src)) {
                isGraphic = true;
                type = 'graphic';
                break;
            }
        }
        
        // Check alt text patterns
        if (!isGraphic && alt) {
            for (const pattern of graphicIndicators.altPatterns) {
                if (pattern.test(alt)) {
                    isGraphic = true;
                    type = 'graphic';
                    break;
                }
            }
        }
        
        // Check for bot-generated/stock photos
        for (const pattern of graphicIndicators.botPatterns) {
            if (pattern.test(src) || pattern.test(alt)) {
                isBotGenerated = true;
                type = 'ai-generated';
                break;
            }
        }
        
        // Additional heuristics based on image dimensions and aspect ratio
        if (imgElement.naturalWidth && imgElement.naturalHeight) {
            const width = imgElement.naturalWidth;
            const height = imgElement.naturalHeight;
            const aspectRatio = width / height;
            
            // Perfect squares often indicate logos/graphics
            if (width === height && (width === 100 || width === 200 || width === 512)) {
                isGraphic = true;
                type = 'logo';
            }
            
            // Very small images are likely icons
            if (width < 50 || height < 50) {
                isGraphic = true;
                type = 'icon';
            }
            
            // Extreme aspect ratios unlikely for profile photos
            if (aspectRatio > 2 || aspectRatio < 0.5) {
                isGraphic = true;
                type = 'banner';
            }
        }
        
        // Check for common single-color or pattern backgrounds
        // (this would require canvas analysis in a more advanced implementation)
        
        // Assume it's a human face if no graphic indicators found
        const isHumanFace = !isGraphic && !isBotGenerated;
        
        if (isHumanFace) {
            type = 'human-face';
        }
        
        return {
            isHumanFace: isHumanFace,
            isGraphic: isGraphic,
            isBotGenerated: isBotGenerated,
            type: type
        };
    }

    extractBio(element) {
        const bioSelectors = [
            '[data-ad-comet-preview="bio"]',
            'div.bio',
            '[aria-label*="bio"]'
        ];
        
        for (const selector of bioSelectors) {
            const bioElement = element.querySelector(selector);
            if (bioElement) {
                return bioElement.textContent.trim();
            }
        }
        
        return '';
    }

    async analyzePostingFrequency(username, profileUrl) {
        // Track posting patterns over time
        if (!this.accountProfiles.has(username)) {
            this.accountProfiles.set(username, {
                posts: [],
                firstSeen: Date.now()
            });
        }
        
        const profile = this.accountProfiles.get(username);
        profile.posts.push(Date.now());
        
        // Keep only last 24 hours of posts
        const oneDayAgo = Date.now() - (24 * 60 * 60 * 1000);
        profile.posts = profile.posts.filter(time => time > oneDayAgo);
        
        const postsPerDay = profile.posts.length;
        const accountAgeInDays = Math.max(1, (Date.now() - profile.firstSeen) / (1000 * 60 * 60 * 24));
        
        return {
            postsPerDay,
            postsPerHour: postsPerDay / 24,
            accountAgeInDays,
            totalPosts: profile.posts.length
        };
                reasons.push(`Suspicious username pattern: matches bot naming convention`);
                break;
            }
        }
        
        // Check for numeric-heavy usernames
        const digitRatio = (postData.username.match(/\d/g) || []).length / postData.username.length;
        if (digitRatio > 0.5) {
            score += 15;
            reasons.push('Username is mostly numbers (bot indicator)');
        }

        // === 2. ACCOUNT AGE ANALYSIS (0-30 points) - Critical bot indicator ===
        if (postData.accountAge !== null) {
            if (postData.accountAge < 7) {
                score += 30;
                reasons.push(`Very new account (${postData.accountAge} days old)`);
            } else if (postData.accountAge < 30) {
                score += 20;
                reasons.push(`New account (${postData.accountAge} days old)`);
            } else if (postData.accountAge < 90) {
                score += 10;
                reasons.push(`Recent account (${postData.accountAge} days old)`);
            }
        }

        // === 3. FRIEND COUNT ANALYSIS (0-25 points) - Social graph indicators ===
        if (postData.friendCount !== null) {
            if (postData.friendCount < 10) {
                score += 25;
                reasons.push(`Very few friends (${postData.friendCount})`);
            } else if (postData.friendCount < 50) {
                score += 15;
                reasons.push(`Low friend count (${postData.friendCount})`);
            } else if (postData.friendCount > 5000) {
                score += 10;
                reasons.push(`Suspiciously high friend count (${postData.friendCount})`);
            }
            
            // New account with many friends = likely bot
            if (postData.accountAge && postData.accountAge < 30 && postData.friendCount > 500) {
                score += 20;
                reasons.push('New account with many friends (bot farm indicator)');
            }
        }

        // === 4. PROFILE PICTURE ANALYSIS (0-30 points) - Enhanced detection ===
        if (postData.isDefaultAvatar) {
            score += 25;
            reasons.push('Using default/stock profile picture');
        } else if (!postData.hasProfilePicture) {
            score += 20;
            reasons.push('No profile picture');
        } else if (postData.isGraphic) {
            score += 22;
            reasons.push(`Profile picture is a graphic/logo (${postData.pictureType}), not a human face`);
        } else if (postData.pictureType === 'ai-generated') {
            score += 28;
            reasons.push('⚠️ AI-generated or stock photo detected');
        } else if (postData.pictureType === 'icon' || postData.pictureType === 'logo') {
            score += 20;
            reasons.push('Profile picture is an icon/logo (bot indicator)');
        } else if (postData.pictureType === 'cartoon' || postData.pictureType === 'anime') {
            score += 12;
            reasons.push('Profile picture is cartoon/anime (common in bot accounts)');
        } else if (!postData.isHumanFace) {
            score += 15;
            reasons.push('Profile picture does not appear to be a human face');
        }

        // === 5. BIO ANALYSIS (0-15 points) ===
        if (postData.bio) {
            for (const pattern of this.suspiciousPatterns.bios) {
                if (pattern.test(postData.bio)) {
                    score += 15;
                    reasons.push('Suspicious bio content (spam keywords)');
                    break;
                }
            }
        } else {
            score += 10;
            reasons.push('No bio information');
        }

        // === 6. POSTING FREQUENCY ANALYSIS (0-30 points) - Advanced behavioral ===
        if (postData.postingFrequency) {
            const { postsPerDay, postsPerHour } = postData.postingFrequency;
            
            if (postsPerDay > 50) {
                score += 30;
                reasons.push(`Extremely high posting rate (${postsPerDay} posts/day)`);
            } else if (postsPerDay > 30) {
                score += 20;
                reasons.push(`Very high posting rate (${postsPerDay} posts/day)`);
            } else if (postsPerDay > 15) {
                score += 10;
                reasons.push(`High posting rate (${postsPerDay} posts/day)`);
            }
            
            // Rapid-fire posting in short bursts
            if (postsPerHour > 10) {
                score += 15;
                reasons.push('Burst posting detected (bot automation)');
            }
        }

        // === 7. CONTENT ANALYSIS (0-35 points) ===
        
        // High emoji density
        const emojiCount = (postData.text.match(/[\u{1F300}-\u{1F9FF}]/gu) || []).length;
        if (emojiCount > 15) {
            score += 20;
            reasons.push(`Excessive emoji use (${emojiCount} emojis)`);
        } else if (emojiCount > 8) {
            score += 10;
            reasons.push('High emoji use');
        }

        // Spam keywords
        let spamCount = 0;
        this.suspiciousPatterns.spam.forEach(word => {
            if (text.includes(word)) {
                spamCount++;
                score += 8;
            }
        });
        
        if (spamCount > 0) {
            reasons.push(`Contains ${spamCount} spam keyword(s)`);
        }

        // URL analysis
        const urlCount = (text.match(/https?:\/\//g) || []).length;
        if (text.length < 50 && urlCount > 0) {
            score += 20;
            reasons.push('Short post with external link (spam indicator)');
        } else if (urlCount > 3) {
            score += 15;
            reasons.push(`Multiple URLs (${urlCount}) - link farming`);
        } else if (urlCount > 1) {
            score += 5;
            reasons.push(`Multiple URLs (${urlCount})`);
        }
        
        // Calculate caps ratio
        const letters = text.replace(/[^a-zA-Z]/g, '');
        const caps = text.replace(/[^A-Z]/g, '');
        const capsRatio = letters.length > 0 ? caps.length / letters.length : 0;
        
        if (capsRatio > 0.5) {
            score += 10;
            reasons.push('Excessive use of capital letters');
        }
        
        return { score, reasons, riskLevel: this.calculateRiskLevel(score) };
    }

    /**
     * Analyzes a username for bot-like patterns
     * @param {string} username - The username to analyze
     * @returns {Object} Analysis result with score and reasons
     */
    analyzeUsername(username) {
        if (!username) return { score: 0, reasons: [] };
        
        let score = 0;
        const reasons = [];
        let patternMatched = false;
        
        // Check against suspicious patterns
        for (const pattern of this.suspiciousPatterns.usernames) {
            if (pattern.test(username)) {
                if (!patternMatched) {
                    score += 20; // Base score for matching any suspicious pattern
                    reasons.push(`Suspicious username pattern`);
                    patternMatched = true;
                }
                break;
            }
        }
        
        // Check for number sequences
        const numberSequence = (username.match(/\d{4,}/g) || []).length;
        if (numberSequence > 0) {
            score += numberSequence * 5;
            reasons.push(`Contains ${numberSequence} number sequences of 4+ digits`);
        }
        
        // Check for special characters
        const specialChars = (username.match(/[._-]/g) || []).length;
        if (specialChars > 2) {
            score += specialChars * 3;
            reasons.push(`Contains ${specialChars} special characters`);
        }
        
        // Check length
        if (username.length > 20) {
            score += 10;
            reasons.push('Username is unusually long');
        }
        
        return { score, reasons };
    }

    /**
     * Calculates the risk level based on the score
     * @param {number} score - The bot detection score
     * @returns {string} The risk level (low/medium/high)
     */
    calculateRiskLevel(score) {
        // ... (rest of the method remains the same)
    }

    /**
     * Analyzes a post for bot-like behavior
     * @param {Object} postData - The post data to analyze
     * @returns {Object} Analysis result with score, reasons, and risk level
     */
    analyzePost(postData) {
        if (!postData) return { score: 0, reasons: [], riskLevel: 'low' };
        
        let score = 0;
        const reasons = [];
        const details = {};

        // 1. Analyze username
        if (postData.username) {
            const usernameAnalysis = this.analyzeUsername(postData.username);
            score += usernameAnalysis.score;
            if (usernameAnalysis.reasons.length > 0) {
                reasons.push(...usernameAnalysis.reasons);
                details.usernameAnalysis = usernameAnalysis.reasons;
            }
        }

        // 2. Analyze profile picture
        if (postData.profilePicUrl) {
            const profilePicAnalysis = this.analyzeProfilePictureType(null, postData.profilePicUrl, postData.username || '');
            if (profilePicAnalysis.isSuspicious) {
                score += profilePicAnalysis.score;
                reasons.push(profilePicAnalysis.reason);
                details.profilePicAnalysis = profilePicAnalysis;
            }
        }

        // 3. Check for spam content
        if (postData.content) {
            const content = postData.content.toLowerCase();
            let spamCount = 0;
            const matchedTerms = [];
            
            this.suspiciousPatterns.spam.forEach(word => {
                if (content.includes(word)) {
                    spamCount++;
                    matchedTerms.push(word);
                }
            });
            
            if (spamCount > 0) {
                const spamScore = Math.min(30, spamCount * 5);
                score += spamScore;
                reasons.push(`Contains ${spamCount} spam terms: ${matchedTerms.slice(0, 3).join(', ')}${spamCount > 3 ? '...' : ''}`);
                details.spamAnalysis = { count: spamCount, terms: matchedTerms, score: spamScore };
            }
        }

        // 4. Check for coordinated behavior
        if (postData.content) {
            const content = postData.content.toLowerCase();
            let coordinationHits = 0;
            const matchedPatterns = [];
            
            this.suspiciousPatterns.coordination.forEach(pattern => {
                const matches = content.match(pattern) || [];
                if (matches.length > 0) {
                    coordinationHits += matches.length;
                    matchedPatterns.push(pattern.toString());
                }
            });
            
            if (coordinationHits > 0) {
                const coordinationScore = Math.min(20, coordinationHits * 5);
                score += coordinationScore;
                reasons.push(`Detected ${coordinationHits} coordination patterns`);
                details.coordinationAnalysis = { hits: coordinationHits, patterns: matchedPatterns, score: coordinationScore };
            }
        }

        // 5. Check for duplicate content
        if (postData.content) {
            const contentHash = this.hashContent(postData.content);
            if (this.contentHashes.has(contentHash)) {
                const count = this.contentHashes.get(contentHash) + 1;
                this.contentHashes.set(contentHash, count);
                
                if (count > 1) {
                    const duplicateScore = Math.min(30, count * 5);
                    score += duplicateScore;
                    reasons.push(`Duplicate content detected (${count} occurrences)`);
                    details.duplicateContent = { count, score: duplicateScore };
                }
            } else {
                this.contentHashes.set(contentHash, 1);
            }
        }

        // 6. Analyze posting frequency
        if (postData.username) {
            const frequencyAnalysis = this.analyzePostingFrequency(postData.username, postData.profileUrl || '');
            
            if (frequencyAnalysis.isSuspicious) {
                score += frequencyAnalysis.score;
                reasons.push(frequencyAnalysis.reason);
                details.frequencyAnalysis = frequencyAnalysis;
            }
        }

        // 7. Account age analysis
        if (postData.accountAge !== undefined) {
            const ageAnalysis = {
                isSuspicious: false,
                daysOld: postData.accountAge,
                reason: '',
                score: 0
            };
            
            if (postData.accountAge < 7) {
                ageAnalysis.isSuspicious = true;
                ageAnalysis.score = 20;
                ageAnalysis.reason = `Very new account (${postData.accountAge} days old)`;
            } else if (postData.accountAge < 30) {
                ageAnalysis.isSuspicious = true;
                ageAnalysis.score = 10;
                ageAnalysis.reason = `Relatively new account (${postData.accountAge} days old)`;
            }
            
            if (ageAnalysis.isSuspicious) {
                score += ageAnalysis.score;
                reasons.push(ageAnalysis.reason);
                details.accountAgeAnalysis = ageAnalysis;
            }
        }

        // 8. Friend count analysis
        if (postData.friendCount !== null && postData.friendCount !== undefined) {
            const friendAnalysis = {
                isSuspicious: false,
                friendCount: postData.friendCount,
                reason: '',
                score: 0
            };
            
            if (postData.friendCount < 10) {
                friendAnalysis.isSuspicious = true;
                friendAnalysis.score = 15;
                friendAnalysis.reason = `Very low friend count (${postData.friendCount})`;
            } else if (postData.friendCount < 50) {
                friendAnalysis.isSuspicious = true;
                friendAnalysis.score = 8;
                friendAnalysis.reason = `Low friend count (${postData.friendCount})`;
            }
            
            if (friendAnalysis.isSuspicious) {
                score += friendAnalysis.score;
                reasons.push(friendAnalysis.reason);
                details.friendAnalysis = friendAnalysis;
            }
        }

        // Calculate confidence (0-100)
        const confidence = Math.min(100, Math.max(0, Math.round(score)));
        
        // Determine risk level (lowered threshold to 45)
        const riskLevel = confidence >= 70 ? 'high' : 
                         confidence >= 30 ? 'medium' : 'low';

        // Determine if account should be flagged as bot (lowered threshold to 45)
        const isBot = confidence >= 45;

        // Store the analysis
        const analysis = {
            id: postData.id,
            userId: postData.userId,
            username: postData.username,
            isBot,
            confidence,
            reasons,
            details,
            timestamp: Date.now(),
            riskLevel,
            score: confidence // For backward compatibility
        };

        // Update account profile if we have a user ID
        if (postData.userId) {
            if (!this.accountProfiles) {
                this.accountProfiles = new Map();
            }
            this.accountProfiles.set(postData.userId, {
                ...analysis,
                lastSeen: Date.now(),
                postCount: (this.accountProfiles.get(postData.userId)?.postCount || 0) + 1
            });
        }

        // Add to history if bot is detected
        if (isBot && postData.userId) {
            if (!this.knownBotIds) this.knownBotIds = new Set();
            if (!this.botHistory) this.botHistory = [];
            
            if (!this.knownBotIds.has(postData.userId)) {
                this.knownBotIds.add(postData.userId);
                this.botHistory.push(analysis);
                this.flaggedCount = (this.flaggedCount || 0) + 1;
            }
        }

        this.scannedCount = (this.scannedCount || 0) + 1;
        return analysis;
    }

    calculateRiskLevel(score) {
        if (score >= 70) return 'high';
        if (score >= 30) return 'medium'; // Lowered from 40 to 30 to match new threshold
        return 'low';
    }

    hashContent(text) {
        // Simple hash for content comparison
        const normalized = (text || '').toLowerCase()
            .replace(/[^a-z0-9]/g, '')
            .substring(0, 100);
        let hash = 0;
        for (let i = 0; i < normalized.length; i++) {
            const char = normalized.charCodeAt(i);
            hash = ((hash << 5) - hash) + char;
            hash = hash & hash;
        }
        return hash.toString();
    }

    flagPost(postElement, analysis) {
        if (postElement.querySelector('.grond-flag')) return;

        const flag = document.createElement('div');
        flag.className = `grond-flag grond-risk-${analysis.riskLevel}`;

        flag.innerHTML = `
            <div class="flag-header">
                <div class="flag-title">
                    <span style="font-size: 16px;">🛡️</span>
                    <span>Grond: ${analysis.riskLevel.toUpperCase()} Bot Risk</span>
                </div>
                <span class="flag-risk risk-${analysis.riskLevel}">${analysis.score}%</span>
            </div>
            <div class="flag-meta">
                <span>${analysis.reasons.length} indicators detected</span>
            </div>
            <div class="flag-reasons">
                ${analysis.reasons.slice(0, 5).map(r => `<div class="flag-reason">${r}</div>`).join('')}
                ${analysis.reasons.length > 5 ? `<div class="flag-reason">+ ${analysis.reasons.length - 5} more indicators</div>` : ''}
            </div>
        `;

        const target = postElement.querySelector('div[style*="padding-bottom"]') || postElement.firstChild;
        if (target) {
            postElement.insertBefore(flag, target);
        } else {
            postElement.prepend(flag);
        }
    }
}

    /**
     * Starts the scanning process
     */
    startScanning() {
        // Initial scan
        this.safeRescan();
        
        // Set up periodic scanning
        setInterval(() => this.safeRescan(), this.scanInterval);
        
        // Set up mutation observer for dynamic content
        this.setupObservers();
    }
}

// Global Initialization
function initializeDetector() {
    if (!window.location.hostname.includes('facebook.com') && 
        !window.location.hostname.includes('fb.com')) {
        return;
    }
    
    if (!window.grondDetector) {
        window.grondDetector = new AdvancedBotDetector();
        window.grondDetector.startScanning();
    }
}

// Initialize
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initializeDetector);
} else {
    initializeDetector();
}