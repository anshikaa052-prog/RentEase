
const express = require("express");
const router = express.Router();

const {
  createAmenity,
  getAmenities,
} = require("../controllers/amenityController");

const { protect, authorize } = require("../middleware/authMiddleware");

router.use(protect);

router.get("/", getAmenities);

router.post("/", authorize("Owner", "Admin"), createAmenity);

module.exports = router;
