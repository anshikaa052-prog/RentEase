const { rateLimit } = require("express-rate-limit");

const authRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many login or registration attempts. Please try again after 15 minutes.",
  },
  skipSuccessfulRequests: true,
});

module.exports = authRateLimit;
