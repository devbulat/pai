# Pai Portfolio API v1

In Settings → Data source → Custom, enter a trusted adapter URL and a read-only adapter token.
Never enter a broker key or secret. Pai accepts an HTTPS base URL (including an optional path)
or the full endpoint. Query strings, fragments, user information and redirects are rejected.

Select **Test connection** and review the reported positions. Match each ticker to a manual
target or start at zero. **Save** imports the snapshot separately from Manual. Select
**Set targets** if weights do not add up to 100%. Changing the adapter replaces the one
Custom slot. Switching to Manual pauses sync and preserves the slot. Disconnect clears it.

## Request

```http
GET /v1/portfolio
Authorization: Bearer <adapter-token>
Accept: application/json, application/vnd.pai.price-currency+json
```

Allow unauthenticated CORS preflight OPTIONS from the Pai origin, e.g. https://devbulat.github.io.
Allow GET and the Authorization header. Send Access-Control-Allow-Origin on GET responses
including errors. Authenticate every GET, use Cache-Control: private, no-store and redact logs.
Return 401 or 403 for invalid credentials and 429 for rate limiting. The client times out after 12 seconds.

## Example 200 response

```json
{
  "version": 1,
  "currency": "EUR",
  "updatedAt": "2026-06-15T10:30:00Z",
  "cash": 1000,
  "assets": [
    {"id":"a","ticker":"VWCE","quantity":50,"price":140,"value":7000},
    {"id":"b","ticker":"VAGF","quantity":100,"price":20,"value":2000}
  ]
}
```

- Use EUR or USD for cash and position values. Prices default to this same currency.
  Supply a fresh ISO 8601 snapshot timestamp with timezone. Cash is optional and excluded from weights.
- Return up to 20 positions with unique stable string IDs, ticker (up to 32 characters) and
  nonnegative market value. Optional fields include name, quantity and positive price.
  Numbers must be finite, nonnegative and at most 1 trillion. Minimum supplied price is 1e-12.
  Cash and value round to cents. Quantity and price retain fractional precision.
- Always return the complete portfolio. Automatic refresh matches by ID. To review membership
  changes, choose Review → Test connection. Keep absent investments at zero or explicitly remove
  them. An empty response never clears saved positions. Disconnect to start over.

## Native quotes

Pai advertises support with the additional Accept media type `application/vnd.pai.price-currency+json`.
The endpoint and response version stay unchanged. Only send a foreign price to clients
advertising support. Otherwise omit the foreign price. Always keep value and cash in
the account currency. Never label an unconverted amount with another currency.

For a USD account a position may contain:

```json
{"id":"a","ticker":"FUND","quantity":50,"price":140,"priceCurrency":"EUR","value":8050}
```

The account value is $8,050 and the EUR value is €7,000. The account unit price is
approximately $161. The alternative currency requires valid prices and quantities
for all open positions. Closed zero-value positions contribute zero. Pai rounds each
quantity × price product to cents. It stores the preferred currency and manually
entered deposit amounts separately from the original snapshot.

## Local state and privacy

Auto-sync runs on launch, reconnect and return after five minutes when enabled and a token is
available. Pai preserves the last valid snapshot offline. Saved or delayed prices are estimates.
Done closes the plan without recording any trade. The adapter must report executed positions.

Manual stays in pai-v1. The endpoint, targets and portfolio snapshot persist in pai-custom-v1.
The token stays in memory by default. Remember token stores it unencrypted in pai-custom-token,
bound to the endpoint, enabling automatic sync after restarting the PWA. All scripts on the same
origin (including other GitHub Pages projects on that host) can read this storage. Only opt in
on a trusted device and origin. Revoke the adapter token at its source if compromised.
