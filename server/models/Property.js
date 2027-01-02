const mongoose = require("mongoose");

const propertySchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
    },
    description: {
      type: String,
      required: true,
      trim: true,
    },
    address: {
      type: String,
      required: true,
      trim: true,
    },
    city: {
      type: String,
      required: true,
      trim: true,
    },
    propertyType: {
      type: String,
      enum: ["Apartment", "House", "Villa", "Commercial"],
      required: true,
    },
    totalUnits: {
      type: Number,
      required: true,
      min: 1,
    },
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    tenants: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
      },
    ],
  },
  { timestamps: true }
);

propertySchema.index({ owner: 1, createdAt: -1 });
propertySchema.index({ tenants: 1, createdAt: -1 });
propertySchema.index({ city: 1, propertyType: 1 });

module.exports = mongoose.model("Property", propertySchema);