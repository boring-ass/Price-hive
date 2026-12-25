/*
 * PriceHive — app.js
 *
 * Behaviour for index.html and styles.css. Classic script, loaded with `defer`.
 * No external libraries.
 *
 * DATA NOTICE: the catalog, specs, value scores and price series below are
 * SAMPLE data for development. Nothing here is a live or verified price.
 */
(function () {
  'use strict';

  // ---------------------------------------------------------------------
  // Configuration
  // ---------------------------------------------------------------------
  const CONFIG = Object.freeze({
    WATCHLIST_KEY: 'pricehive.watchlist.v1',
    MAX_COMPARE: 3,
    MAX_QUERY_LENGTH: 80,
    SEARCH_DEBOUNCE_MS: 150,
    STATUS_TIMEOUT_MS: 4000,
    HISTORY_DAYS: 365,
    DEFAULT_RANGE: '90d',
    RANGE_DAYS: Object.freeze({ '7d': 7, '30d': 30, '90d': 90, '1y': 365 }),
    RANGE_LABELS: Object.freeze({ '7d': '7 days', '30d': '30 days', '90d': '90 days', '1y': '1 year' }),
    PLACEHOLDER_IMAGE: 'assets/products/no-image.svg',
    DEFAULT_VIEW: 'view-dashboard',
    VIEW_IDS: Object.freeze([
      'view-dashboard',
      'view-discover',
      'view-compare',
      'view-hidden-gems',
      'view-price-history',
      'view-saved',
      'view-settings'
    ]),
    INITIAL_COMPARE: Object.freeze(['sample-001']),
    CHART: Object.freeze({
      WIDTH: 800,
      HEIGHT: 320,
      PAD_TOP: 16,
      PAD_RIGHT: 16,
      PAD_BOTTOM: 28,
      PAD_LEFT: 72
    })
  });

  const SVG_NS = 'http://www.w3.org/2000/svg';
  const DAY_MS = 24 * 60 * 60 * 1000;

  // ---------------------------------------------------------------------
  // Sample catalog (illustrative only)
  // ---------------------------------------------------------------------
  const CATALOG = Object.freeze([
    makeProduct({
      id: 'sample-001',
      name: 'AuraSound X2 Wireless Earbuds',
      brand: 'Nordwave',
      category: 'audio',
      categoryLabel: 'Audio',
      price: 3499,
      typicalPrice: 3999,
      valueScore: 8.4,
      featured: true,
      gem: false,
      gemReason: '',
      seed: 3,
      image: 'assets/products/boat-airdopes.webp',
      imageAlt: 'Sample wireless earbuds in a charging case',
      specs: [['Battery life', '8 hours'], ['Noise cancelling', 'Yes'], ['Bluetooth', '5.3'], ['Warranty', '1 year']]
    }),
    makeProduct({
      id: 'sample-002',
      name: 'VistaPro 27 QHD Monitor',
      brand: 'Lumicore',
      category: 'monitors',
      categoryLabel: 'Monitors',
      price: 14999,
      typicalPrice: 17499,
      valueScore: 8.0,
      featured: true,
      gem: false,
      gemReason: '',
      seed: 7,
      imageAlt: 'Sample 27-inch 1440p gaming monitor',
      specs: [['Resolution', '2560 × 1440'], ['Refresh rate', '165 Hz'], ['Panel type', 'IPS'], ['Warranty', '3 years']]
    }),
    makeProduct({
      id: 'sample-003',
      name: 'VoltRoam 20000 mAh Power Bank',
      brand: 'Ampline',
      category: 'power',
      categoryLabel: 'Power and chargers',
      price: 2199,
      typicalPrice: 2999,
      valueScore: 7.6,
      featured: true,
      gem: false,
      gemReason: '',
      seed: 11,
      imageAlt: 'Sample compact portable power bank',
      specs: [['Capacity', '20000 mAh'], ['Output', '22.5 W'], ['Ports', 'USB-C, USB-A'], ['Warranty', '1 year']]
    }),
    makeProduct({
      id: 'sample-004',
      name: 'Pulsecast Mini Bluetooth Speaker',
      brand: 'Pulsecast',
      category: 'audio',
      categoryLabel: 'Audio',
      price: 1899,
      typicalPrice: 2999,
      valueScore: 8.6,
      featured: false,
      gem: true,
      gemReason: 'Sample reason: audio output that is competitive with larger speakers, at a much lower price.',
      seed: 5,
      imageAlt: 'Sample compact bluetooth speaker',
      specs: [['Battery life', '12 hours'], ['Water resistance', 'IP67'], ['Bluetooth', '5.2'], ['Warranty', '1 year']]
    }),
    makeProduct({
      id: 'sample-005',
      name: 'KeyForge K75 Mechanical Keyboard',
      brand: 'KeyForge',
      category: 'peripherals',
      categoryLabel: 'Peripherals',
      price: 4299,
      typicalPrice: 7999,
      valueScore: 9.1,
      featured: false,
      gem: true,
      gemReason: 'Sample reason: hot-swappable switches and a gasket-style mount, at a lower price than many comparable boards.',
      seed: 13,
      imageAlt: 'Sample budget mechanical keyboard',
      specs: [['Layout', '75%'], ['Switch type', 'Hot-swappable'], ['Connectivity', 'USB-C, Bluetooth'], ['Warranty', '1 year']]
    }),
    makeProduct({
      id: 'sample-006',
      name: 'Chronoline S3 Smart Watch',
      brand: 'Chronoline',
      category: 'wearables',
      categoryLabel: 'Wearables',
      price: 8999,
      typicalPrice: 10999,
      valueScore: 7.9,
      featured: false,
      gem: false,
      gemReason: '',
      seed: 17,
      imageAlt: 'Sample smart watch with a round display',
      specs: [['Display', '1.43-inch AMOLED'], ['Battery life', '7 days'], ['Water resistance', '5 ATM'], ['Warranty', '1 year']]
    }),
    makeProduct({
      id: 'sample-007',
      name: 'NovaDrive 1TB Portable SSD',
      brand: 'Halcyon',
      category: 'storage',
      categoryLabel: 'Storage',
      price: 6499,
      typicalPrice: 8499,
      valueScore: 8.8,
      featured: false,
      gem: true,
      gemReason: 'Sample reason: sequential speeds in line with better-known portable SSDs, at a lower price.',
      seed: 23,
      imageAlt: 'Sample portable solid-state drive',
      specs: [['Capacity', '1 TB'], ['Interface', 'USB 3.2 Gen 2'], ['Read speed', '1050 MB/s'], ['Warranty', '3 years']]
    })
  ]);

  // ---------------------------------------------------------------------
  // Shared state
  // ---------------------------------------------------------------------
  const state = {
    watchlist: [],
    compare: [],
    historyProductId: CATALOG[0].id,
    historyRange: CONFIG.DEFAULT_RANGE,
    statusTimer: null
  };

  const historyCache = new Map();
  let searchTimer = null;

  // ---------------------------------------------------------------------
  // Utilities
  // ---------------------------------------------------------------------
  function makeProduct(data) {
    return Object.freeze(Object.assign({}, data, { brandSlug: slugify(data.brand) }));
  }

  function slugify(text) {
    return String(text).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  }

  function $(selector, root) {
    return (root || document).querySelector(selector);
  }

  function $$(selector, root) {
    return Array.from((root || document).querySelectorAll(selector));
  }

  /* Creates an element without innerHTML, so catalog text can never inject markup. */
  function el(tag, props, children) {
    const node = document.createElement(tag);
    if (props) {
      Object.keys(props).forEach((key) => {
        const value = props[key];
        if (value === undefined || value === null || value === false) return;
        if (key === 'text') node.textContent = String(value);
        else if (key === 'className') node.className = String(value);
        else node.setAttribute(key, value === true ? '' : String(value));
      });
    }
    (children || []).forEach((child) => {
      if (child === null || child === undefined || child === false) return;
      node.append(child);
    });
    return node;
  }

  function svgEl(name, attrs, text) {
    const node = document.createElementNS(SVG_NS, name);
    Object.keys(attrs || {}).forEach((key) => node.setAttribute(key, String(attrs[key])));
    if (text !== undefined) node.textContent = String(text);
    return node;
  }

  function setChildren(node, children) {
    if (!node) return;
    node.textContent = '';
    (children || []).forEach((child) => {
      if (child) node.append(child);
    });
  }

  function setText(selector, text) {
    const node = $(selector);
    if (node) node.textContent = text;
  }

  const INR_FORMATTER = (() => {
    try {
      return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });
    } catch (error) {
      return null;
    }
  })();

  function formatPrice(value) {
    if (!Number.isFinite(value) || value < 0) return 'Price unavailable';
    return INR_FORMATTER ? INR_FORMATTER.format(value) : '₹' + Math.round(value);
  }

  function formatScore(value) {
    return Number.isFinite(value) ? value.toFixed(1) + ' / 10' : 'Not rated';
  }

  /* Input for display: trimmed and length-capped, case preserved. */
  function rawQuery(value) {
    return typeof value === 'string' ? value.trim().slice(0, CONFIG.MAX_QUERY_LENGTH) : '';
  }

  /* Input for matching: whitespace collapsed and lower-cased. */
  function normalizeQuery(value) {
    return rawQuery(value).replace(/\s+/g, ' ').toLowerCase();
  }

  function findProduct(id) {
    if (typeof id !== 'string') return null;
    return CATALOG.find((product) => product.id === id) || null;
  }

  function isWatched(id) {
    return state.watchlist.includes(id);
  }

  function specRow(label, value) {
    return el('div', { className: 'spec-row' }, [
      el('dt', { text: label }),
      el('dd', { text: value })
    ]);
  }

  // ---------------------------------------------------------------------
  // Storage (watchlist only)
  // ---------------------------------------------------------------------
  const storage = {
    readWatchlist() {
      try {
        const raw = window.localStorage.getItem(CONFIG.WATCHLIST_KEY);
        if (!raw) return [];
        const parsed = JSON.parse(raw);
        if (!Array.isArray(parsed)) return [];
        const valid = parsed.filter((id) => typeof id === 'string' && findProduct(id));
        return Array.from(new Set(valid));
      } catch (error) {
        return [];
      }
    },

    writeWatchlist(ids) {
      try {
        window.localStorage.setItem(CONFIG.WATCHLIST_KEY, JSON.stringify(ids));
        return true;
      } catch (error) {
        return false;
      }
    }
  };

  // ---------------------------------------------------------------------
  // Status messages (screen-reader live region, also shown briefly)
  // ---------------------------------------------------------------------
  function ensureStatusRegion() {
    let region = document.getElementById('app-status');
    if (!region && document.body) {
      region = el('div', { id: 'app-status', className: 'app-status', role: 'status', 'aria-live': 'polite' });
      document.body.append(region);
    }
    return region;
  }

  function showStatus(message) {
    const region = ensureStatusRegion();
    if (!region) return;
    region.textContent = message;
    clearTimeout(state.statusTimer);
    state.statusTimer = setTimeout(() => {
      region.textContent = '';
    }, CONFIG.STATUS_TIMEOUT_MS);
  }

  // ---------------------------------------------------------------------
  // Router: views are the <section class="view"> elements, switched via hash
  // ---------------------------------------------------------------------
  function currentViewId() {
    const hash = window.location.hash.replace('#', '');
    return CONFIG.VIEW_IDS.includes(hash) ? hash : CONFIG.DEFAULT_VIEW;
  }

  function showView(viewId, options) {
    const views = $$('.view');
    let target = null;

    views.forEach((view) => {
      const active = view.id === viewId;
      view.hidden = !active;
      if (active) target = view;
    });

    if (!target) return;

    $$('.nav-link').forEach((link) => {
      const active = link.dataset.view === target.dataset.view;
      link.classList.toggle('is-active', active);
      if (active) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    });

    const heading = $('h1', target);
    if (heading) {
      document.title = heading.textContent + ' · PriceHive';
      if (options && options.focus) {
        heading.setAttribute('tabindex', '-1');
        heading.focus();
      }
    }
  }

  function navigateTo(viewId) {
    if (!CONFIG.VIEW_IDS.includes(viewId)) return;
    if (window.location.hash === '#' + viewId) {
      showView(viewId, { focus: true });
    } else {
      // Changing the hash fires `hashchange`, which calls showView.
      window.location.hash = viewId;
    }
  }

  // ---------------------------------------------------------------------
  // Product card builders
  // ---------------------------------------------------------------------
  function buildCompareButton(product, className) {
    const inCompare = state.compare.includes(product.id);
    return el('button', {
      type: 'button',
      className: 'btn btn-ghost ' + className,
      'data-product-id': product.id,
      'aria-label': inCompare ? product.name + ' is in comparison' : 'Add ' + product.name + ' to compare',
      text: inCompare ? 'In compare' : 'Add to compare'
    });
  }

  function buildSaveButton(product, className) {
    const saved = isWatched(product.id);
    return el('button', {
      type: 'button',
      className: 'btn btn-ghost ' + className,
      'data-product-id': product.id,
      'aria-pressed': saved ? 'true' : 'false',
      'aria-label': saved
        ? 'Remove ' + product.name + ' from watchlist'
        : 'Save ' + product.name + ' to watchlist',
      text: saved ? 'Saved' : 'Save'
    });
  }

  function buildProductCard(product, options) {
    const variant = options && options.variant;
    const actions = [
      el('button', {
        type: 'button',
        className: 'btn btn-secondary product-view-button',
        'data-product-id': product.id,
        text: 'View details'
      })
    ];

    if (variant === 'saved') {
      actions.push(el('button', {
        type: 'button',
        className: 'btn btn-ghost product-remove-button',
        'data-product-id': product.id,
        'aria-label': 'Remove ' + product.name + ' from watchlist',
        text: 'Remove'
      }));
    } else {
      actions.push(buildCompareButton(product, 'product-compare-button'));
      actions.push(buildSaveButton(product, 'product-save-button'));
    }

    return el('li', { className: 'product-card', 'data-product-id': product.id }, [
      el('img', {
        className: 'product-image',
        src: product.image || CONFIG.PLACEHOLDER_IMAGE,
        alt: product.imageAlt,
        width: '160',
        height: '160',
        loading: 'lazy'
      }),
      el('h3', { className: 'product-name', text: product.name }),
      el('p', { className: 'product-brand', text: 'Brand: ' + product.brand }),
      el('p', { className: 'product-price', text: formatPrice(product.price) })
    ].concat(actions));
  }

  function buildGemCard(product) {
    return el('li', { className: 'gem-card', 'data-product-id': product.id }, [
      el('img', {
        className: 'product-image',
        src: product.image || CONFIG.PLACEHOLDER_IMAGE,
        alt: product.imageAlt,
        width: '160',
        height: '160',
        loading: 'lazy'
      }),
      el('div', { className: 'gem-body' }, [
        el('h2', { className: 'product-name', text: product.name }),
        el('p', { className: 'product-brand', text: 'Brand: ' + product.brand }),
        el('section', { className: 'gem-reason', 'aria-label': 'Reason for recommendation' }, [
          el('h3', { text: 'Why it is recommended' }),
          el('p', { text: product.gemReason })
        ]),
        el('section', { className: 'value-comparison', 'aria-label': 'Value comparison' }, [
          el('h3', { text: 'Value comparison' }),
          el('dl', { className: 'spec-list' }, [
            specRow('Current price', formatPrice(product.price)),
            specRow('Typical market price', formatPrice(product.typicalPrice)),
            specRow('PriceHive value score', formatScore(product.valueScore))
          ])
        ]),
        el('button', {
          type: 'button',
          className: 'btn btn-secondary gem-view-button',
          'data-product-id': product.id,
          text: 'View details'
        }),
        buildCompareButton(product, 'gem-compare-button')
      ])
    ]);
  }

  // ---------------------------------------------------------------------
  // Dashboard
  // ---------------------------------------------------------------------
  function renderFeatured() {
    const grid = $('#featured-product-grid');
    if (!grid) return;
    setChildren(grid, CATALOG.filter((p) => p.featured).map((p) => buildProductCard(p)));
  }

  function renderDashboardStats() {
    const categories = new Set(CATALOG.map((p) => p.category));
    const brands = new Set(CATALOG.map((p) => p.brandSlug));
    const gems = CATALOG.filter((p) => p.gem);
    setText('#stat-tracked-products .stat-value', String(CATALOG.length));
    setText('#stat-categories .stat-value', String(categories.size));
    setText('#stat-brands .stat-value', String(brands.size));
    setText('#stat-hidden-gems .stat-value', String(gems.length));
  }

  // ---------------------------------------------------------------------
  // Discover: filters, search, sorting, listing
  // ---------------------------------------------------------------------
  function buildFilterItem(group, value, label) {
    const input = el('input', {
      type: 'checkbox',
      id: 'filter-' + group + '-' + value,
      name: group,
      value: value
    });
    return el('li', null, [el('label', null, [input, document.createTextNode(' ' + label)])]);
  }

  /* Filter options are built from the catalog once, so they always match the data. */
  function buildFilterOptions() {
    const categories = new Map();
    const brands = new Map();
    CATALOG.forEach((p) => {
      categories.set(p.category, p.categoryLabel);
      brands.set(p.brandSlug, p.brand);
    });

    const categoryItems = Array.from(categories)
      .sort((a, b) => a[1].localeCompare(b[1]))
      .map(([value, label]) => buildFilterItem('category', value, label));

    const brandItems = Array.from(brands)
      .sort((a, b) => a[1].localeCompare(b[1]))
      .map(([value, label]) => buildFilterItem('brand', value, label));

    setChildren($('#category-filters .filter-options'), categoryItems);
    setChildren($('#brand-filters .filter-options'), brandItems);
  }

  function readDiscoverCriteria() {
    const searchInput = $('#product-search-input');
    const sortSelect = $('#sort-select');
    return {
      query: normalizeQuery(searchInput ? searchInput.value : ''),
      categories: $$('input[name="category"]:checked').map((input) => input.value),
      brands: $$('input[name="brand"]:checked').map((input) => input.value),
      sort: sortSelect ? sortSelect.value : 'relevance'
    };
  }

  function filterProducts(criteria) {
    const tokens = criteria.query ? criteria.query.split(' ') : [];
    return CATALOG.filter((product) => {
      if (criteria.categories.length && !criteria.categories.includes(product.category)) return false;
      if (criteria.brands.length && !criteria.brands.includes(product.brandSlug)) return false;
      if (tokens.length) {
        const haystack = [product.name, product.brand, product.categoryLabel].join(' ').toLowerCase();
        return tokens.every((token) => haystack.includes(token));
      }
      return true;
    });
  }

  function sortProducts(list, sort) {
    const copy = list.slice();
    if (sort === 'price-asc') copy.sort((a, b) => a.price - b.price);
    else if (sort === 'price-desc') copy.sort((a, b) => b.price - a.price);
    else if (sort === 'value-score') copy.sort((a, b) => b.valueScore - a.valueScore);
    // 'relevance' keeps catalog order.
    return copy;
  }

  function renderDiscover() {
    const list = $('#product-results');
    if (!list) return;

    const criteria = readDiscoverCriteria();
    const results = sortProducts(filterProducts(criteria), criteria.sort);

    setChildren(list, results.map((p) => buildProductCard(p)));
    list.hidden = results.length === 0;

    const emptyState = $('#discover-empty-state');
    if (emptyState) {
      emptyState.hidden = results.length > 0;
      const message = $('p', emptyState);
      if (message) {
        message.textContent = criteria.query
          ? 'No products match "' + criteria.query + '" with the current filters.'
          : 'No products match the current filters.';
      }
    }

    const count = $('#results-count');
    if (count) {
      count.textContent = results.length === 1 ? 'Showing 1 product' : 'Showing ' + results.length + ' products';
    }
  }

  function clearFilters() {
    $$('input[name="category"], input[name="brand"]').forEach((input) => {
      input.checked = false;
    });
    const searchInput = $('#product-search-input');
    if (searchInput) searchInput.value = '';
    const sortSelect = $('#sort-select');
    if (sortSelect) sortSelect.value = 'relevance';
    renderDiscover();
    if (searchInput) searchInput.focus();
  }

  function scheduleDiscoverRender() {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(renderDiscover, CONFIG.SEARCH_DEBOUNCE_MS);
  }

  // ---------------------------------------------------------------------
  // Hidden Gems
  // ---------------------------------------------------------------------
  function renderHiddenGems() {
    const list = $('#hidden-gems-list');
    if (!list) return;
    setChildren(list, CATALOG.filter((p) => p.gem).map(buildGemCard));
  }

  // ---------------------------------------------------------------------
  // Compare: up to three products, packed into slots from the left
  // ---------------------------------------------------------------------
  function addToCompare(productId) {
    const product = findProduct(productId);
    if (!product) {
      showStatus('That product could not be found.');
      return;
    }
    if (state.compare.includes(product.id)) {
      showStatus(product.name + ' is already in comparison.');
      return;
    }
    if (state.compare.length >= CONFIG.MAX_COMPARE) {
      showStatus('Comparison is full. Remove a product before adding another.');
      return;
    }
    state.compare.push(product.id);
    renderAll();
    showStatus(product.name + ' added to comparison.');
  }

  function removeFromCompare(slotNumber) {
    const index = slotNumber - 1;
    if (!Number.isInteger(slotNumber) || index < 0 || index >= state.compare.length) return;
    const product = findProduct(state.compare[index]);
    state.compare.splice(index, 1);
    renderAll();
    showStatus((product ? product.name : 'Product') + ' removed from comparison.');
  }

  function buildEmptySlotContent(slotNumber) {
    return el('div', { className: 'slot-empty-content' }, [
      el('p', { text: 'No product selected.' }),
      el('button', {
        type: 'button',
        className: 'btn btn-secondary slot-add-button',
        'data-slot': String(slotNumber),
        text: 'Choose product'
      })
    ]);
  }

  function renderCompareSlot(slotNumber) {
    const slot = document.getElementById('comparison-slot-' + slotNumber);
    if (!slot) return;

    const header = $('.slot-header', slot);
    Array.from(slot.children).forEach((child) => {
      if (child !== header) child.remove();
    });

    const removeButton = document.getElementById('comparison-remove-' + slotNumber);
    const product = findProduct(state.compare[slotNumber - 1]);

    if (product) {
      slot.classList.add('is-filled');
      slot.classList.remove('is-empty');
      slot.append(
        el('img', {
          className: 'product-image',
          src: product.image || CONFIG.PLACEHOLDER_IMAGE,
          alt: product.imageAlt,
          width: '160',
          height: '160'
        }),
        el('h3', { className: 'product-name', text: product.name }),
        el('dl', { className: 'spec-list' }, [
          specRow('Price', formatPrice(product.price)),
          specRow('Value score', formatScore(product.valueScore))
        ])
      );
      if (removeButton) removeButton.hidden = false;
    } else {
      slot.classList.add('is-empty');
      slot.classList.remove('is-filled');
      slot.append(buildEmptySlotContent(slotNumber));
      if (removeButton) removeButton.hidden = true;
    }
  }

  function openComparePicker(slotNumber) {
    const slot = document.getElementById('comparison-slot-' + slotNumber);
    const content = slot ? $('.slot-empty-content', slot) : null;
    if (!content) return;

    const available = CATALOG.filter((p) => !state.compare.includes(p.id));
    if (!available.length || state.compare.length >= CONFIG.MAX_COMPARE) {
      showStatus('There is nothing left to add to comparison.');
      return;
    }

    const select = el('select', {
      id: 'compare-picker-' + slotNumber,
      className: 'field-input compare-picker',
      'data-slot': String(slotNumber)
    }, [el('option', { value: '', text: 'Choose a product…' })].concat(
      available.map((p) => el('option', { value: p.id, text: p.name }))
    ));

    setChildren(content, [
      el('label', { className: 'field-label', for: select.id, text: 'Product' }),
      select
    ]);
    select.focus();
  }

  function renderComparisonTable() {
    const host = $('#comparison-table-placeholder');
    if (!host) return;

    const products = state.compare.map(findProduct).filter(Boolean);

    if (products.length < 2) {
      host.className = 'comparison-table-placeholder';
      setChildren(host, [el('p', { text: 'Comparison table will appear here once at least two products are selected.' })]);
      return;
    }

    const prices = products.map((p) => p.price);
    const lowest = Math.min.apply(null, prices);
    const hasPriceDifference = prices.some((price) => price !== lowest);

    const specLabels = [];
    products.forEach((p) => {
      p.specs.forEach(([label]) => {
        if (!specLabels.includes(label)) specLabels.push(label);
      });
    });

    const rowDefinitions = [
      { label: 'Brand', text: (p) => p.brand },
      { label: 'Category', text: (p) => p.categoryLabel },
      {
        label: 'Price',
        text: (p) => formatPrice(p.price) + (hasPriceDifference && p.price === lowest ? ' (lowest)' : ''),
        positive: (p) => hasPriceDifference && p.price === lowest
      },
      { label: 'Typical market price', text: (p) => formatPrice(p.typicalPrice) },
      { label: 'PriceHive value score', text: (p) => formatScore(p.valueScore) }
    ].concat(specLabels.map((label) => ({
      label: label,
      text: (p) => {
        const spec = p.specs.find(([specLabel]) => specLabel === label);
        return spec ? spec[1] : '—';
      }
    })));

    const headRow = el('tr', null, [el('th', { scope: 'col', text: 'Specification' })].concat(
      products.map((p) => el('th', { scope: 'col', text: p.name }))
    ));

    const bodyRows = rowDefinitions.map((row) => el('tr', null, [el('th', { scope: 'row', text: row.label })].concat(
      products.map((p) => el('td', {
        className: row.positive && row.positive(p) ? 'is-positive' : null,
        text: row.text(p)
      }))
    )));

    const table = el('table', { 'aria-label': 'Side-by-side product specifications' }, [
      el('thead', null, [headRow]),
      el('tbody', null, bodyRows)
    ]);

    host.className = 'comparison-table-wrap';
    setChildren(host, [table]);
  }

  function renderCompare() {
    for (let slotNumber = 1; slotNumber <= CONFIG.MAX_COMPARE; slotNumber++) {
      renderCompareSlot(slotNumber);
    }
    renderComparisonTable();
  }

  // ---------------------------------------------------------------------
  // Saved products (watchlist in localStorage)
  // ---------------------------------------------------------------------
  function toggleWatchlist(productId) {
    const product = findProduct(productId);
    if (!product) {
      showStatus('That product could not be found.');
      return;
    }

    const index = state.watchlist.indexOf(product.id);
    let message;
    if (index === -1) {
      state.watchlist.push(product.id);
      message = product.name + ' saved to your watchlist.';
    } else {
      state.watchlist.splice(index, 1);
      message = product.name + ' removed from your watchlist.';
    }

    if (!storage.writeWatchlist(state.watchlist)) {
      message += ' Could not save to this browser, so the change will not persist after reload.';
    }

    renderAll();
    showStatus(message);
  }

  function renderSaved() {
    const list = $('#saved-products-list');
    const emptyState = $('#saved-empty-state');
    if (!list) return;

    const products = state.watchlist.map(findProduct).filter(Boolean);
    setChildren(list, products.map((p) => buildProductCard(p, { variant: 'saved' })));
    list.hidden = products.length === 0;
    if (emptyState) emptyState.hidden = products.length > 0;
  }

  // ---------------------------------------------------------------------
  // Price history (sample series, not live)
  // ---------------------------------------------------------------------
  function populateHistorySelect() {
    const select = $('#price-history-product-select');
    if (!select) return;
    setChildren(select, CATALOG.map((p) => el('option', { value: p.id, text: p.name })));
  }

  /*
   * Illustrative series: a deterministic wave around the catalog price, ending
   * exactly on the current catalog price. It is generated locally and is NOT
   * market data.
   */
  function buildSampleHistory(product) {
    const now = new Date();
    const todayUtc = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
    const points = [];

    for (let offset = CONFIG.HISTORY_DAYS - 1; offset >= 0; offset--) {
      const phase = (CONFIG.HISTORY_DAYS - offset) + product.seed;
      const wave = Math.sin(phase / 17) * 0.05 + Math.sin(phase / 6) * 0.015;
      points.push({
        date: new Date(todayUtc - offset * DAY_MS).toISOString().slice(0, 10),
        price: Math.max(1, Math.round(product.price * (1 + wave)))
      });
    }

    points[points.length - 1].price = product.price;
    return points;
  }

  function getHistorySeries(product) {
    if (!historyCache.has(product.id)) {
      historyCache.set(product.id, buildSampleHistory(product));
    }
    return historyCache.get(product.id);
  }

  function renderChart(container, points, productName, rangeLabel) {
    if (!container) return;
    container.textContent = '';

    if (points.length < 2) {
      container.append(el('p', { className: 'chart-placeholder-text', text: 'Not enough data for this range.' }));
      return;
    }

    const cfg = CONFIG.CHART;
    const values = points.map((p) => p.price);
    const low = Math.min.apply(null, values);
    const high = Math.max.apply(null, values);
    const span = high - low || 1;
    const first = values[0];
    const last = values[values.length - 1];

    const plotWidth = cfg.WIDTH - cfg.PAD_LEFT - cfg.PAD_RIGHT;
    const plotHeight = cfg.HEIGHT - cfg.PAD_TOP - cfg.PAD_BOTTOM;
    const xAt = (i) => cfg.PAD_LEFT + (i / (points.length - 1)) * plotWidth;
    const yAt = (v) => cfg.PAD_TOP + (1 - (v - low) / span) * plotHeight;

    const svg = svgEl('svg', {
      viewBox: '0 0 ' + cfg.WIDTH + ' ' + cfg.HEIGHT,
      width: '100%',
      class: 'price-chart-svg',
      'aria-hidden': 'true',
      focusable: 'false'
    });

    for (let g = 0; g <= 3; g++) {
      const value = low + (span * g) / 3;
      const y = yAt(value);
      svg.append(svgEl('line', {
        x1: cfg.PAD_LEFT, x2: cfg.WIDTH - cfg.PAD_RIGHT, y1: y, y2: y,
        stroke: '#E7E7E7', 'stroke-width': 1
      }));
      svg.append(svgEl('text', {
        x: cfg.PAD_LEFT - 8, y: y + 4, 'text-anchor': 'end',
        'font-size': 12, fill: '#737373', 'font-family': 'ui-monospace, monospace'
      }, formatPrice(value)));
    }

    const polyPoints = points
      .map((p, i) => xAt(i).toFixed(1) + ',' + yAt(p.price).toFixed(1))
      .join(' ');
    svg.append(svgEl('polyline', {
      points: polyPoints, fill: 'none', stroke: '#202124', 'stroke-width': 2,
      'stroke-linejoin': 'round', 'stroke-linecap': 'round'
    }));

    const lastIndex = points.length - 1;
    const markerColor = last > first ? '#D93636' : (last < first ? '#198754' : '#202124');
    svg.append(svgEl('circle', {
      cx: xAt(lastIndex).toFixed(1), cy: yAt(last).toFixed(1), r: 4, fill: markerColor
    }));

    svg.append(svgEl('text', {
      x: cfg.PAD_LEFT, y: cfg.HEIGHT - 8, 'font-size': 12, fill: '#737373'
    }, points[0].date));
    svg.append(svgEl('text', {
      x: cfg.WIDTH - cfg.PAD_RIGHT, y: cfg.HEIGHT - 8, 'text-anchor': 'end',
      'font-size': 12, fill: '#737373'
    }, points[lastIndex].date));

    container.setAttribute(
      'aria-label',
      productName + ', ' + rangeLabel + ' price trend (sample data): from ' +
      formatPrice(first) + ' to ' + formatPrice(last) +
      '. Low ' + formatPrice(low) + ', high ' + formatPrice(high) + '.'
    );
    container.append(svg);
  }

  function renderPriceHistory() {
    const product = findProduct(state.historyProductId) || CATALOG[0];
    state.historyProductId = product.id;

    const select = $('#price-history-product-select');
    if (select && select.value !== product.id) select.value = product.id;

    const days = CONFIG.RANGE_DAYS[state.historyRange] || CONFIG.RANGE_DAYS[CONFIG.DEFAULT_RANGE];
    const rangeLabel = CONFIG.RANGE_LABELS[state.historyRange] || CONFIG.RANGE_LABELS[CONFIG.DEFAULT_RANGE];
    const series = getHistorySeries(product);
    const windowPoints = series.slice(-(days + 1));

    const first = windowPoints[0].price;
    const last = windowPoints[windowPoints.length - 1].price;
    const changePct = first > 0 ? ((last - first) / first) * 100 : 0;

    setText('#current-price-value', formatPrice(product.price));

    const change = $('#price-change');
    if (change) {
      const magnitude = Math.abs(changePct).toFixed(1);
      if (Math.abs(changePct) < 0.05) {
        change.textContent = 'No change over ' + rangeLabel;
      } else {
        change.textContent = (changePct < 0 ? 'Down ' : 'Up ') + magnitude + '% over ' + rangeLabel;
      }
      change.classList.toggle('is-attention', changePct >= 0.05);
    }

    setText(
      '#price-last-updated',
      'Sample series, not live. Last point: ' + series[series.length - 1].date
    );

    $$('.range-button').forEach((button) => {
      button.setAttribute('aria-pressed', String(button.dataset.range === state.historyRange));
    });

    renderChart($('#price-chart-container'), windowPoints, product.name, rangeLabel);
  }

  function setRange(range) {
    if (!Object.prototype.hasOwnProperty.call(CONFIG.RANGE_DAYS, range)) return;
    state.historyRange = range;
    renderPriceHistory();
  }

  function openPriceHistory(productId) {
    const product = findProduct(productId);
    if (!product) {
      showStatus('That product could not be found.');
      return;
    }
    state.historyProductId = product.id;
    renderPriceHistory();
    navigateTo('view-price-history');
  }

  // ---------------------------------------------------------------------
  // Event handling (delegated, so dynamically rendered elements work)
  // ---------------------------------------------------------------------
  function handleClick(event) {
    const button = event.target instanceof Element ? event.target.closest('button') : null;
    if (!button) return;

    const productId = button.getAttribute('data-product-id');

    if (button.classList.contains('product-view-button') || button.classList.contains('gem-view-button')) {
      openPriceHistory(productId);
    } else if (button.classList.contains('product-compare-button') || button.classList.contains('gem-compare-button')) {
      addToCompare(productId);
    } else if (button.classList.contains('product-save-button') || button.classList.contains('product-remove-button')) {
      toggleWatchlist(productId);
    } else if (button.classList.contains('slot-add-button')) {
      openComparePicker(Number(button.getAttribute('data-slot')));
    } else if (button.classList.contains('slot-remove-button')) {
      removeFromCompare(Number(button.getAttribute('data-slot')));
    } else if (button.classList.contains('range-button')) {
      setRange(button.getAttribute('data-range'));
    } else if (button.id === 'clear-filters-button') {
      clearFilters();
    }
  }

  function handleChange(event) {
    const target = event.target;
    if (!(target instanceof Element)) return;

    if (target.matches('input[name="category"], input[name="brand"], #sort-select')) {
      renderDiscover();
    } else if (target.id === 'price-history-product-select') {
      if (findProduct(target.value)) {
        state.historyProductId = target.value;
        renderPriceHistory();
      }
    } else if (target.classList.contains('compare-picker')) {
      if (target.value) addToCompare(target.value);
    }
  }

  function handleInput(event) {
    const target = event.target;
    if (target instanceof Element && target.id === 'product-search-input') {
      scheduleDiscoverRender();
    }
  }

  function handleSubmit(event) {
    const form = event.target;
    if (!(form instanceof HTMLFormElement)) return;

    if (form.id === 'product-search-form') {
      event.preventDefault();
      renderDiscover();
    } else if (form.id === 'global-search-form') {
      event.preventDefault();
      const globalInput = $('#global-search-input');
      const query = rawQuery(globalInput ? globalInput.value : '');
      const discoverInput = $('#product-search-input');
      if (discoverInput) discoverInput.value = query;
      renderDiscover();
      navigateTo('view-discover');
      if (!normalizeQuery(query)) showStatus('Showing all products.');
    }
  }

  /* Swap any product image that fails to load for the fallback (once). */
  function handleImageError(event) {
    const img = event.target;
    if (img instanceof HTMLImageElement && img.classList.contains('product-image') &&
        img.getAttribute('src') !== CONFIG.PLACEHOLDER_IMAGE) {
      img.src = CONFIG.PLACEHOLDER_IMAGE;
    }
  }

  function bindEvents() {
    document.addEventListener('error', handleImageError, true);
    document.addEventListener('click', handleClick);
    document.addEventListener('change', handleChange);
    document.addEventListener('input', handleInput);
    document.addEventListener('submit', handleSubmit);
    window.addEventListener('hashchange', () => showView(currentViewId(), { focus: true }));
  }

  // ---------------------------------------------------------------------
  // Rendering orchestration and startup
  // ---------------------------------------------------------------------
  function renderAll() {
    renderDashboardStats();
    renderFeatured();
    renderDiscover();
    renderHiddenGems();
    renderCompare();
    renderSaved();
    renderPriceHistory();
  }

  function init() {
    state.watchlist = storage.readWatchlist();
    state.compare = CONFIG.INITIAL_COMPARE.filter((id) => findProduct(id));

    buildFilterOptions();
    populateHistorySelect();
    bindEvents();
    renderAll();
    showView(currentViewId(), { focus: false });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();