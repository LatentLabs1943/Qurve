<?php

namespace App\Http\Controllers;

use App\Models\GuestDevice;
use App\Models\Order;
use App\Models\Payment;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;
use Stripe\Stripe;
use Stripe\PaymentIntent;

class PaymentController extends Controller
{
    /**
     * Initialize Stripe Payment
     */
    public function initStripe(Request $request, Order $order)
    {
        $request->validate([
            'session_token' => 'nullable|string',
            'tip_amount' => 'nullable|numeric|min:0'
        ]);

        $this->authorizeCustomerOrder($request, $order);
        if ($order->payment_status === 'paid') return response()->json(['error' => 'Already paid'], 400);

        Stripe::setApiKey(env('STRIPE_SECRET'));

        $tip = $request->tip_amount ?? 0;
        $totalAmount = $order->subtotal + $tip;
        
        $order->update([
            'tip_amount' => $tip,
            'total' => $totalAmount,
            'payment_method' => 'stripe'
        ]);

        // Amount must be in cents
        $paymentIntent = PaymentIntent::create([
            'amount' => (int)($totalAmount * 100),
            'currency' => strtolower($order->restaurant->currency ?? 'usd'),
            'metadata' => ['order_id' => $order->id],
        ]);

        return response()->json([
            'client_secret' => $paymentIntent->client_secret
        ]);
    }

    /**
     * Initialize Chapa Payment (Ethiopian)
     */
    public function initChapa(Request $request, Order $order)
    {
        $request->validate([
            'session_token' => 'nullable|string',
            'tip_amount' => 'nullable|numeric|min:0'
        ]);

        $this->authorizeCustomerOrder($request, $order);
        if ($order->payment_status === 'paid') return response()->json(['error' => 'Already paid'], 400);

        $tip = $request->tip_amount ?? 0;
        $totalAmount = $order->subtotal + $tip;

        $order->update([
            'tip_amount' => $tip,
            'total' => $totalAmount,
            'payment_method' => 'chapa'
        ]);

        $txRef = 'QURVE-' . uniqid() . '-' . $order->id;
        
        $payment = Payment::create([
            'order_id' => $order->id,
            'method' => 'chapa',
            'amount' => $totalAmount,
            'currency' => 'ETB', // Chapa operates in ETB
            'provider_reference' => $txRef,
        ]);

        $response = Http::withToken(env('CHAPA_SECRET_KEY'))->post('https://api.chapa.co/v1/transaction/initialize', [
            'amount' => $totalAmount,
            'currency' => 'ETB',
            'email' => 'customer@qurve.app', // Placeholder or use actual if provided
            'first_name' => $order->customer_name ?? 'Customer',
            'tx_ref' => $txRef,
            'callback_url' => env('APP_URL') . "/api/payments/chapa/webhook",
            'return_url' => env('FRONTEND_URL') . "/r/{$order->restaurant->slug}/order/{$order->id}?success=true",
        ]);

        if ($response->successful()) {
            return response()->json(['checkout_url' => $response['data']['checkout_url']]);
        }

        return response()->json(['error' => 'Failed to initialize Chapa'], 500);
    }

    private function authorizeCustomerOrder(Request $request, Order $order): void
    {
        if ($request->filled('session_token') && hash_equals($order->session_token, $request->session_token)) {
            return;
        }

        $rawToken = $request->cookie(self::GUEST_DEVICE_COOKIE);
        if (!is_string($rawToken) || !$order->guest_device_id) {
            abort(403);
        }

        $belongsToGuest = GuestDevice::whereKey($order->guest_device_id)
            ->where('token_hash', hash('sha256', $rawToken))
            ->exists();

        if (!$belongsToGuest) {
            abort(403);
        }
    }
    /**
     * Webhook for Chapa
     */
    public function chapaWebhook(Request $request)
    {
        $txRef = $request->tx_ref;
        if (!$txRef) return response()->json(['error' => 'Invalid webhook'], 400);

        $payment = Payment::where('provider_reference', $txRef)->first();
        if (!$payment) return response()->json(['error' => 'Payment not found'], 404);

        // Verify with Chapa
        $response = Http::withToken(env('CHAPA_SECRET_KEY'))->get("https://api.chapa.co/v1/transaction/verify/{$txRef}");
        
        if ($response->successful() && $response['data']['status'] === 'success') {
            $payment->update(['status' => 'completed']);
            $payment->order->update(['payment_status' => 'paid']);
            // broadcast(new \App\Events\OrderPaid($payment->order));
        }

        return response()->json(['status' => 'success']);
    }
}
