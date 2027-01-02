
const mongoose = require("mongoose");

const amenitySchema = new mongoose.Schema(
  {
    property: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Property",
      required: true,
    },
    name: {
      type: String,
      required: [true, "Amenity name is required"],
      trim: true,
    },
    description: {
      type: String,
      trim: true,
      default: "",
    },
    category: {
      type: String,
      enum: [
        "Gym",
        "Swimming Pool",
        "Clubhouse",
        "Sports Court",
        "Garden",
        "Other",
      ],
      default: "Other",
    },
    capacity: {
      type: Number,
      required: true,
      min: 1,
    },
    openingTime: {
      type: String,
      default: "06:00",
      match: /^([01]\d|2[0-3]):([0-5]\d)$/,
    },
    closingTime: {
      type: String,
      default: "22:00",
      match: /^([01]\d|2[0-3]):([0-5]\d)$/,
    },
    availableDays: {
      type: [String],
      enum: [
        "Monday",
        "Tuesday",
        "Wednesday",
        "Thursday",
        "Friday",
        "Saturday",
        "Sunday",
      ],
      default: [
        "Monday",
        "Tuesday",
        "Wednesday",
        "Thursday",
        "Friday",
        "Saturday",
        "Sunday",
      ],
    },
    maxBookingDurationHours: {
      type: Number,
      default: 2,
      min: 1,
      max: 24,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    bookingLockUntil: {
      type: Date,
      default: null,
    },
    bookingLockToken: {
      type: String,
      default: null,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
  },
  { timestamps: true }
);

amenitySchema.index({ property: 1, isActive: 1 });

module.exports = mongoose.model("Amenity", amenitySchema);
