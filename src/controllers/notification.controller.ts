import { Notification } from "../models/Notification";
import { asyncHandler } from "../utils/asyncHandler";

export const getMine = asyncHandler(async (req: any, res: any) => {
  const data = await Notification.find({ userId: req.user.id })
    .sort({ createdAt: -1 })
    .limit(20);
  const unread = await Notification.countDocuments({
    userId: req.user.id,
    isRead: false,
  });
  res.json({ success: true, data, unread });
});

export const markRead = asyncHandler(async (req: any, res: any) => {
  await Notification.updateOne(
    { _id: req.params.id, userId: req.user.id },
    { $set: { isRead: true } }
  );
  res.json({ success: true });
});

export const markAllRead = asyncHandler(async (req: any, res: any) => {
  await Notification.updateMany(
    { userId: req.user.id, isRead: false },
    { $set: { isRead: true } }
  );
  res.json({ success: true });
});