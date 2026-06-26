<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Stripe\Stripe;
use Stripe\Checkout\Session;

class SubscriptionController extends Controller
{
    /**
     * Create a Stripe Checkout Session for Owner Subscriptions
     */
    public function createCheckoutSession(Request $request)
    {
        $user = $request->user();

        if ($user->role !== 'admin' && $user->role !== 'owner') {
            abort(403, 'Unauthorized');
        }

        Stripe::setApiKey(env('STRIPE_SECRET'));

        $frontendUrl = env('FRONTEND_URL', 'http://localhost:5173');

        // This would typically be a Price ID created in your Stripe Dashboard
        $priceId = env('STRIPE_SUBSCRIPTION_PRICE_ID', 'price_fake_id_for_demo');

        try {
            $session = Session::create([
                'payment_method_types' => ['card'],
                'line_items' => [[
                    'price' => $priceId,
                    'quantity' => 1,
                ]],
                'mode' => 'subscription',
                'success_url' => $frontendUrl . '/dashboard?session_id={CHECKOUT_SESSION_ID}',
                'cancel_url' => $frontendUrl . '/dashboard',
                'client_reference_id' => $user->id,
                'customer_email' => $user->email,
            ]);

            return response()->json(['url' => $session->url]);
        } catch (\Exception $e) {
            return response()->json(['error' => 'Failed to create checkout session: ' . $e->getMessage()], 500);
        }
    }
}
