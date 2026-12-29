const express = require("express");
const router = express.Router();

const {
  createProperty,
  getProperties,
  getPropertyById,
  updateProperty,
  deleteProperty,
  assignTenantToProperty,
} = require("../controllers/propertyController");

const { protect } = require("../middleware/authMiddleware");
const validateObjectId = require("../middleware/validateObjectId");

// Property Routes
router.route("/")
  .post(protect, createProperty)
  .get(protect, getProperties);

// Assign Tenant to Property
router.post(
  "/:id/assign-tenant",
  protect,
  validateObjectId,
  assignTenantToProperty
);

// Single Property Routes
router.route("/:id")
  .get(protect, validateObjectId, getPropertyById)
  .put(protect, validateObjectId, updateProperty)
  .delete(protect, validateObjectId, deleteProperty);

module.exports = router;