import Stripe from "stripe";
import { Payment } from "../models/Payment";
import { CollectionRequest } from "../models/CollectionRequest";
import { Notification } from "../models/Notification";
import { asyncHandler } from "../utils/asyncHandler";

// দরকারের সময় তৈরি হয়, ততক্ষণে .env পড়া হয়ে যায়
let client: InstanceType<typeof Stripe>;
const stripe = () => (client ??= new Stripe(process.env.STRIPE_SECRET_KEY!));

const fail = (message: string, status = 400) =>
  Object.assign(new Error(message), { status });

const ownRequest = async (requestId: string, userId: string) => {
  const doc: any = await CollectionRequest.findById(requestId);
  if (!doc) throw fail("Request not found", 404);
  if (doc.customerId !== userId) throw fail("Forbidden", 403);
  return doc;
};

// verify এবং webhook দুটোই এটা ব্যবহার করে
const markPaid = async (session: any) => {
  if (session.payment_status !== "paid") return false;
  const payment: any = await Payment.findOne({ sessionId: session.id });
  if (!payment || session.amount_total !== Math.round(payment.amount * 100)) return false;

  // শর্তসহ update, তাই একই payment দুইবার process হবে না
  const doc: any = await CollectionRequest.findOneAndUpdate(
    { _id: payment.requestId, status: "AWAITING_PAYMENT" },
    {
      status: "PAID",
      paymentStatus: "PAID",
      $push: { timeline: { status: "PAID", note: "Payment verified" } },
    },
    { new: true }
  );
  if (!doc) return payment.status === "PAID";

  payment.status = "PAID";
  payment.transactionId = String(session.payment_intent);
  payment.paidAt = new Date();
  await payment.save();

  await Notification.create({
    userId: doc.customerId,
    title: "Payment successful",
    message: `${doc.requestNo}: ৳${payment.amount} paid`,
    type: "PAID",
    link: `/dashboard/requests/${doc._id}`,
  });
  return true;
};

export const createSession = asyncHandler(async (req: any, res: any) => {
  const doc = await ownRequest(req.body.requestId, req.user.id);
  if (doc.status !== "AWAITING_PAYMENT") throw fail("এই request-এ এখন payment করা যাবে না");
    // Stripe-এর ন্যূনতম সীমা প্রায় ৫০ সেন্ট (≈ ৳৬৪), তাই ৳১০০ নির্ধারণ করা হলো
  if (doc.finalFee < 100)
    throw fail(
      "সর্বনিম্ন পেমেন্ট ৳১০০। এই request-এর fee এর চেয়ে কম, তাই অনলাইনে পরিশোধ করা যাচ্ছে না। অনুগ্রহ করে অ্যাডমিনের সাথে যোগাযোগ করুন।"
    );

  // আগের অসমাপ্ত session বন্ধ করা, যাতে দুইবার টাকা না কাটে
  for (const p of await Payment.find({ requestId: doc._id, status: "PENDING" })) {
    const old = await stripe().checkout.sessions.retrieve(p.sessionId);
    if (await markPaid(old)) throw fail("Payment আগেই হয়ে গেছে");
    if (old.status === "open") await stripe().checkout.sessions.expire(old.id);
  }

  const session = await stripe().checkout.sessions.create({
    mode: "payment",
    customer_email: req.user.email,
    line_items: [
      {
        quantity: 1,
        price_data: {
          currency: "bdt",
          unit_amount: Math.round(doc.finalFee * 100), // DB থেকে
          product_data: { name: `Waste collection ${doc.requestNo}` },
        },
      },
    ],
    success_url: `${process.env.CLIENT_URL}/dashboard/payment/success?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${process.env.CLIENT_URL}/dashboard/payment/cancel?request=${doc._id}`,
  });

  await Payment.create({
    requestId: doc._id,
    requestNo: doc.requestNo,
    customerId: req.user.id,
    sessionId: session.id,
    amount: doc.finalFee,
  });
  doc.paymentStatus = "PENDING";
  await doc.save();

  res.json({ success: true, url: session.url });
});

export const verifyPayment = asyncHandler(async (req: any, res: any) => {
  const payment: any = await Payment.findOne({ sessionId: req.params.sessionId });
  if (!payment || payment.customerId !== req.user.id) throw fail("Payment not found", 404);
  const session = await stripe().checkout.sessions.retrieve(payment.sessionId);
  const paid = await markPaid(session);
  res.json({ success: true, paid, requestId: payment.requestId });
});

export const cancelPayment = asyncHandler(async (req: any, res: any) => {
  const doc = await ownRequest(req.params.requestId, req.user.id);
  if (doc.status === "AWAITING_PAYMENT") {
    doc.paymentStatus = "FAILED";
    await doc.save();
  }
  res.json({ success: true });
});

export const myPayments = asyncHandler(async (req: any, res: any) => {
  const data = await Payment.find({ customerId: req.user.id }).sort({ createdAt: -1 });
  res.json({ success: true, data });
});

export const webhook = async (req: any, res: any) => {
  try {
    const event: any = stripe().webhooks.constructEvent(
      req.body,
      req.headers["stripe-signature"],
      process.env.STRIPE_WEBHOOK_SECRET!
    );
    if (event.type === "checkout.session.completed") await markPaid(event.data.object);
    res.json({ received: true });
  } catch (e: any) {
    res.status(400).send(`Webhook error: ${e.message}`);
  }
};