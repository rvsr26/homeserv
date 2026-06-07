const mongoose = require('mongoose');
const Service = require('../models/Service');
const User = require('../models/User');
const Worker = require('../models/Worker');
require('dotenv').config();

const SERVICES = [
  {
    name: 'Electrician',
    slug: 'electrician',
    category: 'home',
    subcategory: 'electrical',
    description: 'Expert electricians for all your home electrical needs — wiring, repairs, installations.',
    longDescription: 'Our certified electricians handle everything from switchboard repairs to complete home wiring...',
    icon: '⚡',
    tags: ['wiring', 'switchboard', 'light', 'fan', 'mcb', 'electrical'],
    basePrice: 29900, // ₹299
    priceUnit: 'per visit',
    estimatedDuration: 60,
    isFeatured: true,
    sortOrder: 1,
    pricingTiers: [
      { label: 'Basic Repair', description: 'Switches, sockets, fans', basePrice: 29900, duration: 45 },
      { label: 'Advanced Repair', description: 'MCB, wiring, heavy appliances', basePrice: 59900, duration: 90 },
      { label: 'New Installation', description: 'Full room wiring & panels', basePrice: 99900, duration: 180 },
    ],
    metaTitle: 'Expert Electrician Near You | homeserv',
    metaDescription: 'Book a certified electrician instantly. Fast, affordable electrical repairs at your doorstep.',
  },
  {
    name: 'Plumber',
    slug: 'plumber',
    category: 'home',
    subcategory: 'plumbing',
    description: 'Professional plumbers for leaks, pipe repairs, faucet installation, and drainage issues.',
    icon: '🔧',
    tags: ['pipe', 'leak', 'tap', 'drainage', 'bathroom', 'toilet', 'geyser'],
    basePrice: 27900, // ₹279
    priceUnit: 'per visit',
    estimatedDuration: 60,
    isFeatured: true,
    sortOrder: 2,
    pricingTiers: [
      { label: 'Basic Plumbing', description: 'Tap, faucet, minor leaks', basePrice: 27900, duration: 30 },
      { label: 'Pipe Repair', description: 'Pipe joints, blockages', basePrice: 49900, duration: 60 },
      { label: 'Installation', description: 'Geyser, basin, toilet installation', basePrice: 79900, duration: 120 },
    ],
    metaTitle: 'Expert Plumber Near You | homeserv',
    metaDescription: 'Book a certified plumber instantly. 24/7 available for emergency and scheduled repairs.',
  },
  {
    name: 'AC Repair & Service',
    slug: 'ac-repair',
    category: 'home',
    subcategory: 'appliance',
    description: 'Complete AC repair, servicing, gas refilling, and installation by certified technicians.',
    icon: '❄️',
    tags: ['air conditioner', 'ac', 'cooling', 'gas', 'service', 'installation'],
    basePrice: 49900, // ₹499
    priceUnit: 'per visit',
    estimatedDuration: 90,
    isFeatured: true,
    isEmergency: false,
    sortOrder: 3,
    pricingTiers: [
      { label: 'AC Service', description: 'Cleaning & general servicing', basePrice: 49900, duration: 60 },
      { label: 'AC Repair', description: 'Fault diagnosis & repair', basePrice: 79900, duration: 90 },
      { label: 'Gas Refilling', description: 'R22 / R410A gas refill', basePrice: 149900, duration: 60 },
      { label: 'AC Installation', description: 'New AC unit installation', basePrice: 199900, duration: 180 },
    ],
    metaTitle: 'AC Repair & Service Near You | homeserv',
    metaDescription: 'Book expert AC repair and servicing. Gas refilling, cleaning, and full installation.',
  },
];

const seed = async () => {
  await mongoose.connect(process.env.MONGO_URI);
  console.log('✅ Connected to MongoDB');

  // Clear & reseed services
  await Service.deleteMany({});
  const services = await Service.insertMany(SERVICES);
  console.log(`✅ Seeded ${services.length} services`);

  // Seed admin user
  const adminExists = await User.findOne({ phone: '9999999999' });
  if (!adminExists) {
    await User.create({
      name: 'Super Admin',
      phone: '9999999999',
      email: 'admin@homeserv.app',
      passwordHash: 'Admin@1234',
      role: 'admin',
      isVerified: true,
    });
    console.log('✅ Admin user created: phone=9999999999, password=Admin@1234');
  }

  console.log('🎉 Database seeded successfully!');
  process.exit(0);
};

seed().catch(err => { console.error(err); process.exit(1); });



// Update: optimization and refinement