<?php

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;
use App\Http\Controllers\AuthController;
use App\Http\Controllers\RestaurantController;
use App\Http\Controllers\MenuController;
use App\Http\Controllers\OrderController;
use App\Http\Controllers\StaffController;
use Illuminate\Support\Facades\Broadcast;

// Allow Sanctum to authenticate broadcast connections
Broadcast::routes(['middleware' => ['auth:sanctum']]);

// Public auth routes (Restaurant Owners)
Route::post('/owner/register', [AuthController::class, 'registerOwner']);
Route::post('/owner/login', [AuthController::class, 'loginOwner']);

// Public auth routes (Staff)
Route::post('/staff/login', [AuthController::class, 'loginStaff']);

// Public Menu Access & Orders (Customers via QR)
Route::get('/r/{slug}/{tableToken}', [MenuController::class, 'getPublicMenu']);
Route::post('/r/{slug}/{tableToken}/order', [OrderController::class, 'placePublicOrder']);
Route::get('/r/{slug}/{tableToken}/my-orders', [OrderController::class, 'getPublicMyOrders']);
Route::get('/r/{slug}/{tableToken}/orders/{orderId}/status', [OrderController::class, 'getPublicTableStatus']);
Route::post('/r/{slug}/{tableToken}/orders/{orderId}/cancel', [OrderController::class, 'cancelPublicTableOrder']);
Route::post('/r/{slug}/{tableToken}/orders/{orderId}/received', [OrderController::class, 'customerTableReceived']);
Route::get('/r/{slug}/orders/{orderId}/status', [OrderController::class, 'getPublicStatus']);
Route::post('/r/{slug}/orders/{orderId}/cancel', [OrderController::class, 'cancelPublicOrder']);
Route::post('/r/{slug}/orders/{orderId}/received', [OrderController::class, 'customerReceived']);

// Customer Payments
Route::post('/orders/{order}/pay/stripe', [\App\Http\Controllers\PaymentController::class, 'initStripe']);
Route::post('/orders/{order}/pay/chapa', [\App\Http\Controllers\PaymentController::class, 'initChapa']);
Route::post('/payments/chapa/webhook', [\App\Http\Controllers\PaymentController::class, 'chapaWebhook']);

// Protected Routes (Sanctum)
Route::middleware(['auth:sanctum', \App\Http\Middleware\EnsureActiveStaff::class])->group(function () {
    Route::get('/user', function (Request $request) {
        return $request->user();
    });

    Route::post('/logout', [AuthController::class, 'logout']);

    Route::middleware(\App\Http\Middleware\EnsureOwner::class)->group(function () {
        Route::post('/owner/subscribe', [\App\Http\Controllers\SubscriptionController::class, 'createCheckoutSession']);
        Route::apiResource('restaurants', RestaurantController::class);
        Route::post('/menu/extract', [MenuController::class, 'extractFromImage']);
        Route::post('/menu/bulk-save', [MenuController::class, 'bulkSave']);
        Route::apiResource('staff', StaffController::class);
        Route::apiResource('tables', \App\Http\Controllers\RestaurantTableController::class)->except(['show', 'update']);
        Route::get('/tables/{table}/qr', [\App\Http\Controllers\RestaurantTableController::class, 'downloadQr']);
        Route::get('/owner/stats', [OrderController::class, 'ownerStats']);
        Route::get('/owner/orders', [OrderController::class, 'ownerOrders']);
    });

    // Staff/Owner Routes (Order Management)
    Route::get('/orders', [OrderController::class, 'index']);
    Route::patch('/orders/{order}', [OrderController::class, 'updateStatus']);
    Route::patch('/orders/{order}/items/{item}', [OrderController::class, 'updateItemStatus']);

    // Owners and restaurant staff may record cash received for their own orders.
    Route::post('/owner/orders/{order}/mark-paid', [OrderController::class, 'markAsPaid']);
});
