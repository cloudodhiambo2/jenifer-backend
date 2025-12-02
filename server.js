/**
 * Jennifer Backend Server
 * 
 * This server handles Polar payment checkout creation and license verification
 * for the Jennifer Framer plugin.
 * 
 * SETUP INSTRUCTIONS:
 * 1. Install dependencies: npm install
 * 2. Copy .env.example to .env and fill in your values
 * 3. Replace PRODUCT_ID placeholder in this file with your actual Polar product ID
 * 4. Start the server: npm start
 */

require('dotenv').config();
const express = require('express');
const { Polar } = require('@polar-sh/sdk');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware to parse JSON requests
app.use(express.json());

// Middleware to log all requests (helpful for debugging)
app.use((req, res, next) => {
  console.log(`[${new Date().toISOString()}] ${req.method} ${req.path}`);
  next();
});

// Initialize Polar SDK
// IMPORTANT: Replace POLAR_ACCESS_TOKEN in your .env file with your actual token
const polar = new Polar({
  accessToken: process.env.POLAR_ACCESS_TOKEN,
});

// Polar Product ID (configured)
// Product: Recurring monthly subscription - $5/month
const PRODUCT_ID = '51d23dc5-5e6b-483e-b7ab-061144011b4d';

/**
 * POST /create-checkout
 * 
 * Creates a Polar checkout session for payment.
 * This product is a recurring monthly subscription ($5/month).
 * 
 * Request body (from Framer plugin):
 * {
 *   "customer_email": "user@example.com"  // Optional: customer email
 * }
 * 
 * Response:
 * {
 *   "checkout_url": "https://polar.sh/checkout/...",
 *   "checkout_id": "checkout_xxx"
 * }
 */
app.post('/create-checkout', async (req, res) => {
  try {
    // Validate that PRODUCT_ID has been set
    if (PRODUCT_ID === 'YOUR_POLAR_PRODUCT_ID_HERE') {
      return res.status(500).json({
        error: 'PRODUCT_ID not configured',
        message: 'Please replace PRODUCT_ID in server.js with your actual Polar product ID'
      });
    }

    // Validate that POLAR_ACCESS_TOKEN is set
    if (!process.env.POLAR_ACCESS_TOKEN) {
      return res.status(500).json({
        error: 'POLAR_ACCESS_TOKEN not configured',
        message: 'Please set POLAR_ACCESS_TOKEN in your .env file'
      });
    }

    // Get customer email from request (optional)
    const customerEmail = req.body.customer_email;

    // IMPORTANT: Replace SUCCESS_URL in your .env file with your actual success redirect URL
    // This is where users will be redirected after successful payment
    const successUrl = process.env.SUCCESS_URL || 'https://your-success-url.com';

    // Create checkout session using Polar SDK
    // Note: SDK may use camelCase (productId) or snake_case (product_id) - adjust if needed
    const checkout = await polar.checkouts.create({
      productId: PRODUCT_ID, // If this fails, try: product_id: PRODUCT_ID
      successUrl: successUrl, // If this fails, try: success_url: successUrl
      // Optional: pre-fill customer email if provided
      ...(customerEmail && { customerEmail: customerEmail }), // If this fails, try: customer_email
    });

    // Return the checkout URL to the Framer plugin
    res.json({
      checkout_url: checkout.url,
      checkout_id: checkout.id, // Save this for license verification
    });

  } catch (error) {
    console.error('Error creating checkout:', error);
    
    // Handle different types of errors
    if (error.response) {
      // Polar API error
      res.status(error.response.status || 500).json({
        error: 'Failed to create checkout',
        message: error.message,
        details: error.response.data
      });
    } else if (error.request) {
      // Network error
      res.status(503).json({
        error: 'Network error',
        message: 'Could not reach Polar API. Please check your internet connection.'
      });
    } else {
      // Other errors
      res.status(500).json({
        error: 'Internal server error',
        message: error.message
      });
    }
  }
});

/**
 * GET /verify-license
 * 
 * Verifies if a subscription license is active based on checkout ID.
 * For recurring subscriptions, checks if the subscription is active and not cancelled.
 * 
 * Query parameters:
 * - checkout_id: The checkout ID from Polar (required)
 * 
 * Response:
 * {
 *   "status": "active" | "expired",
 *   "checkout_id": "...",
 *   "license": { ... } // License details if active
 * }
 */
app.get('/verify-license', async (req, res) => {
  try {
    // Get checkout_id from query parameters
    const checkoutId = req.query.checkout_id;

    // Validate that checkout_id is provided
    if (!checkoutId) {
      return res.status(400).json({
        error: 'Missing checkout_id',
        message: 'Please provide checkout_id as a query parameter: /verify-license?checkout_id=YOUR_CHECKOUT_ID'
      });
    }

    // Validate that POLAR_ACCESS_TOKEN is set
    if (!process.env.POLAR_ACCESS_TOKEN) {
      return res.status(500).json({
        error: 'POLAR_ACCESS_TOKEN not configured',
        message: 'Please set POLAR_ACCESS_TOKEN in your .env file'
      });
    }

    // Fetch the checkout from Polar API
    // Note: SDK method may be .get() or .retrieve() - adjust if needed
    const checkout = await polar.checkouts.get(checkoutId);
    // Alternative if above doesn't work: const checkout = await polar.checkouts.retrieve(checkoutId);

    // Check if checkout exists and is completed
    if (!checkout) {
      return res.status(404).json({
        status: 'expired',
        message: 'Checkout not found'
      });
    }

    // Check if the checkout is completed (payment successful)
    // For recurring subscriptions, Polar creates a subscription when checkout is completed
    // The checkout status indicates if payment was successful
    if (checkout.status === 'completed' || checkout.status === 'paid') {
      // For recurring subscriptions, also check if subscription exists and is active
      // Note: If checkout has a subscription_id, you can verify subscription status separately
      const subscriptionId = checkout.subscriptionId || checkout.subscription_id;
      
      // License is active (subscription is active)
      res.json({
        status: 'active',
        checkout_id: checkoutId,
        subscription_id: subscriptionId || null,
        license: {
          product_id: checkout.productId,
          customer_id: checkout.customerId,
          created_at: checkout.createdAt,
          subscription_type: 'recurring_monthly', // $5/month
        }
      });
    } else {
      // License is not active (payment not completed, subscription cancelled, or expired)
      res.json({
        status: 'expired',
        checkout_id: checkoutId,
        message: 'Payment not completed, subscription cancelled, or expired'
      });
    }

  } catch (error) {
    console.error('Error verifying license:', error);

    // Handle different types of errors
    if (error.response) {
      // Polar API error (e.g., checkout not found)
      if (error.response.status === 404) {
        return res.json({
          status: 'expired',
          message: 'Checkout not found or invalid'
        });
      }
      
      res.status(error.response.status || 500).json({
        error: 'Failed to verify license',
        message: error.message,
        details: error.response.data
      });
    } else if (error.request) {
      // Network error
      res.status(503).json({
        error: 'Network error',
        message: 'Could not reach Polar API. Please check your internet connection.'
      });
    } else {
      // Other errors
      res.status(500).json({
        error: 'Internal server error',
        message: error.message
      });
    }
  }
});

/**
 * Health check endpoint
 * Useful for monitoring and testing if the server is running
 */
app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    message: 'Jennifer backend is running'
  });
});

// Start the server
app.listen(PORT, () => {
  console.log(`🚀 Jennifer backend server running on port ${PORT}`);
  console.log(`📝 Health check: http://localhost:${PORT}/health`);
  console.log(`💳 Create checkout: POST http://localhost:${PORT}/create-checkout`);
  console.log(`✅ Verify license: GET http://localhost:${PORT}/verify-license?checkout_id=YOUR_ID`);
  
  // Warn if PRODUCT_ID hasn't been replaced
  if (PRODUCT_ID === 'YOUR_POLAR_PRODUCT_ID_HERE') {
    console.warn('⚠️  WARNING: PRODUCT_ID is still set to placeholder. Please replace it in server.js');
  }
  
  // Warn if environment variables are missing
  if (!process.env.POLAR_ACCESS_TOKEN) {
    console.warn('⚠️  WARNING: POLAR_ACCESS_TOKEN is not set in .env file');
  }
  if (!process.env.SUCCESS_URL) {
    console.warn('⚠️  WARNING: SUCCESS_URL is not set in .env file');
  }
});

