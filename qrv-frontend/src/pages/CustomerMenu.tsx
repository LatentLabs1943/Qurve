import { useState, useEffect, useCallback } from 'react';
import { useParams } from 'react-router-dom';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Plus, Minus, CreditCard, Wallet, CheckCircle2, Loader2, ArrowLeft, ShoppingBag, Receipt, Utensils, ListOrdered, ChevronRight } from 'lucide-react';
import api from '@/lib/axios';
import echo from '@/lib/echo';

interface MenuItem {
  id: number;
  name: string;
  description: string | null;
  price: string;
}

interface MenuCategory {
  id: number;
  name: string;
  items: MenuItem[];
}

interface CartItem extends MenuItem {
  cartQuantity: number;
  specialNote: string;
}

interface ActiveOrderRef {
  order_id: number;
}

interface CustomerOrderItem {
  id: number;
  quantity: number;
  unit_price: string;
  special_note: string | null;
  status: 'pending' | 'preparing' | 'done';
  menu_item: MenuItem | null;
}

interface CustomerOrder {
  id: number;
  status: 'placed' | 'in_progress' | 'ready' | 'delivered' | 'cancelled';
  payment_status: 'unpaid' | 'paid';
  total: string;
  created_at: string;
  queue_position: number;
  items: CustomerOrderItem[];
}

export default function CustomerMenu() {
  const { slug, tableToken } = useParams();
  
  // Data State
  const [restaurant, setRestaurant] = useState<any>(null);
  const [table, setTable] = useState<any>(null);
  const [categories, setCategories] = useState<MenuCategory[]>([]);
  const [loading, setLoading] = useState(true);
  
  // Cart & Order State
  const [cart, setCart] = useState<CartItem[]>([]);
  const [viewingCart, setViewingCart] = useState(false);
  const [viewingOrdersList, setViewingOrdersList] = useState(false);
  const [myOrders, setMyOrders] = useState<CustomerOrder[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [orderSession, setOrderSession] = useState<ActiveOrderRef | null>(null);
  const [orderStatus, setOrderStatus] = useState<any>(null);

  const fetchMyOrders = useCallback(async (showLoading = false) => {
    if (!slug || !tableToken) return;

    if (showLoading) setOrdersLoading(true);
    try {
      const res = await api.get(`/r/${slug}/${tableToken}/my-orders`);
      setMyOrders(res.data.orders ?? []);
    } catch (err) {
      console.error('Failed to fetch my orders', err);
    } finally {
      if (showLoading) setOrdersLoading(false);
    }
  }, [slug, tableToken]);

  const fetchOrderStatus = async (sessionData: ActiveOrderRef) => {
    if (!slug || !tableToken) return;

    try {
      const res = await api.get(`/r/${slug}/${tableToken}/orders/${sessionData.order_id}/status`);
      setOrderStatus(res.data);
    } catch (err) {
      console.error('Failed to fetch order status', err);
    }
  };

  useEffect(() => {
    const fetchMenu = async () => {
      try {
        const res = await api.get(`/r/${slug}/${tableToken}`);
        setRestaurant(res.data.restaurant);
        setTable(res.data.table);
        setCategories(res.data.categories);
      } catch (err) {
        console.error('Failed to load menu', err);
      } finally {
        setLoading(false);
      }
    };

    fetchMenu();
    fetchMyOrders();
  }, [slug, tableToken, fetchMyOrders]);

  useEffect(() => {
    if (!orderSession?.order_id) return;
    
    // 1. Listen for instant updates on THIS specific order
    const channel = echo.channel(`orders.${orderSession.order_id}`);
    channel.listen('OrderStatusUpdated', (e: any) => {
        setOrderStatus(e.order);
        fetchMyOrders();
    });

    // 2. Poll every 10 seconds to keep the Queue Position updated
    const interval = setInterval(() => {
        fetchOrderStatus(orderSession);
    }, 10000);

    return () => {
        channel.stopListening('OrderStatusUpdated');
        clearInterval(interval);
    };
  }, [orderSession?.order_id, fetchMyOrders]);

  useEffect(() => {
    if (!viewingOrdersList) return;

    fetchMyOrders(true);
    const interval = setInterval(() => {
      fetchMyOrders();
    }, 10000);

    return () => clearInterval(interval);
  }, [viewingOrdersList, fetchMyOrders]);

  const activeMyOrderCount = myOrders.length;

  const orderStatusClass = (status: CustomerOrder['status']) => {
    if (status === 'ready') return 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30';
    if (status === 'in_progress') return 'bg-amber-500/20 text-amber-400 border-amber-500/30';
    if (status === 'delivered') return 'bg-cyan-500/20 text-cyan-400 border-cyan-500/30';
    return 'bg-white/10 text-zinc-300 border-white/10';
  };

  const itemStatusClass = (status: CustomerOrderItem['status']) => {
    if (status === 'done') return 'bg-emerald-500/20 text-emerald-400';
    if (status === 'preparing') return 'bg-amber-500/20 text-amber-400';
    return 'bg-zinc-500/20 text-zinc-400';
  };

  const formatOrderTime = (value?: string) => {
    if (!value) return 'Recently';
    return new Date(value).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  const queueLabelFor = (order: CustomerOrder) => {
    if (order.status === 'ready') return 'Ready now';
    if (order.status === 'delivered') return 'Served';
    if (order.queue_position > 0) return `${order.queue_position} ahead`;
    return 'Next up';
  };
  const addToCart = (item: MenuItem) => {
    setCart(prev => {
      const existing = prev.find(i => i.id === item.id);
      if (existing) {
        return prev.map(i => i.id === item.id ? { ...i, cartQuantity: i.cartQuantity + 1 } : i);
      }
      return [...prev, { ...item, cartQuantity: 1, specialNote: '' }];
    });
  };

  const updateQuantity = (id: number, delta: number) => {
    setCart(prev => prev.map(i => {
      if (i.id === id) {
        const newQ = Math.max(0, i.cartQuantity + delta);
        return { ...i, cartQuantity: newQ };
      }
      return i;
    }).filter(i => i.cartQuantity > 0));
  };

  const cartTotal = cart.reduce((sum, item) => sum + (parseFloat(item.price) * item.cartQuantity), 0);
  const cartCount = cart.reduce((sum, item) => sum + item.cartQuantity, 0);
  const handlePlaceOrder = async () => {
    try {
      const res = await api.post(`/r/${slug}/${tableToken}/order`, {
        customer_name: 'Guest',
        items: cart.map(i => ({
            menu_item_id: i.id,
            quantity: i.cartQuantity,
            special_note: i.specialNote
        }))
      });
      
      const newSession = { order_id: res.data.order_id };
      setOrderSession(newSession);
      setCart([]);
      setViewingCart(false);
      fetchOrderStatus(newSession);
      fetchMyOrders();
    } catch (err) {
      alert("Failed to place order. Please ask staff for help.");
    }
  };

  const handleStripePay = async () => {
    if (!orderSession) return;
    try {
        const res = await api.post(`/orders/${orderSession.order_id}/pay/stripe`, {
            tip_amount: 0 
        });
        alert(`Stripe Client Secret received: ${res.data.client_secret}. (Stripe Elements UI would render here)`);
        setOrderStatus((prev: any) => ({...prev, payment_status: 'paid'}));
        fetchMyOrders();
    } catch (err) {
        alert("Payment initialization failed.");
    }
  };

  const handleChapaPay = async () => {
    if (!orderSession) return;
    try {
        const res = await api.post(`/orders/${orderSession.order_id}/pay/chapa`, {
            tip_amount: 0
        });
        window.location.href = res.data.checkout_url;
    } catch (err) {
        alert("Chapa initialization failed.");
    }
  };

  const removeOrderFromList = (orderId: number) => {
    setMyOrders(prev => prev.filter(order => order.id !== orderId));
  };

  const handleCancelOrder = async () => {
    if (!orderSession) return;
    if (!confirm('Are you sure you want to cancel this order?')) return;
    try {
      await api.post(`/r/${slug}/${tableToken}/orders/${orderSession.order_id}/cancel`);
      removeOrderFromList(orderSession.order_id);
      setOrderSession(null);
      setOrderStatus(null);
      fetchMyOrders();
      alert('Order cancelled successfully.');
    } catch (err) {
      alert('Failed to cancel order. It might already be in progress.');
    }
  };

  const handleEditOrder = async () => {
    if (!orderSession || !orderStatus) return;
    if (!confirm('This will cancel your current order in the kitchen so you can edit and place a new one. Continue?')) return;
    
    try {
      await api.post(`/r/${slug}/${tableToken}/orders/${orderSession.order_id}/cancel`);
      
      const newCart: CartItem[] = orderStatus.items.map((item: any) => ({
        id: item.menu_item.id,
        name: item.menu_item.name,
        description: item.menu_item.description,
        price: item.unit_price,
        cartQuantity: item.quantity,
        specialNote: item.special_note || ''
      }));
      setCart(newCart);
      
      removeOrderFromList(orderSession.order_id);
      setOrderSession(null);
      setOrderStatus(null);
      fetchMyOrders();
      setViewingCart(true);
    } catch (err) {
      alert('Failed to edit order.');
    }
  };
  const handleNewOrder = () => {
    setOrderSession(null);
    setOrderStatus(null);
    setViewingOrdersList(false);
  };

  /**
   * Called when an order reaches a terminal state (delivered / cancelled).
   * Removes it from the visible phone-owned list.
   */
  const handleSessionComplete = () => {
    if (orderStatus?.payment_status !== 'paid') {
      alert("Please complete payment before closing the order session.");
      return;
    }
    if (orderSession) removeOrderFromList(orderSession.order_id);
    setOrderSession(null);
    setOrderStatus(null);
    fetchMyOrders();
  };

  /**
   * Customer taps "received" - fires a silent API call to notify staff,
   * then transitions local state to the delivered completion screen.
   */
  const handleCustomerReceived = async () => {
    if (!orderSession || !orderStatus) return;
    try {
      await api.post(`/r/${slug}/${tableToken}/orders/${orderSession.order_id}/received`);
      // Optimistically update received_at so the prompt disappears immediately
      setOrderStatus({ ...orderStatus, received_at: new Date().toISOString() });
      fetchMyOrders();
    } catch (e) {
      console.error('Failed to notify staff of receipt', e);
      // Fallback: still hide it locally if the user tapped it
      setOrderStatus({ ...orderStatus, received_at: new Date().toISOString() });
      fetchMyOrders();
    }
  };

  if (loading) {
    return <div className="min-h-[100dvh] bg-zinc-950 flex flex-col items-center justify-center text-white">
        <div className="relative">
            <div className="absolute inset-0 bg-rose-500 blur-xl opacity-50 rounded-full animate-pulse"></div>
            <Loader2 className="w-12 h-12 animate-spin text-rose-500 relative z-10" />
        </div>
        <p className="mt-4 text-zinc-400 font-medium tracking-wide">Loading Menu...</p>
    </div>;
  }

  // ── Terminal: Delivered / Payment Focus ──────────────────────────────
  if (orderStatus && orderSession && orderStatus.status === 'delivered') {
    const isUnpaid = orderStatus.payment_status === 'unpaid';

    return (
      <div className="min-h-[100dvh] bg-zinc-950 text-white font-sans flex flex-col items-center justify-center px-6">
        <div className="w-full max-w-sm text-center space-y-6 animate-in zoom-in-95 fade-in duration-500">
          <div className={`mx-auto w-24 h-24 rounded-full border flex items-center justify-center shadow-2xl transition-colors duration-500 ${
            isUnpaid 
              ? 'bg-orange-500/20 border-orange-500/30 shadow-orange-500/20' 
              : 'bg-emerald-500/20 border-emerald-500/30 shadow-emerald-500/20'
          }`}>
            {isUnpaid ? (
              <Wallet className="w-12 h-12 text-orange-400" />
            ) : (
              <CheckCircle2 className="w-12 h-12 text-emerald-400" />
            )}
          </div>

          <div>
            <h2 className="text-3xl font-black mb-2">
              {isUnpaid ? 'Please Pay' : 'Order Delivered!'}
            </h2>
            <p className="text-zinc-400">
              {isUnpaid 
                ? 'Enjoy your meal! Please complete your payment below to finish the session.' 
                : 'Thank you for dining with us! We hope you enjoyed your meal.'}
            </p>
          </div>

          <div className="p-4 bg-white/5 rounded-2xl border border-white/10 text-left">
            <p className="text-zinc-400 text-sm mb-1">
              {isUnpaid ? 'Amount Due' : 'Total Paid'}
            </p>
            <p className="text-2xl font-bold">${orderStatus.total}</p>
          </div>

          {isUnpaid && (
            <div className="space-y-3">
              <button 
                className="w-full flex items-center justify-center gap-3 bg-[#635BFF] text-white py-4 font-bold rounded-2xl shadow-lg" 
                onClick={handleStripePay}
              >
                <CreditCard className="w-5 h-5" /> Pay with Card
              </button>
              <button 
                className="w-full flex items-center justify-center gap-3 bg-[#75B252] text-white py-4 font-bold rounded-2xl shadow-lg" 
                onClick={handleChapaPay}
              >
                <Wallet className="w-5 h-5" /> Pay with Telebirr
              </button>
              <p className="text-zinc-500 text-xs mt-4">
                You can also pay with cash to our staff.
              </p>
            </div>
          )}

          <button
            onClick={handleSessionComplete}
            className={`w-full py-4 rounded-2xl font-bold transition-all ${
              !isUnpaid 
                ? 'bg-white text-black hover:scale-[1.02]' 
                : 'bg-white/10 text-zinc-500 cursor-not-allowed'
            }`}
            disabled={isUnpaid}
          >
            {!isUnpaid ? 'Done' : 'Waiting for Payment...'}
          </button>
        </div>
      </div>
    );
  }

  // ── Terminal: Cancelled (server-side) ────────────────────────────────
  if (orderStatus && orderSession && orderStatus.status === 'cancelled') {
    return (
      <div className="min-h-[100dvh] bg-zinc-950 text-white font-sans flex flex-col items-center justify-center px-6">
        <div className="w-full max-w-sm text-center space-y-6 animate-in zoom-in-95 fade-in duration-500">
          <div className="mx-auto w-24 h-24 rounded-full bg-red-500/20 border border-red-500/30 flex items-center justify-center">
            <span className="text-4xl">✕</span>
          </div>
          <div>
            <h2 className="text-3xl font-black mb-2">Order Cancelled</h2>
            <p className="text-zinc-400">Order #{orderStatus.id} was cancelled. Please speak to a staff member if this was unexpected.</p>
          </div>
          <button
            onClick={handleSessionComplete}
            className="w-full bg-white text-black font-bold py-4 rounded-2xl hover:scale-[1.02] transition-transform"
          >
            Back to Menu
          </button>
        </div>
      </div>
    );
  }

  // ── Active Order Tracking View ───────────────────────────────────────
  if (orderStatus && orderSession) {
    return (
        <div className="min-h-[100dvh] bg-zinc-950 text-white font-sans pb-24 selection:bg-rose-500 selection:text-white">
            <div className="bg-gradient-to-b from-emerald-500/20 to-zinc-950 p-8 text-center rounded-b-[3rem] border-b border-white/5 relative overflow-hidden">
                {orderStatus.status === 'ready' && (
                    <div className="absolute inset-0 bg-emerald-500/20 animate-pulse z-0"></div>
                )}
                <div className="relative z-10">
                    <div className="inline-flex items-center justify-center p-4 bg-emerald-500/20 rounded-full mb-4 shadow-[0_0_40px_rgba(16,185,129,0.3)]">
                        <CheckCircle2 className="w-12 h-12 text-emerald-400" />
                    </div>
                    <h1 className="text-3xl font-extrabold text-white mb-2 tracking-tight">Order #{orderStatus.id}</h1>
                    
                    {['placed', 'in_progress'].includes(orderStatus.status) && (
                        <div className="mt-4 inline-flex flex-col items-center justify-center px-6 py-3 bg-white/10 backdrop-blur-md rounded-2xl border border-white/20 shadow-lg">
                            <span className="text-zinc-400 text-xs font-bold uppercase tracking-widest mb-1">Queue Position</span>
                            <span className="text-3xl font-black text-transparent bg-clip-text bg-gradient-to-r from-emerald-400 to-cyan-400">
                                {orderStatus.queue_position > 0 ? orderStatus.queue_position : 'Next'}
                            </span>
                            <span className="text-zinc-300 text-sm mt-1">
                                {orderStatus.queue_position > 0 ? `${orderStatus.queue_position === 1 ? 'order' : 'orders'} ahead of you` : 'you are up next'}
                            </span>
                        </div>
                    )}

                    <div className="flex justify-center gap-2 mt-6">
                        <span className="px-3 py-1 text-xs font-bold uppercase tracking-wider rounded-full bg-white/10 text-zinc-300 border border-white/10">
                            {orderStatus.status.replace('_', ' ')}
                        </span>
                        <span className={`px-3 py-1 text-xs font-bold uppercase tracking-wider rounded-full border ${orderStatus.payment_status === 'paid' ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30' : 'bg-orange-500/20 text-orange-400 border-orange-500/30'}`}>
                            {orderStatus.payment_status}
                        </span>
                    </div>
                </div>
            </div>

            <div className="px-4 space-y-6 max-w-lg mx-auto">
                <div className="bg-white/5 backdrop-blur-xl border border-white/10 rounded-[2rem] overflow-hidden shadow-2xl">
                    <div className="bg-white/5 px-6 py-4 flex items-center gap-3 border-b border-white/5">
                        <Receipt className="w-5 h-5 text-rose-400" />
                        <h2 className="font-bold text-lg text-white">Order Summary</h2>
                    </div>
                    <ul className="divide-y divide-white/5">
                        {orderStatus.items?.map((item: any) => (
                            <li key={item.id} className="px-6 py-4 flex justify-between items-center group hover:bg-white/5 transition-colors">
                                <div className="flex flex-col gap-1">
                                    <div className="flex items-center gap-3">
                                        <span className="flex items-center justify-center w-8 h-8 rounded-full bg-white/10 text-white font-bold text-sm">
                                            {item.quantity}
                                        </span>
                                        <span className="text-zinc-200 font-medium text-lg">{item.menu_item.name}</span>
                                    </div>
                                    <span className={`text-[10px] uppercase font-bold tracking-widest w-max px-2 py-0.5 rounded-full mt-1 ${
                                        item.status === 'done' ? 'bg-emerald-500/20 text-emerald-400' :
                                        item.status === 'preparing' ? 'bg-amber-500/20 text-amber-400' :
                                        'bg-zinc-500/20 text-zinc-400'
                                    }`}>
                                        {item.status}
                                    </span>
                                </div>
                                <span className="font-bold text-white text-lg">${item.unit_price}</span>
                            </li>
                        ))}
                    </ul>
                    <div className="p-6 bg-white/5 flex justify-between items-center border-t border-white/10">
                        <span className="font-medium text-zinc-400">Total Amount</span>
                        <span className="font-extrabold text-2xl text-transparent bg-clip-text bg-gradient-to-r from-rose-400 to-orange-400">
                            ${orderStatus.total}
                        </span>
                    </div>
                </div>

                {orderStatus.payment_status === 'unpaid' && (
                    <div className="bg-white/5 backdrop-blur-xl border border-white/10 rounded-[2rem] p-6 shadow-2xl animate-in slide-in-from-bottom-8 duration-500">
                        <h2 className="font-bold text-lg text-white mb-4">Complete Payment</h2>
                        <div className="space-y-3">
                            <button 
                                className="w-full flex items-center justify-center gap-3 bg-[#635BFF] hover:bg-[#5249e5] text-white py-5 text-lg font-bold rounded-2xl shadow-[0_10px_30px_rgba(99,91,255,0.3)] transition-all hover:-translate-y-1" 
                                onClick={handleStripePay}
                            >
                                <CreditCard className="w-6 h-6" /> Pay with Card
                            </button>
                            <button 
                                className="w-full flex items-center justify-center gap-3 bg-[#75B252] hover:bg-[#60993e] text-white py-5 text-lg font-bold rounded-2xl shadow-[0_10px_30px_rgba(117,178,82,0.3)] transition-all hover:-translate-y-1" 
                                onClick={handleChapaPay}
                            >
                                <Wallet className="w-6 h-6" /> Pay with Telebirr
                            </button>
                        </div>
                        <p className="text-center text-zinc-500 text-xs mt-4">
                            Your order has already been sent to the kitchen.
                        </p>
                    </div>
                )}

                {orderStatus.payment_status === 'paid' && (
                    <div className="p-6 rounded-[2rem] bg-emerald-500/10 border border-emerald-500/20 text-center animate-in zoom-in-95 duration-500">
                        <p className="text-emerald-400 font-bold text-lg">Payment Complete!</p>
                        <p className="text-emerald-500/70 text-sm mt-1">Thank you. Your food is being prepared.</p>
                    </div>
                )}

                {/* Additional Actions */}
                <div className="space-y-3 pt-4">
                    {orderStatus.status === 'placed' && orderStatus.payment_status === 'unpaid' && (
                        <div className="grid grid-cols-2 gap-3">
                            <button 
                                className="w-full bg-white/5 hover:bg-white/10 text-white border border-white/10 py-4 font-semibold rounded-xl transition-colors"
                                onClick={handleEditOrder}
                            >
                                Edit Order
                            </button>
                            <button 
                                className="w-full bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/20 py-4 font-semibold rounded-xl transition-colors"
                                onClick={handleCancelOrder}
                            >
                                Cancel Order
                            </button>
                        </div>
                    )}
                    
                    <button 
                        className="w-full bg-transparent hover:bg-white/5 text-zinc-400 py-4 font-semibold rounded-xl transition-colors"
                        onClick={() => {
                            setOrderSession(null);
                            setOrderStatus(null);
                            setViewingOrdersList(true);
                        }}
                    >
                        Back to My Orders
                    </button>
                </div>

                {orderStatus.status === 'ready' && !orderStatus.received_at && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm animate-in fade-in duration-500">
                        <div className="bg-gradient-to-br from-emerald-600 to-teal-900 p-10 rounded-[3rem] shadow-[0_0_100px_rgba(16,185,129,0.5)] max-w-sm w-full mx-4 text-center transform animate-in zoom-in-95 duration-500">
                            <div className="w-24 h-24 bg-white/20 rounded-full flex items-center justify-center mx-auto mb-6 shadow-inner">
                                <Utensils className="w-12 h-12 text-white animate-bounce" />
                            </div>
                            <h2 className="text-4xl font-black text-white mb-2">Order Ready!</h2>
                            <p className="text-emerald-100 text-lg mb-8">Please collect your food or wait for it to be served to your table.</p>
                            <button
                                onClick={handleCustomerReceived}
                                className="w-full bg-white text-emerald-900 font-bold py-4 rounded-2xl hover:scale-105 transition-transform"
                            >
                                Tap when received
                            </button>
                        </div>
                    </div>
                )}
            </div>
        </div>
    )
  }

  // Orders List Hub View
  if (viewingOrdersList) {
    return (
        <div className="min-h-[100dvh] bg-zinc-950 text-white font-sans flex flex-col">
            <div className="bg-zinc-950/80 backdrop-blur-xl p-4 flex items-center sticky top-0 z-10 border-b border-white/10">
                <Button variant="ghost" size="icon" onClick={() => setViewingOrdersList(false)} className="text-white hover:bg-white/10">
                    <ArrowLeft className="w-6 h-6" />
                </Button>
                <div className="ml-2">
                    <h1 className="text-2xl font-bold tracking-tight">My Orders</h1>
                    <p className="text-sm text-zinc-500">Orders saved on this phone</p>
                </div>
            </div>

            <div className="flex-1 p-4 overflow-y-auto space-y-4">
                {ordersLoading && myOrders.length === 0 ? (
                    <div className="flex flex-col items-center justify-center h-full text-zinc-500">
                        <Loader2 className="w-12 h-12 mb-4 animate-spin text-rose-400" />
                        <p className="text-lg">Loading your orders...</p>
                    </div>
                ) : myOrders.length === 0 ? (
                    <div className="flex flex-col items-center justify-center h-full text-zinc-500 text-center px-6">
                        <ListOrdered className="w-16 h-16 mb-4 opacity-20" />
                        <p className="text-lg font-semibold text-zinc-400">No orders on this phone</p>
                        <p className="text-sm mt-2 max-w-xs">Orders you place from this phone will appear here.</p>
                    </div>
                ) : (
                    myOrders.map((order) => {
                        const orderRef = { order_id: order.id };
                        const doneCount = order.items.filter(item => item.status === 'done').length;

                        return (
                            <div
                                key={order.id}
                                onClick={() => {
                                    setViewingOrdersList(false);
                                    setOrderSession(orderRef);
                                    fetchOrderStatus(orderRef);
                                }}
                                className={`bg-white/5 backdrop-blur-lg p-5 rounded-[1.5rem] border border-white/10 flex flex-col gap-4 shadow-lg relative overflow-hidden transition-colors cursor-pointer hover:bg-white/10 group`}
                            >
                                <div className={`absolute inset-y-0 left-0 w-1.5 rounded-l-[1.5rem] bg-gradient-to-b from-rose-500 to-orange-500`} />

                                <div className="flex justify-between gap-4 ml-2">
                                    <div>
                                        <div className="flex flex-wrap items-center gap-2">
                                            <h3 className="font-bold text-white text-xl">Order #{order.id}</h3>
                                            <span className="px-2 py-0.5 rounded-full bg-rose-500/20 text-rose-300 border border-rose-500/30 text-[10px] font-bold uppercase tracking-widest">
                                                Yours
                                            </span>
                                        </div>
                                        <p className="text-zinc-500 text-sm mt-1">{formatOrderTime(order.created_at)}</p>
                                    </div>

                                    <div className="text-right shrink-0 space-y-2">
                                        <span className={`inline-flex px-2.5 py-1 text-[10px] font-bold uppercase rounded-full border ${orderStatusClass(order.status)}`}>
                                            {order.status.replace('_', ' ')}
                                        </span>
                                        <p className="text-xs font-bold text-zinc-400 uppercase tracking-widest">{queueLabelFor(order)}</p>
                                    </div>
                                </div>

                                <div className="ml-2 space-y-2">
                                    {order.items.map((item) => (
                                        <div key={item.id} className="flex items-start justify-between gap-3 rounded-xl bg-zinc-950/60 border border-white/5 px-3 py-3">
                                            <div className="flex items-start gap-3 min-w-0">
                                                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white/10 text-sm font-bold text-white">
                                                    {item.quantity}
                                                </span>
                                                <div className="min-w-0">
                                                    <p className="font-semibold text-zinc-100 leading-tight truncate">{item.menu_item?.name ?? 'Menu item'}</p>
                                                    {item.special_note && (
                                                        <p className="text-xs text-rose-300 mt-1 truncate">Note: {item.special_note}</p>
                                                    )}
                                                </div>
                                            </div>
                                            <span className={`shrink-0 text-[10px] uppercase font-bold tracking-widest px-2 py-0.5 rounded-full ${itemStatusClass(item.status)}`}>
                                                {item.status}
                                            </span>
                                        </div>
                                    ))}
                                </div>

                                <div className="ml-2 flex items-center justify-between border-t border-white/10 pt-4">
                                    <div className="text-sm text-zinc-400">
                                        <span className="font-semibold text-zinc-300">{doneCount}/{order.items.length}</span> done
                                    </div>
                                    <div className="flex items-center gap-3">
                                        <span className={`px-2 py-1 text-[10px] font-bold uppercase rounded border ${order.payment_status === 'paid' ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' : 'bg-orange-500/10 text-orange-400 border-orange-500/20'}`}>
                                            {order.payment_status}
                                        </span>
                                        <span className="font-extrabold text-white text-lg">${order.total}</span>
                                        <ChevronRight className="w-5 h-5 text-zinc-500 group-hover:text-white transition-colors" />
                                    </div>
                                </div>
                            </div>
                        );
                    })
                )}
            </div>

            <div className="p-6 bg-zinc-950/90 backdrop-blur-2xl border-t border-white/10 sticky bottom-0">
                <button
                    className="w-full relative group overflow-hidden bg-white text-black py-5 text-lg font-bold rounded-[1.5rem] shadow-[0_0_40px_rgba(255,255,255,0.2)] hover:shadow-[0_0_60px_rgba(255,255,255,0.3)] transition-all transform hover:-translate-y-1"
                    onClick={handleNewOrder}
                >
                    <span className="relative z-10 flex items-center justify-center gap-2">
                        Browse Menu
                    </span>
                    <div className="absolute inset-0 bg-gradient-to-r from-rose-100 to-orange-100 opacity-0 group-hover:opacity-100 transition-opacity"></div>
                </button>
            </div>
        </div>
    );
  }
  // Cart View
  if (viewingCart) {
    return (
        <div className="min-h-[100dvh] bg-zinc-950 text-white font-sans flex flex-col">
            <div className="bg-zinc-950/80 backdrop-blur-xl p-4 flex items-center sticky top-0 z-10 border-b border-white/10">
                <Button variant="ghost" size="icon" onClick={() => setViewingCart(false)} className="text-white hover:bg-white/10">
                    <ArrowLeft className="w-6 h-6" />
                </Button>
                <h1 className="text-2xl font-bold ml-2 tracking-tight">Your Cart</h1>
            </div>

            <div className="flex-1 p-4 overflow-y-auto">
                {cart.length === 0 ? (
                    <div className="flex flex-col items-center justify-center h-full text-zinc-500">
                        <ShoppingBag className="w-16 h-16 mb-4 opacity-20" />
                        <p className="text-lg">Your cart is empty.</p>
                    </div>
                ) : (
                    <div className="space-y-3">
                        {cart.map(item => (
                            <div key={item.id} className="bg-white/5 backdrop-blur-lg p-4 rounded-[1.5rem] border border-white/10 flex items-center justify-between">
                                <div className="flex-1 pr-4">
                                    <h3 className="font-bold text-zinc-100 text-lg leading-tight mb-1">{item.name}</h3>
                                    <p className="text-transparent bg-clip-text bg-gradient-to-r from-rose-400 to-orange-400 font-bold">
                                        ${item.price}
                                    </p>
                                </div>
                                <div className="flex items-center gap-3 bg-zinc-900 p-1.5 rounded-full border border-white/10 shadow-inner">
                                    <button 
                                        className="flex items-center justify-center h-8 w-8 rounded-full bg-zinc-800 text-zinc-300 hover:bg-zinc-700 hover:text-white transition-colors" 
                                        onClick={() => updateQuantity(item.id, -1)}
                                    >
                                        <Minus className="w-4 h-4" />
                                    </button>
                                    <span className="font-bold w-6 text-center text-white">{item.cartQuantity}</span>
                                    <button 
                                        className="flex items-center justify-center h-8 w-8 rounded-full bg-zinc-800 text-zinc-300 hover:bg-white hover:text-black transition-colors" 
                                        onClick={() => updateQuantity(item.id, 1)}
                                    >
                                        <Plus className="w-4 h-4" />
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>

            <div className="p-6 bg-zinc-950/90 backdrop-blur-2xl border-t border-white/10 sticky bottom-0">
                <div className="flex justify-between items-center mb-6 px-2">
                    <span className="text-zinc-400 font-medium">Subtotal</span>
                    <span className="text-3xl font-extrabold text-white">${cartTotal.toFixed(2)}</span>
                </div>
                <button 
                    className="w-full relative group overflow-hidden bg-white text-black py-5 text-lg font-bold rounded-[1.5rem] shadow-[0_0_40px_rgba(255,255,255,0.2)] hover:shadow-[0_0_60px_rgba(255,255,255,0.3)] transition-all transform hover:-translate-y-1 disabled:opacity-50 disabled:pointer-events-none"
                    disabled={cart.length === 0}
                    onClick={handlePlaceOrder}
                >
                    <span className="relative z-10 flex items-center justify-center gap-2">
                        Place Order <Utensils className="w-5 h-5" />
                    </span>
                    <div className="absolute inset-0 bg-gradient-to-r from-rose-100 to-orange-100 opacity-0 group-hover:opacity-100 transition-opacity"></div>
                </button>
                <p className="text-center text-zinc-500 text-xs mt-4">
                    Table {table?.number} • You will pay after placing the order
                </p>
            </div>
        </div>
    )
  }

  // Menu Browsing View
  return (
    <div className="min-h-[100dvh] bg-zinc-950 text-white font-sans pb-32 selection:bg-rose-500 selection:text-white">
      {/* Premium Hero Header */}
      <div className="relative overflow-hidden bg-zinc-900 border-b border-white/5 pb-8 pt-12 px-6 rounded-b-[3rem] mb-10 shadow-2xl">
        <div className="absolute top-0 left-0 w-full h-full overflow-hidden z-0">
            <div className="absolute -top-[50%] -left-[20%] w-[140%] h-[140%] bg-gradient-to-br from-rose-500/20 via-orange-500/10 to-transparent blur-3xl rounded-full"></div>
        </div>
        
        <div className="relative z-10 flex items-center justify-between">
            <div className="flex items-center gap-5">
                <div className="h-16 w-16 rounded-[1.25rem] bg-gradient-to-br from-rose-500 to-orange-500 p-[2px] shadow-[0_0_30px_rgba(244,63,94,0.3)]">
                    <div className="w-full h-full bg-zinc-950 rounded-[1.1rem] flex items-center justify-center">
                        <span className="font-extrabold text-transparent bg-clip-text bg-gradient-to-br from-rose-400 to-orange-400 text-3xl">Q</span>
                    </div>
                </div>
                <div>
                    <h1 className="text-3xl font-extrabold tracking-tight text-white mb-1">{restaurant?.name}</h1>
                    <div className="inline-flex items-center gap-2 px-3 py-1 bg-white/10 backdrop-blur-md rounded-full border border-white/10">
                        <div className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></div>
                        <p className="text-zinc-300 font-medium text-sm">
                            Table {table?.number} {table?.label ? `(${table.label})` : ''}
                        </p>
                    </div>
                </div>
            </div>

            {activeMyOrderCount > 0 && (
                <button 
                    onClick={() => setViewingOrdersList(true)}
                    className="flex items-center gap-2 bg-white/10 hover:bg-white/20 border border-white/20 text-white px-4 py-2 rounded-full font-bold transition-colors"
                >
                    <ListOrdered className="w-5 h-5" />
                    <span>{activeMyOrderCount}</span>
                </button>
            )}
        </div>
      </div>

      {/* Menu Categories */}
      <div className="px-4 space-y-12 max-w-2xl mx-auto">
        {categories.map(category => (
            <div key={category.id} className="scroll-mt-6">
                <div className="flex items-center gap-4 mb-6 px-2">
                    <h2 className="text-2xl font-extrabold text-white tracking-tight">{category.name}</h2>
                    <div className="h-px flex-1 bg-gradient-to-r from-white/20 to-transparent"></div>
                </div>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {category.items.map(item => {
                        const inCart = cart.find(i => i.id === item.id)?.cartQuantity || 0;
                        return (
                            <Card key={item.id} className="group border border-white/5 bg-white/5 backdrop-blur-xl rounded-[1.5rem] overflow-hidden hover:bg-white/10 transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_10px_40px_rgba(0,0,0,0.5)] relative">
                                <CardContent className="p-5 flex flex-col h-full justify-between gap-4">
                                    <div>
                                        <div className="flex justify-between items-start mb-2 gap-4">
                                            <h3 className="font-bold text-zinc-100 text-lg leading-tight">{item.name}</h3>
                                            <span className="font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-rose-400 to-orange-400 whitespace-nowrap">
                                                ${item.price}
                                            </span>
                                        </div>
                                        {item.description && (
                                            <p className="text-zinc-400 text-sm leading-relaxed line-clamp-3">{item.description}</p>
                                        )}
                                    </div>
                                    
                                    <div className="flex items-center justify-between mt-2 pt-2 border-t border-white/5">
                                        <div className="flex-1"></div>
                                        {inCart > 0 ? (
                                            <div className="flex items-center gap-3 bg-zinc-900 p-1 rounded-full border border-white/10 shadow-inner">
                                                <button 
                                                    className="flex items-center justify-center h-8 w-8 rounded-full bg-zinc-800 text-zinc-300 hover:bg-zinc-700 hover:text-white transition-colors" 
                                                    onClick={() => updateQuantity(item.id, -1)}
                                                >
                                                    <Minus className="w-4 h-4" />
                                                </button>
                                                <span className="font-bold w-4 text-center text-white">{inCart}</span>
                                                <button 
                                                    className="flex items-center justify-center h-8 w-8 rounded-full bg-rose-500 text-white hover:bg-rose-400 transition-colors shadow-[0_0_15px_rgba(244,63,94,0.5)]" 
                                                    onClick={() => updateQuantity(item.id, 1)}
                                                >
                                                    <Plus className="w-4 h-4" />
                                                </button>
                                            </div>
                                        ) : (
                                            <button 
                                                className="rounded-full bg-white/10 text-white hover:bg-white hover:text-black transition-all duration-300 px-6 py-2 font-bold text-sm"
                                                onClick={() => addToCart(item)}
                                            >
                                                Add
                                            </button>
                                        )}
                                    </div>
                                </CardContent>
                            </Card>
                        )
                    })}
                </div>
            </div>
        ))}
      </div>

      {/* Floating Cart Pill */}
      {cartCount > 0 && (
        <div className="fixed bottom-8 left-0 right-0 px-4 z-50 animate-in slide-in-from-bottom-10 fade-in duration-500 flex flex-col gap-3">
            <button 
                onClick={() => setViewingCart(true)}
                className="w-full max-w-sm mx-auto flex items-center justify-between bg-white text-black py-4 px-6 rounded-full shadow-[0_20px_40px_rgba(0,0,0,0.4),0_0_30px_rgba(255,255,255,0.1)] hover:scale-[1.02] transition-transform duration-300"
            >
                <div className="flex items-center gap-3">
                    <div className="bg-black text-white rounded-full w-8 h-8 flex items-center justify-center font-bold text-sm">
                        {cartCount}
                    </div>
                    <span className="font-bold text-lg tracking-tight">View Cart</span>
                </div>
                <span className="font-extrabold text-xl">${cartTotal.toFixed(2)}</span>
            </button>
        </div>
      )}
    </div>
  );
}
