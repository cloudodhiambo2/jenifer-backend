# Jennifer Backend

A Node.js backend server for the Jennifer Framer plugin that handles Polar payments and license verification.

**Subscription Model:** Recurring monthly subscription - $5/month

## 🚀 Quick Start

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure Environment Variables

1. Copy the environment template file:
   ```bash
   copy env-template.txt .env
   ```
   (On Mac/Linux: `cp env-template.txt .env`)

2. Open `.env` and replace the placeholder values:
   - `POLAR_ACCESS_TOKEN` → Your Polar API access token (get it from [Polar Dashboard](https://polar.sh/settings))
   - `SUCCESS_URL` → URL where users are redirected after payment (e.g., `https://your-app.com/success`)

### 3. Configure Product ID

1. Open `server.js`
2. Find the line: `const PRODUCT_ID = 'YOUR_POLAR_PRODUCT_ID_HERE';`
3. Replace `YOUR_POLAR_PRODUCT_ID_HERE` with your actual Polar product ID (found in your Polar dashboard)

### 4. Start the Server

```bash
npm start
```

The server will run on `http://localhost:3000` (or the port specified in `.env`).

## 📡 API Endpoints

### POST `/create-checkout`

Creates a Polar checkout session for payment. This product is a **recurring monthly subscription ($5/month)**.

**Request:**
```json
{
  "customer_email": "user@example.com"  // Optional
}
```

**Response:**
```json
{
  "checkout_url": "https://polar.sh/checkout/...",
  "checkout_id": "checkout_xxx"
}
```

**Usage in Framer Plugin:**
```javascript
const response = await fetch('https://your-backend.com/create-checkout', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ customer_email: 'user@example.com' })
});
const { checkout_url } = await response.json();
window.open(checkout_url, '_blank');
```

### GET `/verify-license`

Verifies if a subscription license is active based on checkout ID. For recurring subscriptions, checks if the subscription is active and not cancelled.

**Request:**
```
GET /verify-license?checkout_id=checkout_xxx
```

**Response (Active):**
```json
{
  "status": "active",
  "checkout_id": "checkout_xxx",
  "subscription_id": "subscription_xxx",
  "license": {
    "product_id": "product_xxx",
    "customer_id": "customer_xxx",
    "created_at": "2024-01-01T00:00:00Z",
    "subscription_type": "recurring_monthly"
  }
}
```

**Response (Expired/Invalid):**
```json
{
  "status": "expired",
  "checkout_id": "checkout_xxx",
  "message": "Payment not completed or checkout expired"
}
```

**Usage in Framer Plugin:**
```javascript
const checkoutId = 'checkout_xxx'; // Store this after creating checkout
const response = await fetch(`https://your-backend.com/verify-license?checkout_id=${checkoutId}`);
const { status } = await response.json();

if (status === 'active') {
  // Unlock premium features
} else {
  // Show payment prompt
}
```

### GET `/health`

Health check endpoint to verify the server is running.

**Response:**
```json
{
  "status": "ok",
  "timestamp": "2024-01-01T00:00:00.000Z",
  "message": "Jennifer backend is running"
}
```

## 🔧 Configuration Checklist

Before deploying, make sure you've:

- [ ] Replaced `POLAR_ACCESS_TOKEN` in `.env` with your actual token
- [ ] Replaced `SUCCESS_URL` in `.env` with your actual success URL
- [ ] Replaced `PRODUCT_ID` in `server.js` with your actual Polar product ID
- [ ] Tested both endpoints locally
- [ ] Deployed to a hosting service (e.g., Railway, Render, Heroku)

## 🌐 Deployment

### Railway

1. Push your code to GitHub
2. Connect your repo to [Railway](https://railway.app)
3. Add environment variables in Railway dashboard
4. Deploy!

### Render

1. Push your code to GitHub
2. Create a new Web Service on [Render](https://render.com)
3. Connect your repo
4. Add environment variables in the dashboard
5. Deploy!

### Heroku

1. Install Heroku CLI
2. Run: `heroku create your-app-name`
3. Set environment variables: `heroku config:set POLAR_ACCESS_TOKEN=xxx SUCCESS_URL=xxx`
4. Deploy: `git push heroku main`

## 🔒 Security Notes

- Never commit `.env` to version control (it's already in `.gitignore`)
- Keep your `POLAR_ACCESS_TOKEN` secret
- Use HTTPS in production
- Consider adding rate limiting for production use

## 🐛 Troubleshooting

**"POLAR_ACCESS_TOKEN not configured"**
- Make sure you created `.env` file (not just `.env.example`)
- Check that the token is correctly set in `.env`

**"PRODUCT_ID not configured"**
- Open `server.js` and replace the `PRODUCT_ID` placeholder

**"Network error"**
- Check your internet connection
- Verify your Polar API token is valid
- Check Polar API status

**"Checkout not found"**
- Verify the `checkout_id` is correct
- Check if the checkout has expired
- Ensure payment was completed

## 📚 Resources

- [Polar Documentation](https://docs.polar.sh)
- [Polar Dashboard](https://polar.sh)
- [Express.js Documentation](https://expressjs.com)

## 📝 License

MIT

