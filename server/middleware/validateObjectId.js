
const mongoose = require("mongoose");

const validateObjectId = (req, res, next) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    const message = req.baseUrl.includes("maintenance")
      ? "Invalid maintenance request ID"
      : "Invalid property ID";

    return res.status(400).json({
      success: false,
      message,
    });
  }

  next();
};

module.exports = validateObjectId;
