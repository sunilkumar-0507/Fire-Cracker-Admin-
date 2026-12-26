/**
 * The admin's demo backend.
 *
 * This copy of the admin is a demo and talks to no server. Every endpoint the
 * live REST API used to serve is answered here, in the browser:
 *
 *   - the catalogue starts from the JSON in this folder,
 *   - a handful of sample orders, enquiries, messages and sign-ups are made up
 *     on first visit so every screen has something to show,
 *   - every change is saved to localStorage, so it survives a page reload.
 *
 * "Reset demo data" on the Database screen (the re-import button) puts
 * everything back to the starting point.
 *
 * Responses keep the shapes the live API returned, so the screens did not have
 * to change.
 */
import seedProducts from './products.json';
import seedCategories from './categories.json';
import seedCombos from './combos.json';
import seedBanners from './banners.json';

export class DemoError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.problem = { detail: message };
    this.errors = null;
  }

  get unauthorised() {
    return this.status === 401;
  }
}

/* -------------------------------------------------------------------------- */
/* Helpers                                                                     */
/* -------------------------------------------------------------------------- */

const STORE_KEY = 'demo.admin.v2';
const DAY = 24 * 60 * 60 * 1000;

const clone = (value) => JSON.parse(JSON.stringify(value));
const now = () => new Date().toISOString();

const slugify = (text) =>
  String(text ?? '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^\w\s-]/g, '')
    .trim()
    .replace(/[\s_]+/g, '-')
    .replace(/-+/g, '-');

/** A small seeded PRNG, so the made-up sample data is the same on every visit. */
const prng = (seed) => {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
};

const hash = (text) => {
  let h = 2166136261;
  for (const ch of String(text)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return h >>> 0;
};

const matches = (term, ...fields) => {
  const t = String(term ?? '').trim().toLowerCase();
  return !t || fields.some((f) => String(f ?? '').toLowerCase().includes(t));
};

const page = (items, pageSize = 100) => ({
  items: items.slice(0, pageSize),
  total: items.length,
  page: 1,
  pageSize,
});

const availabilityOf = (p) =>
  p.active === false ? 'unavailable' : (p.stock ?? 0) <= 0 ? 'out-of-stock' : 'available';

const withAvailability = (p) => ({ ...p, availability: availabilityOf(p) });

/* -------------------------------------------------------------------------- */
/* Sample data                                                                 */
/* -------------------------------------------------------------------------- */

const NAMES = [
  'Arun Kumar', 'Priya Raman', 'Karthik S', 'Divya Lakshmi', 'Suresh Babu',
  'Meena Ravi', 'Vignesh M', 'Lakshmi Narayanan', 'Deepa K', 'Ramesh Pandian',
  'Anitha Selvam', 'Mohan Raj', 'Kavya Iyer', 'Senthil Kumar', 'Revathi G',
];
const CITIES = [
  ['Chennai', 'Chennai', '600040'], ['Coimbatore', 'Coimbatore', '641002'],
  ['Madurai', 'Madurai', '625001'], ['Salem', 'Salem', '636007'],
  ['Tiruchirappalli', 'Tiruchirappalli', '620017'], ['Tirunelveli', 'Tirunelveli', '627002'],
  ['Erode', 'Erode', '638001'], ['Sivakasi', 'Virudhunagar', '600000'],
];
const FLOW = ['pending', 'confirmed', 'processing', 'ready', 'completed'];

/**
 * Obviously fake numbers (90000 0xxxx), so no sample row can belong to a real
 * person. `rand` is accepted for the call sites and not needed.
 */
let fakePhone = 0;
const phoneFor = () => `900000${String((fakePhone += 1) % 10000).padStart(4, '0')}`;

const priceLines = (products, combos, lines) => {
  const items = [];
  for (const { id, qty } of lines ?? []) {
    const p = products.find((x) => x.id === id) ?? combos.find((x) => x.id === id);
    if (!p) continue;
    const q = Math.max(1, Number(qty) || 1);
    items.push({
      id: p.id,
      slug: p.slug,
      name: p.name,
      unit: p.unit ?? (p.itemCount ? `${p.itemCount} items` : ''),
      image: p.images?.[0] ?? (p.art ? `${p.art}/1` : undefined),
      price: p.price,
      mrp: p.mrp ?? p.price,
      qty: q,
      lineTotal: p.price * q,
    });
  }
  return items;
};

const totalsFor = (items, coupon) => {
  const subtotal = items.reduce((n, i) => n + i.lineTotal, 0);
  const mrpTotal = items.reduce((n, i) => n + i.mrp * i.qty, 0);
  const couponDiscount = coupon?.discount ?? 0;
  return {
    subtotal,
    mrpTotal,
    catalogueSavings: mrpTotal - subtotal,
    couponDiscount,
    shipping: 0,
    total: subtotal - couponDiscount,
    totalSavings: mrpTotal - subtotal + couponDiscount,
    freeShippingGap: 0,
    count: items.length,
  };
};

const seed = () => {
  fakePhone = 0;
  const rand = prng(2026);
  const products = clone(seedProducts);
  const combos = clone(seedCombos);
  const t0 = Date.now();

  const offers = [
    {
      id: 'off-01',
      code: 'DIWALI10',
      title: '10% off your Diwali order',
      subtitle: 'On baskets over ₹5,000',
      description: 'Ten per cent off the products total on any order of ₹5,000 or more.',
      type: 'percentage',
      value: 10,
      minOrder: 5000,
      art: 'flowerpot',
      tone: 'amber',
      badge: 'Festival offer',
      endsAt: new Date(t0 + 30 * DAY).toISOString(),
      fallbackHours: 48,
      featured: true,
      terms: ['One code per order.', 'Not valid on gift boxes sold at net rate.'],
    },
    {
      id: 'off-02',
      code: 'FLAT250',
      title: '₹250 off',
      subtitle: 'On baskets over ₹4,000',
      description: 'A flat ₹250 off any order of ₹4,000 or more.',
      type: 'fixed',
      value: 250,
      minOrder: 4000,
      art: 'sparkler',
      tone: 'rose',
      badge: '',
      endsAt: new Date(t0 + 20 * DAY).toISOString(),
      fallbackHours: 48,
      featured: false,
      terms: [],
    },
  ];

  // Orders over the last 30 days, some online and some raised at the counter.
  const orders = [];
  const onSale = products.filter((p) => p.active !== false);
  for (let i = 0; i < 28; i += 1) {
    const placedAt = new Date(t0 - Math.floor(rand() * 30 * DAY));
    const offline = rand() < 0.3;
    const [city, district, pincode] = CITIES[Math.floor(rand() * CITIES.length)];
    const name = NAMES[Math.floor(rand() * NAMES.length)];
    const lineCount = 3 + Math.floor(rand() * 6);
    const lines = [];
    for (let j = 0; j < lineCount; j += 1) {
      const p = onSale[Math.floor(rand() * onSale.length)];
      if (!lines.some((l) => l.id === p.id)) lines.push({ id: p.id, qty: 1 + Math.floor(rand() * 5) });
    }
    const items = priceLines(products, combos, lines);
    const age = (t0 - placedAt.getTime()) / DAY;
    const reached = Math.min(FLOW.length - 1, Math.floor(age / 2.5));
    const status = rand() < 0.07 ? 'cancelled' : offline ? 'completed' : FLOW[reached];
    const pickup = offline || rand() < 0.25;
    const history = (status === 'cancelled' ? ['pending', 'cancelled'] : FLOW.slice(0, FLOW.indexOf(status) + 1)).map(
      (s, k) => ({ status: s, at: new Date(placedAt.getTime() + k * 0.6 * DAY).toISOString(), note: null }),
    );

    orders.push({
      orderId: offline ? `INV-${String(101 + i)}` : `ORD-${String(2401 + i)}`,
      channel: offline ? 'offline' : 'online',
      name,
      phone: phoneFor(rand),
      email: null,
      fulfilment: pickup ? 'pickup' : 'delivery',
      address: pickup ? null : `${10 + Math.floor(rand() * 90)}, Main Road`,
      city: pickup ? null : city,
      district: pickup ? null : district,
      pincode: pickup ? null : pincode,
      payment: offline ? ['cash', 'upi', 'card'][Math.floor(rand() * 3)] : 'cod',
      paymentStatus: offline ? 'paid' : null,
      paid: offline,
      status,
      items,
      totals: totalsFor(items),
      coupon: null,
      notes: null,
      placedAt: placedAt.toISOString(),
      deliveryFrom: new Date(placedAt.getTime() + 2 * DAY).toISOString(),
      deliveryTo: new Date(placedAt.getTime() + 4 * DAY).toISOString(),
      history,
    });
  }
  orders.sort((a, b) => b.placedAt.localeCompare(a.placedAt));

  // Opening stock: what came in is what is on the shelf now plus what has sold,
  // so the stock report starts with nothing unaccounted for.
  const sold = soldByProduct(orders);
  const intake = products.map((p, i) => ({
    id: `in-${String(i + 1).padStart(4, '0')}`,
    productId: p.id,
    quantity: (p.stock ?? 0) + (sold.get(p.id) ?? 0),
    supplier: 'Opening stock',
    note: null,
    receivedAt: new Date(t0 - 35 * DAY).toISOString(),
  }));

  const enquiries = [
    ['Wedding reception', '2,000 shots and sparklers', '₹60,000'],
    ['Temple festival', 'Fancy shots for three nights', '₹1,20,000'],
    ['Corporate Diwali party', '120 gift boxes', '₹90,000'],
    ['Apartment association', 'Kids-safe range for 80 families', '₹45,000'],
    ['Retail shop restock', 'Mixed cartons', '₹2,50,000'],
  ].map(([message, quantity, budget], i) => ({
    enquiryId: `ENQ-${String(301 + i)}`,
    name: NAMES[(i * 3) % NAMES.length],
    phone: phoneFor(rand),
    email: null,
    district: CITIES[i % CITIES.length][1],
    quantity,
    budget,
    message: `${message}. Please share a quote.`,
    status: ['received', 'received', 'quoted', 'won', 'closed'][i],
    receivedAt: new Date(t0 - (i * 3 + 1) * DAY).toISOString(),
  }));

  const messages = [
    ['Delivery to Kerala', 'Do you deliver to Palakkad? I would like to order before Diwali.'],
    ['Gift box contents', 'Can you send the full item list for the 50 item gift box?'],
    ['Order change', 'I want to add two boxes of sparklers to my order.'],
  ].map(([subject, message], i) => ({
    messageId: `MSG-${String(501 + i)}`,
    name: NAMES[(i * 4 + 2) % NAMES.length],
    phone: phoneFor(rand),
    email: null,
    subject,
    message,
    receivedAt: new Date(t0 - (i * 2 + 1) * DAY).toISOString(),
  }));

  const subscribers = ['arun.k', 'priya.r', 'karthik.s', 'divya.l', 'mohan.r'].map((user, i) => ({
    email: `${user}@example.com`,
    subscribedAt: new Date(t0 - (i * 4 + 2) * DAY).toISOString(),
  }));

  return {
    products,
    categories: clone(seedCategories),
    combos,
    banners: clone(seedBanners),
    offers,
    orders,
    intake,
    enquiries,
    messages,
    subscribers,
    seq: { invoice: 200, intake: intake.length, product: products.length, misc: 100 },
    seededAt: now(),
  };
};

function soldByProduct(orders) {
  const sold = new Map();
  for (const o of orders) {
    if (o.status === 'cancelled') continue;
    for (const i of o.items) sold.set(i.id, (sold.get(i.id) ?? 0) + i.qty);
  }
  return sold;
}

/* -------------------------------------------------------------------------- */
/* State                                                                       */
/* -------------------------------------------------------------------------- */

let state = null;

const db = () => {
  if (state) return state;
  try {
    state = JSON.parse(localStorage.getItem(STORE_KEY));
  } catch {
    state = null;
  }
  if (!state?.products) {
    state = seed();
    persist();
  }
  return state;
};

const persist = () => {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(state));
  } catch {
    /* Storage full or disabled — changes last until the tab closes. */
  }
};

const reset = () => {
  state = seed();
  persist();
  return state;
};

const nextId = (key, prefix) => {
  const s = db();
  s.seq[key] = (s.seq[key] ?? 0) + 1;
  return `${prefix}${s.seq[key]}`;
};

/* -------------------------------------------------------------------------- */
/* Stock movements                                                             */
/* -------------------------------------------------------------------------- */

const moveStock = (items, direction) => {
  const s = db();
  for (const line of items) {
    const p = s.products.find((x) => x.id === line.id) ?? s.combos.find((x) => x.id === line.id);
    if (p) p.stock = Math.max(0, (p.stock ?? 0) + direction * line.qty);
  }
};

/* -------------------------------------------------------------------------- */
/* Pricing                                                                     */
/* -------------------------------------------------------------------------- */

const quote = ({ items: lines, coupon: code } = {}) => {
  const s = db();
  const items = priceLines(s.products, s.combos, lines);
  const notices = [];
  const subtotal = items.reduce((n, i) => n + i.lineTotal, 0);

  let coupon = null;
  if (code) {
    const offer = s.offers.find((o) => o.code.toUpperCase() === String(code).trim().toUpperCase());
    if (!offer) notices.push(`${String(code).toUpperCase()} is not a valid code.`);
    else if (offer.endsAt && new Date(offer.endsAt) < new Date()) notices.push(`${offer.code} has expired.`);
    else if (subtotal < (offer.minOrder ?? 0))
      notices.push(`${offer.code} needs a basket of at least ₹${offer.minOrder.toLocaleString('en-IN')}.`);
    else {
      const discount =
        offer.type === 'percentage'
          ? Math.round((subtotal * offer.value) / 100)
          : Math.min(offer.value, subtotal);
      coupon = {
        code: offer.code,
        discount,
        note: offer.type === 'percentage' ? `${offer.value}% off` : `₹${offer.value} off`,
      };
    }
  }

  return { items, notices, coupon, totals: totalsFor(items, coupon) };
};

/* -------------------------------------------------------------------------- */
/* Reports                                                                     */
/* -------------------------------------------------------------------------- */

const OPEN = ['pending', 'confirmed', 'processing', 'ready'];

const summary = () => {
  const s = db();
  const live = s.orders.filter((o) => o.status !== 'cancelled');
  const weekAgo = Date.now() - 7 * DAY;
  const thisWeek = live.filter((o) => new Date(o.placedAt).getTime() >= weekAgo);
  const active = s.products.filter((p) => p.active !== false);

  const byStatus = ['pending', 'confirmed', 'processing', 'ready', 'completed', 'cancelled']
    .map((status) => ({ status, count: s.orders.filter((o) => o.status === status).length }))
    .filter((r) => r.count > 0);

  return {
    revenue: live.reduce((n, o) => n + o.totals.total, 0),
    orders: s.orders.length,
    pendingOrders: s.orders.filter((o) => OPEN.includes(o.status)).length,
    revenueThisWeek: thisWeek.reduce((n, o) => n + o.totals.total, 0),
    ordersThisWeek: thisWeek.length,
    openEnquiries: s.enquiries.filter((e) => e.status === 'received').length,
    enquiries: s.enquiries.length,
    products: s.products.length,
    categories: s.categories.length,
    outOfStock: active.filter((p) => (p.stock ?? 0) <= 0).length,
    lowStock: active.filter((p) => p.stock > 0 && p.stock <= 20).length,
    unavailable: s.products.filter((p) => p.active === false).length,
    recentOrders: s.orders.slice(0, 6),
    byStatus,
    recentEnquiries: s.enquiries.slice(0, 5),
    lowStockProducts: active
      .filter((p) => (p.stock ?? 0) <= 20)
      .sort((a, b) => a.stock - b.stock)
      .slice(0, 8),
  };
};

const inventoryReport = () => {
  const s = db();
  const sold = soldByProduct(s.orders);
  const revenue = new Map();
  for (const o of s.orders) {
    if (o.status === 'cancelled') continue;
    for (const i of o.items) revenue.set(i.id, (revenue.get(i.id) ?? 0) + i.lineTotal);
  }
  const intake = new Map();
  const lastIntake = new Map();
  for (const e of s.intake) {
    intake.set(e.productId, (intake.get(e.productId) ?? 0) + e.quantity);
    if (!lastIntake.has(e.productId) || lastIntake.get(e.productId) < e.receivedAt)
      lastIntake.set(e.productId, e.receivedAt);
  }

  const rows = s.products.map((p) => {
    const inQty = intake.get(p.id) ?? 0;
    const soldQty = sold.get(p.id) ?? 0;
    const holding = p.stock ?? 0;
    return {
      productId: p.id,
      code: p.code,
      name: p.name,
      category: p.category,
      image: p.images?.[0],
      price: p.price,
      intake: inQty,
      sold: soldQty,
      revenue: revenue.get(p.id) ?? 0,
      holding,
      unaccounted: inQty - soldQty - holding,
      lastIntakeAt: lastIntake.get(p.id) ?? null,
      availability: availabilityOf(p),
    };
  });

  return {
    products: rows.length,
    rows,
    totalIntake: rows.reduce((n, r) => n + r.intake, 0),
    totalSold: rows.reduce((n, r) => n + r.sold, 0),
    totalRevenue: rows.reduce((n, r) => n + r.revenue, 0),
    totalHolding: rows.reduce((n, r) => n + r.holding, 0),
    holdingValue: rows.reduce((n, r) => n + r.holding * r.price, 0),
    outOfStock: rows.filter((r) => r.availability === 'out-of-stock').length,
    lowStock: rows.filter((r) => r.holding > 0 && r.holding <= 20).length,
    bestSellers: [...rows].filter((r) => r.sold > 0).sort((a, b) => b.sold - a.sold).slice(0, 10),
    recentIntake: [...s.intake].sort((a, b) => b.receivedAt.localeCompare(a.receivedAt)).slice(0, 15),
  };
};

const analytics = (days = 30) => {
  const s = db();
  const n = Math.max(1, Number(days) || 30);
  const daily = [];
  const start = new Date();
  start.setHours(0, 0, 0, 0);

  for (let i = n - 1; i >= 0; i -= 1) {
    const day = new Date(start.getTime() - i * DAY);
    const key = day.toISOString().slice(0, 10);
    const rand = prng(hash(key));
    const onDay = s.orders.filter(
      (o) => o.channel === 'online' && o.status !== 'cancelled' && o.placedAt.slice(0, 10) === key,
    );
    const views = 40 + Math.floor(rand() * 120);
    daily.push({
      day: day.toISOString(),
      views,
      cartAdds: Math.floor(views * (0.15 + rand() * 0.15)),
      orders: onDay.length,
      revenue: onDay.reduce((sum, o) => sum + o.totals.total, 0),
    });
  }

  const productViewEvents = daily.reduce((sum, d) => sum + d.views, 0);
  const cartAddEvents = daily.reduce((sum, d) => sum + d.cartAdds, 0);
  const orders = daily.reduce((sum, d) => sum + d.orders, 0);
  const sessions = Math.round(productViewEvents * 0.55);
  const productViews = Math.round(sessions * 0.8);
  const cartAdds = Math.round(productViews * 0.28);
  const checkoutStarts = Math.max(orders, Math.round(cartAdds * 0.45));
  const rate = (a, b) => (b ? Math.round((a / b) * 1000) / 10 : null);

  const rand = prng(hash(`top-${n}`));
  const ranked = (list, label) =>
    list
      .map((item) => ({ ref: item.slug ?? item, label: label(item), count: Math.floor(rand() * 90 * (n / 30)) + 5 }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 8);

  const active = s.products.filter((p) => p.active !== false);
  return {
    days: n,
    totalEvents: productViewEvents + cartAddEvents + orders,
    funnel: {
      sessions,
      productViews,
      productViewEvents,
      cartAdds,
      cartAddEvents,
      checkoutStarts,
      orders,
      viewToCartRate: rate(cartAdds, productViews),
      cartToCheckoutRate: rate(checkoutStarts, cartAdds),
      checkoutToOrderRate: rate(orders, checkoutStarts),
    },
    daily,
    topProducts: ranked(active.slice(0, 40), (p) => p.name),
    mostAddedToCart: ranked(active.slice(40, 80), (p) => p.name),
    topCategories: ranked(s.categories, (c) => c.name),
    topSearches: ranked(['sparklers', 'flower pots', 'gift box', 'chakkar', 'rocket', 'atom bomb', '100 wala'], (q) => q),
    searchesWithNoResults: [
      { ref: 'sky lantern', count: 4 },
      { ref: 'confetti', count: 2 },
    ],
  };
};

const databaseStatus = () => {
  const s = db();
  return {
    backend: 'files',
    enabled: false,
    canConnect: false,
    database: null,
    serverVersion: null,
    connectionString: null,
    error: null,
    tables: [
      ['products', s.products.length],
      ['categories', s.categories.length],
      ['combos', s.combos.length],
      ['offers', s.offers.length],
      ['orders', s.orders.length],
      ['enquiries', s.enquiries.length],
    ].map(([table, rows]) => ({ table, rows })),
    appliedMigrations: [],
    pendingMigrations: [],
    checkedAt: now(),
  };
};

/* -------------------------------------------------------------------------- */
/* Catalogue writes                                                            */
/* -------------------------------------------------------------------------- */

const requireName = (body) => {
  if (!String(body?.name ?? '').trim()) throw new DemoError('Name is required.');
};

const uniqueSlug = (list, wanted, selfId) => {
  const base = slugify(wanted) || 'item';
  let slug = base;
  let n = 2;
  while (list.some((x) => x.slug === slug && x.id !== selfId)) slug = `${base}-${n++}`;
  return slug;
};

const discountOf = (price, mrp) => (mrp > price ? Math.round(((mrp - price) / mrp) * 100) : 0);

const productFrom = (body, existing = {}) => {
  const price = Number(body.price ?? existing.price ?? 0);
  const mrp = Number(body.mrp ?? existing.mrp ?? price);
  return {
    ...existing,
    ...body,
    price,
    mrp,
    stock: Number(body.stock ?? existing.stock ?? 0),
    discount: discountOf(price, mrp),
    tags: body.tags ?? existing.tags ?? [],
    images: body.images ?? existing.images ?? [],
    highlights: body.highlights ?? existing.highlights ?? [],
    specs: body.specs ?? existing.specs ?? {},
    active: body.active ?? existing.active ?? true,
  };
};

const find = (list, id, what) => {
  const item = list.find((x) => x.id === id);
  if (!item) throw new DemoError(`That ${what} no longer exists.`, 404);
  return item;
};

const products = {
  create: (body) => {
    requireName(body);
    const s = db();
    const id = nextId('product', 'p-');
    const product = productFrom({ ...body, id, slug: uniqueSlug(s.products, body.slug || body.name) });
    s.products.push(product);
    persist();
    return product;
  },
  update: (id, body) => {
    requireName(body);
    const s = db();
    const existing = find(s.products, id, 'product');
    const updated = productFrom(
      { ...body, id, slug: uniqueSlug(s.products, body.slug || body.name, id) },
      existing,
    );
    s.products[s.products.indexOf(existing)] = updated;
    persist();
    return updated;
  },
  remove: (id) => {
    const s = db();
    find(s.products, id, 'product');
    s.products = s.products.filter((p) => p.id !== id);
    persist();
    return null;
  },
  setActive: (id, active) => {
    const s = db();
    const p = find(s.products, id, 'product');
    p.active = Boolean(active);
    persist();
    return withAvailability(p);
  },
};

const categories = {
  create: (body) => {
    requireName(body);
    const s = db();
    const slug = uniqueSlug(s.categories, body.slug || body.name);
    const category = { ...body, id: `cat-${slug}`, slug };
    s.categories.push(category);
    persist();
    return category;
  },
  update: (id, body) => {
    requireName(body);
    const s = db();
    const existing = find(s.categories, id, 'category');
    const slug = uniqueSlug(s.categories, body.slug || body.name, id);
    if (slug !== existing.slug) {
      for (const p of s.products) if (p.category === existing.slug) p.category = slug;
    }
    const updated = { ...existing, ...body, id, slug };
    s.categories[s.categories.indexOf(existing)] = updated;
    persist();
    return updated;
  },
  remove: (id) => {
    const s = db();
    const c = find(s.categories, id, 'category');
    const holding = s.products.filter((p) => p.category === c.slug).length;
    if (holding)
      throw new DemoError(`${c.name} still holds ${holding} product${holding === 1 ? '' : 's'}. Move them first.`, 409);
    s.categories = s.categories.filter((x) => x.id !== id);
    persist();
    return null;
  },
};

const comboFrom = (body, existing = {}) => {
  const s = db();
  const includes = (body.includes ?? existing.includes ?? []).map((line) => ({
    ...line,
    name: line.name ?? s.products.find((p) => p.slug === line.slug)?.name ?? line.slug,
  }));
  const price = Number(body.price ?? existing.price ?? 0);
  const mrp = Number(body.mrp ?? existing.mrp ?? price);
  return {
    ...existing,
    ...body,
    includes,
    price,
    mrp,
    discount: discountOf(price, mrp),
    saves: Math.max(0, mrp - price),
    itemCount: includes.reduce((n, l) => n + (Number(l.qty) || 0), 0) || existing.itemCount || 0,
    stock: Number(body.stock ?? existing.stock ?? 0),
  };
};

const combos = {
  create: (body) => {
    requireName(body);
    const s = db();
    const combo = comboFrom({ ...body, id: nextId('misc', 'cmb-'), slug: uniqueSlug(s.combos, body.slug || body.name) });
    s.combos.push(combo);
    persist();
    return combo;
  },
  update: (id, body) => {
    requireName(body);
    const s = db();
    const existing = find(s.combos, id, 'combo');
    const updated = comboFrom({ ...body, id, slug: uniqueSlug(s.combos, body.slug || body.name, id) }, existing);
    s.combos[s.combos.indexOf(existing)] = updated;
    persist();
    return updated;
  },
  remove: (id) => {
    const s = db();
    find(s.combos, id, 'combo');
    s.combos = s.combos.filter((c) => c.id !== id);
    persist();
    return null;
  },
};

const offerFrom = (body, selfId) => {
  const code = String(body.code ?? '').trim().toUpperCase();
  if (!code) throw new DemoError('A code is required.');
  if (db().offers.some((o) => o.code === code && o.id !== selfId))
    throw new DemoError(`${code} is already in use.`, 409);
  return { ...body, code, value: Number(body.value) || 0, minOrder: Number(body.minOrder) || 0 };
};

const offers = {
  create: (body) => {
    const s = db();
    const offer = { ...offerFrom(body), id: nextId('misc', 'off-') };
    s.offers.push(offer);
    persist();
    return offer;
  },
  update: (id, body) => {
    const s = db();
    const existing = find(s.offers, id, 'discount');
    const updated = { ...existing, ...offerFrom(body, id), id };
    s.offers[s.offers.indexOf(existing)] = updated;
    persist();
    return updated;
  },
  remove: (id) => {
    const s = db();
    find(s.offers, id, 'discount');
    s.offers = s.offers.filter((o) => o.id !== id);
    persist();
    return null;
  },
};

/* -------------------------------------------------------------------------- */
/* Orders                                                                      */
/* -------------------------------------------------------------------------- */

const findOrder = (orderId) => {
  const order = db().orders.find((o) => o.orderId === orderId);
  if (!order) throw new DemoError(`Order ${orderId} was not found.`, 404);
  return order;
};

const orders = {
  list: ({ status, channel, q } = {}) =>
    page(
      db().orders.filter(
        (o) =>
          (!status || status === 'all' || o.status === status) &&
          (!channel || channel === 'all' || o.channel === channel) &&
          matches(q, o.orderId, o.name, o.phone, o.city),
      ),
    ),
  get: (orderId) => findOrder(orderId),
  create: (body) => {
    if (String(body?.name ?? '').trim().length < 2) throw new DemoError('Add the customer’s name.');
    const priced = quote(body);
    if (!priced.items.length) throw new DemoError('Add at least one item.');

    const placedAt = now();
    const status = body.status || 'completed';
    const order = {
      orderId: nextId('invoice', 'INV-'),
      channel: 'offline',
      name: body.name.trim(),
      phone: body.phone ?? null,
      email: body.email ?? null,
      fulfilment: body.fulfilment ?? 'pickup',
      address: body.address ?? null,
      city: body.city ?? null,
      district: body.district ?? null,
      pincode: body.pincode ?? null,
      payment: body.payment ?? 'cash',
      paymentStatus: body.paid ? 'paid' : null,
      paid: Boolean(body.paid),
      status,
      items: priced.items,
      totals: priced.totals,
      coupon: priced.coupon,
      notes: body.notes ?? null,
      placedAt,
      deliveryFrom: placedAt,
      deliveryTo: placedAt,
      history: [{ status, at: placedAt, note: 'Raised at the counter' }],
    };

    const s = db();
    s.orders.unshift(order);
    if (status !== 'cancelled') moveStock(order.items, -1);
    persist();
    return order;
  },
  statuses: () => ['pending', 'confirmed', 'processing', 'ready', 'completed', 'cancelled'],
  setStatus: (orderId, status, note) => {
    const order = findOrder(orderId);
    if (order.status === status) return order;
    if (status === 'cancelled') moveStock(order.items, +1);
    else if (order.status === 'cancelled') moveStock(order.items, -1);
    order.status = status;
    order.history = [...(order.history ?? []), { status, at: now(), note: note ?? null }];
    persist();
    return order;
  },
  remove: (orderId) => {
    const s = db();
    const order = findOrder(orderId);
    if (order.status !== 'cancelled') moveStock(order.items, +1);
    s.orders = s.orders.filter((o) => o.orderId !== orderId);
    persist();
    return null;
  },
};

/* -------------------------------------------------------------------------- */
/* The endpoint table                                                          */
/* -------------------------------------------------------------------------- */

const readFile = (file) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new DemoError('Could not read that photo.'));
    reader.readAsDataURL(file);
  });

export const BRAND = {
  name: 'Demo Crackers',
  tagline: 'Sivakasi · Demo store',
  phone: '+91 90000 00000',
  email: 'hello@democrackers.example',
  address: '12 Demo Street, Sivakasi, Tamil Nadu 600000',
  licence: 'PESO Licence No. DEMO-0000',
};

export const backend = {
  verify: () => ({ ok: true }),
  summary,
  bootstrap: () => {
    const s = db();
    return clone({
      products: s.products.map(withAvailability),
      categories: s.categories,
      combos: s.combos,
      offers: s.offers,
      banners: s.banners,
    });
  },
  analytics,
  products,
  uploads: {
    image: async (file) => ({ url: await readFile(file), fileName: file?.name ?? 'photo.jpg' }),
  },
  stock: {
    save: (levels = []) => {
      const s = db();
      const unknown = [];
      let updated = 0;
      for (const { id, stock } of levels) {
        const p = s.products.find((x) => x.id === id);
        if (!p) unknown.push(id);
        else {
          p.stock = Math.max(0, Number(stock) || 0);
          updated += 1;
        }
      }
      persist();
      return { updated, unknown };
    },
  },
  inventory: {
    report: inventoryReport,
    intake: () => [...db().intake].sort((a, b) => b.receivedAt.localeCompare(a.receivedAt)),
    record: (body) => {
      const s = db();
      const p = find(s.products, body?.productId, 'product');
      const quantity = Math.trunc(Number(body.quantity));
      if (!quantity) throw new DemoError('Enter a quantity other than zero.');
      const entry = {
        id: nextId('intake', 'in-'),
        productId: p.id,
        quantity,
        supplier: body.supplier ?? null,
        note: body.note ?? null,
        receivedAt: now(),
      };
      s.intake.push(entry);
      p.stock = Math.max(0, (p.stock ?? 0) + quantity);
      persist();
      return entry;
    },
  },
  categories,
  combos,
  offers,
  quote,
  brand: () => BRAND,
  orders,
  enquiries: {
    list: ({ status, q } = {}) =>
      page(
        db().enquiries.filter(
          (e) =>
            (!status || status === 'all' || e.status === status) &&
            matches(q, e.enquiryId, e.name, e.phone, e.district),
        ),
      ),
    statuses: () => ['received', 'quoted', 'won', 'closed'],
    get: (id) => {
      const e = db().enquiries.find((x) => x.enquiryId === id);
      if (!e) throw new DemoError('That enquiry was not found.', 404);
      return e;
    },
    setStatus: (id, status) => {
      const e = backend.enquiries.get(id);
      e.status = status;
      persist();
      return e;
    },
  },
  messages: {
    list: () => page(db().messages),
  },
  subscribers: {
    list: ({ q } = {}) => page(db().subscribers.filter((s) => matches(q, s.email)), 200),
    remove: (email) => {
      const s = db();
      s.subscribers = s.subscribers.filter((x) => x.email !== email);
      persist();
      return null;
    },
  },
  webPush: {
    key: () => {
      throw new DemoError('Notifications are not available in the demo.');
    },
    subscribe: () => null,
    unsubscribe: () => null,
    test: () => {
      throw new DemoError('Notifications are not available in the demo.');
    },
  },
  database: {
    status: databaseStatus,
    backends: () => [{ id: 'files', label: 'Browser (demo)' }],
    migrate: () => ({ message: 'The demo keeps its data in this browser — there is nothing to migrate.' }),
    seed: (overwrite = false) => {
      if (!overwrite) return { seeded: false, note: 'Nothing was empty, so nothing was seeded.' };
      const s = reset();
      return { seeded: true, products: s.products.length, orders: s.orders.length };
    },
    reload: () => ({ products: db().products.length, backend: 'this browser' }),
    export: () => clone(db()),
  },
};
