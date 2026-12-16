import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, ShoppingBag, Trash2, ArrowRight } from 'lucide-react';
import { useCart } from '../../contexts/CartContext';
import { PurchaseModal } from './PurchaseModal';

export const CartSlideover = () => {
  const { items, isCartOpen, setIsCartOpen, removeFromCart, cartTotal } = useCart();
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);

  const handleCheckout = () => {
    setIsCartOpen(false);
    setIsCheckoutOpen(true);
  };

  return (
    <>
      <AnimatePresence>
        {isCartOpen && (
          <>
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsCartOpen(false)}
              className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[90]"
            />

            {/* Slideover panel */}
            <motion.div
              role="dialog"
              aria-modal="true"
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 200 }}
              className="fixed inset-y-0 right-0 w-full max-w-md bg-[#0B101B] border-l border-white/10 shadow-2xl z-[100] flex flex-col [[data-theme=pearl]_&]:bg-white [[data-theme=pearl]_&]:border-slate-200"
            >
              {/* Header */}
              <div className="flex items-center justify-between p-5 border-b border-white/10 [[data-theme=pearl]_&]:border-slate-200">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-[#D4AF37]/15 flex items-center justify-center text-[#D4AF37] [[data-theme=pearl]_&]:text-[#9A6F0C]">
                    <ShoppingBag className="w-4 h-4" />
                  </div>
                  <div>
                    <h2 className="text-base font-semibold text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">Checkout Cart</h2>
                    <p className="text-xs text-[#9CA3AF] font-mono [[data-theme=pearl]_&]:text-slate-600">{items.length} selected</p>
                  </div>
                </div>
                <button
                  onClick={() => setIsCartOpen(false)}
                  aria-label="Close cart"
                  className="p-2 bg-white/5 border border-white/10 rounded-lg hover:bg-white/10 hover:text-white text-gray-400 transition-colors cursor-pointer [[data-theme=pearl]_&]:bg-slate-100 [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:text-slate-600"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Items */}
              <div className="flex-1 overflow-y-auto p-5 space-y-3">
                {items.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-center space-y-3 opacity-70">
                    <ShoppingBag className="w-12 h-12 text-slate-500" />
                    <div>
                      <p className="text-sm font-semibold text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">Your cart is empty</p>
                      <p className="text-xs text-[#9CA3AF] mt-1 [[data-theme=pearl]_&]:text-slate-600">Select a Tradebook Pro Pass or Course Pass to continue.</p>
                    </div>
                  </div>
                ) : (
                  items.map((item) => (
                    <div key={item.id} className="p-4 bg-[#05070B] border border-white/10 rounded-xl flex items-center gap-4 group [[data-theme=pearl]_&]:bg-slate-50 [[data-theme=pearl]_&]:border-slate-200">
                      <div className="flex-1">
                        <h4 className="text-sm font-semibold text-[#F8FAFC] [[data-theme=pearl]_&]:text-slate-900">{item.name}</h4>
                        <div className="text-xs text-emerald-400 font-mono mt-0.5 [[data-theme=pearl]_&]:text-[#047857]">{item.plan} Access</div>
                        <div className="text-base font-bold text-[#F8FAFC] tabular-nums mt-1.5 [[data-theme=pearl]_&]:text-slate-900">${item.price}</div>
                      </div>
                      <button
                        onClick={() => removeFromCart(item.id)}
                        className="p-2.5 bg-rose-500/10 border border-rose-500/20 text-rose-400 rounded-lg hover:bg-rose-500/20 transition-colors cursor-pointer"
                        title="Remove"
                        aria-label={`Remove ${item.name}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))
                )}
              </div>

              {/* Footer */}
              {items.length > 0 && (
                <div className="p-5 border-t border-white/10 bg-[#05070B] [[data-theme=pearl]_&]:border-slate-200 [[data-theme=pearl]_&]:bg-slate-50">
                  <div className="flex justify-between items-baseline mb-4">
                    <span className="text-xs font-medium text-[#9CA3AF] [[data-theme=pearl]_&]:text-slate-600">Total</span>
                    <span className="text-2xl font-bold text-[#F8FAFC] tabular-nums [[data-theme=pearl]_&]:text-slate-900">${cartTotal}</span>
                  </div>
                  <button
                    onClick={handleCheckout}
                    className="w-full py-3 bg-[#D4AF37] text-[#05070B] font-semibold text-sm rounded-xl hover:bg-[#E6C25A] transition-colors flex items-center justify-center gap-2 cursor-pointer"
                  >
                    Proceed to Checkout
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              )}
            </motion.div>
          </>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {isCheckoutOpen && (
          <PurchaseModal
            plan={items.length === 1 ? items[0].plan : 'Multi-Asset Bundle'}
            amount={cartTotal}
            productId={items.map(i => i.productId).join(',')} // Comma separated for tracking
            onClose={() => setIsCheckoutOpen(false)}
            cartItems={items} // We'll pass the whole array for the DB
          />
        )}
      </AnimatePresence>
    </>
  );
};
