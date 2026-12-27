
const express = require("express");
const router = express.Router();

const {
  createBooking,
  getBookings,
  cancelBooking,
  checkInBooking,
  checkOutBooking,
} = require("../controllers/bookingController");

const { protect, authorize } = require("../middleware/authMiddleware");
const validateObjectId = require("../middleware/validateObjectId");

router.use(protect);

router.route("/")
  .post(createBooking)
  .get(getBookings);

router.patch("/:id/cancel", validateObjectId, cancelBooking);

router.patch(
  "/:id/check-in",
  validateObjectId,
  authorize("Owner", "Admin"),
  checkInBooking
);

router.patch(
  "/:id/check-out",
  validateObjectId,
  authorize("Owner", "Admin"),
  checkOutBooking
);

module.exports = router;
