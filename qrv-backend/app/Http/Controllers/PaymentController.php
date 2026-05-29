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
        // TODO: Implement initChapa
        return response()->json(['message' => 'Stubbed initChapa'], 501);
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
        // TODO: Implement chapaWebhook
        return response()->json(['message' => 'Stubbed chapaWebhook'], 501);
    }
}

// Optimized at 2026-05-29 12:55:43
