
const MaintenanceRequest = require("../models/MaintenanceRequest");
const Property = require("../models/Property");
const User = require("../models/User");

// Create Maintenance Request
const createMaintenanceRequest = async (req, res, next) => {
  try {
    const { property, title, description, category, priority } = req.body;

    if (!property || !title || !description || !category) {
      return res.status(400).json({
        success: false,
        message: "All required fields must be provided",
      });
    }

    if (!/^[0-9a-fA-F]{24}$/.test(property)) {
      return res.status(400).json({
        success: false,
        message: "Invalid property ID",
      });
    }

    const propertyExists = await Property.findById(property);

    if (!propertyExists) {
      return res.status(404).json({
        success: false,
        message: "Property not found",
      });
    }

    const request = await MaintenanceRequest.create({
      property,
      tenant: req.user._id,
      title,
      description,
      category,
      priority,
    });

    res.status(201).json({
      success: true,
      message: "Maintenance request created successfully",
      request,
    });
  } catch (error) {
    next(error);
  }
};

// Get Maintenance Requests
const getMaintenanceRequests = async (req, res, next) => {
  try {
    let filter = {};

    if (req.user.role === "Tenant") {
      filter.tenant = req.user._id;
    } else if (req.user.role === "Owner") {
      const properties = await Property.find({
        owner: req.user._id,
      }).select("_id");

      filter.property = {
        $in: properties.map((item) => item._id),
      };
    } else if (req.user.role === "Staff") {
      filter.assignedTo = req.user._id;
    } else if (req.user.role !== "Admin") {
      return res.status(403).json({
        success: false,
        message: "Access denied",
      });
    }

    const requests = await MaintenanceRequest.find(filter)
      .populate("property", "title address city")
      .populate("tenant", "name email")
      .populate("assignedTo", "name email")
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: requests.length,
      requests,
    });
  } catch (error) {
    next(error);
  }
};

// Update Maintenance Request Status
const updateMaintenanceStatus = async (req, res, next) => {
  try {
    const { status, assignedTo } = req.body;

    const request = await MaintenanceRequest.findById(req.params.id);

    if (!request) {
      return res.status(404).json({
        success: false,
        message: "Maintenance request not found",
      });
    }

    if (req.user.role === "Tenant") {
      return res.status(403).json({
        success: false,
        message: "Tenants cannot update request status",
      });
    }

    if (req.user.role === "Owner") {
      const property = await Property.findById(request.property);

      if (!property || property.owner.toString() !== req.user._id.toString()) {
        return res.status(403).json({
          success: false,
          message: "Access denied",
        });
      }
    } else if (req.user.role === "Staff") {
      if (
        !request.assignedTo ||
        request.assignedTo.toString() !== req.user._id.toString()
      ) {
        return res.status(403).json({
          success: false,
          message: "You can only update requests assigned to you",
        });
      }
    } else if (req.user.role !== "Admin") {
      return res.status(403).json({
        success: false,
        message: "Access denied",
      });
    }

    const allowedStatuses = [
      "Pending",
      "In Progress",
      "Resolved",
      "Rejected",
    ];

    if (status && !allowedStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid maintenance status",
      });
    }

    if (status) {
      request.status = status;
    }

    if (assignedTo !== undefined) {
      if (!["Owner", "Admin"].includes(req.user.role)) {
        return res.status(403).json({
          success: false,
          message: "Only Owners and Admins can assign staff",
        });
      }

      if (assignedTo) {
        const staffExists = await User.findOne({
          _id: assignedTo,
          role: "Staff",
        });

        if (!staffExists) {
          return res.status(400).json({
            success: false,
            message: "Invalid Staff ID",
          });
        }
      }

      request.assignedTo = assignedTo || null;
    }

    await request.save();

    res.status(200).json({
      success: true,
      message: "Maintenance request updated successfully",
      request,
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  createMaintenanceRequest,
  getMaintenanceRequests,
  updateMaintenanceStatus,
};
