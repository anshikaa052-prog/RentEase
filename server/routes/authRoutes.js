const express = require("express");
const router = express.Router();

const { registerUser, loginUser } = require("../controllers/authController");
const authRateLimit = require("../middleware/authRateLimit");

router.post("/register", authRateLimit, registerUser);
router.post("/login", authRateLimit, loginUser);

module.exports = router;
