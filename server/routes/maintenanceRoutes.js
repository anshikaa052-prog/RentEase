
const express = require("express");
const router = express.Router();

const {
  createMaintenanceRequest,
  getMaintenanceRequests,
  updateMaintenanceStatus,
} = require("../controllers/maintenanceController");

const { protect } = require("../middleware/authMiddleware");
const validateObjectId = require("../middleware/validateObjectId");

// Maintenance Request Routes
router.route("/")
  .post(protect, createMaintenanceRequest)
  .get(protect, getMaintenanceRequests);

// Single Maintenance Request Route
router.put(
  "/:id",
  protect,
  validateObjectId,
  updateMaintenanceStatus
);

module.exports = router;
