const Notification = require("../models/Notification");

const createNotification = async ({
  recipient,
  title,
  message,
  type = "System",
  relatedId = null,
  relatedModel = null,
  io = null,
}) => {
  try {
    if (!recipient || !title || !message) {
      return null;
    }

    const notification = await Notification.create({
      recipient,
      title,
      message,
      type,
      relatedId,
      relatedModel,
    });

    // Send real-time notification to the recipient
    if (io) {
      io.to(`user:${recipient.toString()}`).emit(
        "notification:new",
        notification
      );
    }

    return notification;
  } catch (error) {
    // Notification failure should not interrupt the main operation
    console.error("Notification creation failed:", error.message);
    return null;
  }
};

module.exports = { createNotification };