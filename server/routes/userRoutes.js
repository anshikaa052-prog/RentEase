const express = require("express");
const router = express.Router();

const { protect, authorize } = require("../middleware/authMiddleware");
const {
  updateMyProfile,
  getUsers,
  updateUserStatus,
  deleteUser,
} = require("../controllers/userController");

router.patch("/profile", protect, updateMyProfile);

router.get("/profile", protect, (req, res) => {
  res.status(200).json({
    success: true,
    user: req.user,
  });
});

router.get(
  "/admin",
  protect,
  authorize("Admin"),
  (req, res) => {
    res.status(200).json({
      success: true,
      message: "Welcome Admin",
    });
  }
);

router.get("/", protect, authorize("Admin"), getUsers);
router.patch("/:id/status", protect, authorize("Admin"), updateUserStatus);
router.delete("/:id", protect, authorize("Admin"), deleteUser);

module.exports = router;
