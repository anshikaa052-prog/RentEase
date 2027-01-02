const mongoose = require("mongoose");

const maintenanceRequestSchema = new mongoose.Schema(
  {
    property: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Property",
      required: true,
    },
    tenant: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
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
    category: {
      type: String,
      enum: [
        "Plumbing",
        "Electrical",
        "Cleaning",
        "Carpentry",
        "Appliance",
        "Other",
      ],
      required: true,
    },
    priority: {
      type: String,
      enum: ["Low", "Medium", "High", "Urgent"],
      default: "Medium",
    },
    status: {
      type: String,
      enum: ["Pending", "In Progress", "Resolved", "Rejected"],
      default: "Pending",
    },
    assignedTo: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    resolvedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

maintenanceRequestSchema.index({ tenant: 1, createdAt: -1 });
maintenanceRequestSchema.index({ property: 1, createdAt: -1 });
maintenanceRequestSchema.index({ assignedTo: 1, createdAt: -1 });
maintenanceRequestSchema.index({ status: 1, priority: 1, createdAt: -1 });

module.exports = mongoose.model(
  "MaintenanceRequest",
  maintenanceRequestSchema
);