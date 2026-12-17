// sms.js - Fast2SMS & Telecom SMS Integration Service
const https = require('node:https');

/**
 * Make an HTTPS request to Fast2SMS API
 * @param {string} endpoint e.g. '/dev/bulkV2'
 * @param {object} payload Request body
 * @param {string} apiKey Fast2SMS API authorization key
 * @returns {Promise<{ return: boolean, request_id?: string, message?: any, status_code?: number }>}
 */
function callFast2SmsApi(endpoint, payload, apiKey) {
  return new Promise((resolve, reject) => {
    const postData = JSON.stringify(payload);
    const options = {
      hostname: 'www.fast2sms.com',
      port: 443,
      path: endpoint,
      method: 'POST',
      headers: {
        'authorization': apiKey,
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(postData)
      },
      timeout: 10000 // 10 second timeout
    };

    const req = https.request(options, (res) => {
      let data = '';
      res.on('data', chunk => { data += chunk; });
      res.on('end', () => {
        try {
          const parsed = JSON.parse(data);
          resolve(parsed);
        } catch (e) {
          resolve({
            return: false,
            message: `Fast2SMS raw response: ${data.slice(0, 150)}`
          });
        }
      });
    });

    req.on('error', (err) => {
      reject(new Error(`Fast2SMS network connection error: ${err.message}`));
    });

    req.on('timeout', () => {
      req.destroy();
      reject(new Error('Fast2SMS request timed out after 10 seconds.'));
    });

    req.write(postData);
    req.end();
  });
}

/**
 * Dispatches an OTP SMS using Fast2SMS
 * Supports DLT Route (if sender_id and message_id are set), OTP Route, and Quick SMS Route
 *
 * @param {string} phone 10-digit mobile number
 * @param {string} otpCode 6-digit verification code
 * @returns {Promise<{ sent: boolean, provider: string, message: string, details?: any, requiresSetup?: string }>}
 */
async function sendFast2SmsOtp(phone, otpCode) {
  if (process.env.NODE_ENV === 'test') {
    return {
      sent: true,
      provider: 'FAST2SMS_TEST',
      message: 'Test environment: OTP mock dispatched successfully.'
    };
  }

  // Development mode: skip outbound network calls, print to terminal
  const isDevMode = (process.env.SMS_PROVIDER || '').toUpperCase() === 'DEVELOPMENT' || 
                    (process.env.SMS_PROVIDER || '').toUpperCase() === 'CONSOLE' || 
                    process.env.SMS_DEV_MODE === 'true';

  if (isDevMode) {
    return {
      sent: true,
      mode: 'DEVELOPMENT',
      provider: 'DEVELOPMENT',
      message: 'Development mode active: OTP printed to server terminal.'
    };
  }

  const apiKey = (process.env.SMS_API_KEY || '').trim();
  if (!apiKey) {
    return {
      sent: false,
      provider: 'FAST2SMS',
      message: 'SMS_API_KEY is missing from environment (.env).',
      requiresSetup: 'Add SMS_API_KEY to your .env file.'
    };
  }

  const senderId = (process.env.SMS_SENDER_ID || '').trim();
  const dltMessageId = (process.env.FAST2SMS_MESSAGE_ID || '').trim();

  // 1. If DLT sender ID and template message ID are provided, use official DLT route
  if (senderId && dltMessageId) {
    try {
      const response = await callFast2SmsApi('/dev/bulkV2', {
        route: 'dlt',
        sender_id: senderId,
        message: dltMessageId,
        variables_values: otpCode,
        numbers: phone
      }, apiKey);

      if (response && response.return === true) {
        return {
          sent: true,
          provider: 'FAST2SMS',
          message: 'OTP SMS dispatched via Fast2SMS DLT route.',
          requestId: response.request_id,
          details: response
        };
      } else {
        const errorMsg = Array.isArray(response?.message) ? response.message.join(', ') : (response?.message || 'DLT dispatch failed');
        console.warn(`[Fast2SMS DLT Warning] ${errorMsg}`);
        // Fall back to OTP route if DLT fails
      }
    } catch (dltErr) {
      console.warn(`[Fast2SMS DLT Error] ${dltErr.message}`);
    }
  }

  // 2. Try OTP Route (Fast2SMS route: 'otp')
  try {
    const otpResponse = await callFast2SmsApi('/dev/bulkV2', {
      route: 'otp',
      variables_values: otpCode,
      numbers: phone
    }, apiKey);

    if (otpResponse && otpResponse.return === true) {
      return {
        sent: true,
        provider: 'FAST2SMS',
        message: 'OTP SMS sent successfully to mobile via Fast2SMS.',
        requestId: otpResponse.request_id,
        details: otpResponse
      };
    }

    // Check if Fast2SMS requires website domain verification (Status 996)
    if (otpResponse && otpResponse.status_code === 996) {
      console.log(`[Fast2SMS Notice] Fast2SMS OTP Route requires domain verification: "${otpResponse.message}". Trying Quick SMS route...`);
    } else if (otpResponse) {
      console.warn(`[Fast2SMS OTP Route Notice] ${otpResponse.message || JSON.stringify(otpResponse)}`);
    }
  } catch (otpErr) {
    console.warn(`[Fast2SMS OTP Route Error] ${otpErr.message}`);
  }

  // 3. Try Quick SMS Route (Fast2SMS route: 'q')
  try {
    const quickResponse = await callFast2SmsApi('/dev/bulkV2', {
      route: 'q',
      message: `Your Amenity Center verification OTP is ${otpCode}. Valid for 5 minutes. Do not share this OTP.`,
      numbers: phone
    }, apiKey);

    if (quickResponse && quickResponse.return === true) {
      return {
        sent: true,
        provider: 'FAST2SMS',
        message: 'OTP SMS sent successfully to mobile via Fast2SMS Quick Route.',
        requestId: quickResponse.request_id,
        details: quickResponse
      };
    }

    // If Fast2SMS returned an account setup notice (e.g., status 999: 100 INR recharge required)
    const errText = Array.isArray(quickResponse?.message) ? quickResponse.message.join(', ') : (quickResponse?.message || 'Quick route rejected');
    console.log(`[Fast2SMS Provider Notice] ${errText}`);

    return {
      sent: false,
      provider: 'FAST2SMS',
      message: `Fast2SMS response: ${errText}`,
      requiresSetup: quickResponse?.status_code === 999 
        ? 'Fast2SMS requires one transaction of 100 INR or more to unlock API routing, or complete website domain verification under the "OTP Message" menu in your Fast2SMS dashboard.'
        : errText,
      details: quickResponse
    };
  } catch (quickErr) {
    console.error(`[Fast2SMS API Error] ${quickErr.message}`);
    return {
      sent: false,
      provider: 'FAST2SMS',
      message: quickErr.message
    };
  }
}

/**
 * Dispatches the order confirmation SMS once an order is placed
 * @param {object} order Order object
 * @returns {Promise<{ sent: boolean, provider?: string, message: string }>}
 */
async function sendOrderConfirmationSms(order) {
  const provider = (process.env.SMS_PROVIDER || '').toUpperCase();
  const apiKey = (process.env.SMS_API_KEY || '').trim();

  const itemsSummary = (order.items || []).map(it => `${it.quantity}x ${it.item_name}`).join(', ');
  const messageBody = [
    'Sri Eshwar College, Coimbatore',
    'Amenity Center',
    `Items: ${itemsSummary}`,
    `Total: ₹${order.total}`,
    `Status: ${order.payment_status || 'Customer confirmed payment'}`
  ].join('\n');

  const isDevMode = provider === 'DEVELOPMENT' || 
                    provider === 'CONSOLE' || 
                    process.env.SMS_DEV_MODE === 'true';

  if (process.env.NODE_ENV === 'test') {
    return {
      sent: true,
      configured: true,
      provider: 'FAST2SMS_TEST',
      formattedMessage: messageBody
    };
  }

  if (isDevMode) {
    console.log('\n============================================================');
    console.log(' [DEVELOPMENT MODE - ORDER SMS NOTIFICATION]');
    console.log(` Customer Mobile : +91 ${order.customer_phone}`);
    console.log(messageBody);
    console.log(' Note            : Simulated SMS (no carrier charges incurred)');
    console.log('============================================================\n');
    return {
      sent: true,
      configured: true,
      mode: 'DEVELOPMENT',
      provider: 'DEVELOPMENT',
      formattedMessage: messageBody
    };
  }

  if (provider !== 'FAST2SMS' || !apiKey) {
    console.log(`[SMS Service Info] SMS provider not configured or inactive. Message prepared:\n${messageBody}`);
    return {
      sent: false,
      configured: false,
      formattedMessage: messageBody,
      requiredSetup: 'Configure SMS_PROVIDER=FAST2SMS and SMS_API_KEY in .env to deliver real SMS messages.'
    };
  }

  // Attempt delivery via Fast2SMS
  try {
    const senderId = (process.env.SMS_SENDER_ID || '').trim();
    const dltMessageId = (process.env.FAST2SMS_MESSAGE_ID || '').trim();
    let response;

    if (senderId && dltMessageId) {
      response = await callFast2SmsApi('/dev/bulkV2', {
        route: 'dlt',
        sender_id: senderId,
        message: dltMessageId,
        variables_values: `${order.total}|${order.payment_status || 'Paid'}`,
        numbers: order.customer_phone
      }, apiKey);
    } else {
      response = await callFast2SmsApi('/dev/bulkV2', {
        route: 'q',
        message: messageBody,
        numbers: order.customer_phone
      }, apiKey);
    }

    if (response && response.return === true) {
      return {
        sent: true,
        configured: true,
        provider: 'FAST2SMS',
        formattedMessage: messageBody
      };
    } else {
      const errText = Array.isArray(response?.message) ? response.message.join(', ') : (response?.message || 'Dispatch failed');
      console.log(`[Fast2SMS Order SMS Notice] Fast2SMS returned: ${errText}`);
      return {
        sent: false,
        configured: true,
        provider: 'FAST2SMS',
        formattedMessage: messageBody,
        notice: errText
      };
    }
  } catch (err) {
    console.warn(`[Fast2SMS Order SMS Error] ${err.message}`);
    return {
      sent: false,
      configured: true,
      provider: 'FAST2SMS',
      formattedMessage: messageBody,
      error: err.message
    };
  }
}

module.exports = {
  sendFast2SmsOtp,
  sendOrderConfirmationSms,
  callFast2SmsApi
};
