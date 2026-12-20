import { pool, query } from './pool';
import { hashPassword } from '../services/auth';
import { bulkReindexProducts } from '../services/search';
import { cacheInvalidatePattern, closeRedis } from '../services/redis';

const CATEGORIES = [
  {
    name: 'Electronics',
    slug: 'electronics',
    description: 'Headphones, speakers, TVs, cameras, and everyday tech.',
    image_url: 'https://images.unsplash.com/photo-1550009158-9ebf69173e03?w=600&q=80',
    display_order: 1,
  },
  {
    name: 'Computers',
    slug: 'computers',
    description: 'Laptops, monitors, mechanical keyboards, and accessories.',
    image_url: 'https://images.unsplash.com/photo-1547082299-de196ea013d6?w=600&q=80',
    display_order: 2,
  },
  {
    name: 'Home & Kitchen',
    slug: 'home-kitchen',
    description: 'Espresso makers, cookware, smart lighting, and home essentials.',
    image_url: 'https://images.unsplash.com/photo-1556910103-1c02745aae4d?w=600&q=80',
    display_order: 3,
  },
  {
    name: 'Fashion',
    slug: 'fashion',
    description: 'Apparel, sneakers, watches, backpacks, and everyday carry.',
    image_url: 'https://images.unsplash.com/photo-1483985988355-763728e1935b?w=600&q=80',
    display_order: 4,
  },
  {
    name: 'Books',
    slug: 'books',
    description: 'Engineering classics, design manuals, business, and fiction.',
    image_url: 'https://images.unsplash.com/photo-1495446815901-a7297e633e8d?w=600&q=80',
    display_order: 5,
  },
  {
    name: 'Sports & Fitness',
    slug: 'sports-fitness',
    description: 'Smartwatches, yoga mats, dumbbells, and outdoor gear.',
    image_url: 'https://images.unsplash.com/photo-1571019613454-1cb2f99b2d8b?w=600&q=80',
    display_order: 6,
  },
];

const PRODUCTS = [
  {
    sku: 'EL-WH1000-BLK',
    title: 'AcousticPro WH-900 Wireless Noise Cancelling Headphones',
    slug: 'acousticpro-wh-900-wireless-headphones',
    brand: 'AcousticPro',
    categorySlug: 'electronics',
    price: 19999,
    original_price: 26999,
    stock: 42,
    is_prime: true,
    is_featured: true,
    image_url: 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=900&q=80',
    gallery: [
      'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=900&q=80',
      'https://images.unsplash.com/photo-1484704849700-f032a568e944?w=900&q=80',
    ],
    description:
      'Industry-leading adaptive active noise cancellation paired with custom 40mm beryllium drivers for studio-grade clarity. Up to 38 hours of battery life with USB-C quick charging (10 minutes gives 5 hours of playback).',
    highlights: [
      'Adaptive hybrid active noise cancelling with transparency mode',
      '38-hour battery life & rapid USB-C charging',
      'Multipoint Bluetooth 5.3 connects to laptop and phone simultaneously',
      'Plush memory foam ear cups engineered for all-day comfort',
    ],
    specs: {
      Driver: '40mm Dynamic',
      Connectivity: 'Bluetooth 5.3, 3.5mm Aux',
      'Battery Life': '38 Hours (ANC On)',
      Weight: '254 g',
      Warranty: '2 Years',
    },
    tags: ['headphones', 'wireless', 'anc', 'bluetooth', 'audio', 'deal'],
  },
  {
    sku: 'EL-SPK-MINI',
    title: 'PulseSound 360 Waterproof Bluetooth Speaker',
    slug: 'pulsesound-360-bluetooth-speaker',
    brand: 'PulseSound',
    categorySlug: 'electronics',
    price: 6999,
    original_price: 9999,
    stock: 85,
    is_prime: true,
    is_featured: true,
    image_url: 'https://images.unsplash.com/photo-1545454675-3531b543be5d?w=900&q=80',
    gallery: ['https://images.unsplash.com/photo-1545454675-3531b543be5d?w=900&q=80'],
    description:
      'Room-filling 360-degree stereo sound packed into a rugged IP67 waterproof and dustproof cylinder. Pair two speakers wirelessly for true left/right channel separation outdoors.',
    highlights: [
      'IP67 waterproof, dustproof, and float-ready housing',
      '20-hour playtime on a single charge',
      'Dual passive radiators for punchy deep bass',
      'Built-in power bank output for charging phones',
    ],
    specs: {
      Output: '30W RMS',
      Waterproof: 'IP67',
      Battery: '20 Hours',
      Charging: 'USB-C',
    },
    tags: ['speaker', 'bluetooth', 'waterproof', 'portable', 'audio'],
  },
  {
    sku: 'EL-CAM-M4',
    title: 'Lumina X20 Mirrorless 4K Digital Camera Kit (18-55mm Lens)',
    slug: 'lumina-x20-mirrorless-4k-camera',
    brand: 'Lumina',
    categorySlug: 'electronics',
    price: 74990,
    original_price: 89990,
    stock: 14,
    is_prime: true,
    is_featured: true,
    image_url: 'https://images.unsplash.com/photo-1516035069371-29a1b244cc32?w=900&q=80',
    gallery: ['https://images.unsplash.com/photo-1516035069371-29a1b244cc32?w=900&q=80'],
    description:
      'Capture razor-sharp 26MP stills and cinematic 4K 60fps video with 5-axis in-body stabilization, real-time eye autofocus, and a bright articulating touchscreen perfect for creators.',
    highlights: [
      '26.1MP APS-C CMOS sensor with 5-axis stabilization',
      '4K 60fps 10-bit internal video recording',
      'Includes versatile 18-55mm f/2.8-4 zoom lens',
      'Dual UHS-II SD card slots & weather-sealed body',
    ],
    specs: {
      Sensor: '26.1MP APS-C',
      Video: '4K / 60fps',
      Mount: 'L-Mount',
      Weight: '485 g (body)',
    },
    tags: ['camera', 'mirrorless', '4k', 'photography', 'creator'],
  },
  {
    sku: 'EL-WATCH-S9',
    title: 'ChronoFit Ultra GPS Smartwatch (45mm, Titanium)',
    slug: 'chronofit-ultra-gps-smartwatch',
    brand: 'ChronoFit',
    categorySlug: 'electronics',
    price: 16999,
    original_price: 21999,
    stock: 56,
    is_prime: true,
    is_featured: false,
    image_url: 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=900&q=80',
    gallery: ['https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=900&q=80'],
    description:
      'Track workouts, sleep stages, blood oxygen, and heart rate variability on a sapphire-coated AMOLED always-on display. Dual-band GPS locks fast for runners and hikers.',
    highlights: [
      '1.43-inch sapphire AMOLED display (2000 nits peak)',
      'Up to 10 days battery life in smart mode',
      'Dual-frequency GPS & 5ATM swim resistance',
      'Calls, notifications, and contactless NFC pay',
    ],
    specs: {
      Case: '45mm Aerospace Titanium',
      Water: '5ATM (50m)',
      Battery: '10 Days',
      Compatibility: 'iOS & Android',
    },
    tags: ['smartwatch', 'fitness', 'gps', 'watch', 'wearable'],
  },
  {
    sku: 'PC-LAPTOP-14',
    title: 'AeroBook Pro 14" Ultrabook (M-Series 10-Core, 16GB RAM, 512GB SSD)',
    slug: 'aerobook-pro-14-ultrabook',
    brand: 'AeroBook',
    categorySlug: 'computers',
    price: 79990,
    original_price: 94990,
    stock: 22,
    is_prime: true,
    is_featured: true,
    image_url: 'https://images.unsplash.com/photo-1496181133206-80ce9b88a853?w=900&q=80',
    gallery: [
      'https://images.unsplash.com/photo-1496181133206-80ce9b88a853?w=900&q=80',
      'https://images.unsplash.com/photo-1517336714731-489689fd1ca8?w=900&q=80',
    ],
    description:
      'Featherweight anodized aluminum laptop built for developers, designers, and everyday speed. Features a 120Hz 2.8K display, whisper-quiet cooling, and an incredible 18-hour battery.',
    highlights: [
      '14-inch 2.8K IPS 120Hz anti-reflective display',
      '16GB LPDDR5 unified memory + 512GB PCIe Gen4 SSD',
      'Dual Thunderbolt 4, HDMI 2.1, MagCharge, and SD reader',
      '18-hour real-world battery life in a 1.38 kg chassis',
    ],
    specs: {
      Display: '14" 2880x1800 120Hz',
      Memory: '16GB Unified',
      Storage: '512GB NVMe SSD',
      Weight: '1.38 kg',
    },
    tags: ['laptop', 'ultrabook', 'computer', 'ssd', 'programming', 'deal'],
  },
  {
    sku: 'PC-KB-MECH75',
    title: 'KeyCraft K75 Wireless Mechanical Keyboard (Hot-Swap, RGB)',
    slug: 'keycraft-k75-wireless-mechanical-keyboard',
    brand: 'KeyCraft',
    categorySlug: 'computers',
    price: 7999,
    original_price: 10999,
    stock: 64,
    is_prime: true,
    is_featured: true,
    image_url: 'https://images.unsplash.com/photo-1618384887929-16ec33fab9ef?w=900&q=80',
    gallery: ['https://images.unsplash.com/photo-1618384887929-16ec33fab9ef?w=900&q=80'],
    description:
      'Gasket-mounted 75% mechanical keyboard with factory-lubed tactile switches, aluminum volume knob, PBT double-shot keycaps, and tri-mode wireless connectivity (2.4GHz, Bluetooth, USB-C).',
    highlights: [
      'Compact 75% layout with CNC machined rotary knob',
      'Hot-swappable 5-pin PCB supports MX-style switches',
      'Tri-mode: 2.4GHz dongle, Bluetooth 5.1 (3 devices), wired USB-C',
      '4000mAh battery with south-facing per-key RGB',
    ],
    specs: {
      Layout: '75% (82 Keys)',
      Switches: 'Lubed Tactile Brown',
      Keycaps: 'PBT Double-Shot',
      Battery: '4000mAh',
    },
    tags: ['keyboard', 'mechanical', 'wireless', 'rgb', 'desk'],
  },
  {
    sku: 'PC-MON-32',
    title: 'ViewEdge 32" 4K UHD IPS Monitor (USB-C 90W PD, HDR400)',
    slug: 'viewedge-32-4k-ips-monitor',
    brand: 'ViewEdge',
    categorySlug: 'computers',
    price: 34990,
    original_price: 44990,
    stock: 19,
    is_prime: true,
    is_featured: false,
    image_url: 'https://images.unsplash.com/photo-1527443224154-c4a3942d3acf?w=900&q=80',
    gallery: ['https://images.unsplash.com/photo-1527443224154-c4a3942d3acf?w=900&q=80'],
    description:
      'Factory-calibrated 32-inch 4K monitor delivering 99% sRGB and 95% DCI-P3 color accuracy. Connect a laptop with one single USB-C cable for video, data, and 90W charging.',
    highlights: [
      '3840x2160 IPS panel with ultra-thin 3-side bezels',
      'Single-cable USB-C with 90W Power Delivery',
      'Ergonomic stand with height, tilt, and pivot',
      'Flicker-free low blue light certification',
    ],
    specs: {
      Size: '32 inches',
      Resolution: '4K UHD (3840x2160)',
      Panel: 'IPS, 60Hz, HDR400',
      Ports: 'USB-C 90W, 2x HDMI 2.0, DP 1.4',
    },
    tags: ['monitor', '4k', 'usb-c', 'display', 'office'],
  },
  {
    sku: 'PC-MOUSE-ERGO',
    title: 'GlidePro Ergonomic Wireless Mouse (8K DPI, Silent Click)',
    slug: 'glidepro-ergonomic-wireless-mouse',
    brand: 'GlidePro',
    categorySlug: 'computers',
    price: 4999,
    original_price: 6999,
    stock: 120,
    is_prime: true,
    is_featured: false,
    image_url: 'https://images.unsplash.com/photo-1527864550417-7fd91fc51a46?w=900&q=80',
    gallery: ['https://images.unsplash.com/photo-1527864550417-7fd91fc51a46?w=900&q=80'],
    description:
      'Sculpted thumb-rest mouse with electromagnetic hyper-scroll wheel, glass-tracking 8000 DPI sensor, and whisper-quiet switches designed for productivity across three computers.',
    highlights: [
      'Electromagnetic scroll wheel zips 1,000 lines per second',
      'Tracks smoothly on any surface including glass',
      'Up to 70 days per USB-C charge',
      'Switch seamlessly between 3 paired hosts',
    ],
    specs: {
      DPI: '200 – 8000',
      Buttons: '7 Programmable',
      Weight: '132 g',
      Connectivity: 'Bluetooth / 2.4GHz',
    },
    tags: ['mouse', 'wireless', 'ergonomic', 'productivity'],
  },
  {
    sku: 'HK-ESP-PRO',
    title: 'BaristaFlow Stainless Steel Espresso Machine with Steam Wand',
    slug: 'baristaflow-espresso-machine',
    brand: 'BaristaFlow',
    categorySlug: 'home-kitchen',
    price: 28999,
    original_price: 38999,
    stock: 28,
    is_prime: true,
    is_featured: true,
    image_url: 'https://images.unsplash.com/photo-1517668808822-9ebb02f2a0e6?w=900&q=80',
    gallery: ['https://images.unsplash.com/photo-1517668808822-9ebb02f2a0e6?w=900&q=80'],
    description:
      'Cafe-quality espresso at home in 30 seconds. Features 15-bar Italian pump extraction, PID digital temperature control, commercial-grade 58mm portafilter, and microfoam steam wand.',
    highlights: [
      '15-bar Italian pressure pump with pre-infusion',
      'Fast thermo-coil heats up in under 30 seconds',
      'Powerful steam wand for silky latte art microfoam',
      'Removable 2L water tank & brushed stainless body',
    ],
    specs: {
      Pressure: '15 Bar',
      Capacity: '2.0 Liters',
      Power: '1550W',
      Portafilter: '58mm Stainless',
    },
    tags: ['espresso', 'coffee', 'kitchen', 'appliance', 'deal'],
  },
  {
    sku: 'HK-COOK-SET',
    title: 'ChefCraft 10-Piece Tri-Ply Stainless Steel Cookware Set',
    slug: 'chefcraft-10-piece-cookware-set',
    brand: 'ChefCraft',
    categorySlug: 'home-kitchen',
    price: 11999,
    original_price: 16499,
    stock: 37,
    is_prime: true,
    is_featured: false,
    image_url: 'https://images.unsplash.com/photo-1584990347449-a5d9f800a737?w=900&q=80',
    gallery: ['https://images.unsplash.com/photo-1584990347449-a5d9f800a737?w=900&q=80'],
    description:
      'Heavy-gauge tri-ply bonded aluminum core sandwiched between 18/10 stainless steel delivers even heat from edge to edge. Induction-ready, oven safe to 500°F, and dishwasher safe.',
    highlights: [
      'Includes 8" & 10" skillets, saucepans, sauté pan, and 6-qt Dutch oven',
      'Stay-cool riveted ergonomic handles',
      'Compatible with gas, electric, ceramic, and induction',
      'Tempered glass lids with steam vents',
    ],
    specs: {
      Pieces: '10',
      Material: 'Tri-Ply Stainless Steel',
      'Oven Safe': 'Up to 500°F',
      Dishwasher: 'Yes',
    },
    tags: ['cookware', 'pots', 'pans', 'kitchen', 'stainless'],
  },
  {
    sku: 'HK-LAMP-LED',
    title: 'NordicGlow Dimmable Architect LED Desk Lamp with Wireless Charger',
    slug: 'nordicglow-architect-led-desk-lamp',
    brand: 'NordicGlow',
    categorySlug: 'home-kitchen',
    price: 2999,
    original_price: 4499,
    stock: 94,
    is_prime: true,
    is_featured: false,
    image_url: 'https://images.unsplash.com/photo-1507473885765-e6ed057f782c?w=900&q=80',
    gallery: ['https://images.unsplash.com/photo-1507473885765-e6ed057f782c?w=900&q=80'],
    description:
      'Eye-caring full-spectrum LED lighting with 5 color temperatures (2700K–6500K), stepless dimming, swing arm articulation, and an integrated 15W Qi wireless charging pad in the base.',
    highlights: [
      'CRI 95+ natural daylight rendering reduces eye strain',
      'Integrated 15W Qi wireless charging base + USB-A port',
      'Memory function remembers your preferred brightness',
      'Weighted matte aluminum base & 3-axis joint',
    ],
    specs: {
      Brightness: '1100 Lumens',
      'Color Temp': '2700K – 6500K',
      Charger: '15W Wireless',
      Power: '18W LED',
    },
    tags: ['lamp', 'desk', 'led', 'lighting', 'home'],
  },
  {
    sku: 'FA-SHOE-RUN',
    title: 'StrideX AirPulse Running Sneakers (Lightweight Knit)',
    slug: 'stridex-airpulse-running-sneakers',
    brand: 'StrideX',
    categorySlug: 'fashion',
    price: 6499,
    original_price: 8999,
    stock: 73,
    is_prime: true,
    is_featured: true,
    image_url: 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=900&q=80',
    gallery: ['https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=900&q=80'],
    description:
      'Responsive nitrogen-infused foam midsole delivers explosive energy return on daily runs and all-day walks. Engineered breathable knit upper keeps feet cool mile after mile.',
    highlights: [
      'Ultra-lightweight 228g running silhouette',
      'Breathable seamless mesh upper hugs foot securely',
      'High-abrasion rubber outsole grips wet pavement',
      'Removable antimicrobial OrthoLite insole',
    ],
    specs: {
      Drop: '8mm',
      Weight: '228 g',
      Upper: 'Engineered Knit',
      Fit: 'True to size',
    },
    tags: ['shoes', 'sneakers', 'running', 'fashion', 'footwear'],
  },
  {
    sku: 'FA-BAG-PACK',
    title: 'NomadPack 24L Water-Resistant Laptop Travel Backpack',
    slug: 'nomadpack-24l-laptop-backpack',
    brand: 'NomadPack',
    categorySlug: 'fashion',
    price: 3999,
    original_price: 5499,
    stock: 52,
    is_prime: true,
    is_featured: false,
    image_url: 'https://images.unsplash.com/photo-1553062407-98eeb64c6a62?w=900&q=80',
    gallery: ['https://images.unsplash.com/photo-1553062407-98eeb64c6a62?w=900&q=80'],
    description:
      'Commute and carry-on perfection with a padded 16-inch laptop compartment, clamshell main opening, luggage pass-through strap, and durable recycled ripstop fabric.',
    highlights: [
      'Dedicated padded compartment fits up to 16" laptops',
      'Water-resistant recycled Cordura shell & YKK zippers',
      'Hidden anti-theft passport pocket along back panel',
      'Dual stretch water bottle pockets',
    ],
    specs: {
      Capacity: '24 Liters',
      Dimensions: '48 x 31 x 18 cm',
      Material: 'Recycled Ripstop',
      Weight: '920 g',
    },
    tags: ['backpack', 'travel', 'laptop', 'bag', 'fashion'],
  },
  {
    sku: 'BK-DDIA-01',
    title: 'Designing Data-Intensive Applications (Hardcover Edition)',
    slug: 'designing-data-intensive-applications',
    brand: "O'Reilly Media",
    categorySlug: 'books',
    price: 1499,
    original_price: 2299,
    stock: 150,
    is_prime: true,
    is_featured: true,
    image_url: 'https://images.unsplash.com/photo-1512820790803-83ca734da794?w=900&q=80',
    gallery: ['https://images.unsplash.com/photo-1512820790803-83ca734da794?w=900&q=80'],
    description:
      'The essential guide to building reliable, scalable, and maintainable distributed systems. Deep dives into databases, replication, partitioning, caching, search indexes, and stream processing.',
    highlights: [
      'Comprehensive coverage of PostgreSQL, Redis, search & queues',
      'Clear architectural diagrams and real-world trade-offs',
      '616 pages, stitched hardcover binding',
      'Must-read for backend and systems engineers',
    ],
    specs: {
      Pages: '616',
      Format: 'Hardcover',
      Language: 'English',
      ISBN: '978-1449373320',
    },
    tags: ['book', 'engineering', 'databases', 'distributed', 'software'],
  },
  {
    sku: 'SP-DUMB-ADJ',
    title: 'IronFlex Adjustable Dumbbell Pair (5 to 52.5 lbs Each)',
    slug: 'ironflex-adjustable-dumbbell-pair',
    brand: 'IronFlex',
    categorySlug: 'sports-fitness',
    price: 14999,
    original_price: 19999,
    stock: 18,
    is_prime: true,
    is_featured: false,
    image_url: 'https://images.unsplash.com/photo-1517836357463-d25dfeac3438?w=900&q=80',
    gallery: ['https://images.unsplash.com/photo-1517836357463-d25dfeac3438?w=900&q=80'],
    description:
      'Replace 15 sets of traditional weights with one space-saving dial system. Twist the selector dial to shift effortlessly between 5 and 52.5 lbs in 2.5 lb increments.',
    highlights: [
      'Rapid 1-second dial weight adjustment',
      'Non-slip knurled steel grip handles',
      'Molded storage trays protect hardwood floors',
      'Durable nylon-coated iron plates eliminate clanging',
    ],
    specs: {
      Range: '5 – 52.5 lbs each',
      Increments: '2.5 lbs',
      Included: 'Pair + 2 Trays',
      Warranty: '3 Years',
    },
    tags: ['dumbbell', 'fitness', 'gym', 'weights', 'workout'],
  },
  {
    sku: 'SP-YOGA-MAT',
    title: 'ZenFlow Cork & Natural Rubber Yoga Mat (6mm Non-Slip)',
    slug: 'zenflow-cork-yoga-mat',
    brand: 'ZenFlow',
    categorySlug: 'sports-fitness',
    price: 1799,
    original_price: 2599,
    stock: 110,
    is_prime: true,
    is_featured: false,
    image_url: 'https://images.unsplash.com/photo-1601925260368-ae2f83cf8b7f?w=900&q=80',
    gallery: ['https://images.unsplash.com/photo-1601925260368-ae2f83cf8b7f?w=900&q=80'],
    description:
      'Sustainably harvested antimicrobial cork surface actually increases grip as you sweat. High-density 6mm natural tree rubber cushion supports knees and wrists during every pose.',
    highlights: [
      'Extra-long 72" x 26" studio footprint',
      'Laser-etched alignment lines help perfect posture',
      'Zero PVC, latex-free, biodegradable materials',
      'Includes cotton carry strap',
    ],
    specs: {
      Dimensions: '72" x 26" x 6mm',
      Weight: '2.4 kg',
      Material: 'Cork + Natural Rubber',
      Care: 'Wipe with damp cloth',
    },
    tags: ['yoga', 'mat', 'fitness', 'cork', 'wellness'],
  },
  // --- Additional Headphones & Audio ---
  {
    sku: 'EL-HP-STUDIO',
    title: 'SonicWave Studio Pro Over-Ear Wired & Wireless Headphones',
    slug: 'sonicwave-studio-pro-headphones',
    brand: 'SonicWave',
    categorySlug: 'electronics',
    price: 8999,
    original_price: 12999,
    stock: 48,
    is_prime: true,
    is_featured: false,
    image_url: 'https://images.unsplash.com/photo-1484704849700-f032a568e944?w=900&q=80',
    gallery: ['https://images.unsplash.com/photo-1484704849700-f032a568e944?w=900&q=80'],
    description:
      'Balanced studio reference tuning with dual Bluetooth 5.3 and detachable 3.5mm braided cable. Ideal for editing, gaming, and long listening sessions.',
    highlights: [
      '50mm neodymium studio drivers with crisp highs',
      'Foldable metal headband with memory-protein pads',
      '45-hour wireless battery life',
      'Built-in ENC boomless microphone for clear calls',
    ],
    specs: { Driver: '50mm Neodymium', Battery: '45 Hours', Weight: '275 g', Warranty: '1 Year' },
    tags: ['headphones', 'wireless', 'audio', 'studio', 'bluetooth', 'music'],
  },
  {
    sku: 'EL-BUDS-AIR',
    title: 'EchoPods Air True Wireless Earbuds (ANC, 40H Playtime)',
    slug: 'echopods-air-tws-earbuds',
    brand: 'EchoPods',
    categorySlug: 'electronics',
    price: 2499,
    original_price: 4999,
    stock: 140,
    is_prime: true,
    is_featured: true,
    image_url: 'https://images.unsplash.com/photo-1590658268037-6bf12165a8df?w=900&q=80',
    gallery: ['https://images.unsplash.com/photo-1590658268037-6bf12165a8df?w=900&q=80'],
    description:
      'Featherlight true wireless earbuds with 32dB active noise cancellation, quad-mic crystal calls, and IPX5 sweat resistance built for Indian commutes and workouts.',
    highlights: [
      '32dB Active Noise Cancellation + Transparency Mode',
      'Up to 40 hours total playtime with fast charging case',
      'Low-latency 45ms gaming mode',
      'IPX5 water and sweat resistance',
    ],
    specs: { Connectivity: 'Bluetooth 5.3', Charging: 'USB-C Fast Charge', Rating: 'IPX5', Warranty: '1 Year' },
    tags: ['headphones', 'earbuds', 'tws', 'wireless', 'anc', 'audio', 'deal'],
  },
  {
    sku: 'EL-HP-LITE',
    title: 'BassCore Tune 520 On-Ear Wireless Headphones (50H Battery)',
    slug: 'basscore-tune-520-headphones',
    brand: 'BassCore',
    categorySlug: 'electronics',
    price: 3299,
    original_price: 5499,
    stock: 96,
    is_prime: true,
    is_featured: false,
    image_url: 'https://images.unsplash.com/photo-1546435770-a3e426bf472b?w=900&q=80',
    gallery: ['https://images.unsplash.com/photo-1546435770-a3e426bf472b?w=900&q=80'],
    description:
      'Punchy bass-forward sound in an ultra-light foldable design that runs all week on a single charge. Five minutes of charging gives 3 hours of music.',
    highlights: [
      '50-hour marathon battery life',
      'Signature deep bass 33mm drivers',
      'Multi-point device switching',
      'Voice assistant button built into earcup',
    ],
    specs: { Driver: '33mm Dynamic', Battery: '50 Hours', Weight: '157 g', Warranty: '1 Year' },
    tags: ['headphones', 'wireless', 'bass', 'bluetooth', 'audio', 'budget'],
  },
  {
    sku: 'EL-SPK-BAR',
    title: 'CineSound 120W Bluetooth Soundbar with Deep Subwoofer',
    slug: 'cinesound-120w-bluetooth-soundbar',
    brand: 'CineSound',
    categorySlug: 'electronics',
    price: 9499,
    original_price: 14999,
    stock: 34,
    is_prime: true,
    is_featured: false,
    image_url: 'https://images.unsplash.com/photo-1545454675-3531b543be5d?w=900&q=80',
    gallery: ['https://images.unsplash.com/photo-1545454675-3531b543be5d?w=900&q=80'],
    description:
      'Transform your living room TV into a home theatre with 120W Dolby-tuned output, dedicated wired subwoofer, HDMI ARC, optical input, and wireless Bluetooth streaming.',
    highlights: [
      '120W RMS cinematic surround output',
      'HDMI ARC, Optical, AUX, USB & Bluetooth 5.2',
      '3 EQ modes: Movie, Music, and News',
      'Wall-mount bracket & sleek remote included',
    ],
    specs: { Output: '120W RMS', Channels: '2.1 Channel', Connectivity: 'HDMI ARC / BT', Warranty: '1 Year' },
    tags: ['speaker', 'soundbar', 'bluetooth', 'tv', 'audio', 'home'],
  },
  // --- Smartphones & Smartwatches ---
  {
    sku: 'EL-PHN-NEO',
    title: 'NovaPhone X5 5G (8GB RAM, 256GB, 120Hz AMOLED, 50MP OIS)',
    slug: 'novaphone-x5-5g-256gb',
    brand: 'NovaPhone',
    categorySlug: 'electronics',
    price: 27999,
    original_price: 34999,
    stock: 60,
    is_prime: true,
    is_featured: true,
    image_url: 'https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?w=900&q=80',
    gallery: ['https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?w=900&q=80'],
    description:
      'Blazing-fast 5G smartphone featuring a 6.67-inch 120Hz AMOLED display, flagship 50MP OIS night camera, 5000mAh all-day battery, and 80W fast charger in the box.',
    highlights: [
      '6.67" FHD+ 120Hz AMOLED HDR10+ display',
      '50MP Sony sensor with Optical Image Stabilization',
      '8GB RAM + 256GB UFS 3.1 storage',
      '5000mAh battery with 80W TurboCharge adapter included',
    ],
    specs: { RAM: '8GB', Storage: '256GB', Display: '6.67" 120Hz AMOLED', Network: 'Dual 5G' },
    tags: ['phone', 'smartphone', 'mobile', '5g', 'android', 'deal'],
  },
  {
    sku: 'EL-PHN-PRO',
    title: 'PixelEdge 15 Pro 5G (12GB RAM, 512GB, Titanium Frame)',
    slug: 'pixeledge-15-pro-5g',
    brand: 'PixelEdge',
    categorySlug: 'electronics',
    price: 68999,
    original_price: 79999,
    stock: 25,
    is_prime: true,
    is_featured: false,
    image_url: 'https://images.unsplash.com/photo-1592750475338-74b7b21085ab?w=900&q=80',
    gallery: ['https://images.unsplash.com/photo-1592750475338-74b7b21085ab?w=900&q=80'],
    description:
      'Flagship photography powerhouse crafted in grade-5 titanium with triple 50MP pro lenses, 5x optical telephoto zoom, IP68 water resistance, and 4 years of OS updates.',
    highlights: [
      'Triple 50MP camera system with 5x optical zoom',
      'Titanium chassis with IP68 dust/water protection',
      '12GB RAM + 512GB storage',
      'Wireless charging + MagSafe-ready magnetic ring',
    ],
    specs: { RAM: '12GB', Storage: '512GB', Frame: 'Titanium', Water: 'IP68' },
    tags: ['phone', 'smartphone', 'mobile', '5g', 'camera', 'flagship'],
  },
  {
    sku: 'EL-WATCH-FIT',
    title: 'PulseBand Active AMOLED Smartwatch (BT Calling, SpO2)',
    slug: 'pulseband-active-smartwatch',
    brand: 'PulseBand',
    categorySlug: 'electronics',
    price: 2999,
    original_price: 5999,
    stock: 130,
    is_prime: true,
    is_featured: false,
    image_url: 'https://images.unsplash.com/photo-1579586337278-3befd40fd17a?w=900&q=80',
    gallery: ['https://images.unsplash.com/photo-1579586337278-3befd40fd17a?w=900&q=80'],
    description:
      'Affordable everyday smartwatch with crisp 1.85-inch AMOLED screen, single-chip Bluetooth calling, 100+ sports modes, and continuous heart rate & SpO2 monitoring.',
    highlights: [
      '1.85" vivid AMOLED display with 600 nits brightness',
      'Crystal clear Bluetooth calling with quick dial pad',
      '7-day battery life & IP68 water resistance',
      '100+ Indian & global workout tracking modes',
    ],
    specs: { Display: '1.85" AMOLED', Battery: '7 Days', Rating: 'IP68', Warranty: '1 Year' },
    tags: ['smartwatch', 'watch', 'fitness', 'calling', 'wearable', 'deal'],
  },
  {
    sku: 'EL-WATCH-CLASSIC',
    title: 'ChronoFit Classic Leather Chronograph Watch (42mm)',
    slug: 'chronofit-classic-watch',
    brand: 'ChronoFit',
    categorySlug: 'fashion',
    price: 4999,
    original_price: 7999,
    stock: 64,
    is_prime: true,
    is_featured: false,
    image_url: 'https://images.unsplash.com/photo-1524592094714-0f0654e20314?w=900&q=80',
    gallery: ['https://images.unsplash.com/photo-1524592094714-0f0654e20314?w=900&q=80'],
    description:
      'Timeless brushed stainless steel analog timepiece paired with full-grain Italian tan leather strap. Water-resistant to 50 meters for office, weddings, and travel.',
    highlights: [
      'Precision Japanese quartz movement',
      'Scratch-resistant mineral crystal glass',
      'Genuine quick-release leather strap',
      '50m water resistance with 2-year warranty',
    ],
    specs: { Case: '42mm Stainless Steel', Strap: 'Leather', Movement: 'Quartz', Water: '50m' },
    tags: ['watch', 'analog', 'fashion', 'leather', 'gift', 'men'],
  },
  // --- Additional Computers & Laptops ---
  {
    sku: 'PC-LAPTOP-AIR',
    title: 'ZenBook Slim 15" Student & Office Laptop (i5 13th Gen, 16GB, 512GB)',
    slug: 'zenbook-slim-15-laptop',
    brand: 'AeroBook',
    categorySlug: 'computers',
    price: 49990,
    original_price: 64990,
    stock: 38,
    is_prime: true,
    is_featured: false,
    image_url: 'https://images.unsplash.com/photo-1517336714731-489689fd1ca8?w=900&q=80',
    gallery: ['https://images.unsplash.com/photo-1517336714731-489689fd1ca8?w=900&q=80'],
    description:
      'Slim everyday laptop built for coding, spreadsheets, classes, and streaming. Backlit keyboard, Wi-Fi 6, anti-glare FHD display, and fast 65W USB-C charging.',
    highlights: [
      '15.6" Full HD IPS anti-glare display',
      '16GB DDR4 RAM + 512GB NVMe SSD',
      'Backlit keyboard with numeric keypad',
      'Pre-installed Windows 11 & Office Home',
    ],
    specs: { Processor: 'Core i5 13th Gen', RAM: '16GB', Storage: '512GB SSD', Weight: '1.62 kg' },
    tags: ['laptop', 'computer', 'student', 'office', 'ssd', 'deal'],
  },
  {
    sku: 'PC-LAPTOP-GAMING',
    title: 'VectorX 16" Gaming Laptop (Ryzen 7, RTX 4060, 16GB, 1TB SSD, 165Hz)',
    slug: 'vectorx-16-gaming-laptop',
    brand: 'VectorX',
    categorySlug: 'computers',
    price: 94990,
    original_price: 119990,
    stock: 16,
    is_prime: true,
    is_featured: true,
    image_url: 'https://images.unsplash.com/photo-1603302576837-37561b2e2302?w=900&q=80',
    gallery: ['https://images.unsplash.com/photo-1603302576837-37561b2e2302?w=900&q=80'],
    description:
      'Esports-grade 165Hz QHD gaming laptop powered by RTX 4060 graphics, vapor-chamber cooling, 4-zone RGB keyboard, and lightning-fast 1TB PCIe Gen4 storage.',
    highlights: [
      'NVIDIA GeForce RTX 4060 8GB GDDR6 (140W TGP)',
      '16" QHD 165Hz 100% sRGB display',
      '16GB DDR5 RAM (upgradeable to 64GB) + 1TB SSD',
      'Dual-fan vapor chamber thermal design',
    ],
    specs: { GPU: 'RTX 4060 8GB', Display: '16" 165Hz', RAM: '16GB DDR5', Storage: '1TB SSD' },
    tags: ['laptop', 'gaming', 'computer', 'rtx', 'ssd'],
  },
  {
    sku: 'PC-TAB-PRO',
    title: 'SlatePad Pro 11" Wi-Fi Tablet (2.5K 120Hz, 8GB, 256GB + Stylus Ready)',
    slug: 'slatepad-pro-11-tablet',
    brand: 'SlatePad',
    categorySlug: 'computers',
    price: 29999,
    original_price: 38999,
    stock: 42,
    is_prime: true,
    is_featured: false,
    image_url: 'https://images.unsplash.com/photo-1544244015-0df4b3ffc6b0?w=900&q=80',
    gallery: ['https://images.unsplash.com/photo-1544244015-0df4b3ffc6b0?w=900&q=80'],
    description:
      'Ultra-thin metal tablet with quad Dolby speakers, silky 120Hz display, and magnetic keyboard/stylus support — perfect for notes, reading, and Netflix on the go.',
    highlights: [
      '11" 2.5K 120Hz IPS eye-care screen',
      'Quad speakers for immersive movies & classes',
      '8800mAh battery delivers up to 14 hours video',
      '8GB RAM + 256GB storage',
    ],
    specs: { Screen: '11" 120Hz', RAM: '8GB', Storage: '256GB', Battery: '8800mAh' },
    tags: ['tablet', 'ipad', 'computer', 'study', 'screen'],
  },
  {
    sku: 'PC-KB-COMPACT',
    title: 'KeyCraft Mini 60% Wired Mechanical Gaming Keyboard (Red Switches)',
    slug: 'keycraft-mini-60-keyboard',
    brand: 'KeyCraft',
    categorySlug: 'computers',
    price: 3499,
    original_price: 4999,
    stock: 80,
    is_prime: true,
    is_featured: false,
    image_url: 'https://images.unsplash.com/photo-1595225476474-87563907a212?w=900&q=80',
    gallery: ['https://images.unsplash.com/photo-1595225476474-87563907a212?w=900&q=80'],
    description:
      'Minimalist 60% gaming keyboard freeing up extra mouse room on compact desks. Features smooth linear red switches, detachable USB-C cable, and 18 RGB backlight effects.',
    highlights: [
      'Linear silent red switches rated for 50M clicks',
      'Compact 61-key layout with full N-key rollover',
      'Double-shot shine-through keycaps',
      'Detachable braided USB-C cable',
    ],
    specs: { Layout: '60% (61 Keys)', Switches: 'Linear Red', Lighting: 'RGB', Warranty: '1 Year' },
    tags: ['keyboard', 'mechanical', 'gaming', 'rgb', 'desk'],
  },
  // --- Home & Kitchen ---
  {
    sku: 'HK-COFFEE-POUR',
    title: 'BaristaFlow Digital Electric Gooseneck Kettle (0.9L, Temp Control)',
    slug: 'baristaflow-gooseneck-kettle',
    brand: 'BaristaFlow',
    categorySlug: 'home-kitchen',
    price: 4499,
    original_price: 6499,
    stock: 54,
    is_prime: true,
    is_featured: false,
    image_url: 'https://images.unsplash.com/photo-1514432324607-a09d9b4aefdd?w=900&q=80',
    gallery: ['https://images.unsplash.com/photo-1514432324607-a09d9b4aefdd?w=900&q=80'],
    description:
      'Precision pour-over gooseneck kettle with exact 1°C temperature control, 60-minute keep-warm timer, and food-grade 304 stainless steel interior.',
    highlights: [
      'Exact degree control (40°C – 100°C) for coffee & tea',
      'Balanced gooseneck spout for steady slow pour',
      '1200W quick boil in under 3 minutes',
      'Auto shut-off & boil-dry protection',
    ],
    specs: { Capacity: '900 ml', Power: '1200W', Material: '304 Stainless', Warranty: '2 Years' },
    tags: ['coffee', 'espresso', 'kettle', 'kitchen', 'tea', 'home'],
  },
  {
    sku: 'HK-AIR-FRYER',
    title: 'CrispChef Digital Air Fryer (5.5L Family Size, 8 Presets)',
    slug: 'crispchef-digital-air-fryer',
    brand: 'CrispChef',
    categorySlug: 'home-kitchen',
    price: 5999,
    original_price: 9999,
    stock: 68,
    is_prime: true,
    is_featured: true,
    image_url: 'https://images.unsplash.com/photo-1585515320310-259814833e62?w=900&q=80',
    gallery: ['https://images.unsplash.com/photo-1585515320310-259814833e62?w=900&q=80'],
    description:
      'Cook crispy samosas, paneer tikka, fries, and roasted veggies using up to 90% less oil. Features 360° rapid air circulation and a dishwasher-safe non-stick basket.',
    highlights: [
      '5.5L family-size basket serves 4–6 people',
      'One-touch LED presets for fries, chicken, bake & grill',
      '1700W rapid hot-air heating technology',
      'Easy-clean PFOA-free non-stick coating',
    ],
    specs: { Capacity: '5.5 Liters', Power: '1700W', Presets: '8 One-Touch', Warranty: '2 Years' },
    tags: ['kitchen', 'airfryer', 'appliance', 'cooking', 'home', 'deal'],
  },
  {
    sku: 'HK-MUG-SET',
    title: 'ArtisanHome Ceramic Coffee Mug Set (4-Pack, Matte Stoneware)',
    slug: 'artisanhome-ceramic-mug-set',
    brand: 'ArtisanHome',
    categorySlug: 'home-kitchen',
    price: 1299,
    original_price: 1999,
    stock: 150,
    is_prime: true,
    is_featured: false,
    image_url: 'https://images.unsplash.com/photo-1514228742587-6b1558fcca3d?w=900&q=80',
    gallery: ['https://images.unsplash.com/photo-1514228742587-6b1558fcca3d?w=900&q=80'],
    description:
      'Minimalist hand-glazed stoneware mugs crafted for morning chai, filter coffee, or cappuccinos. Microwave and dishwasher safe.',
    highlights: [
      'Set of 4 generously sized 330ml mugs',
      'Lead-free matte ceramic glaze',
      'Microwave, oven & dishwasher safe',
      'Gift-ready protective box packaging',
    ],
    specs: { Quantity: '4 Mugs', Capacity: '330 ml each', Material: 'Stoneware', Safe: 'Microwave/Dishwasher' },
    tags: ['coffee', 'mug', 'chai', 'kitchen', 'home', 'gift'],
  },
  // --- Fashion ---
  {
    sku: 'FA-SHOE-CASUAL',
    title: 'UrbanStep Classic White Court Sneakers (Memory Foam Insole)',
    slug: 'urbanstep-white-court-sneakers',
    brand: 'UrbanStep',
    categorySlug: 'fashion',
    price: 2999,
    original_price: 4999,
    stock: 105,
    is_prime: true,
    is_featured: false,
    image_url: 'https://images.unsplash.com/photo-1549298916-b41d501d3772?w=900&q=80',
    gallery: ['https://images.unsplash.com/photo-1549298916-b41d501d3772?w=900&q=80'],
    description:
      'Crisp low-top everyday sneakers that pair effortlessly with jeans, chinos, or dresses. Built with cushioned memory foam footbeds and grippy stitched cupsoles.',
    highlights: [
      'Clean wipeable vegan leather upper',
      'Cushioned memory foam insole for all-day wear',
      'Durable stitched rubber outsole',
      'Unisex sizing — true to Indian/UK fit',
    ],
    specs: { Material: 'Vegan Leather', Sole: 'Rubber Cupsole', Fit: 'Regular', Care: 'Wipe clean' },
    tags: ['shoes', 'sneakers', 'fashion', 'footwear', 'casual', 'white'],
  },
  {
    sku: 'FA-SUNGLASS-AVI',
    title: 'Solaris Polarized UV400 Aviator Sunglasses (Metal Frame)',
    slug: 'solaris-polarized-aviator-sunglasses',
    brand: 'Solaris',
    categorySlug: 'fashion',
    price: 1499,
    original_price: 2999,
    stock: 92,
    is_prime: true,
    is_featured: false,
    image_url: 'https://images.unsplash.com/photo-1511499767150-a48a237f0083?w=900&q=80',
    gallery: ['https://images.unsplash.com/photo-1511499767150-a48a237f0083?w=900&q=80'],
    description:
      'Ultra-light polarized sunglasses that block 100% of UVA/UVB rays and cut harsh highway glare during sunny drives and beach getaways.',
    highlights: [
      '100% UV400 polarized anti-glare lenses',
      'Adjustable silicone nose pads for comfort',
      'Includes hard case and microfiber cleaning cloth',
      'Corrosion-resistant alloy hinges',
    ],
    specs: { Protection: 'UV400 Polarized', Frame: 'Metal Alloy', Weight: '24 g', Fit: 'Medium-Large' },
    tags: ['sunglasses', 'fashion', 'accessories', 'travel', 'summer'],
  },
  // --- Books ---
  {
    sku: 'BK-ATOMIC-02',
    title: 'Atomic Habits: Proven Way to Build Good Habits (Paperback)',
    slug: 'atomic-habits-paperback',
    brand: 'Penguin Random House',
    categorySlug: 'books',
    price: 499,
    original_price: 799,
    stock: 200,
    is_prime: true,
    is_featured: false,
    image_url: 'https://images.unsplash.com/photo-1544947950-fa07a98d237f?w=900&q=80',
    gallery: ['https://images.unsplash.com/photo-1544947950-fa07a98d237f?w=900&q=80'],
    description:
      'The #1 international bestseller on tiny daily changes that compound into remarkable results for your career, health, and focus.',
    highlights: [
      'Over 15 million copies sold worldwide',
      'Actionable frameworks: cue, craving, response, reward',
      '320 crisp easy-read pages',
      'Ideal gift for students and professionals',
    ],
    specs: { Pages: '320', Format: 'Paperback', Language: 'English', Category: 'Self-Help' },
    tags: ['book', 'books', 'habits', 'productivity', 'bestseller', 'reading'],
  },
  {
    sku: 'BK-CLEAN-03',
    title: 'Clean Code: A Handbook of Agile Software Craftsmanship',
    slug: 'clean-code-handbook',
    brand: 'Pearson India',
    categorySlug: 'books',
    price: 699,
    original_price: 1199,
    stock: 135,
    is_prime: true,
    is_featured: false,
    image_url: 'https://images.unsplash.com/photo-1532012197267-da84d127e765?w=900&q=80',
    gallery: ['https://images.unsplash.com/photo-1532012197267-da84d127e765?w=900&q=80'],
    description:
      'Learn how to write readable, maintainable, bug-resistant code through practical case studies, refactoring heuristics, and timeless engineering principles.',
    highlights: [
      'Classic guide for every software developer',
      'Covers naming, functions, comments, tests & concurrency',
      '464 pages Indian Student Edition',
      'Great interview and architecture companion',
    ],
    specs: { Pages: '464', Format: 'Paperback', Language: 'English', Edition: 'Indian Edition' },
    tags: ['book', 'books', 'programming', 'coding', 'software', 'engineering'],
  },
  // --- Sports & Fitness ---
  {
    sku: 'SP-BOTTLE-INS',
    title: 'HydroPeak Insulated Stainless Steel Water Bottle (1L, 24H Cold)',
    slug: 'hydropeak-insulated-water-bottle',
    brand: 'HydroPeak',
    categorySlug: 'sports-fitness',
    price: 899,
    original_price: 1499,
    stock: 170,
    is_prime: true,
    is_featured: false,
    image_url: 'https://images.unsplash.com/photo-1602143407151-7111542de6e8?w=900&q=80',
    gallery: ['https://images.unsplash.com/photo-1602143407151-7111542de6e8?w=900&q=80'],
    description:
      'Double-wall vacuum insulated flask keeps drinks ice-cold for 24 hours or piping hot for 12 hours — sweat-proof, leak-proof, and BPA-free.',
    highlights: [
      '1000ml wide-mouth design fits ice cubes easily',
      'Food-grade 18/8 rustproof stainless steel',
      'Leak-proof flip carry loop lid',
      'Matte powder coat prevents condensation',
    ],
    specs: { Capacity: '1 Liter', Cold: '24 Hours', Hot: '12 Hours', Material: '18/8 Steel' },
    tags: ['bottle', 'fitness', 'gym', 'hydration', 'sports', 'travel'],
  },
  {
    sku: 'SP-RESIST-BANDS',
    title: 'IronFlex Resistance Bands Workout Set (5 Levels + Door Anchor)',
    slug: 'ironflex-resistance-bands-set',
    brand: 'IronFlex',
    categorySlug: 'sports-fitness',
    price: 1199,
    original_price: 2199,
    stock: 125,
    is_prime: true,
    is_featured: false,
    image_url: 'https://images.unsplash.com/photo-1598289431512-b97b0917affc?w=900&q=80',
    gallery: ['https://images.unsplash.com/photo-1598289431512-b97b0917affc?w=900&q=80'],
    description:
      'Complete home strength kit with 5 stackable natural latex tubes (10 to 150 lbs combined), cushioned foam handles, ankle straps, door anchor, and carry pouch.',
    highlights: [
      '5 color-coded resistance levels (10–50 lbs each)',
      'Heavy-duty steel carabiners & snap-proof latex',
      'Train chest, back, legs, arms, and core anywhere',
      'Compact travel pouch included',
    ],
    specs: { Pieces: '11-Piece Kit', MaxLoad: '150 lbs combined', Material: 'Natural Latex', Warranty: '1 Year' },
    tags: ['fitness', 'gym', 'workout', 'bands', 'home', 'sports', 'yoga'],
  },
];

async function seed() {
  console.log('[Seed] Seeding users...');
  const adminHash = await hashPassword('Admin123!');
  const customerHash = await hashPassword('Customer123!');

  await query(
    `INSERT INTO users (email, password_hash, name, role)
     VALUES ($1, $2, $3, 'admin')
     ON CONFLICT (email) DO UPDATE SET name = EXCLUDED.name, role = 'admin'`,
    ['admin@shopsphere.dev', adminHash, 'Alex Admin']
  );

  const customerRes = await query<{ id: string }>(
    `INSERT INTO users (email, password_hash, name, role)
     VALUES ($1, $2, $3, 'customer')
     ON CONFLICT (email) DO UPDATE SET name = EXCLUDED.name
     RETURNING id`,
    ['customer@shopsphere.dev', customerHash, 'Aarav Sharma']
  );
  const customerId = customerRes.rows[0].id;

  const secondReviewerRes = await query<{ id: string }>(
    `INSERT INTO users (email, password_hash, name, role)
     VALUES ($1, $2, $3, 'customer')
     ON CONFLICT (email) DO UPDATE SET name = EXCLUDED.name
     RETURNING id`,
    ['maya@shopsphere.dev', customerHash, 'Ananya Iyer']
  );
  const mayaId = secondReviewerRes.rows[0].id;

  console.log('[Seed] Seeding categories...');
  const categoryIds = new Map<string, string>();
  for (const cat of CATEGORIES) {
    const res = await query<{ id: string }>(
      `INSERT INTO categories (name, slug, description, image_url, display_order)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (slug) DO UPDATE SET
         name = EXCLUDED.name,
         description = EXCLUDED.description,
         image_url = EXCLUDED.image_url,
         display_order = EXCLUDED.display_order
       RETURNING id`,
      [cat.name, cat.slug, cat.description, cat.image_url, cat.display_order]
    );
    categoryIds.set(cat.slug, res.rows[0].id);
  }

  console.log('[Seed] Seeding products...');
  const productIds: Array<{ id: string; slug: string; title: string }> = [];
  for (const p of PRODUCTS) {
    const catId = categoryIds.get(p.categorySlug) ?? null;
    const res = await query<{ id: string }>(
      `INSERT INTO products (
         sku, title, slug, brand, description, price, original_price, stock,
         category_id, image_url, gallery, specs, highlights, tags, is_prime, is_featured
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11::jsonb,$12::jsonb,$13::jsonb,$14,$15,$16)
       ON CONFLICT (sku) DO UPDATE SET
         title = EXCLUDED.title,
         brand = EXCLUDED.brand,
         description = EXCLUDED.description,
         price = EXCLUDED.price,
         original_price = EXCLUDED.original_price,
         stock = EXCLUDED.stock,
         category_id = EXCLUDED.category_id,
         image_url = EXCLUDED.image_url,
         gallery = EXCLUDED.gallery,
         specs = EXCLUDED.specs,
         highlights = EXCLUDED.highlights,
         tags = EXCLUDED.tags,
         is_prime = EXCLUDED.is_prime,
         is_featured = EXCLUDED.is_featured
       RETURNING id`,
      [
        p.sku,
        p.title,
        p.slug,
        p.brand,
        p.description,
        p.price,
        p.original_price,
        p.stock,
        catId,
        p.image_url,
        JSON.stringify(p.gallery),
        JSON.stringify(p.specs),
        JSON.stringify(p.highlights),
        p.tags,
        p.is_prime,
        p.is_featured,
      ]
    );
    productIds.push({ id: res.rows[0].id, slug: p.slug, title: p.title });
  }

  console.log('[Seed] Seeding sample reviews...');
  const sampleReviews = [
    {
      rating: 5,
      title: 'Exceeded every expectation',
      body: 'Build quality feels premium right out of the box and shipping arrived a full day early. Would happily buy again.',
    },
    {
      rating: 4,
      title: 'Great value for the price',
      body: 'Works exactly as advertised. Solid performance for everyday use and setup took less than five minutes.',
    },
  ];

  for (let i = 0; i < productIds.length; i++) {
    const prod = productIds[i];
    await query(
      `INSERT INTO reviews (product_id, user_id, rating, title, body, verified_purchase)
       VALUES ($1, $2, $3, $4, $5, TRUE)
       ON CONFLICT (product_id, user_id) DO NOTHING`,
      [prod.id, customerId, sampleReviews[0].rating, sampleReviews[0].title, sampleReviews[0].body]
    );
    if (i % 2 === 0) {
      await query(
        `INSERT INTO reviews (product_id, user_id, rating, title, body, verified_purchase)
         VALUES ($1, $2, $3, $4, $5, TRUE)
         ON CONFLICT (product_id, user_id) DO NOTHING`,
        [prod.id, mayaId, sampleReviews[1].rating, sampleReviews[1].title, sampleReviews[1].body]
      );
    }

    await query(
      `UPDATE products SET
         rating_avg = COALESCE((SELECT ROUND(AVG(rating)::numeric, 2) FROM reviews WHERE product_id = $1), 0),
         review_count = (SELECT COUNT(*)::int FROM reviews WHERE product_id = $1)
       WHERE id = $1`,
      [prod.id]
    );
  }

  console.log('[Seed] Syncing products to OpenSearch...');
  const syncResult = await bulkReindexProducts();
  if (syncResult.ok) {
    console.log(`[Seed] OpenSearch indexed ${syncResult.indexed} products.`);
  } else {
    console.warn(`[Seed] OpenSearch skipped (${syncResult.error}). PostgreSQL fallback will be used until OpenSearch is up.`);
  }

  await cacheInvalidatePattern('categories:*');
  await cacheInvalidatePattern('products:*');

  console.log('[Seed] Done! Demo logins:');
  console.log('  Admin:    admin@shopsphere.dev    / Admin123!');
  console.log('  Customer: customer@shopsphere.dev / Customer123!');
}

seed()
  .catch((err) => {
    console.error('[Seed] Failed:', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await Promise.allSettled([pool.end(), closeRedis()]);
  });
