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
        // TODO: Implement createCheckoutSession
        return response()->json(['message' => 'Stubbed createCheckoutSession'], 501);
    }
}
