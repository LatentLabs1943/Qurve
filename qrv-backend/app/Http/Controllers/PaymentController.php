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
        // TODO: Implement initStripe
        return response()->json(['message' => 'Stubbed initStripe'], 501);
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
