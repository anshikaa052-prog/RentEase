const express = require("express");
const router = express.Router();

const { protect, authorize } = require("../middleware/authMiddleware");
const {
  getReports,
  exportReport,
} = require("../controllers/reportController");

router.use(protect, authorize("Admin", "Owner"));

router.get("/", getReports);
router.get("/export", exportReport);

module.exports = router;
