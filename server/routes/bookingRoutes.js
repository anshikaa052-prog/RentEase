
const express = require("express");
const router = express.Router();

const {
  createBooking,
  getBookings,
  cancelBooking,
} = require("../controllers/bookingController");

const { protect } = require("../middleware/authMiddleware");
const validateObjectId = require("../middleware/validateObjectId");

router.use(protect);

router.route("/")
  .post(createBooking)
  .get(getBookings);

router.patch("/:id/cancel", validateObjectId, cancelBooking);

module.exports = router;
