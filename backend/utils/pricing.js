const axios = require('axios');

const TAX_RATE = 0.18; // 18% GST

/**
 * Calculate booking price with dynamic multiplier, promos, and subscription benefits.
 */
const calculatePrice = async (service, user, isImmediate = false, promo = null, tierBasePrice = null) => {
  let dynamicMultiplier = 1.0;

  try {
    const { data } = await axios.get(`${process.env.ML_SERVICE_URL}/pricing`, {
      params: { serviceId: service._id },
      timeout: 3000,
    });
    dynamicMultiplier = data.multiplier || 1.0;
  } catch {
    // ML unavailable — use default
  }

  // Immediate booking surcharge
  if (isImmediate) dynamicMultiplier = Math.max(dynamicMultiplier, 1.25);

  const unitPrice = typeof tierBasePrice === 'number' && tierBasePrice > 0 ? tierBasePrice : service.basePrice;
  const baseAmount = Math.round(unitPrice * dynamicMultiplier);
  
  // Promo discount
  let promoDiscount = 0;
  if (promo) {
    if (promo.discountType === 'percentage') {
      promoDiscount = Math.floor(baseAmount * (promo.discountValue / 100));
      if (promo.maxDiscount) promoDiscount = Math.min(promoDiscount, promo.maxDiscount);
    } else {
      promoDiscount = promo.discountValue;
    }
  }

  // Subscription discount
  let subscriptionDiscount = 0;
  if (user.subscription?.plan !== 'free') {
    subscriptionDiscount = Math.floor((baseAmount - promoDiscount) * 0.1); // 10% on top of promo
  }

  const taxAmount = Math.round((baseAmount - promoDiscount - subscriptionDiscount) * TAX_RATE);
  const totalAmount = baseAmount - promoDiscount - subscriptionDiscount + taxAmount;

  const commissionRate = parseFloat(process.env.PLATFORM_COMMISSION_RATE) || 0.20;
  const platformFee = Math.round(totalAmount * commissionRate);
  const workerEarning = totalAmount - platformFee;

  return { 
    baseAmount, 
    dynamicMultiplier, 
    promoDiscount,
    subscriptionDiscount,
    taxAmount, 
    totalAmount, 
    platformFee, 
    workerEarning 
  };
};

module.exports = { calculatePrice };
