/**
 * LegalConnect Transparent UPI Tech Fee Billing Engine
 * Itemized ₹99 + 18% GST (₹17.82) = ₹116.82
 * Strict BCI Rule 36 Segregation (Zero advocate fee-splitting or escrow)
 */

const crypto = require('crypto');
const config = require('../config');
const { getDatabase } = require('../db');
const { recordAuditEvent } = require('../audit');

async function checkoutTechFee(req, res) {
  try {
    const { matterId, amountInr = 99.00 } = req.body;
    if (!matterId) {
      return res.status(400).json({ code: 'MISSING_MATTER_ID', message: 'matterId is required for technology fee checkout' });
    }

    const baseAmount = Number(amountInr);
    const gstAmount = Number((baseAmount * 0.18).toFixed(2));
    const totalAmount = Number((baseAmount + gstAmount).toFixed(2));

    const orderId = `ORDER_${Date.now()}_${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
    const upiQrString = `upi://pay?pa=techfee@legalconnect&pn=LegalConnectTech&am=${totalAmount}&cu=INR&tr=${orderId}&tn=Matter-${matterId.slice(0,8)}`;
    const upiPaymentLink = `https://pay.legalconnect.in/intent/${orderId}`;

    const db = await getDatabase();
    await db.query(
      `INSERT INTO tech_fee_payments 
       (matter_id, user_id, order_id, amount_inr, gst_inr, total_inr, payment_status, payment_gateway)
       VALUES ($1, $2, $3, $4, $5, $6, 'PENDING', 'UPI_DIRECT');`,
      [matterId, req.user.id, orderId, baseAmount, gstAmount, totalAmount]
    );

    await recordAuditEvent({
      matterId,
      actorUserId: req.user.id,
      actionType: 'CHECKOUT_TECH_FEE',
      entityAffected: 'tech_fee_payments',
      currentState: { orderId, amountInr: baseAmount, gstInr: gstAmount, totalInr: totalAmount },
      clientIp: req.ip || '127.0.0.1'
    });

    return res.status(200).json({
      orderId,
      amountInr: baseAmount,
      gstInr: gstAmount,
      totalInr: totalAmount,
      upiPaymentLink,
      upiQrString,
      feeExplanation: 'Platform technology & encrypted electronic record vault convenience fee (Strictly segregated from advocate professional fees)'
    });
  } catch (err) {
    return res.status(500).json({ code: 'TECH_FEE_CHECKOUT_FAILED', message: err.message });
  }
}

async function handlePaymentWebhook(req, res) {
  try {
    const { orderId, status = 'CAPTURED', upiTransactionId } = req.body;
    const db = await getDatabase();

    const paymentRes = await db.query(
      `UPDATE tech_fee_payments 
       SET payment_status = $1, upi_transaction_id = $2, paid_at = CURRENT_TIMESTAMP
       WHERE order_id = $3
       RETURNING *;`,
      [status, upiTransactionId || `UPI-TXN-${Date.now()}`, orderId]
    );

    if (paymentRes.rows.length === 0) {
      return res.status(404).json({ code: 'ORDER_NOT_FOUND', message: 'Order reference not found' });
    }

    return res.status(200).json({ message: 'Payment webhook captured successfully', payment: paymentRes.rows[0] });
  } catch (err) {
    return res.status(500).json({ code: 'WEBHOOK_FAILED', message: err.message });
  }
}

module.exports = {
  checkoutTechFee,
  handlePaymentWebhook
};