// State Management
let releaseData = null;
let activeFilters = {
    search: '',
    types: [],
    sort: 'desc',
    viewMode: 'grouped' // 'grouped' or 'list'
};

// DOM Elements
const feedContainer = document.getElementById('feedContainer');
const searchInput = document.getElementById('searchInput');
const clearSearchBtn = document.getElementById('clearSearchBtn');
const typeFiltersContainer = document.getElementById('typeFilters');
const sortOrderSelect = document.getElementById('sortOrder');
const viewGroupedBtn = document.getElementById('viewGrouped');
const viewListBtn = document.getElementById('viewList');
const resetFiltersBtn = document.getElementById('resetFiltersBtn');
const activeTagsContainer = document.getElementById('activeTagsContainer');
const visibleCountSpan = document.getElementById('visibleCount');
const totalCountSpan = document.getElementById('totalCount');
const lastUpdatedText = document.querySelector('#lastUpdatedBadge .text');
const refreshBtn = document.getElementById('refreshBtn');
const themeToggleBtn = document.getElementById('themeToggleBtn');
const backToTopBtn = document.getElementById('backToTopBtn');
const toastContainer = document.getElementById('toastContainer');

// Stats Counters
const statTotal = document.getElementById('statTotal');
const statFeatures = document.getElementById('statFeatures');
const statChanges = document.getElementById('statChanges');
const statBreaking = document.getElementById('statBreaking');

// Initialize App
document.addEventListener('DOMContentLoaded', () => {
    initTheme();
    fetchReleases();
    setupEventListeners();
});

// Theme Management
function initTheme() {
    const savedTheme = localStorage.getItem('theme') || 'dark';
    setTheme(savedTheme);
}

function setTheme(theme) {
    if (theme === 'light') {
        document.body.classList.remove('dark-theme');
        document.body.classList.add('light-theme');
        themeToggleBtn.innerHTML = '<i class="fa-solid fa-sun"></i>';
        localStorage.setItem('theme', 'light');
    } else {
        document.body.classList.remove('light-theme');
        document.body.classList.add('dark-theme');
        themeToggleBtn.innerHTML = '<i class="fa-solid fa-moon"></i>';
        localStorage.setItem('theme', 'dark');
    }
}

// Show Toast Notifications
function showToast(message, type = 'info') {
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    
    let icon = 'fa-info-circle';
    if (type === 'success') icon = 'fa-circle-check';
    if (type === 'error') icon = 'fa-circle-exclamation';
    
    toast.innerHTML = `
        <i class="fa-solid ${icon}"></i>
        <span>${message}</span>
    `;
    
    toastContainer.appendChild(toast);
    
    // Auto dismiss after 3 seconds
    setTimeout(() => {
        toast.classList.add('toast-fade-out');
        toast.addEventListener('animationend', () => {
            toast.remove();
        });
    }, 3000);
}

// Fetch Release Notes
async function fetchReleases() {
    setLoadingState();
    try {
        const response = await fetch('/api/releases');
        if (!response.ok) throw new Error('Failed to fetch data from API');
        
        releaseData = await response.json();
        
        if (releaseData.error) {
            throw new Error(releaseData.error);
        }
        
        // Update updated time
        if (releaseData.updated) {
            const dateStr = new Date(releaseData.updated).toLocaleDateString('en-US', {
                month: 'short',
                day: 'numeric',
                hour: '2-digit',
                minute: '2-digit'
            });
            lastUpdatedText.textContent = `Synced: ${dateStr}`;
        }
        
        // Generate stats and render
        calculateStats();
        generateTypeFilters();
        renderFeed();
        
        showToast('Successfully synchronized BigQuery release notes!', 'success');
        
        // Check url hash for deep linking
        handleDeepLink();
        
    } catch (error) {
        console.error(error);
        feedContainer.innerHTML = `
            <div class="no-results-card glass-panel">
                <i class="fa-solid fa-triangle-exclamation"></i>
                <h3>Sync Failed</h3>
                <p>${error.message}</p>
                <button class="btn btn-primary" onclick="fetchReleases()">
                    <i class="fa-solid fa-arrows-rotate"></i> Try Again
                </button>
            </div>
        `;
        lastUpdatedText.textContent = 'Sync Failed';
        showToast('Error syncing release notes feed', 'error');
    }
}

function setLoadingState() {
    feedContainer.innerHTML = `
        <div class="skeleton-card glass-panel"></div>
        <div class="skeleton-card glass-panel"></div>
        <div class="skeleton-card glass-panel"></div>
    `;
    lastUpdatedText.textContent = 'Syncing...';
    document.querySelector('#lastUpdatedBadge .pulse-dot').style.animationPlayState = 'running';
}

// Calculate Statistics
function calculateStats() {
    if (!releaseData || !releaseData.entries) return;
    
    let totalItems = 0;
    let features = 0;
    let changes = 0;
    let breaking = 0;
    
    releaseData.entries.forEach(entry => {
        entry.items.forEach(item => {
            totalItems++;
            const typeLower = item.type.toLowerCase();
            if (typeLower.includes('feature')) features++;
            else if (typeLower.includes('change')) changes++;
            else if (typeLower.includes('breaking') || typeLower.includes('issue')) breaking++;
        });
    });
    
    // Animate stats counter
    animateCounter(statTotal, totalItems);
    animateCounter(statFeatures, features);
    animateCounter(statChanges, changes);
    animateCounter(statBreaking, breaking);
}

function animateCounter(element, target) {
    let current = 0;
    const increment = Math.max(1, Math.ceil(target / 30));
    const timer = setInterval(() => {
        current += increment;
        if (current >= target) {
            current = target;
            clearInterval(timer);
        }
        element.textContent = current;
    }, 15);
}

// Generate Dynamic Category Filters
function generateTypeFilters() {
    if (!releaseData || !releaseData.entries) return;
    
    const typeCounts = {};
    releaseData.entries.forEach(entry => {
        entry.items.forEach(item => {
            typeCounts[item.type] = (typeCounts[item.type] || 0) + 1;
        });
    });
    
    typeFiltersContainer.innerHTML = '';
    
    // Sort types alphabetically
    Object.keys(typeCounts).sort().forEach(type => {
        const option = document.createElement('label');
        option.className = 'filter-option';
        option.id = `filter-option-${type.toLowerCase()}`;
        
        const isChecked = activeFilters.types.includes(type);
        
        option.innerHTML = `
            <div class="filter-checkbox-wrapper">
                <input type="checkbox" value="${type}" ${isChecked ? 'checked' : ''}>
                <span>${type}</span>
            </div>
            <span class="count-badge">${typeCounts[type]}</span>
        `;
        
        // Checkbox change listener
        const checkbox = option.querySelector('input');
        checkbox.addEventListener('change', (e) => {
            if (e.target.checked) {
                activeFilters.types.push(type);
            } else {
                activeFilters.types = activeFilters.types.filter(t => t !== type);
            }
            renderFeed();
        });
        
        typeFiltersContainer.appendChild(option);
    });
}

// Setup Event Listeners
function setupEventListeners() {
    // Search input
    searchInput.addEventListener('input', (e) => {
        activeFilters.search = e.target.value.trim().toLowerCase();
        if (activeFilters.search) {
            clearSearchBtn.style.display = 'block';
        } else {
            clearSearchBtn.style.display = 'none';
        }
        renderFeed();
    });
    
    // Clear search
    clearSearchBtn.addEventListener('click', () => {
        searchInput.value = '';
        activeFilters.search = '';
        clearSearchBtn.style.display = 'none';
        renderFeed();
    });
    
    // Sort selection
    sortOrderSelect.addEventListener('change', (e) => {
        activeFilters.sort = e.target.value;
        renderFeed();
    });
    
    // View modes
    viewGroupedBtn.addEventListener('click', () => {
        activeFilters.viewMode = 'grouped';
        viewGroupedBtn.classList.add('active');
        viewListBtn.classList.remove('active');
        renderFeed();
    });
    
    viewListBtn.addEventListener('click', () => {
        activeFilters.viewMode = 'list';
        viewListBtn.classList.add('active');
        viewGroupedBtn.classList.remove('active');
        renderFeed();
    });
    
    // Reset filters
    resetFiltersBtn.addEventListener('click', () => {
        activeFilters.search = '';
        activeFilters.types = [];
        activeFilters.sort = 'desc';
        
        searchInput.value = '';
        clearSearchBtn.style.display = 'none';
        sortOrderSelect.value = 'desc';
        
        // Uncheck all boxes
        typeFiltersContainer.querySelectorAll('input[type="checkbox"]').forEach(cb => {
            cb.checked = false;
        });
        
        renderFeed();
        showToast('Filters reset', 'info');
    });
    
    // Refresh button
    refreshBtn.addEventListener('click', () => {
        // Simple rotation animation
        const icon = refreshBtn.querySelector('i');
        icon.classList.add('fa-spin');
        fetchReleases().finally(() => {
            icon.classList.remove('fa-spin');
        });
    });
    
    // Theme toggle
    themeToggleBtn.addEventListener('click', () => {
        const isDark = document.body.classList.contains('dark-theme');
        setTheme(isDark ? 'light' : 'dark');
    });
    
    // Scroll events for back-to-top
    window.addEventListener('scroll', () => {
        if (window.scrollY > 300) {
            backToTopBtn.classList.add('visible');
        } else {
            backToTopBtn.classList.remove('visible');
        }
    });
    
    backToTopBtn.addEventListener('click', () => {
        window.scrollTo({ top: 0, behavior: 'smooth' });
    });
}

// Deep Linking Handler
function handleDeepLink() {
    const hash = window.location.hash;
    if (hash) {
        const targetElement = document.querySelector(hash);
        if (targetElement) {
            setTimeout(() => {
                targetElement.scrollIntoView({ behavior: 'smooth', block: 'center' });
                targetElement.style.borderColor = 'var(--accent-primary)';
                targetElement.style.boxShadow = 'var(--shadow-glow-blue)';
            }, 500);
        }
    }
}

// Helper to filter entry items
function getFilteredItems(entry) {
    return entry.items.filter(item => {
        // Category type filter
        if (activeFilters.types.length > 0 && !activeFilters.types.includes(item.type)) {
            return false;
        }
        
        // Search term filter
        if (activeFilters.search) {
            const inType = item.type.toLowerCase().includes(activeFilters.search);
            const inBody = item.body.toLowerCase().includes(activeFilters.search);
            const inDate = entry.title.toLowerCase().includes(activeFilters.search);
            return inType || inBody || inDate;
        }
        
        return true;
    });
}

// Render Feed main logic
function renderFeed() {
    if (!releaseData || !releaseData.entries) return;
    
    // Prepare filtered entries
    let totalItemsFound = 0;
    let totalReleasesCount = 0;
    
    // Deep copy entries so we don't mutate the state
    let filteredData = releaseData.entries.map(entry => {
        const matchingItems = getFilteredItems(entry);
        totalItemsFound += matchingItems.length;
        if (matchingItems.length > 0) totalReleasesCount++;
        
        return {
            ...entry,
            items: matchingItems
        };
    }).filter(entry => entry.items.length > 0);
    
    // Apply sorting
    filteredData.sort((a, b) => {
        const dateA = new Date(a.updated);
        const dateB = new Date(b.updated);
        return activeFilters.sort === 'asc' ? dateA - dateB : dateB - dateA;
    });
    
    // Update counters
    visibleCountSpan.textContent = activeFilters.viewMode === 'grouped' ? filteredData.length : totalItemsFound;
    totalCountSpan.textContent = activeFilters.viewMode === 'grouped' ? releaseData.entries.length : getRawTotalItems();
    
    // Render Active Tags
    renderActiveTags();
    
    // Empty state check
    if (filteredData.length === 0) {
        feedContainer.innerHTML = `
            <div class="no-results-card glass-panel">
                <i class="fa-solid fa-magnifying-glass-minus"></i>
                <h3>No Release Notes Found</h3>
                <p>We couldn't find any release notes matching your search or filters. Try adjusting them.</p>
                <button class="btn btn-secondary" id="clearAllFiltersBtn">
                    Clear Search & Filters
                </button>
            </div>
        `;
        document.getElementById('clearAllFiltersBtn')?.addEventListener('click', () => {
            resetFiltersBtn.click();
        });
        return;
    }
    
    // Render view mode
    if (activeFilters.viewMode === 'grouped') {
        renderGroupedView(filteredData);
    } else {
        renderListView(filteredData);
    }
}

function getRawTotalItems() {
    let count = 0;
    releaseData.entries.forEach(entry => count += entry.items.length);
    return count;
}

// Render Grouped View (Date-grouped cards)
function renderGroupedView(data) {
    feedContainer.innerHTML = '';
    
    data.forEach(entry => {
        // E.g. tag:google.com,2016:bigquery-release-notes#June_12_2026 -> June_12_2026
        const slug = entry.id.split('#')[1] || entry.title.replace(/\s+/g, '_');
        
        const card = document.createElement('article');
        card.className = 'date-group-card glass-panel';
        card.id = slug;
        
        // Render card header
        let itemsHtml = '';
        entry.items.forEach((item, index) => {
            const badgeClass = getBadgeClass(item.type);
            itemsHtml += `
                <div class="release-item">
                    <div class="release-item-header">
                        <div class="release-item-title-wrapper">
                            <span class="type-badge ${badgeClass}">
                                ${getIconForType(item.type)} ${item.type}
                            </span>
                        </div>
                        <div class="release-item-actions">
                            <button class="item-action-btn copy-item-link" data-url="${entry.link}" data-title="${entry.title} - ${item.type}">
                                <i class="fa-regular fa-clone"></i> Copy Source
                            </button>
                        </div>
                    </div>
                    <div class="release-item-body">
                        ${item.body}
                    </div>
                </div>
            `;
        });
        
        card.innerHTML = `
            <div class="date-group-header">
                <h2 class="date-group-title">
                    <i class="fa-regular fa-calendar-check"></i> ${entry.title}
                </h2>
                <a href="${entry.link}" target="_blank" rel="noopener" class="date-group-link" title="Open official release notes page">
                    Official Docs <i class="fa-solid fa-up-right-from-square"></i>
                </a>
            </div>
            <div class="date-group-content" style="display: flex; flex-direction: column; gap: 0.85rem;">
                ${itemsHtml}
            </div>
        `;
        
        feedContainer.appendChild(card);
    });
    
    attachItemEventListeners();
}

// Render Flat List View (Single items)
function renderListView(data) {
    feedContainer.innerHTML = '';
    
    const listContainer = document.createElement('div');
    listContainer.className = 'feed-container';
    
    data.forEach(entry => {
        entry.items.forEach((item, index) => {
            const badgeClass = getBadgeClass(item.type);
            const slug = entry.id.split('#')[1] || entry.title.replace(/\s+/g, '_');
            
            const card = document.createElement('article');
            card.className = 'release-item glass-panel';
            card.style.padding = '1.5rem';
            
            card.innerHTML = `
                <div class="release-item-header" style="margin-bottom: 0.75rem;">
                    <div class="release-item-title-wrapper">
                        <span class="type-badge ${badgeClass}">
                            ${getIconForType(item.type)} ${item.type}
                        </span>
                        <span class="release-date-subtext">
                            <i class="fa-regular fa-calendar"></i> ${entry.title}
                        </span>
                    </div>
                    <div class="release-item-actions">
                        <a href="${entry.link}" target="_blank" rel="noopener" class="item-action-btn" style="text-decoration: none;">
                            <i class="fa-solid fa-up-right-from-square"></i> Source
                        </a>
                        <button class="item-action-btn copy-item-link" data-url="${entry.link}" data-title="${entry.title} - ${item.type}">
                            <i class="fa-regular fa-clone"></i> Copy Link
                        </button>
                    </div>
                </div>
                <div class="release-item-body">
                    ${item.body}
                </div>
            `;
            
            listContainer.appendChild(card);
        });
    });
    
    feedContainer.appendChild(listContainer);
    attachItemEventListeners();
}

// Dynamic Action buttons bindings
function attachItemEventListeners() {
    document.querySelectorAll('.copy-item-link').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.stopPropagation();
            const url = btn.getAttribute('data-url');
            navigator.clipboard.writeText(url)
                .then(() => {
                    showToast('Official documentation link copied to clipboard!', 'success');
                })
                .catch(err => {
                    console.error('Could not copy text: ', err);
                    showToast('Failed to copy link', 'error');
                });
        });
    });
}

// Active Tag Buttons Rendering
function renderActiveTags() {
    activeTagsContainer.innerHTML = '';
    
    if (activeFilters.search) {
        createTag(`Search: "${activeFilters.search}"`, () => {
            searchInput.value = '';
            activeFilters.search = '';
            clearSearchBtn.style.display = 'none';
            renderFeed();
        });
    }
    
    activeFilters.types.forEach(type => {
        createTag(type, () => {
            activeFilters.types = activeFilters.types.filter(t => t !== type);
            const checkbox = typeFiltersContainer.querySelector(`input[value="${type}"]`);
            if (checkbox) checkbox.checked = false;
            renderFeed();
        });
    });
}

function createTag(text, onRemove) {
    const tag = document.createElement('div');
    tag.className = 'active-tag';
    tag.innerHTML = `
        <span>${text}</span>
        <button class="active-tag-remove"><i class="fa-solid fa-xmark"></i></button>
    `;
    tag.querySelector('.active-tag-remove').addEventListener('click', onRemove);
    activeTagsContainer.appendChild(tag);
}

// Badge Helpers
function getBadgeClass(type) {
    const typeLower = type.toLowerCase();
    if (typeLower.includes('feature')) return 'feature';
    if (typeLower.includes('change')) return 'change';
    if (typeLower.includes('announcement')) return 'announcement';
    if (typeLower.includes('breaking')) return 'breaking';
    if (typeLower.includes('issue')) return 'issue';
    return 'general';
}

function getIconForType(type) {
    const typeLower = type.toLowerCase();
    if (typeLower.includes('feature')) return '<i class="fa-solid fa-wand-magic-sparkles"></i>';
    if (typeLower.includes('change')) return '<i class="fa-solid fa-code-compare"></i>';
    if (typeLower.includes('announcement')) return '<i class="fa-solid fa-bullhorn"></i>';
    if (typeLower.includes('breaking')) return '<i class="fa-solid fa-triangle-exclamation"></i>';
    if (typeLower.includes('issue')) return '<i class="fa-solid fa-bug"></i>';
    return '<i class="fa-solid fa-circle-info"></i>';
}
