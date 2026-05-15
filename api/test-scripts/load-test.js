import http from 'k6/http';
import { check } from 'k6';

// Export script config
export const options = {
  stages: [
    { duration: '10s', target: 50 },  // Ramp up to 50 concurrent virtual users
    { duration: '30s', target: 200 }, // Sustain peak stress of 200 concurrent users
    { duration: '10s', target: 0 },   // Cool down
  ],
};

export default function () {
  // Pick a random client from the 50,000 we seeded
  const randomUserId = `stress-client-${Math.floor(Math.random() * 50000)}`;

  // Make a transaction
  const url = `http://localhost:3000/clients/${randomUserId}/transactions`;

  // 70% chance of a positive transaction (purchase), 30% chance of a negative transaction (refund/undo)
  const isRefund = Math.random() < 0.3;
  const amount = isRefund 
    ? -(Math.floor(Math.random() * 8000) + 1000) // Negative (-1000 to -9000)
    : Math.floor(Math.random() * 14000) + 1000;  // Positive (1000 to 15000)

  // Vary the amount so they dynamically pop in and out of VIP
  const payload = JSON.stringify({
    amount: amount,
    currency: 'GEL',
  });

  const params = {
    headers: {
      'Content-Type': 'application/json',
    },
  };

  // Group the URLs inside k6 to prevent metric explosion warning
  // Using Object.assign because k6's Javascript engine might not support object spread (...) completely
  const requestParams = Object.assign({}, params, { tags: { name: 'POST /clients/{id}/transactions' } });
  const res = http.post(url, payload, requestParams);

  // Assert it succeeded
  check(res, {
    'status is 201': (r) => r.status === 201,
  });
}