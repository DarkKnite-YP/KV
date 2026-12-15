import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Container, Button, Input, Select, Badge } from '../../components/ui';
import { SEO } from '../../components/ui/SEO';
import { AuthModal } from '../../components/auth/AuthModal';
import { useCartStore } from '../../stores/cartStore';
import { useAuthStore } from '../../stores/authStore';
import { useOrchardStore } from '../../stores/orchardStore';
import { supabase } from '../../lib/supabase';
import { isRealSupabaseConfigured, syncUserPhoneIfMissing } from '../../lib/supabaseService';
import { formatPrice, generateOrderNumber, isValidMobile, isValidPincode } from '../../lib/utils';
import { SERVICEABLE_STATES } from '../../lib/constants';
import { Lock, ShieldCheck, ArrowRight, Truck, User } from 'lucide-react';

export default function CheckoutPage() {
  const navigate = useNavigate();
  const { lines, subtotal, totalItems, clearCart } = useCartStore();
  const { user, profile } = useAuthStore();
  const { addOrder, adjustProductStock } = useOrchardStore();

  const [isAuthOpen, setIsAuthOpen] = useState(false);

  const [formData, setFormData] = useState({
    fullName: '',
    phone: '',
    email: user?.email || '',
    address1: '',
    address2: '',
    city: '',
    state: 'Gujarat',
    pincode: '',
    notes: '',
  });

  useEffect(() => {
    if (user) {
      setFormData((prev) => ({
        ...prev,
        email: prev.email || user.email || '',
        fullName: prev.fullName || (profile ? `${profile.first_name || ''} ${profile.last_name || ''}`.trim() : ''),
        phone: prev.phone || profile?.phone || user.user_metadata?.phone || '',
      }));
    }
  }, [user, profile]);

  const [termsAccepted, setTermsAccepted] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Shipping calculation logic: flat ₹250 per box for Gujarat, ₹400 for neighboring states
  const shippingPerBox = formData.state === 'Gujarat' ? 25000 : 40000; // in paise
  const estimatedShipping = totalItems() * shippingPerBox;
  const orderTotal = subtotal() + estimatedShipping;

  if (lines.length === 0) {
    return (
      <div className="pt-32 pb-20 bg-mango-cream text-center">
        <Container narrow>
          <h2 className="font-display text-3xl text-charcoal mb-4">Your basket is empty</h2>
          <p className="font-body text-sm text-charcoal/70 mb-6">
            Please add mangoes to your cart before proceeding to checkout.
          </p>
          <Button href="/shop" variant="primary">Explore Shop</Button>
        </Container>
      </div>
    );
  }

  function handleInputChange(e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  }

  async function handlePayment(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg('');

    if (!formData.fullName.trim()) {
      setErrorMsg('Please enter your full name.');
      return;
    }
    if (!isValidMobile(formData.phone)) {
      setErrorMsg('Please enter a valid 10-digit Indian mobile number.');
      return;
    }
    if (!formData.address1.trim() || !formData.city.trim()) {
      setErrorMsg('Please complete your street address and city.');
      return;
    }
    if (!isValidPincode(formData.pincode)) {
      setErrorMsg('Please enter a valid 6-digit Indian PIN code.');
      return;
    }
    if (!termsAccepted) {
      setErrorMsg('You must agree to the Terms & Conditions and Shipping Policy.');
      return;
    }

    setIsProcessing(true);

    setTimeout(async () => {
      const orderNumber = generateOrderNumber();
      const collectionType = lines.map((l) => `${l.quantity}x ${l.product.name}`).join(', ');
      const totalQty = totalItems();
      const formattedNotes = formData.notes?.trim()
        ? `Items: ${collectionType} | Notes: ${formData.notes.trim()}`
        : `Items: ${collectionType}`;

      // Record real order in orchardStore
      addOrder({
        order_number: orderNumber,
        customer_name: formData.fullName,
        phone: formData.phone,
        email: formData.email || null,
        order_date: new Date().toISOString(),
        items_summary: collectionType,
        items_count: totalQty,
        collection_type: collectionType,
        quantity: totalQty,
        subtotal: subtotal(),
        shipping_amount: estimatedShipping,
        total_amount: orderTotal,
        status: 'confirmed',
        payment_status: 'captured',
        delivery_address: {
          line1: `${formData.address1}${formData.address2 ? ', ' + formData.address2 : ''}`,
          city: formData.city,
          state: formData.state,
          pincode: formData.pincode,
        },
        notes: formattedNotes,
      });

      // Update product inventory accordingly
      lines.forEach((l) => {
        const remaining = Math.max(0, l.product.stock_quantity - l.quantity);
        adjustProductStock(l.product.id, remaining, `Order ${orderNumber} placed`);
      });

      // Sync order and order_items to Supabase Cloud
      if (isRealSupabaseConfigured()) {
        try {
          const orderBasePayload: any = {
            order_number: orderNumber,
            user_id: user?.id || null,
            customer_name: formData.fullName,
            phone: formData.phone,
            email: formData.email || null,
            subtotal: subtotal(),
            shipping_amount: estimatedShipping,
            total_amount: orderTotal,
            status: 'confirmed',
            payment_status: 'captured',
            delivery_address: {
              line1: `${formData.address1}${formData.address2 ? ', ' + formData.address2 : ''}`,
              city: formData.city,
              state: formData.state,
              pincode: formData.pincode,
            },
            notes: formattedNotes,
          };

          // 1. Insert Order (try with collection_type & quantity, fallback to base)
          let createdOrderId: string | null = null;
          const { data: orderWithCols, error: colsErr } = await (supabase.from('orders') as any)
            .insert({
              ...orderBasePayload,
              collection_type: collectionType,
              quantity: totalQty,
            })
            .select('id')
            .single();

          if (!colsErr && orderWithCols?.id) {
            createdOrderId = orderWithCols.id;
          } else {
            const { data: fallbackOrder, error: fallbackErr } = await (supabase.from('orders') as any)
              .insert(orderBasePayload)
              .select('id')
              .single();
            if (!fallbackErr && fallbackOrder?.id) {
              createdOrderId = fallbackOrder.id;
            } else if (fallbackErr) {
              console.warn('Supabase order insert error:', fallbackErr.message);
            }
          }

          // 2. Populate order_items table in Supabase
          if (createdOrderId) {
            const orderItemsPayload = lines.map((l) => ({
              order_id: createdOrderId,
              product_id: l.product.id,
              product_name: l.product.name,
              quantity: l.quantity,
              unit_price: l.product.price,
              total_price: l.product.price * l.quantity,
            }));
            const { error: itemsErr } = await (supabase.from('order_items') as any).insert(orderItemsPayload);
            if (itemsErr) console.warn('Supabase order_items insert warning:', itemsErr.message);
          }
        } catch (dbErr) {
          console.warn('Supabase order sync error:', dbErr);
        }
      }

      // Clear cart and persist phone number if missing (e.g. Google Sign-In users)
      void syncUserPhoneIfMissing(formData.phone);
      clearCart();
      setIsProcessing(false);

      // Redirect to success page
      navigate(`/order-success?orderId=${orderNumber}&total=${orderTotal}`);
    }, 1200);
  }

  return (
    <>
      <SEO title="Secure Checkout" description="Complete your fresh mango order with secure payment." noIndex />

      <div className="pt-24 pb-20 bg-mango-cream">
        <Container>
          <div className="max-w-reading mx-auto text-center mb-8">
            <h1 className="font-display text-4xl text-charcoal">Checkout</h1>
            <p className="font-body text-sm text-charcoal/60 mt-1">
              Provide delivery coordinates and complete your seasonal harvest order.
            </p>

            {/* Goal-Gradient 3-Step Indicator */}
            <div className="mt-6 flex items-center justify-center gap-2 sm:gap-4 text-xs font-body">
              <div className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full border ${user ? 'bg-soft-sage/50 border-orchard-green/30 text-orchard-green font-semibold' : 'bg-orchard-green text-white border-orchard-green font-semibold'}`}>
                <span className="w-4 h-4 rounded-full bg-white/20 flex items-center justify-center text-[10px]">1</span>
                <span>Account</span>
              </div>
              <span className="w-6 h-px bg-charcoal/20" />
              <div className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full border ${user ? 'bg-orchard-green text-white border-orchard-green font-semibold shadow-sm' : 'bg-white border-charcoal/15 text-charcoal/50'}`}>
                <span className="w-4 h-4 rounded-full bg-white/20 flex items-center justify-center text-[10px]">2</span>
                <span>Delivery</span>
              </div>
              <span className="w-6 h-px bg-charcoal/20" />
              <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full border bg-white border-charcoal/15 text-charcoal/50">
                <span className="w-4 h-4 rounded-full bg-charcoal/5 flex items-center justify-center text-[10px]">3</span>
                <span>Confirm</span>
              </div>
            </div>
          </div>

          <form onSubmit={handlePayment} className="grid grid-cols-1 lg:grid-cols-12 gap-10 max-w-content mx-auto">
            {/* Delivery Details Left (Directional Stepper Slide) */}
            <div className="lg:col-span-7 space-y-6">
              <AnimatePresence mode="wait">
              {!user ? (
                <motion.div
                  key="checkout-step-auth"
                  initial={{ opacity: 0, scale: 0.97, x: -24 }}
                  animate={{ opacity: 1, scale: 1, x: 0 }}
                  exit={{ opacity: 0, scale: 0.97, x: -32 }}
                  transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                  className="bg-white p-8 md:p-10 rounded-softer shadow-card border border-charcoal/10 text-center space-y-6"
                >
                  <div className="w-16 h-16 rounded-full bg-soft-sage/50 text-orchard-green flex items-center justify-center mx-auto">
                    <User className="w-8 h-8 text-orchard-green" />
                  </div>
                  <div className="space-y-2">
                    <Badge variant="gold">Customer Account Required</Badge>
                    <h2 className="font-display text-3xl text-charcoal">Sign In to Enter Delivery Address</h2>
                    <p className="font-body text-sm text-charcoal/70 max-w-md mx-auto leading-relaxed">
                      Please log in or create your customer account to complete your seasonal harvest order. Your account lets you track crate dispatch, receive harvesting video updates, and securely manage your delivery coordinates.
                    </p>
                  </div>
                  <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
                    <Button
                      type="button"
                      onClick={() => setIsAuthOpen(true)}
                      variant="gold"
                      size="lg"
                      className="w-full sm:w-auto shadow-md"
                    >
                      Sign In / Create Account
                    </Button>
                    <Button
                      type="button"
                      href="/cart"
                      variant="ghost"
                      size="sm"
                      className="w-full sm:w-auto"
                    >
                      Return to Basket
                    </Button>
                  </div>
                </motion.div>
              ) : (
                <motion.div
                  key="checkout-step-delivery"
                  initial={{ opacity: 0, scale: 0.97, x: 32 }}
                  animate={{ opacity: 1, scale: 1, x: 0 }}
                  exit={{ opacity: 0, scale: 0.97, x: 32 }}
                  transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                  className="bg-white p-6 md:p-8 rounded-softer shadow-card border border-charcoal/10 space-y-6"
                >
                  <div className="flex items-center justify-between border-b border-charcoal/10 pb-4">
                    <h3 className="font-display text-2xl text-charcoal">Delivery Address</h3>
                    <span className="font-body text-xs text-charcoal/50">All fields required</span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <Input
                      label="Full Name"
                      name="fullName"
                      required
                      value={formData.fullName}
                      onChange={handleInputChange}
                      placeholder="E.g. Jayesh Patel"
                    />
                    <Input
                      label="Mobile Number (for Courier & OTP)"
                      name="phone"
                      required
                      maxLength={10}
                      value={formData.phone}
                      onChange={handleInputChange}
                      placeholder="10-digit mobile"
                    />
                  </div>

                  <Input
                    label="Email Address (for order receipts & dispatch tracking)"
                    name="email"
                    type="email"
                    value={formData.email}
                    onChange={handleInputChange}
                    placeholder="name@example.com"
                  />

                  <Input
                    label="Street Address / House No. / Building"
                    name="address1"
                    required
                    value={formData.address1}
                    onChange={handleInputChange}
                    placeholder="House/Apartment, Street name"
                  />

                  <Input
                    label="Apartment, Suite, Unit, Landmark (Optional)"
                    name="address2"
                    value={formData.address2}
                    onChange={handleInputChange}
                    placeholder="Near landmark, sector, floor"
                  />

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <Input
                      label="City"
                      name="city"
                      required
                      value={formData.city}
                      onChange={handleInputChange}
                      placeholder="E.g. Surat, Mumbai"
                    />
                    <Select
                      label="State"
                      name="state"
                      value={formData.state}
                      onChange={handleInputChange}
                      options={SERVICEABLE_STATES.map((s) => ({ value: s, label: s }))}
                    />
                    <Input
                      label="PIN Code"
                      name="pincode"
                      required
                      maxLength={6}
                      value={formData.pincode}
                      onChange={handleInputChange}
                      placeholder="395007"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="block text-xs font-body font-medium text-charcoal">
                      Delivery Instructions / Gift Note (Optional)
                    </label>
                    <textarea
                      name="notes"
                      value={formData.notes}
                      onChange={handleInputChange}
                      rows={2}
                      placeholder="E.g. Please ring doorbell twice or leave with security."
                      className="w-full px-3 py-2 text-xs font-body rounded-soft border border-charcoal/20 focus:outline-none focus:border-orchard-green resize-none"
                    />
                  </div>
                </motion.div>
              )}
              </AnimatePresence>
            </div>

            {/* Order Summary Right */}
            <div className="lg:col-span-5 space-y-6">
              <div className="bg-white p-6 md:p-8 rounded-softer shadow-card border border-charcoal/10 space-y-6">
                <h3 className="font-display text-2xl text-charcoal border-b border-charcoal/10 pb-4">
                  Order Summary
                </h3>

                {/* Basket Items */}
                <div className="space-y-4 max-h-60 overflow-y-auto pr-1">
                  {lines.map((line) => (
                    <div key={line.product.id} className="flex justify-between items-center text-sm font-body">
                      <div>
                        <p className="font-medium text-charcoal">{line.product.name}</p>
                        <p className="text-xs text-charcoal/50">Qty: {line.quantity}</p>
                      </div>
                      <span className="font-semibold text-charcoal">
                        {formatPrice(line.product.price * line.quantity)}
                      </span>
                    </div>
                  ))}
                </div>

                {/* Subtotal, Shipping, Total */}
                <div className="border-t border-charcoal/10 pt-4 space-y-2 text-sm font-body">
                  <div className="flex justify-between text-charcoal/70">
                    <span>Subtotal</span>
                    <span>{formatPrice(subtotal())}</span>
                  </div>
                  <div className="flex justify-between text-charcoal/70">
                    <span className="flex items-center gap-1.5">
                      <Truck className="w-3.5 h-3.5 text-orchard-green" /> Express Courier Shipping
                    </span>
                    <span>{formatPrice(estimatedShipping)}</span>
                  </div>
                  <div className="flex justify-between text-lg font-bold text-charcoal pt-2 border-t border-charcoal/10">
                    <span>Total Amount</span>
                    <span className="text-orchard-green">{formatPrice(orderTotal)}</span>
                  </div>
                </div>

                {errorMsg && (
                  <p className="text-red-700 text-xs font-body bg-red-50 p-3 rounded-soft border border-red-200">
                    {errorMsg}
                  </p>
                )}

                {/* Terms Checkbox */}
                <label className="flex items-start gap-2.5 cursor-pointer text-xs font-body text-charcoal/70">
                  <input
                    type="checkbox"
                    checked={termsAccepted}
                    onChange={(e) => setTermsAccepted(e.target.checked)}
                    className="mt-0.5 rounded border-charcoal/30 text-orchard-green focus:ring-orchard-green"
                  />
                  <span>
                    I accept the{' '}
                    <Link to="/legal/terms" target="_blank" className="text-orchard-green underline font-medium">
                      Terms of Service
                    </Link>{' '}
                    and understand mangoes are dispatched in harvest batches according to tree maturity.
                  </span>
                </label>

                {/* Payment Submit Button */}
                {!user ? (
                  <Button
                    type="button"
                    onClick={() => setIsAuthOpen(true)}
                    variant="gold"
                    size="lg"
                    fullWidth
                    className="shadow-md"
                  >
                    Sign In to Complete Order
                  </Button>
                ) : (
                  <Button
                    type="submit"
                    variant="gold"
                    size="lg"
                    fullWidth
                    className="shadow-md"
                    isLoading={isProcessing}
                    disabled={isProcessing}
                  >
                    Pay {formatPrice(orderTotal)} & Place Order
                  </Button>
                )}

                <div className="pt-4 border-t border-charcoal/10 flex items-center justify-center gap-2 text-xs font-body text-charcoal/50">
                  <Lock className="w-3.5 h-3.5 text-orchard-green" />
                  <span>256-bit Secure Encryption · Direct Farm Dispatch</span>
                </div>
              </div>
            </div>
          </form>
        </Container>
      </div>

      <AuthModal isOpen={isAuthOpen} onClose={() => setIsAuthOpen(false)} />
    </>
  );
}
