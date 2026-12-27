
const express = require("express");
const router = express.Router();

const {
  createAmenity,
  getAmenities,
  updateAmenity,
  deactivateAmenity,
} = require("../controllers/amenityController");

const { protect, authorize } = require("../middleware/authMiddleware");
const validateObjectId = require("../middleware/validateObjectId");

router.use(protect);

router.get("/", getAmenities);

router.post(
  "/",
  authorize("Owner", "Admin"),
  createAmenity
);

router.patch(
  "/:id",
  validateObjectId,
  authorize("Owner", "Admin"),
  updateAmenity
);

router.patch(
  "/:id/deactivate",
  validateObjectId,
  authorize("Owner", "Admin"),
  deactivateAmenity
);

module.exports = router;
